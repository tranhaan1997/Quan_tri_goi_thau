/**
 * Bảng quyền theo route — MỘT nơi duy nhất (PLAN §6.8). Guard đọc bảng này cho mọi request; route chưa khai báo → 500
 * (buộc khai báo). Test ma trận quyền sinh từ bảng này (test/permissions.test.ts).
 *  - module + action + scope 'project': kiểm `can(actor, :projectId|:id, module, action)` (gói không được Xem → 404);
 *  - module 'fromType': phân hệ suy từ REGISTER_MODULE[:type];
 *  - scope 'any': có quyền đó ở ít nhất một gói hoặc "Tất cả gói" (dữ liệu tổng hợp lọc tiếp ở dịch vụ);
 *  - 'service': dịch vụ tự kiểm bằng cùng `can()` (phân hệ phụ thuộc bản ghi — tệp đính kèm).
 */
import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { MODULE_KEYS, REGISTER_MODULE, can, canSeeProject, type Action, type ModuleKey } from '@goithau/shared';
import type { Actor } from './access';
import { AppError, forbidden, notFound } from './errors';
import { PUBLIC_KEY } from './core';

export type RouteRule =
  | { kind: 'public' }
  | { kind: 'auth' }
  | { kind: 'admin' }
  | { kind: 'createProject' }
  | { kind: 'service' }
  | { kind: 'module'; module: ModuleKey | 'fromType'; action: Action; scope: 'project' | 'any' };

const m = (module: ModuleKey | 'fromType', action: Action, scope: 'project' | 'any' = 'project'): RouteRule => ({ kind: 'module', module, action, scope });

export const ROUTE_RULES: Record<string, RouteRule> = {
  'GET /api/health': { kind: 'public' },
  'POST /api/auth/login': { kind: 'public' },
  // Đăng nhập SSO qua AMS (T23): bắt đầu → AMS → callback; đăng xuất chuyển sang AMS. Lỗi callback → redirect /?sso_error=…
  'GET /api/auth/options': { kind: 'public' },
  'GET /api/auth/sso/login': { kind: 'public' },
  'GET /api/auth/sso/callback': { kind: 'public' },
  'GET /api/auth/sso/logout': { kind: 'public' },
  'POST /api/auth/logout': { kind: 'auth' },
  'GET /api/auth/me': { kind: 'auth' },
  'POST /api/auth/change-password': { kind: 'auth' },
  'POST /api/auth/logout-others': { kind: 'auth' },
  'GET /api/bootstrap': { kind: 'auth' },
  'GET /api/versions': { kind: 'auth' },
  'POST /api/client-errors': { kind: 'auth' },

  'GET /api/projects': { kind: 'auth' },
  'POST /api/projects': { kind: 'createProject' },
  'PUT /api/projects/:id': m('project', 'edit'),
  'DELETE /api/projects/:id': m('project', 'delete'),
  'POST /api/projects/:id/advance': m('gates', 'advance'),
  'GET /api/projects/:id/bundle': m('project', 'view'),
  'GET /api/projects/:id/digest': m('project', 'view'),
  'POST /api/projects/:id/seed/departments': m('organization', 'edit'),
  'POST /api/projects/:id/seed/raci': m('raci', 'edit'),
  'POST /api/projects/:id/diagrams/:kind/template': m('organization', 'edit'),
  'POST /api/projects/:id/diagrams/:kind/from-existing': m('organization', 'edit'),
  'PATCH /api/projects/:id/diagram-nodes/:nodeId/position': m('organization', 'edit'),
  'GET /api/projects/:id/members': m('members', 'view'),
  'POST /api/projects/:id/members': m('members', 'edit'),
  'DELETE /api/projects/:id/members/:assignmentId': m('members', 'edit'),
  'GET /api/projects/:id/export.xlsx': m('project', 'view'),
  'POST /api/projects/:id/records/:type': m('fromType', 'edit'),
  'PUT /api/projects/:id/records/:type/:recordId': m('fromType', 'edit'),
  'DELETE /api/projects/:id/records/:type/:recordId': m('fromType', 'delete'),
  'POST /api/projects/:id/import/:type': m('catalogs', 'edit'),

  'GET /api/registers/:type': m('fromType', 'view', 'any'),
  'GET /api/dashboard': { kind: 'auth' },
  'GET /api/finance': m('finance', 'view', 'any'),
  'GET /api/audit': m('history', 'view', 'any'),

  'POST /api/files': { kind: 'service' },
  'GET /api/files': { kind: 'service' },
  'GET /api/files/:id/download': { kind: 'service' },
  'GET /api/files/:id/preview': { kind: 'service' },
  'DELETE /api/files/:id': { kind: 'service' },

  'GET /api/admin/users': { kind: 'admin' },
  'POST /api/admin/users': { kind: 'admin' },
  'PUT /api/admin/users/:id': { kind: 'admin' },
  'POST /api/admin/users/:id/reset-password': { kind: 'admin' },
  'POST /api/admin/users/:id/lock': { kind: 'admin' },
  'POST /api/admin/users/:id/unlock': { kind: 'admin' },
  'GET /api/admin/sso/operators': { kind: 'admin' },
  'POST /api/admin/users/sso': { kind: 'admin' },
  'POST /api/admin/users/:id/sso-unbind': { kind: 'admin' },
  'GET /api/admin/roles': { kind: 'admin' },
  'POST /api/admin/roles': { kind: 'admin' },
  'PUT /api/admin/roles/:id': { kind: 'admin' },
  'DELETE /api/admin/roles/:id': { kind: 'admin' },
  'GET /api/admin/assignments': { kind: 'admin' },
  'POST /api/admin/assignments': { kind: 'admin' },
  'DELETE /api/admin/assignments/:id': { kind: 'admin' },
  'GET /api/admin/effective/:userId': { kind: 'admin' },
  'GET /api/admin/audit': { kind: 'admin' },
  'GET /api/admin/trash': { kind: 'admin' },
  'POST /api/admin/trash/:id/restore': { kind: 'admin' },
  'DELETE /api/admin/trash/:id': { kind: 'admin' },
  'GET /api/admin/settings': { kind: 'admin' },
  'PUT /api/admin/settings': { kind: 'admin' },
};

