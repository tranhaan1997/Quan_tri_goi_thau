/**
 * Quản trị (PLAN §6.7): người dùng, vai trò & lưới quyền, gán vai trò, ma trận hiệu lực, nhật ký hệ thống, thùng rác, cài đặt.
 * Người dùng SSO (T23): tìm trên AMS (`Systems/Operators_Search` bằng token SSO của chính quản trị) rồi thêm, hoặc thêm theo
 * mã nhân viên (tự gắn AMS ở lần đăng nhập SSO đầu tiên); vai trò và quyền vẫn gán trong phần mềm như tài khoản thường.
 * Mọi route chỉ dành cho quản trị hệ thống (ROUTE_RULES kind 'admin').
 */
import { Body, Controller, Delete, Get, HttpCode, Inject, Module, Param, Post, Put, Query, Req } from '@nestjs/common';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import type { User } from '@prisma/client';
import { MODULE_KEYS, effectiveGrid, normalized, normalizePerm, type ModuleKey } from '@goithau/shared';
import { AuditService, CurrentActor, ReqMeta, SessionService, advisoryLock, type AuditMeta, type SessionRequest } from '../common/core';
import { AccessService, gridOf, type Actor } from '../common/access';
import { AmsError, AmsService, amsConfig, passwordLoginEnabled, tokenKey, type AmsOperator } from '../common/ams';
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
  /** Chỉ tài khoản SSO chưa gắn AMS (T23); tài khoản khác bỏ qua. */
  employeeCode: z.string().trim().max(50).optional(),
  version: z.number().int().optional(),
});
/** Thêm từ kết quả tìm AMS: máy chủ tìm lại theo `q` và lấy đúng dòng có OPER_ID = amsId (không tin dữ liệu client gửi). */
const SsoFromAmsBody = z.object({
  amsId: z.string().trim().min(1).max(100),
  q: z.string().trim().min(3, 'Nhập tối thiểu 3 ký tự để tìm.').max(100),
  isSystemAdmin: z.boolean().optional(),
  canCreateProject: z.boolean().optional(),
});
/** Thêm theo mã nhân viên: tài khoản chờ gắn AMS ở lần đăng nhập SSO đầu tiên khớp mã nhân viên. */
const SsoManualBody = z.object({
  employeeCode: z.string().trim().min(1, 'Vui lòng nhập mã nhân viên.').max(50),
  fullName: z.string().trim().min(1, 'Vui lòng nhập họ tên.').max(200),
  email: z.string().trim().max(320).optional(),
  isSystemAdmin: z.boolean().optional(),
  canCreateProject: z.boolean().optional(),
});
const SSO_NO_PASSWORD = 'Tài khoản đăng nhập bằng AMS (SSO) không có mật khẩu trong phần mềm. Đổi mật khẩu tại AMS.';
const LOGIN_ID_TAKEN = 'Email hoặc tên đăng nhập đã được dùng cho tài khoản khác.';
const EMPLOYEE_CODE_TAKEN = 'Mã nhân viên đã được dùng cho tài khoản khác.';
const AMS_TOKEN_MISSING_PASSWORD = 'Tìm trên AMS cần đăng nhập bằng tài khoản AMS (SSO). Có thể dùng "Thêm theo mã nhân viên".';
const AMS_TOKEN_MISSING_KEY = 'Máy chủ chưa cấu hình SSO_TOKEN_KEY nên không tìm được trên AMS. Có thể dùng "Thêm theo mã nhân viên".';
const AMS_SESSION_EXPIRED = 'Phiên AMS đã hết hạn. Bấm "Làm mới phiên AMS" để đăng nhập lại rồi tìm tiếp. Nếu vẫn lỗi, dùng "Thêm theo mã nhân viên".';
const AMS_UNAVAILABLE = 'Không kết nối được AMS. Vui lòng thử lại sau.';
const textOf = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
const PermCell = z.object({ view: z.boolean().optional(), edit: z.boolean().optional(), delete: z.boolean().optional(), advance: z.boolean().optional() });
const RoleBody = z.object({
  name: z.string().trim().min(1, 'Vui lòng nhập tên vai trò.').max(200),
  description: z.string().max(1000).optional().nullable(),
  grid: z.record(z.string(), PermCell),
  version: z.number().int().optional(),
});
const AssignBody = z.object({ userId: z.string().uuid(), projectId: z.string().uuid().nullable(), roleId: z.string().uuid() });
const SettingsBody = z.object({ creator_default_role_id: z.string().uuid().optional() });

