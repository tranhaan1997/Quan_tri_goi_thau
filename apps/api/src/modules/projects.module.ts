/**
 * Gói thầu (PLAN §7.7): tạo/sửa/xóa mềm, chuyển giai đoạn, bundle/digest, khung bộ phận, khung RACI, sơ đồ mẫu/từ dữ liệu,
 * di chuyển khối, thành viên (chống leo thang §6.6), workbook gói. Port `projectEditor`, `advance`, `removeEntry`,
 * `setGates`, `seedDepartments`, seed-raci, `diagramTemplate`, `diagramFromExisting` của v8.
 */
import { Body, Controller, Delete, Get, HttpCode, Inject, Injectable, Module, Param, Patch, Post, Put, Res } from '@nestjs/common';
import type { Response } from 'express';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import ExcelJS from 'exceljs';
import {
  C,
  DIAGRAM_EXISTS,
  Dataset,
  FIELD_SHAPES,
  REGISTER_MODULE,
  STAGE_TONES,
  advanceProject,
  can,
  canSeeProject,
  clampCoord,
  diagramFromExisting,
  diagramTemplate,
  effectiveGrid,
  fieldsOf,
  gridWithin,
  overdue,
  pnlRow,
  prepareProject,
  registerTypes,
  registers,
  seedDepartments,
  seedRaci,
  setGates,
  shortRow,
  tone,
  validateProjectItems,
  projectFields,
  type BundleResponse,
  type ModuleKey,
  type Row,
} from '@goithau/shared';
import { AuditService, CurrentActor, ReqMeta, advisoryLock, type AuditMeta } from '../common/core';
import { AccessService, gridOf, type Actor } from '../common/access';
import { PrismaService } from '../common/prisma.service';
import { DomainService } from '../common/domain';
import { WriteService, assertVersion } from '../common/write';
import { AppError, badRequest, conflict, forbidden, notFound } from '../common/errors';
import { serverToday } from '../common/clock';
import { auditShape } from '../common/row-mapper';
import { EXCEL_CREATOR, HEADER_ROW, metaLine, numFmtOf, safeCell, writeTable, type TableSpec } from '../common/excel';
import { stripMeta } from './registers.module';

const ProjectBody = z.object({ fields: z.record(z.string(), z.unknown()), requestId: z.string().max(200).optional(), version: z.number().int().optional() });
const VersionBody = z.object({ version: z.number().int().optional() }).optional();
const MoveBody = z.object({ x: z.number(), y: z.number(), version: z.number().int() });
const MemberBody = z.object({ userId: z.string().uuid(), roleId: z.string().uuid() });

/** Tham số loại sơ đồ: tên v8 hoặc bí danh không dấu. */
export function diagramKindOf(raw: string): string {
  const v = decodeURIComponent(raw);
  if (C.diagramKinds.includes(v)) return v;
  if (v === 'quan-he' || v === 'relation') return C.diagramKinds[0]!;
  if (v === 'to-chuc' || v === 'organization') return C.diagramKinds[1]!;
  throw notFound('Loại sơ đồ không hợp lệ.');
}

