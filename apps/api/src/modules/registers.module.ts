/**
 * Bộ máy sổ dùng chung 30 loại (PLAN §7.3): thêm/sửa/xóa theo luồng ghi chuẩn, nhập danh mục (toàn bộ-hoặc-không,
 * xem trước giống hệt nhập thật), sổ toàn danh mục. Port `recordEditor`, `checks`, `recordRules`, `assertDeletable`,
 * `catalogImporter` của v8 — mọi kiểm tra chạy bằng hàm shared.
 */
import { Body, Controller, Delete, Get, HttpCode, Inject, Injectable, Module, Param, Post, Put, Query } from '@nestjs/common';
import { z } from 'zod';
import {
  CHILD_REGISTERS,
  FIELD_SHAPES,
  LOOKUP_FIELDS,
  REGISTER_MODULE,
  assertDeletable,
  can,
  catalogTypes,
  fieldsOf,
  importSummary,
  prepareRecord,
  recordAction,
  recordDetail,
  registers,
  stageCatalog,
  type Row,
} from '@goithau/shared';
import { randomUUID } from 'node:crypto';
import { CurrentActor, ReqMeta, type AuditMeta } from '../common/core';
import type { Actor } from '../common/access';
import { AccessService } from '../common/access';
import { badRequest, notFound } from '../common/errors';
import { WriteService, assertVersion, recordAudit } from '../common/write';
import { DomainService, delegateOf } from '../common/domain';
import { PrismaService } from '../common/prisma.service';
import { toV8 } from '../common/row-mapper';

const CreateBody = z.object({ fields: z.record(z.string(), z.unknown()), requestId: z.string().max(200).optional() });
const UpdateBody = z.object({ fields: z.record(z.string(), z.unknown()), version: z.number().int() });
const DeleteBody = z.object({ version: z.number().int().optional() }).optional();
const ImportBody = z.object({ rows: z.array(z.array(z.union([z.string().max(8000), z.number(), z.null()])).max(300)).max(20000) });

export function checkType(type: string) {
  if (!registers[type]) throw notFound('Loại bản ghi không hợp lệ.');
}
/** Kiểm tra HÌNH DẠNG `fields` bằng zod sinh từ registry (PLAN §7.4 bước 2). */
export function parseFields(type: string, fields: unknown): Record<string, unknown> {
  return (FIELD_SHAPES as Record<string, { parse: (v: unknown) => Record<string, unknown> }>)[type]!.parse(stripMeta(type, fields));
}
/** Bỏ khóa meta của dạng bản ghi v8 (client có thể gửi nguyên bản ghi đã tải): id, type, project, version… */
const META_KEYS = ['id', 'type', 'project', 'version', 'updatedAt', 'updatedBy', 'stage'];
export function stripMeta(type: string, fields: unknown): unknown {
  if (!fields || typeof fields !== 'object' || Array.isArray(fields)) return fields;
  const out: Record<string, unknown> = { ...(fields as Record<string, unknown>) };
  for (const k of META_KEYS) delete out[k];
  if (!fieldsOf(type).some((f) => f.key === 'title')) delete out.title;
  return out;
}

/** Loại cần nạp kèm để tính cột suy ra của một sổ (tham chiếu, sổ con, phụ thuộc tính toán). */
export function registerDeps(type: string): string[] {
  const deps = new Set<string>();
  for (const f of fieldsOf(type)) if (f.type === 'ref') deps.add(f.source === 'team' || f.source === 'supervisor' ? 'people' : f.source!);
  for (const c of CHILD_REGISTERS[type] ?? []) deps.add(c);
  if (type === 'tasks') deps.add('reports');
  if (type === 'workitems') deps.add('tasks');
  if (type === 'reports') deps.add('tasks');
  deps.delete(type);
  return [...deps];
}

