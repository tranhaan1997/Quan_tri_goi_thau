/**
 * Đăng nhập (PLAN §7.11, T23):
 *  - mật khẩu: email/tên đăng nhập + mật khẩu, khóa tạm khi sai nhiều lần (dùng chung các bản api) — chỉ tài khoản kiểu
 *    'password'; tắt được bằng PASSWORD_LOGIN_ENABLED=false khi SSO đã bật;
 *  - SSO qua AMS (OAuth2 authorization code): /auth/sso/login → AMS → /auth/sso/callback. Phân quyền vẫn ở phần mềm này:
 *    chỉ người đã được quản trị thêm vào (tài khoản 'sso') VÀ có quyền mới vào được, còn lại → /?sso_error=no_access;
 *  - đổi mật khẩu, đăng xuất (phiên SSO → đăng xuất tiếp ở AMS), thu hồi phiên khác.
 */
import { Body, Controller, Get, HttpCode, Inject, Logger, Module, Post, Query, Req, Res } from '@nestjs/common';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import type { User } from '@prisma/client';
import { z } from 'zod';
import { AllowPendingPassword, AuditService, CurrentActor, Public, SESSION_COOKIE, SessionService, sha256, type AuditMeta, type SessionRequest } from '../common/core';
import { AccessService, type Actor } from '../common/access';
import { AmsError, AmsService, passwordLoginEnabled, tokenExpiry, type AmsUserInfo } from '../common/ams';
import { PrismaService } from '../common/prisma.service';
import { AppError, unauthorized } from '../common/errors';
import { hashPassword, passwordProblem, verifyPassword } from '../common/password';
import type { PermissionMap } from '@goithau/shared';

const LoginBody = z.object({ email: z.string().max(320), password: z.string().max(200) });
const ChangeBody = z.object({ currentPassword: z.string().max(200), newPassword: z.string().max(200) });
const LOGIN_FAILED = 'Email hoặc mật khẩu không đúng.';
const LOCKED = 'Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau ít phút.';
export const PASSWORD_LOGIN_DISABLED = 'Đăng nhập bằng mật khẩu đã tắt. Vui lòng đăng nhập bằng tài khoản AMS (SSO).';
export const SSO_NO_PASSWORD = 'Tài khoản đăng nhập bằng AMS (SSO) không có mật khẩu trong phần mềm. Đổi mật khẩu tại AMS.';

/** Mã lỗi SSO trả về giao diện qua `/?sso_error=` (callback là điều hướng toàn trang — không trả JSON). */
export type SsoError = 'failed' | 'no_access' | 'locked' | 'disabled';
export const SSO_COOKIE = 'goithau_sso';
const SSO_COOKIE_PATH = '/api/auth/sso';
const SSO_STATE_TTL_MS = 10 * 60_000;

export const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.COOKIE_SECURE === 'true',
  path: '/',
});
const ssoCookieOptions = () => ({ ...cookieOptions(), path: SSO_COOKIE_PATH });

/** Chỉ nhận đường dẫn nội bộ của giao diện (chống chuyển hướng mở): '/…', không '//', không '\', không ký tự điều khiển, không /api. */
export function safeReturnTo(v: unknown): string {
  if (typeof v !== 'string' || !v.startsWith('/') || v.length > 500) return '/';
  if (v.startsWith('//') || /[\\\u0000-\u001f\u007f]/.test(v) || /^\/api(\/|$|\?)/i.test(v)) return '/';
  return v;
}

/** Cookie trạng thái SSO: `{s: state, r: returnTo, t: thời điểm tạo}` (base64url) — hết hạn sau 10 phút. */
function readSsoCookie(raw: unknown): { s: string; r: string } | null {
  if (typeof raw !== 'string' || !raw || raw.length > 2000) return null;
  try {
    const v = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as { s?: unknown; r?: unknown; t?: unknown };
    if (typeof v.s !== 'string' || !v.s || typeof v.t !== 'number' || Date.now() - v.t > SSO_STATE_TTL_MS || v.t > Date.now() + 60_000) return null;
    return { s: v.s, r: safeReturnTo(v.r) };
  } catch {
    return null;
  }
}

const sameText = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** Có ít nhất một quyền Xem ở một gói hoặc "Tất cả gói" (vai trò không có quyền nào không tính). */
export const hasAnyView = (perms: PermissionMap) => Object.values(perms).some((grid) => Object.values(grid ?? {}).some((p) => !!p?.view));

const ua = (req: Request) => String(req.headers['user-agent'] ?? '').slice(0, 300);
const clean = (v: unknown) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');