@Injectable()
export class ProjectsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(DomainService) private readonly domain: DomainService,
    @Inject(WriteService) private readonly write: WriteService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(AccessService) private readonly access: AccessService,
  ) {}

  private async defaultRoleId(): Promise<string | null> {
    const s = await this.prisma.systemSetting.findUnique({ where: { key: 'creator_default_role_id' } });
    const id = typeof s?.value === 'string' ? s.value : null;
    if (id) return id;
    return (await this.prisma.role.findFirst({ where: { name: 'Quản lý gói' } }))?.id ?? null;
  }

  async list(actor: Actor) {
    const ids = await this.access.visibleProjectIds(actor);
    const rows = await this.prisma.bidPackage.findMany({ where: { id: { in: ids } }, orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }] });
    const { toV8 } = await import('../common/row-mapper');
    return { success: true, projects: rows.map((p) => this.domain.filterProject(actor, toV8('project', p))) };
  }

  /** Tạo gói: kiểm tra như projectEditor, stage 0, sinh điều kiện GĐ0, gán vai trò mặc định cho người tạo. */
  async create(actor: Actor, body: unknown, meta: AuditMeta) {
    const { fields, requestId } = ProjectBody.parse(body);
    const values = FIELD_SHAPES.project.parse(stripMeta('project', fields));
    const roleId = await this.defaultRoleId();
    const role = roleId ? await this.prisma.role.findUnique({ where: { id: roleId }, include: { permissions: true } }) : null;
    const creatorFinanceEdit = actor.isSystemAdmin || can(actor, null, 'finance', 'edit') || !!gridOf(role?.permissions ?? []).finance?.edit;
    return this.prisma.$transaction(
      async (tx) => {
        await advisoryLock(tx, 'project-codes');
        if (requestId) {
          const prior = await tx.idempotencyKey.findUnique({ where: { scope_actorId_key: { scope: 'project:create', actorId: actor.userId, key: requestId } } });
          if (prior) return prior.response as never;
        }
        const today = serverToday();
        const p = prepareProject({ values, existing: null, otherProjects: await this.domain.allProjectCodes(tx), makeId: randomUUID, keepFinance: !creatorFinanceEdit });
        const gates = setGates(p.id, p.stage, randomUUID);
        const items = validateProjectItems([p, ...gates]);
        await this.domain.insertRows(tx, items, actor.userId);
        await tx.bidPackage.update({ where: { id: p.id }, data: { dataVersion: 1 } });
        if (roleId && !actor.isSystemAdmin)
          await tx.userProjectRole.create({ data: { id: randomUUID(), userId: actor.userId, projectId: p.id, roleId, grantedBy: actor.userId } });
        await this.access.bumpPermVersion([actor.userId], tx);
        await this.audit.log(actor, { projectId: p.id, projectCode: p.code ?? '', module: 'project', entityType: 'project', recordId: p.id, action: 'Tạo gói thầu', detail: p.title, after: auditShape(items[0]) }, meta, tx);
        const digest = this.domain.computeDigest(items, items[0]!, today, 1);
        await this.domain.saveDigest(tx, digest);
        const fresh = await this.domain.reload(tx, 'project', [p.id]);
        const gateRows = await this.domain.reload(tx, 'gates', gates.map((g) => g.id));
        const viewer = { ...actor, permissions: await this.access.permissionsFor(actor.userId, tx) };
        const result = {
          success: true,
          id: p.id,
          recordPatch: {
            projects: { upsert: [this.domain.filterProject(viewer, fresh[0]!)] },
            rows: { gates: { upsert: gateRows, removeIds: [] } },
            digests: { [p.id]: this.domain.filterDigest(viewer, digest) },
            dataVersions: { [p.id]: 1 },
          },
        };
        if (requestId)
          await tx.idempotencyKey.create({ data: { scope: 'project:create', actorId: actor.userId, key: requestId, fingerprint: '-', response: JSON.parse(JSON.stringify(result)) } });
        return result;
      },
      { isolationLevel: 'ReadCommitted', timeout: 15_000 },
    );
  }

  /** Sửa gói: giữ stage; không có quyền Sửa `finance` → giữ nguyên nhóm trường giá trị (PLAN §6.4). */
  update(actor: Actor, id: string, body: unknown, meta: AuditMeta) {
    const { fields, version } = ProjectBody.parse(body);
    const values = FIELD_SHAPES.project.parse(stripMeta('project', fields));
    return this.write.run(actor, id, meta, async ({ tx, project }) => {
      assertVersion(project, version);
      await advisoryLock(tx, 'project-codes');
      const p = prepareProject({
        values,
        existing: project,
        otherProjects: await this.domain.allProjectCodes(tx),
        makeId: randomUUID,
        keepFinance: !can(actor, id, 'finance', 'edit'),
      });
      return { upserts: [p], audit: [{ module: 'project', entityType: 'project', recordId: id, action: 'Sửa gói thầu', detail: p.title, before: auditShape(project), after: auditShape(p) }] };
    });
  }

  /** Xóa mềm (PLAN §13 #3): ẩn khỏi mọi truy vấn; quản trị khôi phục/xóa vĩnh viễn ở Thùng rác. */
  async softDelete(actor: Actor, id: string, body: unknown, meta: AuditMeta) {
    const version = VersionBody.parse(body && Object.keys(body as object).length ? body : undefined)?.version;
    return this.prisma.$transaction(async (tx) => {
      await advisoryLock(tx, 'project:' + id);
      const { project, items } = await this.domain.loadItems(tx, id);
      if (version !== undefined) assertVersion(project, version);
      await tx.bidPackage.update({ where: { id }, data: { deletedAt: new Date(), deletedBy: actor.userId, dataVersion: { increment: 1 } } });
      await this.audit.log(
        actor,
        { projectId: id, projectCode: project.code ?? '', module: 'project', entityType: 'project', recordId: id, action: 'Xóa gói thầu', detail: project.title + ' · ' + (items.length - 1) + ' bản ghi nghiệp vụ' },
        meta,
        tx,
      );
      return { success: true, recordPatch: { projects: { upsert: [], removeIds: [id] } } };
    });
  }

  /** Chuyển giai đoạn: điều kiện §1.4.1, kiểm version gói, sinh điều kiện GĐ mới trong cùng transaction. */
  advance(actor: Actor, id: string, body: unknown, meta: AuditMeta) {
    const version = VersionBody.parse(body && Object.keys(body as object).length ? body : undefined)?.version;
    return this.write.run(actor, id, meta, ({ ds, project }) => {
      if (version !== undefined) assertVersion(project, version);
      const r = advanceProject(ds, project, randomUUID);
      return { upserts: [r.project, ...r.gates], audit: [{ module: 'gates', entityType: 'project', recordId: id, action: 'Chuyển giai đoạn', detail: r.detail }] };
    });
  }

  /** Bundle: một ảnh chụp nhất quán (REPEATABLE READ chỉ đọc); bản ghi phân hệ được Xem + tra cứu tối thiểu + digest. */
  async bundle(actor: Actor, id: string): Promise<BundleResponse> {
    const today = serverToday();
    const { project, items, dataVersion } = await this.prisma.$transaction((tx) => this.domain.loadItems(tx, id), { isolationLevel: 'RepeatableRead', timeout: 30_000 });
    const { rows, lookups } = this.domain.splitByPermission(actor, id, items);
    const digest = this.domain.computeDigest(items, project, today, dataVersion);
    return { success: true, projectId: id, dataVersion, rows: [this.domain.filterProject(actor, project), ...rows], lookups, digest: this.domain.filterDigest(actor, digest) };
  }

  async digest(actor: Actor, id: string) {
    return { success: true, digest: this.domain.filterDigest(actor, await this.domain.digestOf(id)) };
  }

  seedDepartments(actor: Actor, id: string, meta: AuditMeta) {
    return this.write.run(actor, id, meta, ({ ds, project }) => {
      const added = seedDepartments(ds, project, randomUUID);
      if (!added.length) return { noop: 'Các bộ phận mẫu đã có trong gói thầu.' };
      return { upserts: added, audit: [{ module: 'organization', entityType: 'departments', action: 'Bổ sung bộ phận mẫu', detail: added.map((r) => r.title).join(', ') }] };
    });
  }

  seedRaci(actor: Actor, id: string, meta: AuditMeta) {
    return this.write.run(actor, id, meta, ({ ds, project }) => {
      const added = seedRaci(ds, project, randomUUID);
      if (!added.length) return { noop: 'Đã có đủ nhóm nghiệp vụ trong khung.' };
      return { upserts: added, audit: [{ module: 'raci', entityType: 'raci', action: 'Bổ sung khung RACI', detail: 'Thêm ' + added.length + ' nhóm chưa phân công' }] };
    });
  }

  diagram(actor: Actor, id: string, rawKind: string, mode: 'template' | 'existing', meta: AuditMeta) {
    const kind = diagramKindOf(rawKind);
    return this.write.run(actor, id, meta, ({ ds, project }) => {
      if (ds.projectRows(id, 'diagramNode').some((n) => n.diagram === kind)) throw badRequest(DIAGRAM_EXISTS);
      const rows = mode === 'template' ? diagramTemplate(project, kind, randomUUID) : diagramFromExisting(ds, project, kind, randomUUID);
      return { upserts: rows, audit: [{ module: 'organization', entityType: 'diagramNode', action: 'Thiết kế sơ đồ', detail: kind }] };
    });
  }

  /** Di chuyển khối: nhật ký gộp các lần kéo liên tiếp cùng khối trong 1 phút (PLAN §13 #10). */
  moveNode(actor: Actor, id: string, nodeId: string, body: unknown, meta: AuditMeta) {
    const { x, y, version } = MoveBody.parse(body);
    return this.write.run(actor, id, meta, async ({ ds, tx }) => {
      const node = ds.lookup(nodeId);
      if (!node || node.type !== 'diagramNode' || node.project !== id) throw notFound('Không tìm thấy khối sơ đồ.');
      assertVersion(node, version);
      const row = { ...node, x: clampCoord(x), y: clampCoord(y) };
      const recent = await tx.auditLog.findFirst({
        where: { recordId: nodeId, action: 'Di chuyển khối sơ đồ', userId: actor.userId, at: { gte: new Date(Date.now() - 60_000) } },
        orderBy: { at: 'desc' },
      });
      if (recent) {
        await tx.auditLog.update({ where: { id: recent.id }, data: { at: new Date(), after: auditShape(row) as never } });
        return { upserts: [row] };
      }
      return {
        upserts: [row],
        audit: [{ module: 'organization', entityType: 'diagramNode', recordId: nodeId, action: 'Di chuyển khối sơ đồ', detail: node.title, before: auditShape(node), after: auditShape(row) }],
      };
    });
  }

  /* ───────────── Thành viên (PLAN §6.6) ───────────── */

  async members(id: string) {
    const list = await this.prisma.userProjectRole.findMany({
      where: { OR: [{ projectId: id }, { projectId: null }] },
      include: { user: { select: { id: true, fullName: true, email: true, isSystemAdmin: true, status: true } }, role: { select: { id: true, name: true } } },
      orderBy: { grantedAt: 'asc' },
    });
    const roles = await this.prisma.role.findMany({ include: { permissions: true }, orderBy: { name: 'asc' } });
    const users = await this.prisma.user.findMany({ where: { status: 'Hoạt động' }, select: { id: true, fullName: true, email: true }, orderBy: { fullName: 'asc' } });
    return {
      success: true,
      members: list.map((a) => ({ id: a.id, scope: a.projectId ? 'project' : 'all', user: a.user, role: a.role, grantedAt: a.grantedAt })),
      roles: roles.map((r) => ({ id: r.id, name: r.name, grid: gridOf(r.permissions) })),
      users,
    };
  }

  async addMember(actor: Actor, id: string, body: unknown, meta: AuditMeta) {
    const { userId, roleId } = MemberBody.parse(body);
    const [role, target, project] = await Promise.all([
      this.prisma.role.findUnique({ where: { id: roleId }, include: { permissions: true } }),
      this.prisma.user.findUnique({ where: { id: userId } }),
      this.domain.loadProject(this.prisma, id),
    ]);
    if (!role || !target) throw notFound();
    if (!actor.isSystemAdmin) {
      if (userId === actor.userId) throw forbidden('Không tự sửa quyền của mình.');
      if (!gridWithin(gridOf(role.permissions), effectiveGrid(actor, id))) throw forbidden('Vai trò có quyền vượt quá quyền của bạn tại gói thầu này.');
    }
    return this.prisma.$transaction(async (tx) => {
      const dup = await tx.userProjectRole.findFirst({ where: { userId, projectId: id, roleId } });
      if (dup) throw badRequest('Người dùng đã có vai trò này ở gói thầu.');
      const a = await tx.userProjectRole.create({ data: { id: randomUUID(), userId, projectId: id, roleId, grantedBy: actor.userId } });
      await this.access.bumpPermVersion([userId], tx);
      await this.audit.log(actor, { projectId: id, projectCode: project.project.code ?? '', module: 'members', recordId: a.id, action: 'Gán vai trò', detail: target.fullName + ' · ' + role.name }, meta, tx);
      return { success: true, id: a.id };
    });
  }

  async removeMember(actor: Actor, id: string, assignmentId: string, meta: AuditMeta) {
    const a = await this.prisma.userProjectRole.findUnique({ where: { id: assignmentId }, include: { user: true, role: true } });
    if (!a || a.projectId !== id) throw notFound();
    if (!actor.isSystemAdmin) {
      if (a.userId === actor.userId) throw forbidden('Không tự sửa quyền của mình.');
      if (a.user.isSystemAdmin) throw forbidden('Không bỏ vai trò của quản trị hệ thống.');
    }
    const { project } = await this.domain.loadProject(this.prisma, id);
    await this.prisma.$transaction(async (tx) => {
      await tx.userProjectRole.delete({ where: { id: assignmentId } });
      await this.access.bumpPermVersion([a.userId], tx);
      await this.audit.log(actor, { projectId: id, projectCode: project.code ?? '', module: 'members', recordId: assignmentId, action: 'Bỏ vai trò', detail: a.user.fullName + ' · ' + a.role.name }, meta, tx);
    });
    return { success: true };
  }

  /* ───────────── Workbook toàn gói (PLAN §7.10) ───────────── */

  async exportWorkbook(actor: Actor, id: string, meta: AuditMeta, res: Response) {
    const today = serverToday();
    const { project, items } = await this.prisma.$transaction((tx) => this.domain.loadItems(tx, id), { isolationLevel: 'RepeatableRead' });
    const ds = new Dataset(items, today);
    const p = this.domain.filterProject(actor, project);
    const at = new Date();
    const wb = new ExcelJS.Workbook();
    wb.creator = EXCEL_CREATOR;
    wb.title = 'Gói thầu ' + shortRow(project);
    wb.created = at;
    // bố cục T22: khối tiêu đề (tên sheet · gói thầu · ngày lập, người lập), tiêu đề cột dòng 5, định dạng như xuất từng bảng
    const scope = 'Gói thầu: ' + shortRow(project);
    const addTable = (title: string, { count = true, ...spec }: Pick<TableSpec, 'headers' | 'types' | 'rows' | 'tones'> & { count?: boolean }) =>
      writeTable(wb.addWorksheet(uniqueSheetName(wb, title.replace(/[\\/*?:[\]]/g, '-').slice(0, 31))), {
        title,
        info: scope,
        meta: metaLine(at, actor.fullName, count ? spec.rows.length : undefined),
        ...spec,
      });
    const infoRows: ExcelJS.CellValue[][] = [['Giai đoạn kiểm soát', C.stages[project.stage] ?? null]];
    for (const f of projectFields) if (f.key !== 'unit' && p[f.key] !== undefined) infoRows.push([f.label, cellValue(f.type, p[f.key])]);
    addTable('Thông tin gói', { headers: ['Trường', 'Giá trị'], rows: infoRows, tones: [{ 1: STAGE_TONES[project.stage] ?? '' }], count: false });
    for (const type of registerTypes) {
      if (!can(actor, id, REGISTER_MODULE[type] as ModuleKey, 'view')) continue;
      const rows = ds.projectRows(id, type);
      const fields = fieldsOf(type).filter((f) => !['percent'].includes(f.type) && f.key !== 'title');
      addTable(registers[type]!.label, {
        headers: ['Nội dung', ...fields.map((f) => f.label)],
        types: [undefined, ...fields.map((f) => f.type)],
        rows: rows.map((r) => [cellValue('text', r.title), ...fields.map((f) => (f.type === 'ref' ? cellValue('text', ds.lookup(r[f.key])?.title) : cellValue(f.type, r[f.key])))]),
        // màu như trên màn hình: nhãn trạng thái/ưu tiên/kết quả theo `tone`, hạn quá hạn chữ đỏ
        tones: rows.map((r) => {
          const t: Record<number, string> = {};
          fields.forEach((f, i) => {
            if (['status', 'priority', 'result'].includes(f.key) && r[f.key]) t[i + 1] = tone(r[f.key]);
            if (f.key === 'due' && overdue(ds, r)) t[i + 1] = 'late';
          });
          return t;
        }),
      });
    }
    if (can(actor, id, 'finance', 'view')) {
      const r = pnlRow(ds, project);
      const lines: [string, number | null, string][] = [
        ['HĐ điều chỉnh', r.revised, 'money'],
        ['Doanh thu', r.revenue, 'money'],
        ['Ngân sách chi phí', r.budget, 'money'],
        ['Chi phí thực tế', r.cost, 'money'],
        ['Lệch ngân sách dự báo', r.budgetGap, 'money'],
        ['Cam kết chi', r.committed, 'money'],
        ['P&L đã ghi nhận', r.profit, 'money'],
        ['Biên thực tế (%)', r.margin, 'quantity'],
        ['Ước chi cuối kỳ', r.forecast, 'money'],
        ['P&L dự báo', r.forecastProfit, 'money'],
        ['Biên dự báo (%)', r.forecastMargin, 'quantity'],
        ['Công nợ phải thu', r.receivable, 'money'],
      ];
      const pl = wb.addWorksheet('P&L');
      writeTable(pl, { title: 'P&L', info: scope + ' · Đơn vị đồng, trước VAT.', meta: metaLine(at, actor.fullName), headers: ['Chỉ tiêu', 'Giá trị (đồng)'], rows: lines.map(([label, value]) => [label, value]) });
      // định dạng theo từng dòng: tiền làm tròn đồng, biên (%) giữ phần lẻ
      lines.forEach(([, value, type], i) => {
        if (typeof value === 'number') pl.getCell(HEADER_ROW + 1 + i, 2).numFmt = numFmtOf(value, type);
      });
    }
    await this.audit.log(actor, { projectId: id, projectCode: project.code ?? '', module: 'project', action: 'Xuất dữ liệu gói', detail: project.title }, meta);
    const buffer = await wb.xlsx.writeBuffer();
    const fileName = `Goi-thau_${(project.code || 'khong-ma').replace(/[^\w.-]+/g, '-')}_${today}.xlsx`;
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(Buffer.from(buffer as ArrayBuffer));
  }

  assertSee(actor: Actor, id: string) {
    if (!canSeeProject(actor, id)) throw notFound('Không tìm thấy gói thầu.');
  }
}

function uniqueSheetName(wb: ExcelJS.Workbook, name: string) {
  let n = name,
    i = 2;
  while (wb.getWorksheet(n)) n = name.slice(0, 28) + ' ' + i++;
  return n;
}
function cellValue(type: string, v: unknown) {
  if (v === undefined || v === null || v === '') return null;
  if (type === 'date') return new Date(String(v) + 'T00:00:00Z');
  if (typeof v === 'number') return v;
  return safeCell(String(v));
}

@Controller('projects')
export class ProjectsController {
  constructor(@Inject(ProjectsService) private readonly svc: ProjectsService) {}

  @Get()
  list(@CurrentActor() a: Actor) {
    return this.svc.list(a);
  }
  @Post()
  create(@CurrentActor() a: Actor, @Body() body: unknown, @ReqMeta() meta: AuditMeta) {
    return this.svc.create(a, body, meta);
  }
  @Put(':id')
  update(@CurrentActor() a: Actor, @Param('id') id: string, @Body() body: unknown, @ReqMeta() meta: AuditMeta) {
    return this.svc.update(a, id, body, meta);
  }
  @Delete(':id')
  remove(@CurrentActor() a: Actor, @Param('id') id: string, @Body() body: unknown, @ReqMeta() meta: AuditMeta) {
    return this.svc.softDelete(a, id, body, meta);
  }
  @Post(':id/advance')
  @HttpCode(200)
  advance(@CurrentActor() a: Actor, @Param('id') id: string, @Body() body: unknown, @ReqMeta() meta: AuditMeta) {
    return this.svc.advance(a, id, body, meta);
  }
  @Get(':id/bundle')
  bundle(@CurrentActor() a: Actor, @Param('id') id: string) {
    return this.svc.bundle(a, id);
  }
  @Get(':id/digest')
  digest(@CurrentActor() a: Actor, @Param('id') id: string) {
    return this.svc.digest(a, id);
  }
  @Post(':id/seed/departments')
  @HttpCode(200)
  seedDepartments(@CurrentActor() a: Actor, @Param('id') id: string, @ReqMeta() meta: AuditMeta) {
    return this.svc.seedDepartments(a, id, meta);
  }
  @Post(':id/seed/raci')
  @HttpCode(200)
  seedRaci(@CurrentActor() a: Actor, @Param('id') id: string, @ReqMeta() meta: AuditMeta) {
    return this.svc.seedRaci(a, id, meta);
  }
  @Post(':id/diagrams/:kind/template')
  @HttpCode(200)
  template(@CurrentActor() a: Actor, @Param('id') id: string, @Param('kind') kind: string, @ReqMeta() meta: AuditMeta) {
    return this.svc.diagram(a, id, kind, 'template', meta);
  }
  @Post(':id/diagrams/:kind/from-existing')
  @HttpCode(200)
  fromExisting(@CurrentActor() a: Actor, @Param('id') id: string, @Param('kind') kind: string, @ReqMeta() meta: AuditMeta) {
    return this.svc.diagram(a, id, kind, 'existing', meta);
  }
  @Patch(':id/diagram-nodes/:nodeId/position')
  move(@CurrentActor() a: Actor, @Param('id') id: string, @Param('nodeId') nodeId: string, @Body() body: unknown, @ReqMeta() meta: AuditMeta) {
    return this.svc.moveNode(a, id, nodeId, body, meta);
  }
  @Get(':id/members')
  members(@Param('id') id: string) {
    return this.svc.members(id);
  }
  @Post(':id/members')
  addMember(@CurrentActor() a: Actor, @Param('id') id: string, @Body() body: unknown, @ReqMeta() meta: AuditMeta) {
    return this.svc.addMember(a, id, body, meta);
  }
  @Delete(':id/members/:assignmentId')
  removeMember(@CurrentActor() a: Actor, @Param('id') id: string, @Param('assignmentId') aid: string, @ReqMeta() meta: AuditMeta) {
    return this.svc.removeMember(a, id, aid, meta);
  }
  @Get(':id/export.xlsx')
  async exportXlsx(@CurrentActor() a: Actor, @Param('id') id: string, @ReqMeta() meta: AuditMeta, @Res() res: Response) {
    await this.svc.exportWorkbook(a, id, meta, res);
  }
}

@Module({ controllers: [ProjectsController], providers: [ProjectsService], exports: [ProjectsService] })
export class ProjectsModule {}

export { AppError, conflict };
