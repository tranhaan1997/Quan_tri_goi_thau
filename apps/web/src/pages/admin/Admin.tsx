/**
 * Quản trị (PLAN §6.7, §8.6): Người dùng · Vai trò & quyền (lưới) · Gán vai trò · Ma trận hiệu lực · Nhật ký hệ thống ·
 * Thùng rác · Cài đặt. Chỉ quản trị hệ thống (máy chủ kiểm bằng ROUTE_RULES).
 */
import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useParams } from 'react-router-dom';
import { ACTIONS, ACTION_LABEL, MODULES, MODULE_ACTIONS, normalizePerm, vnDateTime, type ModuleKey, type ModulePerm } from '@goithau/shared';
import { Btn, Empty, Modal, PageHead, Panel, Pill, SearchBox, Table, confirmDialog } from '../../ui';
import { refreshAll, useStore } from '../../store';
import { del, get, post, put } from '../../lib/api';

const SECTIONS = [
  ['users', 'Người dùng'],
  ['roles', 'Vai trò & quyền'],
  ['assignments', 'Gán vai trò'],
  ['effective', 'Ma trận hiệu lực'],
  ['audit', 'Nhật ký hệ thống'],
  ['trash', 'Thùng rác'],
  ['settings', 'Cài đặt'],
] as const;

function useLoad<T>(path: string | null, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!path) return;
    get<T>(path)
      .then((d) => (setData(d), setError('')))
      .catch((e) => setError((e as Error).message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, tick, ...deps]);
  return { data, error, reload: () => setTick((t) => t + 1) };
}
const toast = (m: string) => useStore.getState().toast(m);
const close = () => useStore.getState().closeDialog();
const open = (n: ReactNode) => useStore.getState().openDialog(n);

export function Admin() {
  const { section = 'users' } = useParams();
  return (
    <>
      <PageHead title="Quản trị hệ thống" subtitle="Người dùng, vai trò, phân quyền theo gói thầu và nhật ký hệ thống." />
      <div className="tabs">
        {SECTIONS.map(([k, l]) => (
          <NavLink key={k} to={`/admin/${k}`} className={({ isActive }) => 'btn ' + (isActive || (k === 'users' && section === 'users') ? 'current' : '')}>
            {l}
          </NavLink>
        ))}
      </div>
      {section === 'users' ? <Users /> : section === 'roles' ? <Roles /> : section === 'assignments' ? <Assignments /> : section === 'effective' ? <Effective /> : section === 'audit' ? <SystemAudit /> : section === 'trash' ? <Trash /> : <Settings />}
    </>
  );
}

/* ───────── Người dùng ───────── */
interface User {
  id: string;
  email: string;
  fullName: string;
  status: string;
  isSystemAdmin: boolean;
  canCreateProject: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  version: number;
}

function Users() {
  const { data, error, reload } = useLoad<{ users: User[] }>('/admin/users');
  const [q, setQ] = useState('');
  if (error) return <Empty message={error} />;
  if (!data) return <Empty message="Đang tải…" />;
  const list = data.users.filter((u) => (u.fullName + ' ' + u.email).toLowerCase().includes(q.toLowerCase()));
  const showTemp = (title: string, temp: string) =>
    open(
      <Modal title={title}>
        <p className="dialog-text">
          Mật khẩu tạm: <strong className="ui-mono">{temp}</strong>
        </p>
        <p className="notes">Gửi mật khẩu này cho người dùng qua kênh an toàn. Người dùng phải đổi mật khẩu ở lần đăng nhập đầu tiên.</p>
      </Modal>,
    );
  return (
    <Panel title="Người dùng" action={<Btn icon="plus" kind="primary" onClick={() => open(<UserForm onSaved={(temp) => (reload(), temp ? showTemp('Đã tạo người dùng', temp) : close())} />)}>Thêm người dùng</Btn>}>
      <div className="panel-body filters">
        <SearchBox placeholder="Tìm họ tên, email" value={q} onChange={setQ} />
      </div>
      <Table heads={['Họ tên / Email', 'Trạng thái', 'Quyền hệ thống', 'Đăng nhập gần nhất', '']} count={list.length}>
        {list.map((u) => (
          <tr key={u.id}>
            <td className="name-cell">
              {u.fullName}
              <small>{u.email}</small>
            </td>
            <td>
              <Pill value={u.status} color={u.status === 'Hoạt động' ? 'green' : 'red'} />
              {u.mustChangePassword ? <small>Chờ đổi mật khẩu tạm</small> : null}
            </td>
            <td>{[u.isSystemAdmin ? 'Quản trị hệ thống' : '', u.canCreateProject ? 'Được tạo gói thầu' : ''].filter(Boolean).join(' · ') || '—'}</td>
            <td className="nowrap">{u.lastLoginAt ? vnDateTime(u.lastLoginAt) : '—'}</td>
            <td>
              <div className="actions">
                <Btn onClick={() => open(<UserForm user={u} onSaved={() => (reload(), close())} />)}>Sửa</Btn>
                <Btn onClick={() => post<{ tempPassword: string }>(`/admin/users/${u.id}/reset-password`).then((r) => showTemp('Đã đặt lại mật khẩu', r.tempPassword)).catch((e) => toast(e.message))}>Đặt lại mật khẩu</Btn>
                {u.status === 'Hoạt động' ? (
                  <Btn kind="danger" onClick={() => post(`/admin/users/${u.id}/lock`).then(() => (reload(), toast('Đã khóa tài khoản.'))).catch((e) => toast(e.message))}>
                    Khóa
                  </Btn>
                ) : (
                  <Btn onClick={() => post(`/admin/users/${u.id}/unlock`).then(() => (reload(), toast('Đã mở khóa tài khoản.'))).catch((e) => toast(e.message))}>Mở khóa</Btn>
                )}
              </div>
            </td>
          </tr>
        ))}
      </Table>
    </Panel>
  );
}

