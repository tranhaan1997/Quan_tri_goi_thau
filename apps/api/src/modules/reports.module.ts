/**
 * Tổng hợp (PLAN §7.6, §6.5): Tổng quan, P&L danh mục, nhật ký gói. Chỉ cộng dữ liệu của gói + phân hệ được Xem.
 * Port `dashboard`, `financePage`, `historyPage` của v8.
 */
import { Controller, Get, Inject, Module, Query } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { MODULE_KEYS, can, normalized, type ModuleKey } from '@goithau/shared';
import { CurrentActor } from '../common/core';
import { AccessService, type Actor } from '../common/access';
import { PrismaService } from '../common/prisma.service';
import { DomainService, delegateOf } from '../common/domain';
import { serverToday } from '../common/clock';
import { toV8 } from '../common/row-mapper';

@Controller()
export class ReportsController {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AccessService) private readonly access: AccessService,
    @Inject(DomainService) private readonly domain: DomainService,
  ) {}

  private async scoped(actor: Actor, scope?: string) {
    const ids = await this.access.visibleProjectIds(actor);
    return scope && scope !== 'all' ? ids.filter((id) => id === scope) : ids;
  }

  /** Dữ liệu Tổng quan: gói + digest đã lọc theo quyền (web tính KPI/cảnh báo bằng hàm shared trên digest). */
  @Get('dashboard')
  async dashboard(@CurrentActor() actor: Actor, @Query('scope') scope?: string) {
    const today = serverToday();
    const ids = await this.scoped(actor, scope);
    const rows = await this.prisma.bidPackage.findMany({ where: { id: { in: ids } }, orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }] });
    const all = await this.domain.digestsOf(rows, today);
    const digests = Object.fromEntries(rows.map((p) => [p.id, this.domain.filterDigest(actor, all[p.id]!)] as const));
    return { success: true, serverToday: today, projects: rows.map((p) => this.domain.filterProject(actor, toV8('project', p))), digests };
  }

  /** P&L: chỉ các gói được Xem `finance`; trả 4 sổ tài chính (dạng v8) để web tính bảng 12 cột bằng `financial`. */
  @Get('finance')
  async finance(@CurrentActor() actor: Actor, @Query('scope') scope?: string) {
    const ids = (await this.scoped(actor, scope)).filter((id) => can(actor, id, 'finance', 'view'));
    const projects = await this.prisma.bidPackage.findMany({ where: { id: { in: ids } }, orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }] });
    const rows = [];
    for (const type of ['changes', 'revenue', 'cost', 'invoice'])
      rows.push(...(await delegateOf(this.prisma, type).findMany({ where: { projectId: { in: ids } } as never, orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }] })).map((r) => toV8(type, r)));
    return { success: true, serverToday: serverToday(), projects: projects.map((p) => toV8('project', p)), rows };
  }

  /** Nhật ký gói: lọc gói + chỉ dòng thuộc phân hệ được Xem; tìm bỏ dấu; phân trang (mặc định 1.000 dòng mới nhất như v8). */
  @Get('audit')
  async audit(
    @CurrentActor() actor: Actor,
    @Query('projectId') projectId?: string,
    @Query('q') q?: string,
    @Query('page') pageRaw?: string,
    @Query('pageSize') sizeRaw?: string,
  ) {
    const page = Math.max(1, Number(pageRaw) || 1);
    const pageSize = Math.min(1000, Math.max(10, Number(sizeRaw) || 1000));
    let ids = (await this.access.visibleProjectIds(actor)).filter((id) => can(actor, id, 'history', 'view'));
    if (projectId) ids = ids.filter((id) => id === projectId);
    // (gói, phân hệ) được Xem → điều kiện lọc
    const visible: Prisma.AuditLogWhereInput[] = [];
    for (const id of ids) {
      const modules = MODULE_KEYS.filter((m) => can(actor, id, m as ModuleKey, 'view'));
      visible.push({ projectId: id, OR: [{ module: { in: modules } }, { module: null }] });
    }
    if (!visible.length) return { success: true, total: 0, page, pageSize, rows: [] };
    const where: Prisma.AuditLogWhereInput = { AND: [{ OR: visible }, ...(q ? [{ searchNorm: { contains: normalized(q) } }] : [])] };
    const [total, list] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({ where, orderBy: [{ at: 'desc' }, { id: 'desc' }], skip: (page - 1) * pageSize, take: pageSize, include: { user: { select: { fullName: true } } } }),
    ]);
    return {
      success: true,
      total,
      page,
      pageSize,
      rows: list.map((r) => ({
        id: String(r.id),
        at: r.at.toISOString(),
        projectId: r.projectId,
        projectCode: r.projectCode,
        module: r.module,
        action: r.action,
        detail: r.detail,
        userName: r.user?.fullName ?? null,
        recordId: r.recordId,
        before: r.before,
        after: r.after,
      })),
    };
  }
}

@Module({ controllers: [ReportsController] })
export class ReportsModule {}