@Injectable()
export class RegistersService {
  constructor(
    @Inject(WriteService) private readonly write: WriteService,
    @Inject(DomainService) private readonly domain: DomainService,
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AccessService) private readonly access: AccessService,
  ) {}

  create(actor: Actor, projectId: string, type: string, body: unknown, meta: AuditMeta) {
    checkType(type);
    const { fields, requestId } = CreateBody.parse(body);
    const values = parseFields(type, fields);
    return this.write.run(
      actor,
      projectId,
      meta,
      ({ ds, project }) => {
        // Điều kiện thêm ở GĐ6 bị bất biến `parseBackup` chặn ("Checklist có giai đoạn không hợp lệ.") như v8
        const row = prepareRecord(ds, { type, values, existing: null, project, makeId: randomUUID });
        return { upserts: [row], audit: [recordAudit(type, recordAction(type, false), recordDetail(row), null, row, row.id)], extra: { id: row.id } };
      },
      { idempotency: { scope: 'record:' + type, key: requestId, body: { projectId, fields } } },
    );
  }

  update(actor: Actor, projectId: string, type: string, recordId: string, body: unknown, meta: AuditMeta) {
    checkType(type);
    const { fields, version } = UpdateBody.parse(body);
    const values = parseFields(type, fields);
    return this.write.run(actor, projectId, meta, ({ ds, project }) => {
      const existing = ds.lookup(recordId);
      if (!existing || existing.type !== type || existing.project !== projectId) throw notFound('Không tìm thấy bản ghi.');
      assertVersion(existing, version);
      const row = prepareRecord(ds, { type, values, existing, project, makeId: randomUUID });
      return { upserts: [row], audit: [recordAudit(type, recordAction(type, true), recordDetail(row), existing, row, row.id)] };
    });
  }

  remove(actor: Actor, projectId: string, type: string, recordId: string, body: unknown, query: Record<string, string>, meta: AuditMeta) {
    checkType(type);
    const version = DeleteBody.parse(body && Object.keys(body as object).length ? body : undefined)?.version ?? (query.version ? Number(query.version) : undefined);
    return this.write.run(actor, projectId, meta, async ({ ds, tx }) => {
      const existing = ds.lookup(recordId);
      if (!existing || existing.type !== type || existing.project !== projectId) throw notFound('Không tìm thấy bản ghi.');
      if (type === 'gates') throw badRequest('Điều kiện chuyển giai đoạn không xóa được.');
      assertVersion(existing, version);
      assertDeletable(ds, existing);
      // tệp đính kèm của bản ghi bị xóa → xóa mềm theo
      await tx.fileRecord.updateMany({ where: { recordId, status: 'Hoạt động' }, data: { status: 'Đã xóa', deletedAt: new Date(), deletedBy: actor.userId } });
      return { removes: [existing], audit: [recordAudit(type, 'Xóa ' + registers[type]!.label, existing.title, existing, null, existing.id)] };
    });
  }

  /** Nhập danh mục: stageCatalog trong transaction có khóa gói; dryRun trả kết quả xem trước giống hệt nhập thật. */
  importCatalog(actor: Actor, projectId: string, type: string, body: unknown, dryRun: boolean, meta: AuditMeta) {
    if (!catalogTypes.includes(type)) throw notFound('Danh mục không hợp lệ.');
    const { rows } = ImportBody.parse(body);
    const cells = rows.map((r) => r.map((c) => (c === null ? '' : String(c))));
    return this.write.run(
      actor,
      projectId,
      meta,
      ({ ds, project }) => {
        const staged = stageCatalog(ds, type, project, cells, randomUUID);
        const preview = { added: staged.added.length, skipped: staged.skipped.length, summary: importSummary(staged) };
        if (dryRun) return { noop: preview.summary, extra: { preview } };
        if (!staged.added.length) throw badRequest('Chưa có dòng mới hợp lệ.');
        return {
          upserts: staged.added,
          audit: [{ module: 'catalogs', entityType: type, action: 'Nhập ' + registers[type]!.label, detail: staged.added.length + ' dòng mới' }],
          extra: { preview, message: 'Đã nhập ' + staged.added.length + ' dòng danh mục.' },
        };
      },
      { timeout: 60_000 },
    );
  }

  /** Sổ toàn danh mục (PLAN §7.6): bản ghi của loại + phụ thuộc, các gói được phép; lọc/sắp xếp ở trình duyệt. */
  async listAll(actor: Actor, type: string, scope: string | undefined) {
    checkType(type);
    const module = REGISTER_MODULE[type]!;
    let projectIds = (await this.access.visibleProjectIds(actor)).filter((id) => can(actor, id, module, 'view'));
    if (scope && scope !== 'all') projectIds = projectIds.filter((id) => id === scope);
    const types = [type, ...registerDeps(type)];
    const rows: Row[] = [];
    const lookups: Row[] = [];
    for (const t of types) {
      const list = await delegateOf(this.prisma, t).findMany({ where: { projectId: { in: projectIds } } as never, orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }] });
      for (const r of list) {
        const row = toV8(t, r);
        if (can(actor, row.project!, REGISTER_MODULE[t]!, 'view')) rows.push(row);
        else if (LOOKUP_FIELDS[t]) {
          const lite: Row = { id: row.id, type: t, project: row.project };
          for (const k of LOOKUP_FIELDS[t]!) if (row[k] !== undefined) lite[k] = row[k];
          lookups.push(lite);
        }
      }
    }
    return { success: true, type, projectIds, rows, lookups };
  }
}

@Controller()
export class RegistersController {
  constructor(@Inject(RegistersService) private readonly svc: RegistersService) {}

  @Post('projects/:id/records/:type')
  create(@CurrentActor() a: Actor, @Param('id') id: string, @Param('type') type: string, @Body() body: unknown, @ReqMeta() meta: AuditMeta) {
    return this.svc.create(a, id, type, body, meta);
  }
  @Put('projects/:id/records/:type/:recordId')
  update(@CurrentActor() a: Actor, @Param('id') id: string, @Param('type') type: string, @Param('recordId') rid: string, @Body() body: unknown, @ReqMeta() meta: AuditMeta) {
    return this.svc.update(a, id, type, rid, body, meta);
  }
  @Delete('projects/:id/records/:type/:recordId')
  remove(
    @CurrentActor() a: Actor,
    @Param('id') id: string,
    @Param('type') type: string,
    @Param('recordId') rid: string,
    @Body() body: unknown,
    @Query() q: Record<string, string>,
    @ReqMeta() meta: AuditMeta,
  ) {
    return this.svc.remove(a, id, type, rid, body, q, meta);
  }
  @Post('projects/:id/import/:type')
  @HttpCode(200)
  importCatalog(@CurrentActor() a: Actor, @Param('id') id: string, @Param('type') type: string, @Body() body: unknown, @Query('dryRun') dry: string, @ReqMeta() meta: AuditMeta) {
    return this.svc.importCatalog(a, id, type, body, dry === '1' || dry === 'true', meta);
  }
  @Get('registers/:type')
  listAll(@CurrentActor() a: Actor, @Param('type') type: string, @Query('scope') scope?: string) {
    return this.svc.listAll(a, type, scope);
  }
}

@Module({ controllers: [RegistersController], providers: [RegistersService], exports: [RegistersService] })
export class RegistersModule {}