function UserForm({ user, onSaved }: { user?: User; onSaved: (temp?: string) => void }) {
  const [v, setV] = useState({ email: user?.email ?? '', fullName: user?.fullName ?? '', isSystemAdmin: !!user?.isSystemAdmin, canCreateProject: !!user?.canCreateProject, password: '' });
  return (
    <Modal
      title={user ? 'Sửa người dùng' : 'Thêm người dùng'}
      onSubmit={async () => {
        if (user) {
          await put(`/admin/users/${user.id}`, { ...v, password: undefined, version: user.version });
          onSaved();
        } else {
          const r = await post<{ tempPassword: string }>('/admin/users', { ...v, password: v.password || undefined });
          onSaved(r.tempPassword);
        }
      }}
    >
      <div className="form-grid">
        <label className="field">
          <span>Họ tên *</span>
          <input required value={v.fullName} onChange={(e) => setV({ ...v, fullName: e.target.value })} />
        </label>
        <label className="field">
          <span>Email *</span>
          <input type="email" required value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />
        </label>
        {!user ? (
          <label className="field wide">
            <span>Mật khẩu tạm (để trống: hệ thống tự sinh)</span>
            <input type="text" minLength={8} value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} />
          </label>
        ) : null}
        <label className="field checkbox">
          <input type="checkbox" checked={v.isSystemAdmin} onChange={(e) => setV({ ...v, isSystemAdmin: e.target.checked })} /> Quản trị hệ thống
        </label>
        <label className="field checkbox">
          <input type="checkbox" checked={v.canCreateProject} onChange={(e) => setV({ ...v, canCreateProject: e.target.checked })} /> Được tạo gói thầu
        </label>
      </div>
    </Modal>
  );
}

/* ───────── Vai trò & quyền ───────── */
interface Role {
  id: string;
  name: string;
  description: string | null;
  isBuiltin: boolean;
  version: number;
  grid: Partial<Record<ModuleKey, ModulePerm>>;
  usage: number;
}