@Controller('auth')
export class AuthController {
  private readonly log = new Logger('Auth');
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(AccessService) private readonly access: AccessService,
    @Inject(AmsService) private readonly ams: AmsService,
  ) {}

  private limits() {
    return { max: Number(process.env.LOGIN_MAX_FAILURES ?? 5), lockMs: Number(process.env.LOGIN_LOCK_MINUTES ?? 15) * 60_000, windowMs: 15 * 60_000 };
  }

  /** Tắt mật khẩu chỉ có hiệu lực khi SSO đã bật (tránh khóa mọi người ngoài hệ thống). */
  private passwordAllowed() {
    return passwordLoginEnabled() || !this.ams.enabled();
  }

  /** Đếm sai theo email và theo IP trong `auth_throttle` (dùng chung cho mọi bản api). */
  private async throttled(keys: string[]) {
    const rows = await this.prisma.authThrottle.findMany({ where: { key: { in: keys } } });
    return rows.some((r) => r.lockedUntil && r.lockedUntil.getTime() > Date.now());
  }
  private async fail(keys: string[]) {
    const { max, lockMs, windowMs } = this.limits();
    for (const key of keys) {
      const cur = await this.prisma.authThrottle.findUnique({ where: { key } });
      const fresh = !cur || Date.now() - cur.windowStart.getTime() > windowMs;
      const failures = fresh ? 1 : cur!.failures + 1;
      const data = { failures, windowStart: fresh ? new Date() : cur!.windowStart, lockedUntil: failures >= max ? new Date(Date.now() + lockMs) : cur?.lockedUntil ?? null };
      await this.prisma.authThrottle.upsert({ where: { key }, create: { key, ...data }, update: data });
    }
  }

  /** Cách đăng nhập đang bật — trang đăng nhập dựa vào đây để hiện nút SSO / biểu mẫu mật khẩu. */
  @Public()
  @Get('options')
  options() {
    return { success: true, sso: this.ams.enabled(), password: this.passwordAllowed() };
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(@Body() body: unknown, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    if (!this.passwordAllowed()) throw new AppError(PASSWORD_LOGIN_DISABLED, 403, 'PASSWORD_LOGIN_DISABLED');
    const { email, password } = LoginBody.parse(body);
    const norm = email.trim().toLowerCase();
    const keys = ['u:' + norm, 'ip:' + (req.ip ?? '')];
    if (await this.throttled(keys)) throw new AppError(LOCKED, 429, 'RATE_LIMIT');
    const user = (await this.prisma.$queryRaw<{ id: string }[]>`SELECT id FROM users WHERE lower(email) = ${norm} LIMIT 1`)[0];
    const full = user ? await this.prisma.user.findUnique({ where: { id: user.id } }) : null;
    // Tài khoản SSO không có mật khẩu → cùng thông báo chung, vẫn tính vào khóa tạm (không lộ kiểu tài khoản)
    const ok = full && full.status === 'Hoạt động' && full.authSource === 'password' && full.passwordHash && (await verifyPassword(full.passwordHash, password));
    if (!ok) {
      await this.fail(keys);
      throw unauthorized(LOGIN_FAILED);
    }
    await this.prisma.authThrottle.deleteMany({ where: { key: { in: keys } } });
    const token = await this.sessions.create(full.id, req.ip, ua(req));
    await this.prisma.user.update({ where: { id: full.id }, data: { lastLoginAt: new Date() } });
    await this.audit.log({ userId: full.id }, { action: 'Đăng nhập', detail: full.email }, { ip: req.ip, userAgent: ua(req) });
    res.cookie(SESSION_COOKIE, token, cookieOptions());
    return { success: true, mustChangePassword: full.mustChangePassword };
  }

  /* ───────────────────────── SSO qua AMS (T23) ───────────────────────── */

  /** Bắt đầu: tạo state (cookie httpOnly 10 phút) → chuyển sang `AMS Sso/Authorize`. */
  @Public()
  @Get('sso/login')
  ssoLogin(@Query('returnTo') returnTo: unknown, @Res() res: Response) {
    if (!this.ams.enabled()) return res.redirect(302, '/?sso_error=disabled');
    const state = randomBytes(32).toString('hex');
    const payload = Buffer.from(JSON.stringify({ s: state, r: safeReturnTo(returnTo), t: Date.now() })).toString('base64url');
    res.cookie(SSO_COOKIE, payload, { ...ssoCookieOptions(), maxAge: SSO_STATE_TTL_MS });
    return res.redirect(302, this.ams.authorizeUrl(state));
  }

  /** AMS trả về `?code&state`. Mọi lỗi → `/?sso_error=…` (bộ lọc lỗi chung trả JSON, không dùng được ở đây). */
  @Public()
  @Get('sso/callback')
  async ssoCallback(@Query() query: Record<string, unknown>, @Req() req: Request, @Res() res: Response) {
    const fail = (code: SsoError) => res.redirect(302, `/?sso_error=${code}`);
    const saved = readSsoCookie(req.cookies?.[SSO_COOKIE]);
    res.clearCookie(SSO_COOKIE, { path: SSO_COOKIE_PATH });
    try {
      if (!this.ams.enabled()) return fail('disabled');
      const state = typeof query.state === 'string' ? query.state : '';
      const code = typeof query.code === 'string' ? query.code : '';
      if (!saved || !state || !code || !sameText(saved.s, state)) {
        this.log.warn(`SSO callback bị từ chối: ${!saved ? 'thiếu/hết hạn cookie trạng thái' : !code ? 'thiếu code' : 'state không khớp'}`);
        return fail('failed');
      }
      const tokens = await this.ams.exchangeCode(code);
      const info = await this.ams.userInfo(tokens.access_token);
      const meta: AuditMeta = { ip: req.ip, userAgent: ua(req) };
      const found = await this.ssoAccount(info, meta);
      if (found.kind !== 'ok') return fail(found.kind);
      const user = found.user;
      // Thu hồi phiên cũ của trình duyệt này (đăng nhập lại / đổi người dùng)
      const old = req.cookies?.[SESSION_COOKIE];
      if (typeof old === 'string' && old) await this.sessions.revoke(old);
      // Token AMS chỉ lưu (mã hóa) cho quản trị hệ thống — dùng để tìm người dùng trên AMS khi thêm vào phần mềm
      const amsToken = user.isSystemAdmin ? { token: tokens.access_token, expiresAt: tokenExpiry(tokens.access_token, tokens.expires_in) } : null;
      const token = await this.sessions.create(user.id, req.ip, ua(req), { authMethod: 'sso', amsToken });
      const department = clean(info.departmentName).slice(0, 300) || null;
      await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date(), ...(department && department !== user.department ? { department } : {}) } });
      await this.audit.log({ userId: user.id }, { action: 'Đăng nhập', detail: `${user.email} · SSO` }, meta);
      res.cookie(SESSION_COOKIE, token, cookieOptions());
      return res.redirect(302, saved.r);
    } catch (e) {
      this.log.warn(`SSO callback thất bại: ${e instanceof AmsError ? `${e.kind} ${e.message}` : e instanceof Error ? e.message : String(e)}`);
      return fail('failed');
    }
  }

  /**
   * Tìm tài khoản của người vừa đăng nhập AMS (quy tắc T23): theo OPER_ID đã gắn; nếu chưa có thì gắn tài khoản SSO đang
   * chờ có cùng mã nhân viên. KHÔNG khớp theo email, KHÔNG gắn vào tài khoản mật khẩu. Chỉ cho vào khi tài khoản đang
   * hoạt động VÀ có quyền (quản trị hệ thống / được tạo gói / ít nhất một quyền Xem).
   */
  private async ssoAccount(info: AmsUserInfo & { amsId: string }, meta: AuditMeta): Promise<{ kind: 'ok'; user: User } | { kind: 'no_access' | 'locked' }> {
    const subject = info.amsId;
    const employeeCode = clean(info.employeeCode);
    const who = `${clean(info.name) || 'Không rõ tên'} · Mã NV ${employeeCode || '—'} · AMS ${subject}`;
    let user = await this.prisma.user.findUnique({ where: { ssoSubject: subject } });
    if (!user && employeeCode) {
      const pending = (
        await this.prisma.$queryRaw<{ id: string }[]>`
          SELECT id FROM users WHERE auth_source = 'sso' AND sso_subject IS NULL AND lower(employee_code) = lower(${employeeCode}) LIMIT 1`
      )[0];
      if (pending) {
        // gắn kèm phòng ban theo AMS (kể cả khi lần này bị từ chối vì chưa có quyền — quản trị thấy ngay người đã gắn thuộc phòng nào)
        const department = clean(info.departmentName).slice(0, 300) || null;
        const bound = await this.prisma.user.updateMany({
          where: { id: pending.id, ssoSubject: null },
          data: { ssoSubject: subject, ...(department ? { department } : {}), version: { increment: 1 } },
        });
        user = await this.prisma.user.findUnique({ where: { ssoSubject: subject } });
        if (bound.count && user) await this.audit.log({ userId: user.id }, { action: 'Gắn tài khoản AMS', detail: `${user.email} · ${who}` }, meta);
      }
    }
    if (!user) {
      await this.audit.log(null, { action: 'Đăng nhập SSO bị từ chối', detail: `${who} · Chưa được thêm vào phần mềm` }, meta);
      return { kind: 'no_access' };
    }
    if (user.status !== 'Hoạt động') {
      await this.audit.log({ userId: user.id }, { action: 'Đăng nhập SSO bị từ chối', detail: `${user.email} · ${who} · Tài khoản đang bị khóa` }, meta);
      return { kind: 'locked' };
    }
    if (!user.isSystemAdmin && !user.canCreateProject && !hasAnyView(await this.access.permissionsFor(user.id))) {
      await this.audit.log({ userId: user.id }, { action: 'Đăng nhập SSO bị từ chối', detail: `${user.email} · ${who} · Chưa được phân quyền` }, meta);
      return { kind: 'no_access' };
    }
    return { kind: 'ok', user };
  }

  /**
   * Đăng xuất khỏi AMS (điều hướng toàn trang): thu hồi phiên của phần mềm nếu còn, rồi chuyển sang `AMS Sso/Logout?client_id`
   * — AMS xóa phiên của nó và tự chuyển về địa chỉ đăng xuất đã đăng ký cho client (không nhận redirect_uri).
   */
  @Public()
  @Get('sso/logout')
  async ssoLogout(@Req() req: Request, @Res() res: Response) {
    const token = req.cookies?.[SESSION_COOKIE];
    if (typeof token === 'string' && token) {
      await this.sessions.revoke(token).catch(() => undefined);
      res.clearCookie(SESSION_COOKIE, { path: '/' });
    }
    return res.redirect(302, this.ams.logoutUrl() ?? '/');
  }

  /* ───────────────────────── Phiên ───────────────────────── */

  /** Phiên SSO trả thêm `ssoLogoutUrl` — giao diện điều hướng tới đó để đăng xuất luôn khỏi AMS. */
  @AllowPendingPassword()
  @Post('logout')
  @HttpCode(200)
  async logout(@Req() req: SessionRequest, @Res({ passthrough: true }) res: Response) {
    const token = req.cookies?.[SESSION_COOKIE];
    if (token) await this.sessions.revoke(token);
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    return req.sessionAuthMethod === 'sso' && this.ams.logoutUrl() ? { success: true, ssoLogoutUrl: '/api/auth/sso/logout' } : { success: true };
  }

  @AllowPendingPassword()
  @Get('me')
  me(@CurrentActor() actor: Actor) {
    return {
      success: true,
      user: {
        id: actor.userId,
        email: actor.email,
        fullName: actor.fullName,
        authSource: actor.authSource,
        employeeCode: actor.employeeCode,
        isSystemAdmin: actor.isSystemAdmin,
        canCreateProject: actor.canCreateProject,
        mustChangePassword: actor.mustChangePassword,
      },
    };
  }

  /** Đổi mật khẩu: thu hồi mọi phiên khác (PLAN §7.11). Tài khoản SSO không có mật khẩu trong phần mềm. */
  @AllowPendingPassword()
  @Post('change-password')
  @HttpCode(200)
  async changePassword(@CurrentActor() actor: Actor, @Body() body: unknown, @Req() req: SessionRequest) {
    const { currentPassword, newPassword } = ChangeBody.parse(body);
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: actor.userId } });
    if (user.authSource !== 'password' || !user.passwordHash) throw new AppError(SSO_NO_PASSWORD);
    const problem = passwordProblem(newPassword);
    if (problem) throw new AppError(problem);
    if (!(await verifyPassword(user.passwordHash, currentPassword))) throw new AppError('Mật khẩu hiện tại không đúng.');
    if (currentPassword === newPassword) throw new AppError('Mật khẩu mới phải khác mật khẩu hiện tại.');
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(newPassword), mustChangePassword: false, version: { increment: 1 } } });
      await tx.session.updateMany({ where: { userId: user.id, revokedAt: null, NOT: { tokenHash: req.sessionHash ?? '' } }, data: { revokedAt: new Date() } });
      await this.audit.log(actor, { action: 'Đổi mật khẩu', detail: user.email }, { ip: req.ip }, tx);
    });
    return { success: true };
  }

  @Post('logout-others')
  @HttpCode(200)
  async logoutOthers(@CurrentActor() actor: Actor, @Req() req: SessionRequest) {
    const r = await this.prisma.session.updateMany({ where: { userId: actor.userId, revokedAt: null, NOT: { tokenHash: req.sessionHash ?? '' } }, data: { revokedAt: new Date() } });
    return { success: true, revoked: r.count };
  }
}

export { sha256 };

@Module({ controllers: [AuthController] })
export class AuthModule {}
