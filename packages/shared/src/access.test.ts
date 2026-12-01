import { describe, expect, it } from 'vitest';
import { can, canSeeProject, effectiveGrid, gridWithin, mergePerms, normalizePerm, ROLE_TEMPLATES, type ActorPerms } from './access';

const role = (name: string) => ROLE_TEMPLATES.find((r) => r.name === name)!.grid;

describe('can() và chuẩn hóa quyền (PLAN §6)', () => {
  it('Xóa ⇒ Sửa ⇒ Xem; Chuyển giai đoạn chỉ ở gates; history chỉ Xem', () => {
    expect(normalizePerm('docs', { delete: true })).toEqual({ view: true, edit: true, delete: true, advance: false });
    expect(normalizePerm('docs', { advance: true })).toEqual({ view: false, edit: false, delete: false, advance: false });
    expect(normalizePerm('gates', { advance: true })).toEqual({ view: true, edit: false, delete: false, advance: true });
    expect(normalizePerm('gates', { delete: true })).toEqual({ view: false, edit: false, delete: false, advance: false });
    expect(normalizePerm('history', { edit: true, delete: true })).toEqual({ view: false, edit: false, delete: false, advance: false });
    expect(normalizePerm('members', { delete: true, edit: true })).toEqual({ view: true, edit: true, delete: false, advance: false });
  });
  it('quyền = hợp vai trò tại gói và "Tất cả gói"; quản trị có mọi quyền', () => {
    const actor: ActorPerms = { isSystemAdmin: false, canCreateProject: false, permissions: { p1: role('Nhập liệu'), '*': { finance: normalizePerm('finance', { view: true }) } } };
    expect(can(actor, 'p1', 'docs', 'edit')).toBe(true);
    expect(can(actor, 'p1', 'docs', 'delete')).toBe(false);
    expect(can(actor, 'p2', 'docs', 'view')).toBe(false);
    expect(can(actor, 'p2', 'finance', 'view')).toBe(true);
    expect(canSeeProject(actor, 'p2')).toBe(true);
    expect(canSeeProject({ ...actor, permissions: { p1: role('Nhập liệu') } }, 'p2')).toBe(false);
    expect(can({ isSystemAdmin: true, canCreateProject: false, permissions: {} }, 'x', 'finance', 'delete')).toBe(true);
    expect(can(null, 'p1', 'docs', 'view')).toBe(false);
  });
  it('chống leo thang: vai trò gán phải nằm trong quyền hiệu lực', () => {
    const manager: ActorPerms = { isSystemAdmin: false, canCreateProject: true, permissions: { p1: role('Quản lý gói') } };
    const limit = effectiveGrid(manager, 'p1');
    expect(gridWithin(role('Nhập liệu'), limit)).toBe(true);
    expect(gridWithin(role('Tài chính – Kế toán'), limit)).toBe(true);
    const entry: ActorPerms = { isSystemAdmin: false, canCreateProject: false, permissions: { p1: role('Nhập liệu') } };
    expect(gridWithin(role('Quản lý gói'), effectiveGrid(entry, 'p1'))).toBe(false);
  });
  it('5 vai trò mẫu đúng §6.9', () => {
    expect(ROLE_TEMPLATES.map((r) => r.name)).toEqual(['Quản lý gói', 'Nhập liệu', 'Tài chính – Kế toán', 'Ban lãnh đạo', 'Chỉ xem']);
    expect(role('Nhập liệu').finance).toBeUndefined();
    expect(role('Chỉ xem').finance).toBeUndefined();
    expect(role('Quản lý gói').gates).toEqual({ view: true, edit: true, delete: false, advance: true });
    expect(role('Ban lãnh đạo').members).toEqual({ view: true, edit: false, delete: false, advance: false });
    expect(mergePerms(role('Nhập liệu'), role('Tài chính – Kế toán')).finance?.delete).toBe(true);
  });
});