function PermGrid({ grid, onChange }: { grid: Partial<Record<ModuleKey, ModulePerm>>; onChange?: (g: Partial<Record<ModuleKey, ModulePerm>>) => void }) {
  return (
    <div className="table-scroll">
      <table className="ui-perm-grid">
        <thead>
          <tr>
            <th>Phân hệ</th>
            {ACTIONS.map((a) => (
              <th key={a}>{ACTION_LABEL[a]}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {MODULES.map(([m, label]) => (
            <tr key={m}>
              <td>{label}</td>
              {ACTIONS.map((a) => (
                <td key={a}>
                  {MODULE_ACTIONS[m].includes(a) ? (
                    <input
                      type="checkbox"
                      aria-label={label + ' · ' + ACTION_LABEL[a]}
                      checked={!!grid[m]?.[a]}
                      disabled={!onChange}
                      onChange={(e) => {
                        const cur = { ...(grid[m] ?? { view: false, edit: false, delete: false, advance: false }), [a]: e.target.checked };
                        // bỏ Xem → bỏ mọi quyền; tích Sửa/Xóa/Chuyển → tự tích Xem (normalizePerm)
                        const next = a === 'view' && !e.target.checked ? { view: false, edit: false, delete: false, advance: false } : a === 'edit' && !e.target.checked ? { ...cur, delete: false } : cur;
                        onChange?.({ ...grid, [m]: normalizePerm(m, next) });
                      }}
                    />
                  ) : null}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Roles() {
  const { data, error, reload } = useLoad<{ roles: Role[] }>('/admin/roles');
  if (error) return <Empty message={error} />;
  if (!data) return <Empty message="Đang tải…" />;
  return (
    <Panel title="Vai trò & quyền" subtitle="Quyền là hợp của các vai trò được gán; không có quy tắc cấm. Xóa ⇒ Sửa ⇒ Xem." action={<Btn icon="plus" kind="primary" onClick={() => open(<RoleForm onSaved={() => (reload(), close())} />)}>Thêm vai trò</Btn>}>
      <Table heads={['Vai trò', 'Mô tả', 'Đang dùng', '']} count={data.roles.length}>
        {data.roles.map((r) => (
          <tr key={r.id}>
            <td className="name-cell">
              {r.name}
              {r.isBuiltin ? <small>Vai trò mẫu</small> : null}
            </td>
            <td className="log">{r.description ?? '—'}</td>
            <td>{r.usage} phân công</td>
            <td>
              <div className="actions">
                <Btn onClick={() => open(<RoleForm role={r} onSaved={() => (reload(), close())} />)}>Sửa</Btn>
                <Btn onClick={() => open(<RoleForm role={{ ...r, id: '', name: r.name + ' (bản sao)', isBuiltin: false }} onSaved={() => (reload(), close())} />)}>Sao chép</Btn>
                <Btn
                  kind="danger"
                  onClick={() =>
                    confirmDialog({
                      title: 'Xóa vai trò',
                      body: `Xóa vai trò ${r.name}?`,
                      submit: 'Xóa vai trò',
                      danger: true,
                      onConfirm: async () => {
                        await del(`/admin/roles/${r.id}`);
                        close();
                        reload();
                      },
                    })
                  }
                >
                  Xóa
                </Btn>
              </div>
            </td>
          </tr>
        ))}
      </Table>
    </Panel>
  );
}

function RoleForm({ role, onSaved }: { role?: Role; onSaved: () => void }) {
  const [name, setName] = useState(role?.name ?? '');
  const [description, setDescription] = useState(role?.description ?? '');
  const [grid, setGrid] = useState<Partial<Record<ModuleKey, ModulePerm>>>(role?.grid ?? {});
  const editing = !!role?.id;
  return (
    <Modal
      title={editing ? 'Sửa vai trò' : 'Thêm vai trò'}
      wide
      onSubmit={async () => {
        if (editing) await put(`/admin/roles/${role!.id}`, { name, description, grid, version: role!.version });
        else await post('/admin/roles', { name, description, grid });
        await refreshAll();
        onSaved();
      }}
    >
      {editing && role!.usage ? <p className="notes">Vai trò đang được dùng ở {role!.usage} phân công — thay đổi áp dụng ngay cho các người dùng đó.</p> : null}
      <div className="form-grid">
        <label className="field">
          <span>Tên vai trò *</span>
          <input required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="field">
          <span>Mô tả</span>
          <input value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
      </div>
      <PermGrid grid={grid} onChange={setGrid} />
    </Modal>
  );
}

/* ───────── Gán vai trò ───────── */
function Assignments() {
  const { data, error, reload } = useLoad<{ assignments: { id: string; user: { fullName: string; email: string }; role: string; project: string; grantedAt: string }[] }>('/admin/assignments');
  const users = useLoad<{ users: User[] }>('/admin/users').data;
  const roles = useLoad<{ roles: Role[] }>('/admin/roles').data;
  const projects = useStore((s) => s.projects);
  if (error) return <Empty message={error} />;
  if (!data) return <Empty message="Đang tải…" />;
  return (
    <Panel
      title="Gán vai trò"
      subtitle="Người dùng × (một gói cụ thể hoặc Tất cả gói thầu) × vai trò."
      action={
        <Btn
          icon="plus"
          kind="primary"
          onClick={() => open(<AssignForm users={users?.users ?? []} roles={roles?.roles ?? []} projects={projects.map((p) => ({ id: p.id, label: [p.code, p.title].filter(Boolean).join(' · ') }))} onSaved={() => (reload(), close())} />)}
        >
          Gán vai trò
        </Btn>
      }
    >
      <Table heads={['Người dùng', 'Vai trò', 'Phạm vi', 'Ngày gán', '']} count={data.assignments.length}>
        {data.assignments.map((a) => (
          <tr key={a.id}>
            <td className="name-cell">
              {a.user.fullName}
              <small>{a.user.email}</small>
            </td>
            <td>
              <Pill value={a.role} />
            </td>
            <td>{a.project || '—'}</td>
            <td className="nowrap">{vnDateTime(a.grantedAt)}</td>
            <td>
              <Btn kind="danger" onClick={() => del(`/admin/assignments/${a.id}`).then(() => (reload(), toast('Đã bỏ vai trò.'))).catch((e) => toast(e.message))}>
                Bỏ
              </Btn>
            </td>
          </tr>
        ))}
      </Table>
    </Panel>
  );
}

function AssignForm({ users, roles, projects, onSaved }: { users: User[]; roles: Role[]; projects: { id: string; label: string }[]; onSaved: () => void }) {
  const [v, setV] = useState({ userId: '', roleId: '', projectId: '' });
  return (
    <Modal title="Gán vai trò" onSubmit={async () => (await post('/admin/assignments', { ...v, projectId: v.projectId === '*' ? null : v.projectId }), onSaved())}>
      <div className="form-grid">
        <label className="field">
          <span>Người dùng *</span>
          <select required value={v.userId} onChange={(e) => setV({ ...v, userId: e.target.value })}>
            <option value="">Chọn người dùng</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.fullName} · {u.email}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Vai trò *</span>
          <select required value={v.roleId} onChange={(e) => setV({ ...v, roleId: e.target.value })}>
            <option value="">Chọn vai trò</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field wide">
          <span>Phạm vi *</span>
          <select required value={v.projectId} onChange={(e) => setV({ ...v, projectId: e.target.value })}>
            <option value="">Chọn gói thầu</option>
            <option value="*">Tất cả gói thầu</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
      </div>
    </Modal>
  );
}

/* ───────── Ma trận hiệu lực ───────── */
function Effective() {
  const users = useLoad<{ users: User[] }>('/admin/users').data;
  const [userId, setUserId] = useState('');
  const { data } = useLoad<{ projects: { id: string; code: string | null; title: string; grid: Record<ModuleKey, ModulePerm> }[] }>(userId ? `/admin/effective/${userId}` : null, [userId]);
  const short = (p: ModulePerm) => [p.view ? 'X' : '', p.edit ? 'S' : '', p.delete ? 'Xó' : '', p.advance ? 'C' : ''].filter(Boolean).join('/') || '—';
  return (
    <Panel title="Ma trận hiệu lực" subtitle="Quyền thực tế của một người dùng ở từng gói × phân hệ (chỉ đọc). X = Xem, S = Sửa, Xó = Xóa, C = Chuyển giai đoạn.">
      <div className="panel-body filters">
        <select aria-label="Người dùng" value={userId} onChange={(e) => setUserId(e.target.value)}>
          <option value="">Chọn người dùng</option>
          {users?.users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.fullName} · {u.email}
            </option>
          ))}
        </select>
      </div>
      {data ? (
        <Table heads={['Gói thầu', ...MODULES.map(([, l]) => l)]} count={data.projects.length}>
          {data.projects.map((p) => (
            <tr key={p.id}>
              <td className="name-cell">
                {p.code || '—'}
                <small>{p.title}</small>
              </td>
              {MODULES.map(([m]) => (
                <td key={m} className={'nowrap ' + (p.grid[m].view ? '' : 'muted')}>
                  {short(p.grid[m])}
                </td>
              ))}
            </tr>
          ))}
        </Table>
      ) : (
        <Empty message="Chọn người dùng để xem ma trận." />
      )}
    </Panel>
  );
}

/* ───────── Nhật ký hệ thống ───────── */
function SystemAudit() {
  const [q, setQ] = useState('');
  const { data, error } = useLoad<{ rows: { id: string; at: string; action: string; detail: string; userName: string | null; ip: string | null; projectCode: string | null }[] }>(`/admin/audit${q ? '?q=' + encodeURIComponent(q) : ''}`, [q]);
  return (
    <Panel title="Nhật ký hệ thống" subtitle="Đăng nhập, mật khẩu, người dùng, vai trò, xuất dữ liệu, thùng rác. Giờ Việt Nam.">
      <div className="panel-body filters">
        <SearchBox placeholder="Tìm thao tác, email, mã gói" value={q} onChange={setQ} />
      </div>
      {error ? (
        <Empty message={error} />
      ) : !data ? (
        <Empty message="Đang tải…" />
      ) : (
        <Table heads={['Thời điểm', 'Thao tác', 'Chi tiết', 'Người thực hiện', 'IP']} count={data.rows.length}>
          {data.rows.map((r) => (
            <tr key={r.id}>
              <td className="nowrap">{vnDateTime(r.at)}</td>
              <td>{r.action}</td>
              <td className="log">{[r.projectCode, r.detail].filter(Boolean).join(' · ')}</td>
              <td>{r.userName ?? '—'}</td>
              <td>{r.ip ?? '—'}</td>
            </tr>
          ))}
        </Table>
      )}
    </Panel>
  );
}

/* ───────── Thùng rác ───────── */
function Trash() {
  const { data, error, reload } = useLoad<{ projects: { id: string; code?: string; title: string; deletedAt: string; deletedBy: string | null }[] }>('/admin/trash');
  if (error) return <Empty message={error} />;
  if (!data) return <Empty message="Đang tải…" />;
  return (
    <Panel title="Thùng rác" subtitle="Gói thầu đã xóa mềm. Khôi phục bị chặn nếu mã đã có gói khác dùng. Xóa vĩnh viễn không hoàn tác được.">
      <Table heads={['Gói thầu', 'Ngày xóa', 'Người xóa', '']} count={data.projects.length}>
        {data.projects.map((p) => (
          <tr key={p.id}>
            <td className="name-cell">
              {p.title}
              <small>{p.code}</small>
            </td>
            <td className="nowrap">{vnDateTime(p.deletedAt)}</td>
            <td>{p.deletedBy ?? '—'}</td>
            <td>
              <div className="actions">
                <Btn onClick={() => post(`/admin/trash/${p.id}/restore`).then(async () => (reload(), await refreshAll(), toast('Đã khôi phục gói thầu.'))).catch((e) => toast(e.message))}>Khôi phục</Btn>
                <Btn
                  kind="danger"
                  onClick={() =>
                    confirmDialog({
                      title: 'Xóa vĩnh viễn',
                      body: `Xóa vĩnh viễn ${p.title} cùng toàn bộ bản ghi và tệp đính kèm? Không thể hoàn tác.`,
                      submit: 'Xóa vĩnh viễn',
                      danger: true,
                      onConfirm: async () => {
                        await del(`/admin/trash/${p.id}`);
                        close();
                        reload();
                      },
                    })
                  }
                >
                  Xóa vĩnh viễn
                </Btn>
              </div>
            </td>
          </tr>
        ))}
      </Table>
    </Panel>
  );
}

/* ───────── Cài đặt ───────── */
function Settings() {
  const { data, reload } = useLoad<{ settings: Record<string, unknown>; env: Record<string, unknown> }>('/admin/settings');
  const roles = useLoad<{ roles: Role[] }>('/admin/roles').data;
  if (!data) return <Empty message="Đang tải…" />;
  const current = String(data.settings.creator_default_role_id ?? '');
  return (
    <div className="stack">
      <Panel title="Vai trò mặc định của người tạo gói" subtitle="Người tạo gói thầu tự được gán vai trò này tại gói mới.">
        <div className="panel-body filters">
          <select aria-label="Vai trò mặc định" value={current} onChange={(e) => put('/admin/settings', { creator_default_role_id: e.target.value }).then(() => (reload(), toast('Đã lưu cài đặt.')))}>
            {roles?.roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
      </Panel>
      <Panel title="Chính sách phiên & hệ thống" subtitle="Đặt bằng biến môi trường (docs/VAN_HANH.md).">
        <div className="project-facts">
          <div>
            <small>Phiên hết hạn sau</small>
            {String(data.env.sessionMaxAgeHours)} giờ không hoạt động
          </div>
          <div>
            <small>Khóa tạm khi đăng nhập sai</small>
            {String(data.env.loginMaxFailures)} lần · {String(data.env.loginLockMinutes)} phút
          </div>
          <div>
            <small>Dung lượng tệp tối đa</small>
            {String(data.env.uploadMaxMb)} MB
          </div>
          <div>
            <small>Ngày cố định (APP_TODAY)</small>
            {String(data.env.appToday ?? 'Không — theo ngày thực')}
          </div>
          <div>
            <small>Email nhắc hạn (đợt 2)</small>
            {data.env.mailEnabled ? 'Đang bật' : 'Chưa bật'}
          </div>
        </div>
      </Panel>
    </div>
  );
}
