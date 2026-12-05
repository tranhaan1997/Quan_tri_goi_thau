/** Tải dữ liệu đầu phiên (PLAN §7.6): bootstrap, versions, ghi lỗi phía trình duyệt. Thay `readLocal` của v8. */
import { Body, Controller, Get, HttpCode, Inject, Logger, Module, Post } from '@nestjs/common';
import type { BootstrapResponse, Digest } from '@goithau/shared';
import { CurrentActor } from '../common/core';
import { AccessService, type Actor } from '../common/access';
import { PrismaService } from '../common/prisma.service';
import { DomainService } from '../common/domain';
import { serverToday } from '../common/clock';
import { toV8 } from '../common/row-mapper';

@Controller()
export class BootstrapController {
  private readonly log = new Logger('ClientError');
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AccessService) private readonly access: AccessService,
    @Inject(DomainService) private readonly domain: DomainService,
  ) {}

  @Get('bootstrap')
  async bootstrap(@CurrentActor() actor: Actor): Promise<BootstrapResponse> {
    const today = serverToday();
    const ids = await this.access.visibleProjectIds(actor);
    const rows = await this.prisma.bidPackage.findMany({ where: { id: { in: ids } }, orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }] });
    const digests: Record<string, Digest> = {};
    const dataVersions: Record<string, number> = {};
    const all = await this.domain.digestsOf(rows, today);
    for (const p of rows) {
      digests[p.id] = this.domain.filterDigest(actor, all[p.id]!);
      dataVersions[p.id] = Number(p.dataVersion);
    }
    const users = await this.prisma.user.findMany({ select: { id: true, fullName: true }, orderBy: { fullName: 'asc' } });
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
      serverToday: today,
      permVersion: actor.permVersion,
      permissions: actor.permissions,
      users,
      projects: rows.map((p) => this.domain.filterProject(actor, toV8('project', p))),
      digests,
      dataVersions,
      appVersion: process.env.APP_VERSION ?? '0.1.0',
    };
  }

  /** `{serverToday, permVersion, projects:{id: dataVersion}}` — giao diện gọi khi quay lại cửa sổ và mỗi 60 giây. */
  @Get('versions')
  async versions(@CurrentActor() actor: Actor) {
    const ids = await this.access.visibleProjectIds(actor);
    const rows = await this.prisma.bidPackage.findMany({ where: { id: { in: ids } }, select: { id: true, dataVersion: true } });
    return { success: true, serverToday: serverToday(), permVersion: actor.permVersion, projects: Object.fromEntries(rows.map((p) => [p.id, Number(p.dataVersion)])) };
  }

  /** Ghi lỗi phía trình duyệt vào log ứng dụng (không lưu CSDL). */
  @Post('client-errors')
  @HttpCode(200)
  clientError(@CurrentActor() actor: Actor, @Body() body: unknown) {
    const b = (body ?? {}) as Record<string, unknown>;
    this.log.warn(JSON.stringify({ user: actor.userId, message: String(b.message ?? '').slice(0, 2000), stack: String(b.stack ?? '').slice(0, 4000), url: String(b.url ?? '').slice(0, 500) }));
    return { success: true };
  }
}

@Module({ controllers: [BootstrapController] })
export class BootstrapModule {}