/** Phân hệ của route (giải `fromType`). */
export function ruleModule(rule: RouteRule, params: Record<string, string>): ModuleKey | null {
  if (rule.kind !== 'module') return null;
  if (rule.module !== 'fromType') return rule.module;
  const module = REGISTER_MODULE[params.type ?? ''];
  return module && module !== 'project' ? module : null;
}

/** Quyết định cho một route (thuần — dùng cho guard và test ma trận quyền). */
export function decide(rule: RouteRule, actor: Actor | null, params: Record<string, string>): 'ok' | 401 | 403 | 404 {
  if (rule.kind === 'public') return 'ok';
  if (!actor) return 401;
  if (rule.kind === 'auth' || rule.kind === 'service') return 'ok';
  if (rule.kind === 'admin') return actor.isSystemAdmin ? 'ok' : 403;
  if (rule.kind === 'createProject') return actor.isSystemAdmin || actor.canCreateProject ? 'ok' : 403;
  const module = ruleModule(rule, params);
  if (!module) return 404;
  if (rule.scope === 'project') {
    const projectId = params.id ?? params.projectId;
    if (!canSeeProject(actor, projectId!)) return 404;
    return can(actor, projectId, module, rule.action) ? 'ok' : 403;
  }
  if (actor.isSystemAdmin || can(actor, null, module, rule.action)) return 'ok';
  const anyProject = Object.keys(actor.permissions).some((pid) => pid !== '*' && can(actor, pid, module, rule.action));
  return anyProject ? 'ok' : 403;
}

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}
  canActivate(ctx: ExecutionContext): boolean {
    const req = ctx.switchToHttp().getRequest<Request & { actor?: Actor }>();
    const key = `${req.method} ${req.route?.path ?? req.path}`;
    const rule = ROUTE_RULES[key];
    if (!rule) throw new AppError(`Route chưa khai báo quyền: ${key}`, 500, 'ROUTE_RULE_MISSING');
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, [ctx.getHandler(), ctx.getClass()]) && rule.kind !== 'public')
      throw new AppError(`Route công khai không khớp ROUTE_RULES: ${key}`, 500);
    const result = decide(rule, req.actor ?? null, req.params as Record<string, string>);
    if (result === 'ok') return true;
    const t = String((req.params as Record<string, string>).type ?? '');
    if (result === 404) throw notFound(t && !REGISTER_MODULE[t] ? 'Loại bản ghi không hợp lệ.' : 'Không tìm thấy gói thầu.');
    throw forbidden();
  }
}

export const ALL_MODULES = MODULE_KEYS;