const userView = (u: User) => ({
  id: u.id,
  email: u.email,
  fullName: u.fullName,
  status: u.status,
  isSystemAdmin: u.isSystemAdmin,
  canCreateProject: u.canCreateProject,
  mustChangePassword: u.mustChangePassword,
  lastLoginAt: u.lastLoginAt,
  version: u.version,
  /** T23: 'password' | 'sso'; tài khoản SSO đã gắn AMS (ssoBound) hay đang chờ gắn theo mã nhân viên. */
  authSource: u.authSource,
  employeeCode: u.employeeCode,
  department: u.department,
  ssoBound: !!u.ssoSubject,
  amsId: u.ssoSubject,
});

@Controller('admin')
export class AdminController {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AccessService) private readonly access: AccessService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(StorageService) private readonly storage: StorageService,
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(AmsService) private readonly ams: AmsService,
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
    // Mã nhân viên: chỉ tài khoản SSO và chỉ khi chưa gắn AMS (sửa mã gõ sai); không gửi → giữ nguyên
    const code = b.employeeCode;
    const codeChanged = cur.authSource === 'sso' && code !== undefined && code.toLowerCase() !== (cur.employeeCode ?? '').toLowerCase();
    if (codeChanged) {
      if (cur.ssoSubject) throw badRequest('Tài khoản đã gắn AMS — không sửa được mã nhân viên. Gỡ gắn AMS trước nếu cần sửa.');
      if (!code) throw badRequest('Vui lòng nhập mã nhân viên.');
      if (await this.employeeCodeOwner(code, id)) throw badRequest(EMPLOYEE_CODE_TAKEN);
    }
    const u = await this.prisma.user.update({
      where: { id },
      data: {
        email: b.email.trim(),
        fullName: b.fullName,
        isSystemAdmin: b.isSystemAdmin ?? cur.isSystemAdmin,
        canCreateProject: b.canCreateProject ?? cur.canCreateProject,
        ...(codeChanged ? { employeeCode: code } : {}),
        version: { increment: 1 },
        ...(flagsChanged ? { permVersion: { increment: 1 } } : {}),
      },
    });
    await this.audit.log(actor, { action: 'Sửa người dùng', detail: u.email + (flagsChanged ? ' · đổi cờ hệ thống' : '') + (codeChanged ? ` · mã NV ${code}` : '') }, meta);
    return { success: true, user: userView(u) };
  }

  @Post('users/:id/reset-password')
  @HttpCode(200)
  async resetPassword(@CurrentActor() actor: Actor, @Param('id') id: string, @Body() body: unknown, @ReqMeta() meta: AuditMeta) {
    const cur = await this.prisma.user.findUnique({ where: { id } });
    if (!cur) throw notFound();
    if (cur.authSource !== 'password') throw badRequest(SSO_NO_PASSWORD);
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

  /* ───────── Người dùng SSO (T23) ───────── */

  /** Tài khoản khác đang dùng mã nhân viên này (không phân biệt hoa thường) — trả id hoặc null. */
  private async employeeCodeOwner(code: string, exceptId?: string): Promise<string | null> {
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`SELECT id FROM users WHERE lower(employee_code) = lower(${code}) LIMIT 2`;
    return rows.find((r) => r.id !== exceptId)?.id ?? null;
  }

  private async loginIdUsed(v: string) {
    return (await this.prisma.$queryRaw<{ id: string }[]>`SELECT id FROM users WHERE lower(email) = ${v.toLowerCase()} LIMIT 1`).length > 0;
  }

  /** Token AMS của phiên hiện tại (chỉ phiên SSO của quản trị lưu token, mã hóa). */
  private async amsTokenFor(req: SessionRequest): Promise<string> {
    if (!this.ams.enabled()) throw new AppError('Chưa bật đăng nhập SSO qua AMS (thiếu SSO_CLIENT_ID).', 400, 'SSO_DISABLED');
    if (req.sessionAuthMethod !== 'sso') throw new AppError(AMS_TOKEN_MISSING_PASSWORD, 400, 'AMS_TOKEN_MISSING');
    if (!tokenKey()) throw new AppError(AMS_TOKEN_MISSING_KEY, 400, 'AMS_TOKEN_MISSING');
    const t = req.sessionHash ? await this.sessions.amsTokenOf(req.sessionHash) : null;
    // Không có token (vd. được cấp quyền quản trị sau khi đăng nhập) hoặc đã hết hạn → đăng nhập SSO lại là có token mới
    if (!t || (t.expiresAt && t.expiresAt.getTime() <= Date.now())) throw new AppError(AMS_SESSION_EXPIRED, 400, 'AMS_SESSION_EXPIRED');
    return t.token;
  }

  /** Tìm trên AMS; bỏ tài khoản AMS không còn hoạt động (STAT_ID khác ENABLE). */
  private async searchAms(req: SessionRequest, q: string): Promise<AmsOperator[]> {
    const token = await this.amsTokenFor(req);
    try {
      const rows = await this.ams.operatorsSearch(token, q);
      return rows.filter((r) => !textOf(r.STAT_ID) || textOf(r.STAT_ID).toUpperCase() === 'ENABLE');
    } catch (e) {
      if (!(e instanceof AmsError)) throw e;
      if (e.kind === 'SESSION_EXPIRED') throw new AppError(AMS_SESSION_EXPIRED, 400, 'AMS_SESSION_EXPIRED');
      if (e.kind === 'REJECTED') throw new AppError(`AMS từ chối yêu cầu tìm kiếm (${e.message}). Có thể dùng "Thêm theo mã nhân viên".`, 502, 'AMS_REJECTED');
      throw new AppError(AMS_UNAVAILABLE, 502, 'AMS_UNAVAILABLE');
    }
  }

  /** Kết quả tìm người dùng trên AMS (tối đa 50), kèm tài khoản đã có trong phần mềm (theo OPER_ID hoặc mã nhân viên). */
  @Get('sso/operators')
  async ssoOperators(@Query('q') qRaw: unknown, @Req() req: SessionRequest) {
    const q = typeof qRaw === 'string' ? qRaw.trim() : '';
    if (q.length < 3 || q.length > 100) throw badRequest('Nhập từ 3 đến 100 ký tự để tìm.');
    const rows = (await this.searchAms(req, q)).slice(0, 50);
    const ids = rows.map((r) => textOf(r.OPER_ID));
    const codes = rows.map((r) => textOf(r.EMPLOYEE_CODE).toLowerCase()).filter(Boolean);
    const existing = rows.length
      ? await this.prisma.$queryRaw<{ id: string; sso_subject: string | null; employee_code: string | null }[]>`
          SELECT id, sso_subject, employee_code FROM users WHERE sso_subject = ANY(${ids}) OR lower(employee_code) = ANY(${codes})`
      : [];
    return {
      success: true,
      operators: rows.map((r) => {
        const amsId = textOf(r.OPER_ID);
        const employeeCode = textOf(r.EMPLOYEE_CODE);
        const hit = existing.find((u) => u.sso_subject === amsId) ?? (employeeCode ? existing.find((u) => (u.employee_code ?? '').toLowerCase() === employeeCode.toLowerCase()) : undefined);
        return {
          amsId,
          employeeCode: employeeCode || null,
          fullName: textOf(r.OPER_NAME) || textOf(r.USERNAME) || `AMS ${amsId}`,
          username: textOf(r.USERNAME) || null,
          email: textOf(r.EMAIL) || null,
          department: textOf(r.DEPT_NAME) || null,
          position: textOf(r.POS_NAME) || null,
          existingUserId: hit?.id ?? null,
        };
      }),
    };
  }

  /** Thêm người dùng SSO: từ kết quả tìm AMS (`amsId` + `q`) hoặc theo mã nhân viên (`employeeCode` + `fullName`). */
  @Post('users/sso')
  async createSsoUser(@CurrentActor() actor: Actor, @Body() body: unknown, @Req() req: SessionRequest, @ReqMeta() meta: AuditMeta) {
    const fromAms = !!body && typeof body === 'object' && 'amsId' in body;
    let data: { ssoSubject: string | null; employeeCode: string | null; department: string | null; email: string; fullName: string; isSystemAdmin: boolean; canCreateProject: boolean };
    if (fromAms) {
      const b = SsoFromAmsBody.parse(body);
      const op = (await this.searchAms(req, b.q)).find((r) => textOf(r.OPER_ID) === b.amsId);
      if (!op) throw badRequest('Không tìm thấy nhân viên này trên AMS. Tìm lại rồi thử thêm.');
      const amsId = textOf(op.OPER_ID);
      const employeeCode = textOf(op.EMPLOYEE_CODE).slice(0, 50) || null;
      if (await this.prisma.user.findUnique({ where: { ssoSubject: amsId } })) throw badRequest('Nhân viên này đã có tài khoản trong phần mềm.');
      if (employeeCode && (await this.employeeCodeOwner(employeeCode))) throw badRequest(EMPLOYEE_CODE_TAKEN);
      // Tên đăng nhập (cột email, duy nhất): email AMS → USERNAME → mã NV — giá trị đầu tiên hợp lệ và chưa bị dùng
      const candidates = [op.EMAIL, op.USERNAME, op.EMPLOYEE_CODE].map(textOf).filter((v) => v && v.length <= 320 && isLoginId(v));
      let email: string | null = null;
      for (const c of candidates) if (!(await this.loginIdUsed(c))) { email = c; break; }
      if (!email) throw badRequest(candidates.length ? LOGIN_ID_TAKEN : 'Không tạo được tên đăng nhập từ dữ liệu AMS. Dùng "Thêm theo mã nhân viên" và nhập email.');
      data = {
        ssoSubject: amsId,
        employeeCode,
        department: textOf(op.DEPT_NAME).slice(0, 300) || null,
        email,
        fullName: (textOf(op.OPER_NAME) || textOf(op.USERNAME) || `AMS ${amsId}`).slice(0, 200),
        isSystemAdmin: !!b.isSystemAdmin,
        canCreateProject: !!b.canCreateProject,
      };
    } else {
      const b = SsoManualBody.parse(body);
      if (await this.employeeCodeOwner(b.employeeCode)) throw badRequest(EMPLOYEE_CODE_TAKEN);
      let email = b.email ?? '';
      if (email) {
        if (!isLoginId(email)) throw badRequest('Email hoặc tên đăng nhập không hợp lệ.');
      } else {
        if (!isLoginId(b.employeeCode)) throw badRequest('Vui lòng nhập email (mã nhân viên không dùng làm tên đăng nhập được).');
        email = b.employeeCode;
      }
      if (await this.loginIdUsed(email)) throw badRequest(LOGIN_ID_TAKEN);
      data = { ssoSubject: null, employeeCode: b.employeeCode, department: null, email, fullName: b.fullName, isSystemAdmin: !!b.isSystemAdmin, canCreateProject: !!b.canCreateProject };
    }
    const u = await this.prisma.user.create({ data: { id: randomUUID(), ...data, authSource: 'sso', passwordHash: null, mustChangePassword: false } });
    await this.audit.log(actor, { action: 'Tạo người dùng', detail: `${u.email} · SSO · Mã NV ${u.employeeCode ?? '—'}${u.ssoSubject ? ` · AMS ${u.ssoSubject}` : ' · chờ gắn AMS'}` }, meta);
    return { success: true, user: userView(u) };
  }

  /** Gỡ gắn AMS (sửa trường hợp gắn nhầm do gõ sai mã): tài khoản quay lại chờ gắn theo mã nhân viên; thu hồi mọi phiên. */
  @Post('users/:id/sso-unbind')
  @HttpCode(200)
  async ssoUnbind(@CurrentActor() actor: Actor, @Param('id') id: string, @ReqMeta() meta: AuditMeta) {
    const cur = await this.prisma.user.findUnique({ where: { id } });
    if (!cur) throw notFound();
    if (cur.authSource !== 'sso' || !cur.ssoSubject) throw badRequest('Tài khoản chưa gắn với AMS.');
    if (id === actor.userId) throw badRequest('Không tự gỡ gắn AMS của tài khoản mình.');
    if (!cur.employeeCode) throw badRequest('Tài khoản chưa có mã nhân viên — nhập mã nhân viên trước khi gỡ gắn AMS.');
    const u = await this.prisma.$transaction(async (tx) => {
      const u = await tx.user.update({ where: { id }, data: { ssoSubject: null, version: { increment: 1 } } });
      await tx.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
      await this.audit.log(actor, { action: 'Sửa người dùng', detail: `${u.email} · gỡ gắn AMS ${cur.ssoSubject}` }, meta, tx);
      return u;
    });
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
    const actions = ['Đăng nhập', 'Đăng nhập SSO bị từ chối', 'Gắn tài khoản AMS', 'Đổi mật khẩu', 'Đặt lại mật khẩu', 'Tạo người dùng', 'Sửa người dùng', 'Khóa người dùng', 'Mở khóa người dùng', 'Gán vai trò', 'Bỏ vai trò', 'Sửa vai trò', 'Xuất dữ liệu gói', 'Khôi phục gói thầu', 'Xóa vĩnh viễn gói thầu', 'Xóa gói thầu', 'Sửa cài đặt'];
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
        ssoEnabled: this.ams.enabled(),
        ssoClientId: amsConfig().clientId || null,
        ssoRedirectUri: amsConfig().redirectUri || null,
        amsApiUrl: amsConfig().apiUrl,
        ssoTokenKey: !!tokenKey(),
        passwordLoginEnabled: passwordLoginEnabled() || !this.ams.enabled(),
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
