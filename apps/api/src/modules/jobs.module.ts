/**
 * Job định kỳ (PLAN §7.13): chỉ chạy khi WORKER_ENABLED=true (worker.ts, 1 bản); mỗi job qua JobRunner (khóa thuê
 * `job_locks` + ghi `job_runs`); giờ Asia/Ho_Chi_Minh.
 *  - session-cleanup 03:00: xóa phiên đã thu hồi/hết hạn > 7 ngày, idempotency key > 7 ngày;
 *  - digest-refresh 00:05: tính lại digest mọi gói (quá hạn/kế hoạch phụ thuộc ngày);
 *  - file-cleanup 03:30: xóa khỏi kho tệp các tệp đã xóa mềm > 30 ngày;
 *  - đợt 2 (MAIL_ENABLED=true): deadline-reminder — khung sẵn, chưa bật.
 */
import { Inject, Injectable, Logger, Module } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { hostname } from 'node:os';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../common/prisma.service';
import { DomainService } from '../common/domain';
import { StorageService } from '../common/storage';
import { serverToday } from '../common/clock';
import { SessionService } from '../common/core';

const TZ = 'Asia/Ho_Chi_Minh';
const enabled = () => process.env.WORKER_ENABLED === 'true';

@Injectable()
export class JobRunner {
  private readonly log = new Logger('Jobs');
  private readonly owner = `${hostname()}:${process.pid}:${randomUUID()}`;
  private readonly running = new Set<string>();
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async run<T>(job: string, fn: () => Promise<T>, leaseMs = 30 * 60_000): Promise<T | null> {
    if (this.running.has(job)) return null;
    this.running.add(job);
    try {
      const leaseSec = Math.max(1, Math.ceil(leaseMs / 1000));
      const got = await this.prisma.$queryRaw<{ job: string }[]>`
        INSERT INTO job_locks (job, owner, lease_until) VALUES (${job}, ${this.owner}, now() + ${leaseSec}::int * interval '1 second')
        ON CONFLICT (job) DO UPDATE SET owner = EXCLUDED.owner, lease_until = EXCLUDED.lease_until
        WHERE job_locks.lease_until < now()
        RETURNING job`;
      if (!got.length) return null;
      const run = await this.prisma.jobRun.create({ data: { job, status: 'running' } });
      try {
        const result = await fn();
        await this.prisma.jobRun.update({ where: { id: run.id }, data: { finishedAt: new Date(), status: 'ok', detail: JSON.stringify(result ?? {}).slice(0, 5000) } });
        return result;
      } catch (e) {
        const error = e instanceof Error ? e.message : String(e);
        this.log.error(`${job}: ${error}`);
        await this.prisma.jobRun.update({ where: { id: run.id }, data: { finishedAt: new Date(), status: 'error', detail: error.slice(0, 5000) } }).catch(() => undefined);
        return null;
      } finally {
        await this.prisma.$executeRaw`UPDATE job_locks SET lease_until = now() WHERE job = ${job} AND owner = ${this.owner}`.catch(() => undefined);
      }
    } finally {
      this.running.delete(job);
    }
  }
}

@Injectable()
export class JobsService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(JobRunner) private readonly runner: JobRunner,
    @Inject(DomainService) private readonly domain: DomainService,
    @Inject(StorageService) private readonly storage: StorageService,
  ) {}

  async sessionCleanup() {
    const cutoff = new Date(Date.now() - 7 * 86400_000);
    const max = SessionService.maxAgeMs();
    const stale = max ? new Date(Date.now() - max - 7 * 86400_000) : null;
    const s = await this.prisma.session.deleteMany({ where: { OR: [{ revokedAt: { lt: cutoff } }, ...(stale ? [{ lastSeenAt: { lt: stale } }] : [])] } });
    const k = await this.prisma.idempotencyKey.deleteMany({ where: { createdAt: { lt: cutoff } } });
    await this.prisma.authThrottle.deleteMany({ where: { windowStart: { lt: cutoff } } });
    return { sessions: s.count, idempotencyKeys: k.count };
  }

  async digestRefresh() {
    const today = serverToday();
    const projects = await this.prisma.bidPackage.findMany({ where: { deletedAt: null }, select: { id: true } });
    for (const p of projects) await this.domain.refreshDigest(p.id, today);
    return { projects: projects.length, today };
  }

  async fileCleanup() {
    const cutoff = new Date(Date.now() - 30 * 86400_000);
    const files = await this.prisma.fileRecord.findMany({ where: { status: 'Đã xóa', deletedAt: { lt: cutoff } }, select: { id: true, storageKey: true }, take: 1000 });
    for (const f of files) {
      await this.storage.remove(f.storageKey).catch(() => undefined);
      await this.prisma.fileRecord.delete({ where: { id: f.id } });
    }
    return { removed: files.length };
  }

  @Cron('0 3 * * *', { timeZone: TZ, name: 'session-cleanup' })
  cronSessions() {
    if (enabled()) return this.runner.run('session-cleanup', () => this.sessionCleanup());
  }
  @Cron('5 0 * * *', { timeZone: TZ, name: 'digest-refresh' })
  cronDigest() {
    if (enabled()) return this.runner.run('digest-refresh', () => this.digestRefresh());
  }
  @Cron('30 3 * * *', { timeZone: TZ, name: 'file-cleanup' })
  cronFiles() {
    if (enabled()) return this.runner.run('file-cleanup', () => this.fileCleanup());
  }
  /** Đợt 2: nhắc hạn / quá hạn / công nợ — chỉ ghi email_outbox; gửi khi MAIL_ENABLED=true (chưa bật). */
  @Cron('0 7 * * *', { timeZone: TZ, name: 'deadline-reminder' })
  cronReminder() {
    if (enabled() && process.env.MAIL_ENABLED === 'true') return this.runner.run('deadline-reminder', async () => ({ skipped: 'Đợt 2 — chưa triển khai gửi email' }));
  }
}

@Module({ providers: [JobRunner, JobsService], exports: [JobsService, JobRunner] })
export class JobsModule {}
