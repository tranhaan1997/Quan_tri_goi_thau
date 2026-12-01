/**
 * Luồng ghi chuẩn (PLAN §7.4): transaction READ COMMITTED → advisoryLock('project:<id>') TRƯỚC mọi lần đọc → nạp toàn gói
 * (dạng v8) → hàm nghiệp vụ dựng kế hoạch ghi bằng hàm shared → bất biến toàn gói (`validateProjectItems` = parseBackup)
 * → ghi (version + 1) → data_version + 1 → nhật ký → digest → `recordPatch`.
 * Idempotency cho thao tác tạo mới (requestId).
 */
import { Inject, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Dataset, REGISTER_MODULE, validateProjectItems, type Digest, type RecordPatch, type Row } from '@goithau/shared';
import { PrismaService, type Tx } from './prisma.service';
import { advisoryLock, AuditService, type AuditEntry, type AuditMeta } from './core';
import { DomainService, delegateOf } from './domain';
import type { Actor } from './access';
import { serverToday } from './clock';
import { auditShape } from './row-mapper';
import { conflict } from './errors';

export interface WriteContext {
  tx: Tx;
  ds: Dataset;
  items: Row[];
  project: Row;
  today: string;
  dataVersion: number;
}

export interface WritePlan {
  /** Bản ghi cuối (dạng v8) cần thêm hoặc cập nhật. Bản ghi đã có → cập nhật và chuyển xuống cuối như v8. */
  upserts?: Row[];
  /** Bản ghi cần xóa (dạng v8). */
  removes?: Row[];
  audit?: AuditEntry[];
  /** Không ghi gì (vd. "Các bộ phận mẫu đã có trong gói thầu.") — chỉ trả thông điệp. */
  noop?: string;
  extra?: Record<string, unknown>;
}

export interface WriteResult {
  success: true;
  recordPatch: RecordPatch;
  message?: string;
  [k: string]: unknown;
}

export const assertVersion = (existing: Row | undefined, version: unknown) => {
  if (!existing) return;
  if (version === undefined || version === null || Number(version) !== existing.version) throw conflict();
};

@Injectable()
export class WriteService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(DomainService) private readonly domain: DomainService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async run(
    actor: Actor,
    projectId: string,
    meta: AuditMeta,
    build: (ctx: WriteContext) => Promise<WritePlan> | WritePlan,
    opts: { timeout?: number; idempotency?: { scope: string; key?: string; body: unknown } } = {},
  ): Promise<WriteResult> {
    return this.prisma.$transaction(
      async (tx) => {
        await advisoryLock(tx, 'project:' + projectId);
        const idem = opts.idempotency?.key ? opts.idempotency : null;
        const fingerprint = idem ? createHash('sha256').update(JSON.stringify(idem.body ?? null)).digest('hex') : '';
        if (idem) {
          const prior = await tx.idempotencyKey.findUnique({ where: { scope_actorId_key: { scope: idem.scope, actorId: actor.userId, key: idem.key! } } });
          if (prior) {
            if (prior.fingerprint !== fingerprint) throw conflict('Mã yêu cầu đã được dùng cho nội dung khác.');
            return prior.response as unknown as WriteResult;
          }
        }
        const today = serverToday();
        const { project, items, dataVersion } = await this.domain.loadItems(tx, projectId);
        const ds = new Dataset(items, today);
        const plan = await build({ tx, ds, items, project, today, dataVersion });
        if (plan.noop !== undefined) return { success: true, recordPatch: {}, message: plan.noop, ...(plan.extra ?? {}) } as WriteResult;
        const upserts = plan.upserts ?? [];
        const removes = plan.removes ?? [];
        const removeIds = new Set(removes.map((r) => r.id));
        const upsertIds = new Set(upserts.map((r) => r.id));
        // tập mới của gói theo thứ tự v8 (bản ghi vừa ghi xuống cuối), rồi bất biến toàn gói như parseBackup
        const next = [...items.filter((r) => !removeIds.has(r.id) && !upsertIds.has(r.id)), ...upserts];
        const normalizedNext = validateProjectItems(next);
        const byId = new Map(normalizedNext.map((r) => [r.id, r]));
        const existingIds = new Set(items.map((r) => r.id));
        const at = new Date();
        for (const r of removes) await delegateOf(tx, r.type).delete({ where: { id: r.id } });
        const fresh: Row[] = [];
        let i = 0;
        for (const r of upserts) {
          const row = byId.get(r.id)!;
          if (existingIds.has(r.id)) await this.domain.updateRow(tx, row, actor.userId, new Date(at.getTime() + i++));
          else fresh.push(row);
        }
        if (fresh.length) await this.domain.insertRows(tx, fresh, actor.userId, new Date(at.getTime() + i));
        const newVersion = await this.domain.bumpDataVersion(tx, projectId);
        const finalProject = byId.get(projectId)!;
        for (const entry of plan.audit ?? [])
          await this.audit.log(actor, { projectId, projectCode: finalProject.code ?? '', ...entry }, meta, tx);
        const digest = this.domain.computeDigest(normalizedNext, finalProject, today, newVersion);
        await this.domain.saveDigest(tx, digest);
        const patch = await this.buildPatch(tx, actor, projectId, upserts, removes, digest, newVersion);
        const result: WriteResult = { success: true, recordPatch: patch, ...(plan.extra ?? {}) };
        if (idem)
          await tx.idempotencyKey.create({ data: { scope: idem.scope, actorId: actor.userId, key: idem.key!, fingerprint, response: JSON.parse(JSON.stringify(result)) } });
        return result;
      },
      { isolationLevel: 'ReadCommitted', timeout: opts.timeout ?? 15_000, maxWait: 10_000 },
    );
  }

  private async buildPatch(tx: Tx, actor: Actor, projectId: string, upserts: Row[], removes: Row[], digest: Digest, dataVersion: number): Promise<RecordPatch> {
    const rows: RecordPatch['rows'] = {};
    const byType = new Map<string, string[]>();
    for (const r of upserts) byType.set(r.type, [...(byType.get(r.type) ?? []), r.id]);
    for (const [type, ids] of byType) {
      const reloaded = await this.domain.reload(tx, type, ids);
      if (type === 'project') continue;
      const order = new Map(ids.map((id, i) => [id, i]));
      rows[type] = { upsert: reloaded.sort((a, b) => order.get(a.id)! - order.get(b.id)!), removeIds: [] };
    }
    for (const r of removes) {
      if (r.type === 'project') continue;
      rows[r.type] ??= { upsert: [], removeIds: [] };
      rows[r.type]!.removeIds.push(r.id);
    }
    const patch: RecordPatch = { rows, digests: { [projectId]: this.domain.filterDigest(actor, digest) }, dataVersions: { [projectId]: dataVersion } };
    if (upserts.some((r) => r.type === 'project')) {
      const [p] = await this.domain.reload(tx, 'project', [projectId]);
      patch.projects = { upsert: [this.domain.filterProject(actor, p!)] };
    }
    return patch;
  }
}

/** Mục nhật ký cho thêm/sửa/xóa bản ghi sổ. */
export function recordAudit(type: string, action: string, detail: string, before: Row | null | undefined, after: Row | null | undefined, recordId: string): AuditEntry {
  return { module: REGISTER_MODULE[type], entityType: type, recordId, action, detail, before: auditShape(before), after: auditShape(after) };
}
