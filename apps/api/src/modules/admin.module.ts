/**
 * Quản trị (PLAN §6.7): người dùng, vai trò & lưới quyền, gán vai trò, ma trận hiệu lực, nhật ký hệ thống, thùng rác, cài đặt.
 * Mọi route chỉ dành cho quản trị hệ thống (ROUTE_RULES kind 'admin').
 */
import { Body, Controller, Delete, Get, HttpCode, Inject, Module, Param, Post, Put, Query } from '@nestjs/common';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { MODULE_KEYS, effectiveGrid, normalized, normalizePerm, type ModuleKey } from '@goithau/shared';
import { AuditService, CurrentActor, ReqMeta, advisoryLock, type AuditMeta } from '../common/core';
import { AccessService, gridOf, type Actor } from '../common/access';
import { PrismaService } from '../common/prisma.service';
import { AppError, badRequest, conflict, notFound } from '../common/errors';
import { hashPassword, passwordProblem, tempPassword } from '../common/password';
import { StorageService } from '../common/storage';
import { toV8 } from '../common/row-mapper';

/**
 * Tên đăng nhập (T17): email, hoặc tên ngắn 3–64 ký tự gồm chữ không dấu, số, `.` `_` `-` (vd. "admin"). Lưu chung cột
 * `users.email` (duy nhất không phân biệt hoa thường); đăng nhập so khớp `lower(email)` như cũ.
 */
const LOGIN_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{2,63}$/;
const isLoginId = (s: string) => LOGIN_NAME.test(s) || z.email().safeParse(s).success;
const UserBody = z.object({
  email: z.string().trim().max(320).refine(isLoginId, 'Email hoặc tên đăng nhập không hợp lệ.'),
  fullName: z.string().trim().min(1, 'Vui lòng nhập họ tên.').max(200),
  isSystemAdmin: z.boolean().optional(),
  canCreateProject: z.boolean().optional(),
  password: z.string().max(200).optional(),
  version: z.number().int().optional(),
});
const PermCell = z.object({ view: z.boolean().optional(), edit: z.boolean().optional(), delete: z.boolean().optional(), advance: z.boolean().optional() });
const RoleBody = z.object({
  name: z.string().trim().min(1, 'Vui lòng nhập tên vai trò.').max(200),
  description: z.string().max(1000).optional().nullable(),
  grid: z.record(z.string(), PermCell),
  version: z.number().int().optional(),
});
const AssignBody = z.object({ userId: z.string().uuid(), projectId: z.string().uuid().nullable(), roleId: z.string().uuid() });
const SettingsBody = z.object({ creator_default_role_id: z.string().uuid().optional() });

const userView = (u: { id: string; email: string; fullName: string; status: string; isSystemAdmin: boolean; canCreateProject: boolean; mustChangePassword: boolean; lastLoginAt: Date | null; version: number }) => ({
  id: u.id,
  email: u.email,
  fullName: u.fullName,
  status: u.status,
  isSystemAdmin: u.isSystemAdmin,
  canCreateProject: u.canCreateProject,
  mustChangePassword: u.mustChangePassword,
  lastLoginAt: u.lastLoginAt,
  version: u.version,
});

