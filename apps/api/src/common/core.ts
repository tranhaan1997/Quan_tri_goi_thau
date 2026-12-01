import { createHash, randomBytes } from 'node:crypto';
import {
  CallHandler,
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Inject,
  Injectable,
  NestInterceptor,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { normalized } from '@goithau/shared';
import { AccessService, type Actor } from './access';
import { AppError, unauthorized } from './errors';
import { PrismaService, type Tx } from './prisma.service';

export const SESSION_COOKIE = 'goithau_session';
export const CSRF_HEADER = 'x-goithau-csrf';
export const sha256 = (s: string | Buffer) => createHash('sha256').update(s).digest('hex');
export type RequestWithActor = Request & { actor: Actor };

/* ───────────────────────── Phiên đăng nhập ───────────────────────── */

@Injectable()
export class SessionService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AccessService) private readonly access: AccessService,
  ) {}

  /** Phiên hết hạn sau SESSION_MAX_AGE_HOURS giờ KHÔNG hoạt động (PLAN §7.11). 0 = không hết hạn. */
  static maxAgeMs() {
    const h = Number(process.env.SESSION_MAX_AGE_HOURS ?? 720);
    return Number.isFinite(h) && h > 0 ? h * 3600_000 : 0;
  }

  async create(userId: string, ip?: string, userAgent?: string): Promise<string> {
    const token = randomBytes(32).toString('hex');
    const max = SessionService.maxAgeMs();
    await this.prisma.session.create({
      data: { tokenHash: sha256(token), userId, ip, userAgent: userAgent?.slice(0, 300), expiresAt: max ? new Date(Date.now() + max) : null },
    });
    return token;
  }

  async revoke(token: string) {
    await this.prisma.session.updateMany({ where: { tokenHash: sha256(token), revokedAt: null }, data: { revokedAt: new Date() } });
  }

  async resolve(token: string | undefined): Promise<{ actor: Actor; tokenHash: string }> {
    if (!token) throw unauthorized();
    const s = await this.prisma.session.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
    if (!s || s.revokedAt) throw unauthorized();
    if (s.user.status !== 'Hoạt động') throw unauthorized('Tài khoản đang bị khóa. Vui lòng liên hệ quản trị viên.');
    const max = SessionService.maxAgeMs();
    if (max > 0 && Date.now() - s.lastSeenAt.getTime() > max) throw unauthorized();
    if (Date.now() - s.lastSeenAt.getTime() > 5 * 60_000)
      void this.prisma.session
        .update({ where: { tokenHash: s.tokenHash }, data: { lastSeenAt: new Date(), expiresAt: max ? new Date(Date.now() + max) : null } })
        .catch(() => undefined);
    return { actor: await this.access.actorFor(s.user), tokenHash: s.tokenHash };
  }
}

export const PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(PUBLIC_KEY, true);
/** Route vẫn cho phép khi tài khoản đang bị buộc đổi mật khẩu (me, đổi mật khẩu, đăng xuất). */
export const ALLOW_PENDING_KEY = 'allowPendingPassword';
export const AllowPendingPassword = () => SetMetadata(ALLOW_PENDING_KEY, true);

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(Reflector) private readonly reflector: Reflector,
  ) {}
  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<Request & { actor?: Actor; sessionHash?: string }>();
    // CSRF: mọi request ghi phải có header tùy chỉnh (trình duyệt không gửi chéo site khi không có CORS)
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.headers[CSRF_HEADER] !== '1')
      throw new AppError('Yêu cầu không hợp lệ (thiếu mã chống CSRF).', 403, 'CSRF');
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, [ctx.getHandler(), ctx.getClass()])) return true;
    const { actor, tokenHash } = await this.sessions.resolve(req.cookies?.[SESSION_COOKIE]);
    req.actor = actor;
    req.sessionHash = tokenHash;
    if (actor.mustChangePassword && !this.reflector.getAllAndOverride<boolean>(ALLOW_PENDING_KEY, [ctx.getHandler(), ctx.getClass()]))
      throw new AppError('Vui lòng đổi mật khẩu tạm trước khi sử dụng hệ thống.', 403, 'MUST_CHANGE_PASSWORD');
    return true;
  }
}

/** Mọi phản hồi của người đã đăng nhập có header x-perm-version (PLAN §6.8). */
@Injectable()
export class PermVersionInterceptor implements NestInterceptor {
  intercept(ctx: ExecutionContext, next: CallHandler) {
    const req = ctx.switchToHttp().getRequest<Request & { actor?: Actor }>();
    const res = ctx.switchToHttp().getResponse<Response>();
    if (req.actor) res.setHeader('x-perm-version', String(req.actor.permVersion));
    return next.handle();
  }
}

export const CurrentActor = createParamDecorator((_: unknown, ctx: ExecutionContext): Actor => {
  return ctx.switchToHttp().getRequest<{ actor: Actor }>().actor;
});

/** Thông tin request cho nhật ký. */
export const ReqMeta = createParamDecorator((_: unknown, ctx: ExecutionContext): AuditMeta => {
  const req = ctx.switchToHttp().getRequest<Request>();
  return { ip: req.ip, userAgent: String(req.headers['user-agent'] ?? '').slice(0, 300) };
});
export interface AuditMeta {
  ip?: string;
  userAgent?: string;
}

/* ───────────────────────── Nhật ký (audit) ───────────────────────── */

export interface AuditEntry {
  projectId?: string | null;
  projectCode?: string | null;
  module?: string | null;
  entityType?: string | null;
  recordId?: string | null;
  action: string;
  detail?: string;
  before?: unknown;
  after?: unknown;
}

@Injectable()
export class AuditService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  /** Ghi một dòng nhật ký trong cùng transaction; SAVEPOINT để lỗi ghi nhật ký không hủy nghiệp vụ (như ACTES). */
  async log(actor: Pick<Actor, 'userId'> | null, entry: AuditEntry, meta: AuditMeta = {}, tx?: Tx) {
    const detail = String(entry.detail ?? '').slice(0, 10000);
    const data = {
      at: new Date(),
      userId: actor?.userId ?? null,
      projectId: entry.projectId ?? null,
      projectCode: entry.projectCode ?? null,
      module: entry.module ?? null,
      entityType: entry.entityType ?? null,
      recordId: entry.recordId ?? null,
      action: entry.action,
      detail,
      before: (entry.before ?? undefined) as never,
      after: (entry.after ?? undefined) as never,
      ip: meta.ip ?? null,
      userAgent: meta.userAgent ?? null,
      searchNorm: normalized([entry.projectCode ?? '', entry.action, detail].join(' ')),
    };
    if (!tx) {
      await this.prisma.auditLog.create({ data }).catch(() => undefined);
      return;
    }
    const raw = tx as unknown as PrismaService;
    try {
      await raw.$executeRaw`SAVEPOINT audit_log`;
    } catch {
      await tx.auditLog.create({ data }).catch(() => undefined);
      return;
    }
    try {
      await tx.auditLog.create({ data });
      await raw.$executeRaw`RELEASE SAVEPOINT audit_log`;
    } catch {
      await raw.$executeRaw`ROLLBACK TO SAVEPOINT audit_log`.catch(() => undefined);
    }
  }
}

/** Khóa tư vấn theo tài nguyên trong transaction — gọi TRƯỚC mọi lần đọc (PLAN §7.4). */
export async function advisoryLock(tx: Tx, key: string) {
  await (tx as unknown as PrismaService).$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
}
