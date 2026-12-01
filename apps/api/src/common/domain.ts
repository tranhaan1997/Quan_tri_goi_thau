/**
 * Lớp dữ liệu nghiệp vụ dùng chung (PLAN §7.3): nạp toàn bộ bản ghi của một gói dưới dạng v8, ghi theo lô đúng thứ tự
 * tham chiếu, tăng data_version, tính & lọc digest theo quyền. Truy cập Prisma qua giao diện hẹp — bộ lọc chỉ
 * {projectId, id}; KHÔNG nhận `where` từ client.
 */
import { Inject, Injectable } from '@nestjs/common';
import {
  ALL_TYPES,
  Dataset,
  FINANCE_PROJECT_FIELDS,
  LOOKUP_FIELDS,
  REGISTER_MODULE,
  TABLE_META,
  alertCaption,
  can,
  dashboardAlerts,
  dateText,
  executionStatus,
  financial,
  fieldsOf,
  legalStatus,
  overdue,
  passed,
  progress,
  registerTypes,
  type Digest,
  type ModuleKey,
  type Row,
} from '@goithau/shared';
import type { Actor } from './access';
import { PrismaService, type Tx } from './prisma.service';
import { toDb, toV8 } from './row-mapper';
import { notFound } from './errors';
import { serverToday, dateOnly } from './clock';

export interface GenericDelegate {
  findMany(args: { where: { projectId?: string; id?: string | { in: string[] } }; orderBy?: unknown }): Promise<Record<string, any>[]>;
  findUnique(args: { where: { id: string } }): Promise<Record<string, any> | null>;
  create(args: { data: Record<string, any> }): Promise<Record<string, any>>;
  update(args: { where: { id: string }; data: Record<string, any> }): Promise<Record<string, any>>;
  delete(args: { where: { id: string } }): Promise<Record<string, any>>;
  deleteMany(args: { where: { id: { in: string[] } } }): Promise<{ count: number }>;
}
export const delegateOf = (db: Tx, type: string): GenericDelegate => (db as any)[TABLE_META[type]!.delegate];

const ORDER = [{ updatedAt: 'asc' }, { id: 'asc' }];