@Controller('admin')
export class AdminController {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AccessService) private readonly access: AccessService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(StorageService) private readonly storage: StorageService,
  ) {}

  /* ───────── Người dùng ───────── */
  @Get('users')
  async users() {
    const list = await this.prisma.user.findMany({ orderBy: { fullName: 'asc' } });
    return { success: true, users: list.map(userView) };
  }

  @Post('users')
  async createUser(@CurrentActor() actor: Actor, @Body() body: unknown, @ReqMeta() meta: AuditMeta) {
    const b = UserBody.parse(body);
    const exists = await this.prisma.$queryRaw<{ id: string }[]>`SELECT id FROM users WHERE lower(email) = ${b.email.toLowerCase()}`;
    if (exists.length) throw badRequest('Email hoặc tên đăng nhập đã được dùng cho tài khoản khác.');
    const temp = b.password || tempPassword();
    const problem = passwordProblem(temp);
    if (problem) throw badRequest(problem);
    const u = await this.prisma.user.create({
      data: { id: randomUUID(), email: b.email.trim(), fullName: b.fullName, passwordHash: await hashPassword(temp), isSystemAdmin: !!b.isSystemAdmin, canCreateProject: !!b.canCreateProject, mustChangePassword: true },
    });
    await this.audit.log(actor, { action: 'Tạo người dùng', detail: u.email }, meta);
    return { success: true, user: userView(u), tempPassword: temp };
  }

  @Put('users/:id')
  async updateUser(@CurrentActor() actor: Actor, @Param('id') id: string, @Body() body: unknown, @ReqMeta() meta: AuditMeta) {
    const b = UserBody.parse(body);
    const cur = await this.prisma.user.findUnique({ where: { id } });
    if (!cur) throw notFound();
    if (b.version !== undefined && b.version !== cur.version) throw conflict();
    if (id === actor.userId && cur.isSystemAdmin && b.isSystemAdmin === false) throw badRequest('Không tự bỏ quyền quản trị hệ thống của mình.');
    const flagsChanged = (b.isSystemAdmin ?? cur.isSystemAdmin) !== cur.isSystemAdmin || (b.canCreateProject ?? cur.canCreateProject) !== cur.canCreateProject;
    const u = await this.prisma.user.update({
      where: { id },
      data: {
        email: b.email.trim(),
        fullName: b.fullName,
        isSystemAdmin: b.isSystemAdmin ?? cur.isSystemAdmin,
        canCreateProject: b.canCreateProject ?? cur.canCreateProject,
        version: { increment: 1 },
        ...(flagsChanged ? { permVersion: { increment: 1 } } : {}),
      },
    });
    await this.audit.log(actor, { action: 'Sửa người dùng', detail: u.email + (flagsChanged ? ' · đổi cờ hệ thống' : '') }, meta);
    return { success: true, user: userView(u) };
  }

  @Post('users/:id/reset-password')
  @HttpCode(200)
  async resetPassword(@CurrentActor() actor: Actor, @Param('id') id: string, @Body() body: unknown, @ReqMeta() meta: AuditMeta) {
    const pw = (body as { password?: string })?.password || tempPassword();
    const problem = passwordProblem(pw);
    if (problem) throw badRequest(problem);
    const u = await this.prisma.user.update({ where: { id }, data: { passwordHash: await hashPassword(pw), mustChangePassword: true, version: { increment: 1 } } });
    await this.prisma.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    await this.audit.log(actor, { action: 'Đặt lại mật khẩu', detail: u.email }, meta);
    return { success: true, tempPassword: pw };
  }

  @Post('users/:id/lock')
  @HttpCode(200)
  async lock(@CurrentActor() actor: Actor, @Param('id') id: string, @ReqMeta() meta: AuditMeta) {
    if (id === actor.userId) throw badRequest('Không tự khóa tài khoản của mình.');
    const u = await this.prisma.user.update({ where: { id }, data: { status: 'Đã khóa', version: { increment: 1 } } });
    await this.prisma.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
    await this.audit.log(actor, { action: 'Khóa người dùng', detail: u.email }, meta);
    return { success: true, user: userView(u) };
  }

  @Post('users/:id/unlock')
  @HttpCode(200)
  async unlock(@CurrentActor() actor: Actor, @Param('id') id: string, @ReqMeta() meta: AuditMeta) {
    const u = await this.prisma.user.update({ where: { id }, data: { status: 'Hoạt động', version: { increment: 1 } } });
    await this.audit.log(actor, { action: 'Mở khóa người dùng', detail: u.email }, meta);
    return { success: true, user: userView(u) };
  }

  /* ───────── Vai trò & quyền ───────── */
  @Get('roles')
  async roles() {
    const list = await this.prisma.role.findMany({ include: { permissions: true, _count: { select: { assignments: true } } }, orderBy: { name: 'asc' } });
    return {
      success: true,
      roles: list.map((r) => ({ id: r.id, name: r.name, description: r.description, isBuiltin: r.isBuiltin, version: r.version, grid: gridOf(r.permissions), usage: r._count.assignments })),
    };
  }

  private gridRows(grid: Record<string, z.infer<typeof PermCell>>) {
    return MODULE_KEYS.map((m) => {
      const p = normalizePerm(m as ModuleKey, grid[m] ?? {});
      return { module: m, canView: p.view, canEdit: p.edit, canDelete: p.delete, canAdvance: p.advance };
    }).filter((r) => r.canView || r.canEdit || r.canDelete || r.canAdvance);
  }

  @Post('roles')
  async createRole(@CurrentActor() actor: Actor, @Body() body: unknown, @ReqMeta() meta: AuditMeta) {
    const b = RoleBody.parse(body);
    if (await this.prisma.role.findUnique({ where: { name: b.name } })) throw badRequest('Tên vai trò đã tồn tại.');
    const id = randomUUID();
    await this.prisma.role.create({ data: { id, name: b.name, description: b.description ?? null, permissions: { create: this.gridRows(b.grid) } } });
    await this.audit.log(actor, { action: 'Sửa vai trò', detail: 'Tạo vai trò ' + b.name }, meta);
    return { success: true, id };
  }

  @Put('roles/:id')
  async updateRole(@CurrentActor() actor: Actor, @Param('id') id: string, @Body() body: unknown, @ReqMeta() meta: AuditMeta) {
    const b = RoleBody.parse(body);
    const cur = await this.prisma.role.findUnique({ where: { id } });
    if (!cur) throw notFound();
    if (b.version !== undefined && b.version !== cur.version) throw conflict();
    const dup = await this.prisma.role.findUnique({ where: { name: b.name } });
    if (dup && dup.id !== id) throw badRequest('Tên vai trò đã tồn tại.');
    await this.prisma.$transaction(async (tx) => {
      await tx.role.update({ where: { id }, data: { name: b.name, description: b.description ?? null, version: { increment: 1 } } });
      await tx.rolePermission.deleteMany({ where: { roleId: id } });
      await tx.rolePermission.createMany({ data: this.gridRows(b.grid).map((r) => ({ ...r, roleId: id })) });
      const holders = await tx.userProjectRole.findMany({ where: { roleId: id }, select: { userId: true } });
      await this.access.bumpPermVersion([...new Set(holders.map((h) => h.userId))], tx);
      await this.audit.log(actor, { action: 'Sửa vai trò', detail: b.name }, meta, tx);
    });
    return { success: true };
  }

  @Delete('roles/:id')
  async deleteRole(@CurrentActor() actor: Actor, @Param('id') id: string, @ReqMeta() meta: AuditMeta) {
    const r = await this.prisma.role.findUnique({ where: { id }, include: { _count: { select: { assignments: true } } } });
    if (!r) throw notFound();
    if (r._count.assignments) throw badRequest('Vai trò đang được gán cho người dùng. Bỏ các phân công trước khi xóa.');
    const setting = await this.prisma.systemSetting.findUnique({ where: { key: 'creator_default_role_id' } });
    if (setting?.value === id) throw badRequest('Vai trò đang là vai trò mặc định của người tạo gói.');
    await this.prisma.role.delete({ where: { id } });
    await this.audit.log(actor, { action: 'Sửa vai trò', detail: 'Xóa vai trò ' + r.name }, meta);
    return { success: true };
  }

  /* ───────── Gán vai trò ───────── */
  @Get('assignments')
  async assignments(@Query('userId') userId?: string) {
    const list = await this.prisma.userProjectRole.findMany({
      where: userId ? { userId } : {},
      include: { user: { select: { fullName: true, email: true } }, role: { select: { name: true } }, project: { select: { code: true, title: true, deletedAt: true } } },
      orderBy: { grantedAt: 'asc' },
    });
    return {
      success: true,
      assignments: list.map((a) => ({
        id: a.id,
        userId: a.userId,
        user: a.user,
        roleId: a.roleId,
        role: a.role.name,
        projectId: a.projectId,
        project: a.projectId ? (a.project ? [a.project.code, a.project.title].filter(Boolean).join(' · ') : '') : 'Tất cả gói thầu',
        grantedAt: a.grantedAt,
      })),
    };
  }

  @Post('assignments')
  async assign(@CurrentActor() actor: Actor, @Body() body: unknown, @ReqMeta() meta: AuditMeta) {
    const b = AssignBody.parse(body);
    const [user, role] = await Promise.all([this.prisma.user.findUnique({ where: { id: b.userId } }), this.prisma.role.findUnique({ where: { id: b.roleId } })]);
    if (!user || !role) throw notFound();
    const dup = await this.prisma.userProjectRole.findFirst({ where: { userId: b.userId, projectId: b.projectId, roleId: b.roleId } });
    if (dup) throw badRequest('Người dùng đã có vai trò này ở phạm vi đã chọn.');
    const project = b.projectId ? await this.prisma.bidPackage.findUnique({ where: { id: b.projectId } }) : null;
    if (b.projectId && (!project || project.deletedAt)) throw notFound('Không tìm thấy gói thầu.');
    const id = randomUUID();
    await this.prisma.$transaction(async (tx) => {
      await tx.userProjectRole.create({ data: { id, userId: b.userId, projectId: b.projectId, roleId: b.roleId, grantedBy: actor.userId } });
      await this.access.bumpPermVersion([b.userId], tx);
      await this.audit.log(
        actor,
        { projectId: b.projectId, projectCode: project?.code ?? null, module: 'members', recordId: id, action: 'Gán vai trò', detail: user.fullName + ' · ' + role.name + ' · ' + (project ? project.title : 'Tất cả gói thầu') },
        meta,
        tx,
      );
    });
    return { success: true, id };
  }

  @Delete('assignments/:id')
  async unassign(@CurrentActor() actor: Actor, @Param('id') id: string, @ReqMeta() meta: AuditMeta) {
    const a = await this.prisma.userProjectRole.findUnique({ where: { id }, include: { user: true, role: true, project: true } });
    if (!a) throw notFound();
    await this.prisma.$transaction(async (tx) => {
      await tx.userProjectRole.delete({ where: { id } });
      await this.access.bumpPermVersion([a.userId], tx);
      await this.audit.log(
        actor,
        { projectId: a.projectId, projectCode: a.project?.code ?? null, module: 'members', recordId: id, action: 'Bỏ vai trò', detail: a.user.fullName + ' · ' + a.role.name + ' · ' + (a.project ? a.project.title : 'Tất cả gói thầu') },
        meta,
        tx,
      );
    });
    return { success: true };
  }

  /** Ma trận hiệu lực: bảng gói × phân hệ (chỉ đọc) để kiểm chứng trước khi bàn giao. */
  @Get('effective/:userId')
  async effective(@Param('userId') userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw notFound();
    const actor = await this.access.actorFor(user);
    const projects = await this.prisma.bidPackage.findMany({ where: { deletedAt: null }, select: { id: true, code: true, title: true }, orderBy: [{ updatedAt: 'asc' }] });
    return {
      success: true,
      user: userView(user),
      projects: projects.map((p) => ({ id: p.id, code: p.code, title: p.title, grid: effectiveGrid(actor, p.id) })),
    };
  }

  /** Nhật ký hệ thống: đăng nhập, mật khẩu, quyền, người dùng, xuất dữ liệu, thùng rác. */
  @Get('audit')
  async systemAudit(@Query('q') q?: string, @Query('page') pageRaw?: string) {
    const page = Math.max(1, Number(pageRaw) || 1);
    const pageSize = 200;
    const actions = ['Đăng nhập', 'Đổi mật khẩu', 'Đặt lại mật khẩu', 'Tạo người dùng', 'Sửa người dùng', 'Khóa người dùng', 'Mở khóa người dùng', 'Gán vai trò', 'Bỏ vai trò', 'Sửa vai trò', 'Xuất dữ liệu gói', 'Khôi phục gói thầu', 'Xóa vĩnh viễn gói thầu', 'Xóa gói thầu', 'Sửa cài đặt'];
    const where = { action: { in: actions }, ...(q ? { searchNorm: { contains: normalized(q) } } : {}) };
    const [total, list] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({ where, orderBy: [{ at: 'desc' }, { id: 'desc' }], skip: (page - 1) * pageSize, take: pageSize, include: { user: { select: { fullName: true } } } }),
    ]);
    return { success: true, total, page, pageSize, rows: list.map((r) => ({ id: String(r.id), at: r.at, action: r.action, detail: r.detail, userName: r.user?.fullName ?? null, ip: r.ip, projectCode: r.projectCode })) };
  }

  /* ───────── Thùng rác ───────── */
  @Get('trash')
  async trash() {
    const list = await this.prisma.bidPackage.findMany({ where: { deletedAt: { not: null } }, orderBy: { deletedAt: 'desc' }, include: { deletedByUser: { select: { fullName: true } } } });
    return { success: true, projects: list.map((p) => ({ ...toV8('project', p), deletedAt: p.deletedAt, deletedBy: p.deletedByUser?.fullName ?? null })) };
  }

  @Post('trash/:id/restore')
  @HttpCode(200)
  async restore(@CurrentActor() actor: Actor, @Param('id') id: string, @ReqMeta() meta: AuditMeta) {
    await this.prisma.$transaction(async (tx) => {
      await advisoryLock(tx, 'project-codes');
      const p = await tx.bidPackage.findUnique({ where: { id } });
      if (!p || !p.deletedAt) throw notFound();
      if (p.codeNorm && (await tx.bidPackage.findFirst({ where: { codeNorm: p.codeNorm, deletedAt: null, NOT: { id } } }))) throw badRequest('Mã gói thầu đã tồn tại.');
      await tx.bidPackage.update({ where: { id }, data: { deletedAt: null, deletedBy: null, dataVersion: { increment: 1 } } });
      await this.audit.log(actor, { projectId: id, projectCode: p.code, module: 'project', recordId: id, action: 'Khôi phục gói thầu', detail: p.title }, meta, tx);
    });
    return { success: true };
  }

  /** Xóa vĩnh viễn (cascade) + xóa tệp đính kèm khỏi kho. */
  @Delete('trash/:id')
  async purge(@CurrentActor() actor: Actor, @Param('id') id: string, @ReqMeta() meta: AuditMeta) {
    const p = await this.prisma.bidPackage.findUnique({ where: { id } });
    if (!p || !p.deletedAt) throw notFound();
    const files = await this.prisma.fileRecord.findMany({ where: { projectId: id }, select: { storageKey: true } });
    await this.prisma.$transaction(async (tx) => {
      await advisoryLock(tx, 'project:' + id);
      await tx.bidPackage.delete({ where: { id } });
      await this.audit.log(actor, { projectId: null, projectCode: p.code, module: 'project', recordId: id, action: 'Xóa vĩnh viễn gói thầu', detail: p.title }, meta, tx);
    }, { timeout: 60_000 });
    for (const f of files) await this.storage.remove(f.storageKey).catch(() => undefined);
    return { success: true };
  }

  /* ───────── Cài đặt ───────── */
  @Get('settings')
  async settings() {
    const rows = await this.prisma.systemSetting.findMany();
    return {
      success: true,
      settings: Object.fromEntries(rows.map((r) => [r.key, r.value])),
      env: {
        sessionMaxAgeHours: Number(process.env.SESSION_MAX_AGE_HOURS ?? 720),
        loginMaxFailures: Number(process.env.LOGIN_MAX_FAILURES ?? 5),
        loginLockMinutes: Number(process.env.LOGIN_LOCK_MINUTES ?? 15),
        uploadMaxMb: Number(process.env.UPLOAD_MAX_MB ?? 20),
        appToday: process.env.APP_TODAY || null,
        mailEnabled: process.env.MAIL_ENABLED === 'true',
      },
    };
  }

  @Put('settings')
  async saveSettings(@CurrentActor() actor: Actor, @Body() body: unknown, @ReqMeta() meta: AuditMeta) {
    const b = SettingsBody.parse(body);
    if (b.creator_default_role_id) {
      if (!(await this.prisma.role.findUnique({ where: { id: b.creator_default_role_id } }))) throw notFound('Không tìm thấy vai trò.');
      await this.prisma.systemSetting.upsert({
        where: { key: 'creator_default_role_id' },
        create: { key: 'creator_default_role_id', value: b.creator_default_role_id, updatedBy: actor.userId },
        update: { value: b.creator_default_role_id, updatedBy: actor.userId, updatedAt: new Date() },
      });
    }
    await this.audit.log(actor, { action: 'Sửa cài đặt', detail: JSON.stringify(b) }, meta);
    return { success: true };
  }
}

@Module({ controllers: [AdminController] })
export class AdminModule {}

export { AppError };
