/**
 * Phân quyền ma trận vai trò × phân hệ × gói (PLAN §6). Hàm thuần dùng chung API và web (`can()`).
 * Quyền hiệu lực = hợp các vai trò gán tại gói hoặc "Tất cả gói thầu" ('*'); quản trị hệ thống có mọi quyền.
 */
import { MODULE_ACTIONS, MODULE_KEYS, type ModuleKey } from './registry/overrides';

export type Action = 'view' | 'edit' | 'delete' | 'advance';
export const ACTIONS: Action[] = ['view', 'edit', 'delete', 'advance'];
export const ACTION_LABEL: Record<Action, string> = { view: 'Xem', edit: 'Sửa', delete: 'Xóa', advance: 'Chuyển giai đoạn' };

export type ModulePerm = { view: boolean; edit: boolean; delete: boolean; advance: boolean };
/** {projectId | '*': {module: perm}} */
export type PermissionMap = Record<string, Partial<Record<ModuleKey, ModulePerm>>>;

export interface ActorPerms {
  isSystemAdmin: boolean;
  canCreateProject: boolean;
  permissions: PermissionMap;
}

/** Chuẩn hóa một ô quyền: Xóa ⇒ Sửa ⇒ Xem; Chuyển giai đoạn ⇒ Xem và chỉ ở `gates`; bỏ thao tác không hợp lệ. */
export function normalizePerm(module: ModuleKey, p: Partial<ModulePerm>): ModulePerm {
  const allowed = new Set(MODULE_ACTIONS[module]);
  let del = !!p.delete && allowed.has('delete');
  let edit = (!!p.edit || del) && allowed.has('edit');
  if (!allowed.has('edit')) del = false;
  const advance = !!p.advance && allowed.has('advance');
  const view = !!p.view || edit || del || advance;
  if (!edit) del = false;
  return { view, edit, delete: del, advance };
}

export const emptyPerm = (): ModulePerm => ({ view: false, edit: false, delete: false, advance: false });

/** Hợp nhiều lưới quyền. */
export function mergePerms(...grids: Partial<Record<ModuleKey, ModulePerm>>[]): Partial<Record<ModuleKey, ModulePerm>> {
  const out: Partial<Record<ModuleKey, ModulePerm>> = {};
  for (const grid of grids)
    for (const m of MODULE_KEYS) {
      const p = grid[m];
      if (!p) continue;
      const cur = out[m] ?? emptyPerm();
      out[m] = { view: cur.view || p.view, edit: cur.edit || p.edit, delete: cur.delete || p.delete, advance: cur.advance || p.advance };
    }
  return out;
}

/** `can(actor, projectId, module, action)` — PLAN §6.3. `projectId` null = chỉ xét quyền "Tất cả gói". */
export function can(actor: ActorPerms | null | undefined, projectId: string | null | undefined, module: ModuleKey, action: Action): boolean {
  if (!actor) return false;
  if (actor.isSystemAdmin) return true;
  const all = actor.permissions['*']?.[module]?.[action];
  if (all) return true;
  if (!projectId) return false;
  return !!actor.permissions[projectId]?.[module]?.[action];
}

/** Có ít nhất một quyền Xem ở gói (điều kiện để gói hiện trong danh mục). */
export function canSeeProject(actor: ActorPerms | null | undefined, projectId: string): boolean {
  if (!actor) return false;
  if (actor.isSystemAdmin) return true;
  return MODULE_KEYS.some((m) => can(actor, projectId, m, 'view'));
}

/** Lưới quyền hiệu lực của actor tại một gói (dùng cho ma trận hiệu lực, chống leo thang). */
export function effectiveGrid(actor: ActorPerms, projectId: string): Record<ModuleKey, ModulePerm> {
  return Object.fromEntries(
    MODULE_KEYS.map((m) => [m, { view: can(actor, projectId, m, 'view'), edit: can(actor, projectId, m, 'edit'), delete: can(actor, projectId, m, 'delete'), advance: can(actor, projectId, m, 'advance') }]),
  ) as Record<ModuleKey, ModulePerm>;
}

/** Lưới `role` nằm trọn trong lưới `limit` (mọi phân hệ × thao tác) — PLAN §6.6. */
export function gridWithin(role: Partial<Record<ModuleKey, ModulePerm>>, limit: Record<ModuleKey, ModulePerm>): boolean {
  return MODULE_KEYS.every((m) => ACTIONS.every((a) => !role[m]?.[a] || limit[m][a]));
}

const P = (s: string): ModulePerm => ({ view: s.includes('V'), edit: s.includes('E'), delete: s.includes('D'), advance: s.includes('A') });
const BUSINESS: ModuleKey[] = ['docs', 'raci', 'organization', 'resources', 'tasks', 'coord', 'catalogs', 'quality', 'close'];

/** 5 vai trò mẫu (PLAN §6.9). */
export const ROLE_TEMPLATES: { name: string; description: string; grid: Partial<Record<ModuleKey, ModulePerm>> }[] = [
  {
    name: 'Quản lý gói',
    description: 'Toàn quyền nghiệp vụ trong gói được giao, gán thành viên trong phạm vi quyền của mình.',
    grid: { project: P('VED'), gates: P('VEA'), ...Object.fromEntries(BUSINESS.map((m) => [m, P('VED')])), finance: P('VED'), history: P('V'), members: P('VE') },
  },
  {
    name: 'Nhập liệu',
    description: 'Nhập và cập nhật dữ liệu nghiệp vụ; không xem P&L và trường giá trị.',
    grid: { project: P('V'), gates: P('VE'), ...Object.fromEntries(BUSINESS.map((m) => [m, P('VE')])), history: P('V') },
  },
  {
    name: 'Tài chính – Kế toán',
    description: 'Xem gói, quản lý P&L & công nợ.',
    grid: { project: P('V'), gates: P('V'), ...Object.fromEntries(BUSINESS.map((m) => [m, P('V')])), finance: P('VED'), history: P('V') },
  },
  {
    name: 'Ban lãnh đạo',
    description: 'Xem toàn bộ, thường gán "Tất cả gói thầu".',
    grid: { project: P('V'), gates: P('V'), ...Object.fromEntries(BUSINESS.map((m) => [m, P('V')])), finance: P('V'), history: P('V'), members: P('V') },
  },
  {
    name: 'Chỉ xem',
    description: 'Chỉ xem dữ liệu nghiệp vụ, không xem P&L.',
    grid: { project: P('V'), gates: P('V'), ...Object.fromEntries(BUSINESS.map((m) => [m, P('V')])), history: P('V') },
  },
];
