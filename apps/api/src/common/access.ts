import { Inject, Injectable } from '@nestjs/common';
import { can, canSeeProject, mergePerms, MODULE_KEYS, normalizePerm, type Action, type ActorPerms, type ModuleKey, type ModulePerm, type PermissionMap } from '@goithau/shared';
import { PrismaService, type Tx } from './prisma.service';
import { forbidden, notFound } from './errors';

/** Kiểu tài khoản / phương thức đăng nhập của phiên (T23). */
export type AuthSource = 'password' | 'sso';

export interface Actor extends ActorPerms {
  userId: string;
  email: string;
  fullName: string;
  authSource: AuthSource;
  employeeCode: string | null;
  mustChangePassword: boolean;
  permVersion: number;
}

type UserLike = {
  id: string;
  email: string;
  fullName: string;
  authSource: string;
  employeeCode: string | null;
  isSystemAdmin: boolean;
  canCreateProject: boolean;
  mustChangePassword: boolean;
  permVersion: number;
};

/** Lưới quyền của vai trò từ các dòng role_permissions. */
export function gridOf(rows: { module: string; canView: boolean; canEdit: boolean; canDelete: boolean; canAdvance: boolean }[]) {
  const grid: Partial<Record<ModuleKey, ModulePerm>> = {};
  for (const r of rows)
    if ((MODULE_KEYS as string[]).includes(r.module))
      grid[r.module as ModuleKey] = normalizePerm(r.module as ModuleKey, { view: r.canView, edit: r.canEdit, delete: r.canDelete, advance: r.canAdvance });
  return grid;
}

/**
 * Quyền hiệu lực theo request (PLAN §6.8): 1 truy vấn có chỉ mục (gán vai trò kèm quyền vai trò) → bảng quyền.
 * Không cache chung giữa các bản api.
 */
@Injectable()
export class AccessService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async permissionsFor(userId: string, db: Tx = this.prisma): Promise<PermissionMap> {
    const assignments = await db.userProjectRole.findMany({
      where: { userId, OR: [{ projectId: null }, { project: { deletedAt: null } }] },
      include: { role: { include: { permissions: true } } },
    });
    const map: PermissionMap = {};
    for (const a of assignments) {
      const key = a.projectId ?? '*';
      map[key] = mergePerms(map[key] ?? {}, gridOf(a.role.permissions));
    }
    return map;
  }

  async actorFor(user: UserLike): Promise<Actor> {
    return {
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      authSource: user.authSource === 'sso' ? 'sso' : 'password',
      employeeCode: user.employeeCode,
      isSystemAdmin: user.isSystemAdmin,
      canCreateProject: user.canCreateProject || user.isSystemAdmin,
      mustChangePassword: user.mustChangePassword,
      permVersion: user.permVersion,
      permissions: user.isSystemAdmin ? {} : await this.permissionsFor(user.id),
    };
  }

  can = can;

  /** Ném 403 nếu thiếu quyền; gói không được Xem → 404 (không lộ sự tồn tại của gói). */
  assert(actor: Actor, projectId: string | null, module: ModuleKey, action: Action) {
    if (projectId && !canSeeProject(actor, projectId)) throw notFound('Không tìm thấy gói thầu.');
    if (!can(actor, projectId, module, action)) throw forbidden();
  }

  assertAdmin(actor: Actor) {
    if (!actor.isSystemAdmin) throw forbidden('Chỉ quản trị hệ thống được thực hiện thao tác này.');
  }

  /** Các gói (chưa xóa) actor được Xem ít nhất một phân hệ. */
  async visibleProjectIds(actor: Actor): Promise<string[]> {
    const all = await this.prisma.bidPackage.findMany({ where: { deletedAt: null }, select: { id: true }, orderBy: [{ updatedAt: 'asc' }, { id: 'asc' }] });
    return all.map((p) => p.id).filter((id) => canSeeProject(actor, id));
  }

  /** Tăng perm_version để giao diện tải lại quyền (gán/bỏ vai trò, sửa vai trò). */
  async bumpPermVersion(userIds: string[], db: Tx = this.prisma) {
    if (userIds.length) await db.user.updateMany({ where: { id: { in: userIds } }, data: { permVersion: { increment: 1 } } });
  }
}