@Injectable()
export class DomainService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /** Gói chưa xóa (dạng v8 + dataVersion). */
  async loadProject(db: Tx, projectId: string): Promise<{ project: Row; dataVersion: number }> {
    const p = await db.bidPackage.findUnique({ where: { id: projectId } });
    if (!p || p.deletedAt) throw notFound('Không tìm thấy gói thầu.');
    return { project: toV8('project', p), dataVersion: Number(p.dataVersion) };
  }

  /** Toàn bộ bản ghi của gói (gói + 30 sổ), thứ tự = thứ tự cập nhật (mô phỏng mảng db.items của v8). */
  async loadItems(db: Tx, projectId: string, types: string[] = registerTypes): Promise<{ project: Row; items: Row[]; dataVersion: number }> {
    const { project, dataVersion } = await this.loadProject(db, projectId);
    const lists = await Promise.all(
      types.map(async (type) => (await delegateOf(db, type).findMany({ where: { projectId }, orderBy: ORDER })).map((r) => ({ row: toV8(type, r), at: r.updatedAt as Date }))),
    );
    const rows = lists
      .flat()
      .sort((a, b) => a.at.getTime() - b.at.getTime() || (a.row.id < b.row.id ? -1 : a.row.id > b.row.id ? 1 : 0))
      .map((x) => x.row);
    return { project, items: [project, ...rows], dataVersion };
  }

  /** Mọi gói chưa xóa (id, code) — kiểm tra mã gói trùng toàn hệ thống. */
  async allProjectCodes(db: Tx) {
    return (await db.bidPackage.findMany({ where: { deletedAt: null }, select: { id: true, code: true } })).map((p) => ({ id: p.id, code: p.code ?? undefined }));
  }

  /**
   * Thêm lô bản ghi: sắp theo tham chiếu trong lô (cha trước con — nhập hạng mục có mã cha ở dòng sau), thời điểm cập nhật
   * tăng dần theo thứ tự sinh để giữ thứ tự như v8.
   */
  async insertRows(tx: Tx, rows: Row[], actorId: string | null, at = new Date()) {
    const pending = [...rows];
    const ids = new Set(rows.map((r) => r.id));
    const done = new Set<string>();
    const ordered: Row[] = [];
    while (pending.length) {
      const idx = pending.findIndex((r) =>
        fieldsOf(r.type)
          .filter((f) => f.type === 'ref')
          .every((f) => !r[f.key] || !ids.has(r[f.key]) || done.has(r[f.key]) || r[f.key] === r.id),
      );
      const [row] = pending.splice(idx < 0 ? 0 : idx, 1);
      ordered.push(row!);
      done.add(row!.id);
    }
    const stamp = new Map(rows.map((r, i) => [r.id, new Date(at.getTime() + i)]));
    for (const row of ordered) {
      const when = stamp.get(row.id)!;
      await delegateOf(tx, row.type).create({
        data: { id: row.id, ...(row.type === 'project' ? {} : { projectId: row.project }), ...toDb(row.type, row), createdBy: actorId, updatedBy: actorId, createdAt: when, updatedAt: when },
      });
    }
  }

  async updateRow(tx: Tx, row: Row, actorId: string | null, at = new Date()) {
    return delegateOf(tx, row.type).update({
      where: { id: row.id },
      data: { ...toDb(row.type, row), updatedBy: actorId, updatedAt: at, version: { increment: 1 } },
    });
  }

  async bumpDataVersion(tx: Tx, projectId: string): Promise<number> {
    const p = await tx.bidPackage.update({ where: { id: projectId }, data: { dataVersion: { increment: 1 } }, select: { dataVersion: true } });
    return Number(p.dataVersion);
  }

  /** Đọc lại bản ghi vừa ghi (dạng v8 kèm version mới). */
  async reload(tx: Tx, type: string, ids: string[]): Promise<Row[]> {
    if (!ids.length) return [];
    const rows = await delegateOf(tx, type).findMany({ where: { id: { in: ids } }, orderBy: ORDER });
    return rows.map((r) => toV8(type, r));
  }

  /* ───────────── digest (PLAN §6.5) ───────────── */

  computeDigest(items: Row[], project: Row, today: string, dataVersion: number): Digest {
    const ds = new Dataset(items, today);
    const p = ds.lookup(project.id)!;
    const gates = ds.projectRows(p.id, 'gates');
    const alerts = dashboardAlerts(ds, new Set([p.id])).map((r) => ({
      id: r.id,
      type: r.type,
      module: REGISTER_MODULE[r.type]!,
      title: r.title,
      due: r.due,
      overdue: overdue(ds, r),
      caption: alertCaption(ds, r, dateText),
    }));
    return {
      projectId: p.id,
      today,
      dataVersion,
      progress: progress(ds, p),
      execution: executionStatus(ds, p),
      legal: legalStatus(ds, p),
      financial: financial(ds, p),
      alerts,
      gates: { current: gates.filter((g) => g.stage === p.stage).length, outstanding: gates.filter((g) => g.stage <= p.stage && !passed(g)).length },
    };
  }

  async saveDigest(db: Tx, digest: Digest) {
    const data = { dataVersion: BigInt(digest.dataVersion), today: dateOnly(digest.today), digest: digest as never, computedAt: new Date() };
    await db.projectDigest.upsert({ where: { projectId: digest.projectId }, create: { projectId: digest.projectId, ...data }, update: data });
  }

  /** Digest còn hiệu lực (cùng data_version và cùng ngày) hoặc tính lại & lưu. */
  async digestOf(projectId: string, today = serverToday()): Promise<Digest> {
    const p = await this.prisma.bidPackage.findUnique({ where: { id: projectId }, select: { dataVersion: true, deletedAt: true } });
    if (!p || p.deletedAt) throw notFound('Không tìm thấy gói thầu.');
    const cached = await this.prisma.projectDigest.findUnique({ where: { projectId } });
    if (cached && cached.dataVersion === p.dataVersion && cached.today.toISOString().slice(0, 10) === today) return cached.digest as unknown as Digest;
    return this.refreshDigest(projectId, today);
  }

  /** Digest của nhiều gói: một truy vấn đọc cache, chỉ tính lại gói đã đổi dữ liệu hoặc qua ngày. */
  async digestsOf(projects: { id: string; dataVersion: bigint }[], today = serverToday()): Promise<Record<string, Digest>> {
    const cached = await this.prisma.projectDigest.findMany({ where: { projectId: { in: projects.map((p) => p.id) } } });
    const byId = new Map(cached.map((c) => [c.projectId, c]));
    const out: Record<string, Digest> = {};
    for (const p of projects) {
      const c = byId.get(p.id);
      out[p.id] = c && c.dataVersion === p.dataVersion && c.today.toISOString().slice(0, 10) === today ? (c.digest as unknown as Digest) : await this.refreshDigest(p.id, today);
    }
    return out;
  }

  async refreshDigest(projectId: string, today = serverToday()): Promise<Digest> {
    return this.prisma.$transaction(
      async (tx) => {
        const { project, items, dataVersion } = await this.loadItems(tx, projectId);
        const digest = this.computeDigest(items, project, today, dataVersion);
        await this.saveDigest(tx, digest);
        return digest;
      },
      { isolationLevel: 'RepeatableRead', timeout: 30_000 },
    );
  }

  /** Lọc digest theo quyền Xem của người xem (PLAN §6.5). */
  filterDigest(actor: Actor, d: Digest): Digest {
    const view = (m: ModuleKey) => can(actor, d.projectId, m, 'view');
    return {
      ...d,
      progress: view('project') ? d.progress : null,
      execution: view('project') ? d.execution : null,
      legal: view('project') ? d.legal : null,
      financial: view('finance') ? d.financial : null,
      alerts: d.alerts.filter((a) => view(a.module as ModuleKey)),
      gates: view('gates') ? d.gates : null,
    };
  }

  /** Bỏ trường giá trị của gói nếu không có quyền Xem `finance` (PLAN §6.4). */
  filterProject(actor: Actor, p: Row): Row {
    if (can(actor, p.id, 'finance', 'view')) return p;
    const out: Row = { ...p };
    for (const k of FINANCE_PROJECT_FIELDS) delete out[k];
    return out;
  }

  /** Bản ghi theo quyền: phân hệ được Xem → đầy đủ; không được Xem → dữ liệu tra cứu tối thiểu (LOOKUP_FIELDS). */
  splitByPermission(actor: Actor, projectId: string, items: Row[]) {
    const rows: Row[] = [];
    const lookups: Row[] = [];
    for (const r of items) {
      if (r.type === 'project') continue;
      const module = REGISTER_MODULE[r.type]!;
      if (can(actor, projectId, module, 'view')) rows.push(r);
      else if (LOOKUP_FIELDS[r.type]) {
        const lite: Row = { id: r.id, type: r.type, project: r.project };
        for (const k of LOOKUP_FIELDS[r.type]!) if (r[k] !== undefined) lite[k] = r[k];
        lookups.push(lite);
      }
    }
    return { rows, lookups };
  }

  types = ALL_TYPES;
}
