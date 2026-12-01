/** Đăng nhập email + mật khẩu, khóa tạm khi sai nhiều lần (dùng chung các bản api), đổi mật khẩu, phiên (PLAN §7.11). */
import { Body, Controller, Get, HttpCode, Inject, Module, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { AllowPendingPassword, AuditService, CurrentActor, Public, SESSION_COOKIE, SessionService, sha256, type RequestWithActor } from '../common/core';
import type { Actor } from '../common/access';
import { PrismaService } from '../common/prisma.service';
import { AppError, unauthorized } from '../common/errors';
import { hashPassword, passwordProblem, verifyPassword } from '../common/password';

const LoginBody = z.object({ email: z.string().max(320), password: z.string().max(200) });
const ChangeBody = z.object({ currentPassword: z.string().max(200), newPassword: z.string().max(200) });
const LOGIN_FAILED = 'Email hoặc mật khẩu không đúng.';
const LOCKED = 'Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau ít phút.';

export const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.COOKIE_SECURE === 'true',
  path: '/',
});

@Controller('auth')
export class AuthController {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  private limits() {
    return { max: Number(process.env.LOGIN_MAX_FAILURES ?? 5), lockMs: Number(process.env.LOGIN_LOCK_MINUTES ?? 15) * 60_000, windowMs: 15 * 60_000 };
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

  @Public()
  @Post('login')
  @HttpCode(200)
  async login(@Body() body: unknown, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const { email, password } = LoginBody.parse(body);
    const norm = email.trim().toLowerCase();
    const keys = ['u:' + norm, 'ip:' + (req.ip ?? '')];
    if (await this.throttled(keys)) throw new AppError(LOCKED, 429, 'RATE_LIMIT');
    const user = (await this.prisma.$queryRaw<{ id: string }[]>`SELECT id FROM users WHERE lower(email) = ${norm} LIMIT 1`)[0];
    const full = user ? await this.prisma.user.findUnique({ where: { id: user.id } }) : null;
    const ok = full && full.status === 'Hoạt động' && (await verifyPassword(full.passwordHash, password));
    if (!ok) {
      await this.fail(keys);
      throw unauthorized(LOGIN_FAILED);
    }
    await this.prisma.authThrottle.deleteMany({ where: { key: { in: keys } } });
    const token = await this.sessions.create(full.id, req.ip, String(req.headers['user-agent'] ?? ''));
    await this.prisma.user.update({ where: { id: full.id }, data: { lastLoginAt: new Date() } });
    await this.audit.log({ userId: full.id }, { action: 'Đăng nhập', detail: full.email }, { ip: req.ip, userAgent: String(req.headers['user-agent'] ?? '') });
    res.cookie(SESSION_COOKIE, token, cookieOptions());
    return { success: true, mustChangePassword: full.mustChangePassword };
  }

  @AllowPendingPassword()
  @Post('logout')
  @HttpCode(200)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = req.cookies?.[SESSION_COOKIE];
    if (token) await this.sessions.revoke(token);
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    return { success: true };
  }

  @AllowPendingPassword()
  @Get('me')
  me(@CurrentActor() actor: Actor) {
    return {
      success: true,
      user: { id: actor.userId, email: actor.email, fullName: actor.fullName, isSystemAdmin: actor.isSystemAdmin, canCreateProject: actor.canCreateProject, mustChangePassword: actor.mustChangePassword },
    };
  }

  /** Đổi mật khẩu: thu hồi mọi phiên khác (PLAN §7.11). */
  @AllowPendingPassword()
  @Post('change-password')
  @HttpCode(200)
  async changePassword(@CurrentActor() actor: Actor, @Body() body: unknown, @Req() req: RequestWithActor & { sessionHash?: string }) {
    const { currentPassword, newPassword } = ChangeBody.parse(body);
    const problem = passwordProblem(newPassword);
    if (problem) throw new AppError(problem);
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: actor.userId } });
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
  async logoutOthers(@CurrentActor() actor: Actor, @Req() req: Request & { sessionHash?: string }) {
    const r = await this.prisma.session.updateMany({ where: { userId: actor.userId, revokedAt: null, NOT: { tokenHash: req.sessionHash ?? '' } }, data: { revokedAt: new Date() } });
    return { success: true, revoked: r.count };
  }
}

export { sha256 };

@Module({ controllers: [AuthController] })
export class AuthModule {}
