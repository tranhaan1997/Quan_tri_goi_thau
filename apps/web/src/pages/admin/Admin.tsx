/**
 * Quản trị (PLAN §6.7, §8.6): Người dùng · Vai trò & quyền (lưới) · Gán vai trò · Ma trận hiệu lực · Nhật ký hệ thống ·
 * Thùng rác · Cài đặt. Chỉ quản trị hệ thống (máy chủ kiểm bằng ROUTE_RULES).
 */
import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Checkbox, Input, Select, Space, Table, Tabs } from 'antd';
import { ACTIONS, ACTION_LABEL, MODULES, MODULE_ACTIONS, normalizePerm, vnDateTime, type ModuleKey, type ModulePerm } from '@goithau/shared';
import { Btn, DataTable, Empty, Facts, FormField, FormGrid, Loading, Modal, Note, PageHead, Panel, Pill, SearchBox, Stack, Toolbar, confirmDialog, normFilter, type Column } from '../../ui';
import { refreshAll, useStore } from '../../store';
import { del, get, post, put } from '../../lib/api';
import { AmsUserPicker, type AddedUser } from './AmsUserPicker';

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
const toast = (m: string, kind: 'success' | 'error' = 'success') => useStore.getState().toast(m, kind);
const fail = (e: unknown) => toast((e as Error).message, 'error');
const close = () => useStore.getState().closeDialog();
const open = (n: ReactNode) => useStore.getState().openDialog(n);

export function Admin() {
  const { section = 'users' } = useParams();
  const navigate = useNavigate();
  return (
    <>
      <PageHead title="Quản trị hệ thống" subtitle="Người dùng, vai trò, phân quyền theo gói thầu và nhật ký hệ thống." />
      <Tabs className="ui-project-tabs" activeKey={section} onChange={(k) => navigate(`/admin/${k}`)} items={SECTIONS.map(([k, l]) => ({ key: k, label: l }))} />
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
  /** T23: 'password' | 'sso' (đăng nhập qua AMS); tài khoản SSO đã gắn AMS (ssoBound) hay chờ gắn theo mã nhân viên. */
  authSource: 'password' | 'sso';
  employeeCode: string | null;
  department: string | null;
  ssoBound: boolean;
  amsId: string | null;
}

function Users() {
  const { data, error, reload } = useLoad<{ users: User[] }>('/admin/users');
  const options = useLoad<{ sso: boolean }>('/auth/options').data;
  const projects = useStore((s) => s.projects);
  const me = useStore((s) => s.boot?.user.id);
  const [q, setQ] = useState('');
  if (error) return <Empty message={error} />;
  if (!data) return <Loading />;
  const list = data.users.filter((u) => (u.fullName + ' ' + u.email + ' ' + (u.employeeCode ?? '')).toLowerCase().includes(q.toLowerCase()));
  // Thêm từ AMS xong → mở ngay biểu mẫu gán vai trò cho người vừa thêm (chưa có quyền thì chưa vào được phần mềm)
  const afterSsoAdd = (added: AddedUser) => {
    reload();
    toast('Đã thêm người dùng.');
    Promise.all([get<{ users: User[] }>('/admin/users'), get<{ roles: Role[] }>('/admin/roles')])
      .then(([u, r]) =>
        open(
          <AssignForm
            users={u.users}
            roles={r.roles}
            projects={projects.map((p) => ({ id: p.id, label: [p.code, p.title].filter(Boolean).join(' · ') }))}
            initialUserId={added.id}
            intro={<Note>{added.fullName} chưa có vai trò nào nên chưa vào được phần mềm. Gán vai trò để cấp quyền truy cập.</Note>}
            onSaved={close}
          />,
        ),
      )
      .catch((e) => (close(), fail(e)));
  };
  const unbind = (u: User) =>
    confirmDialog({
      title: 'Gỡ gắn AMS',
      body: `Gỡ gắn tài khoản AMS khỏi ${u.fullName}? Người dùng bị đăng xuất; tài khoản tự gắn lại ở lần đăng nhập SSO tiếp theo của nhân viên có mã ${u.employeeCode ?? '—'}.`,
      submit: 'Gỡ gắn AMS',
      danger: true,
      onConfirm: async () => {
        await post(`/admin/users/${u.id}/sso-unbind`);
        close();
        reload();
        toast('Đã gỡ gắn AMS.');
      },
    });
  const showTemp = (title: string, temp: string) =>
    open(
      <Modal title={title}>
        <p className="ui-dialog-text">
          Mật khẩu tạm: <strong className="ui-mono">{temp}</strong>
        </p>
        <Note>Gửi mật khẩu này cho người dùng qua kênh an toàn. Người dùng phải đổi mật khẩu ở lần đăng nhập đầu tiên.</Note>
      </Modal>,
    );
  const columns: Column<User>[] = [
    {
      key: 'name',
      title: 'Họ tên / Tên đăng nhập',
      primary: true,
      className: () => 'ui-name',
      render: (u) => (
        <>
          {u.fullName}
          {u.authSource === 'sso' ? (
            <span className="ui-sso-tag">
              <Pill value="SSO" color="purple" />
            </span>
          ) : null}
          <small className="ui-sub">{u.email}</small>
          {u.authSource === 'sso' ? <small className="ui-sub">{['Mã NV ' + (u.employeeCode ?? '—'), u.department].filter(Boolean).join(' · ')}</small> : null}
          {u.authSource === 'sso' && !u.ssoBound ? <small className="ui-sub">Chờ gắn AMS ở lần đăng nhập SSO đầu tiên</small> : null}
        </>
      ),
    },
    {
      key: 'status',
      title: 'Trạng thái',
      render: (u) => (
        <>
          <Pill value={u.status} color={u.status === 'Hoạt động' ? 'green' : 'red'} />
          {u.mustChangePassword ? <small className="ui-sub">Chờ đổi mật khẩu tạm</small> : null}
        </>
      ),
    },
    { key: 'system', title: 'Quyền hệ thống', render: (u) => [u.isSystemAdmin ? 'Quản trị hệ thống' : '', u.canCreateProject ? 'Được tạo gói thầu' : ''].filter(Boolean).join(' · ') || '—' },
    { key: 'login', title: 'Đăng nhập gần nhất', className: () => 'ui-nowrap', render: (u) => (u.lastLoginAt ? vnDateTime(u.lastLoginAt) : '—') },
    {
      key: 'actions',
      title: '',
      className: () => 'ui-row-actions',
      render: (u) => (
        <Space size={4} wrap>
          <Btn size="small" onClick={() => open(<UserForm user={u} onSaved={() => (reload(), close())} />)}>
            Sửa
          </Btn>
          {u.authSource === 'sso' ? (
            // không tự gỡ gắn AMS của mình (máy chủ cũng chặn) — sẽ tự đăng xuất chính mình
            u.ssoBound && u.id !== me ? (
              <Btn size="small" onClick={() => unbind(u)}>
                Gỡ gắn AMS
              </Btn>
            ) : null
          ) : (
            <Btn size="small" onClick={() => post<{ tempPassword: string }>(`/admin/users/${u.id}/reset-password`).then((r) => showTemp('Đã đặt lại mật khẩu', r.tempPassword)).catch(fail)}>
              Đặt lại mật khẩu
            </Btn>
          )}
          {u.status === 'Hoạt động' ? (
            <Btn size="small" kind="danger" onClick={() => post(`/admin/users/${u.id}/lock`).then(() => (reload(), toast('Đã khóa tài khoản.'))).catch(fail)}>
              Khóa
            </Btn>
          ) : (
            <Btn size="small" onClick={() => post(`/admin/users/${u.id}/unlock`).then(() => (reload(), toast('Đã mở khóa tài khoản.'))).catch(fail)}>
              Mở khóa
            </Btn>
          )}
        </Space>
      ),
    },
  ];
  return (
    <Panel
      title="Người dùng"
      action={
        <Space size={8} wrap>
          {options?.sso ? (
            <Btn icon="plus" kind="primary" onClick={() => open(<AmsUserPicker onAdded={afterSsoAdd} />)}>
              Thêm từ AMS
            </Btn>
          ) : null}
          <Btn icon="plus" kind={options?.sso ? '' : 'primary'} onClick={() => open(<UserForm onSaved={(temp) => (reload(), temp ? showTemp('Đã tạo người dùng', temp) : close())} />)}>
            Thêm người dùng
          </Btn>
        </Space>
      }
    >
      <Toolbar>
        <SearchBox placeholder="Tìm họ tên, email, mã nhân viên" value={q} onChange={setQ} />
      </Toolbar>
      <DataTable columns={columns} rows={list} rowKey={(u) => u.id} />
    </Panel>
  );
}

function UserForm({ user, onSaved }: { user?: User; onSaved: (temp?: string) => void }) {
  const [v, setV] = useState({ email: user?.email ?? '', fullName: user?.fullName ?? '', isSystemAdmin: !!user?.isSystemAdmin, canCreateProject: !!user?.canCreateProject, password: '' });
  const sso = user?.authSource === 'sso';
  const [employeeCode, setEmployeeCode] = useState(user?.employeeCode ?? '');
  return (
    <Modal
      title={user ? 'Sửa người dùng' : 'Thêm người dùng'}
      onSubmit={async () => {
        if (user) {
          // Mã nhân viên chỉ gửi cho tài khoản SSO chưa gắn AMS (đã gắn thì máy chủ giữ nguyên)
          await put(`/admin/users/${user.id}`, { ...v, password: undefined, employeeCode: sso && !user.ssoBound ? employeeCode : undefined, version: user.version });
          onSaved();
        } else {
          const r = await post<{ tempPassword: string }>('/admin/users', { ...v, password: v.password || undefined });
          onSaved(r.tempPassword);
        }
      }}
    >
      <FormGrid>
        <FormField label="Họ tên" required htmlFor="f-user-name">
          <Input id="f-user-name" required value={v.fullName} onChange={(e) => setV({ ...v, fullName: e.target.value })} />
        </FormField>
        <FormField label="Email / tên đăng nhập" required htmlFor="f-user-email">
          <Input id="f-user-email" required autoCapitalize="none" spellCheck={false} value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />
        </FormField>
        {!user ? (
          <FormField label="Mật khẩu tạm (để trống: hệ thống tự sinh)" wide htmlFor="f-user-password">
            <Input id="f-user-password" minLength={8} value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} />
          </FormField>
        ) : null}
        {sso ? (
          <FormField label="Mã nhân viên" required={!user!.ssoBound} wide htmlFor="f-user-code" extra={user!.ssoBound ? 'Đã gắn AMS — gỡ gắn AMS trước nếu cần sửa mã nhân viên.' : undefined}>
            <Input id="f-user-code" required={!user!.ssoBound} disabled={user!.ssoBound} maxLength={50} autoCapitalize="none" spellCheck={false} value={employeeCode} onChange={(e) => setEmployeeCode(e.target.value)} />
          </FormField>
        ) : null}
      </FormGrid>
      <Space orientation="vertical">
        <Checkbox checked={v.isSystemAdmin} onChange={(e) => setV({ ...v, isSystemAdmin: e.target.checked })}>
          Quản trị hệ thống
        </Checkbox>
        <Checkbox checked={v.canCreateProject} onChange={(e) => setV({ ...v, canCreateProject: e.target.checked })}>
          Được tạo gói thầu
        </Checkbox>
      </Space>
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
    <Table
      className="ui-perm-grid"
      size="small"
      pagination={false}
      scroll={{ x: 'max-content' }}
      rowKey={([m]) => m}
      dataSource={MODULES.map(([m, label]) => [m, label] as const)}
      columns={[
        { key: 'module', title: 'Phân hệ', render: (_: unknown, [, label]) => label },
        ...ACTIONS.map((a) => ({
          key: a,
          title: ACTION_LABEL[a],
          render: (_: unknown, [m, label]: readonly [ModuleKey, string]) =>
            MODULE_ACTIONS[m].includes(a) ? (
              <Checkbox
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
            ) : null,
        })),
      ]}
    />
  );
}

function Roles() {
  const { data, error, reload } = useLoad<{ roles: Role[] }>('/admin/roles');
  if (error) return <Empty message={error} />;
  if (!data) return <Loading />;
  const columns: Column<Role>[] = [
    {
      key: 'name',
      title: 'Vai trò',
      primary: true,
      className: () => 'ui-name',
      render: (r) => (
        <>
          {r.name}
          {r.isBuiltin ? <small className="ui-sub">Vai trò mẫu</small> : null}
        </>
      ),
    },
    { key: 'description', title: 'Mô tả', className: () => 'ui-log', render: (r) => r.description ?? '—' },
    { key: 'usage', title: 'Đang dùng', render: (r) => r.usage + ' phân công' },
    {
      key: 'actions',
      title: '',
      className: () => 'ui-row-actions',
      render: (r) => (
        <Space size={4} wrap>
          <Btn size="small" onClick={() => open(<RoleForm role={r} onSaved={() => (reload(), close())} />)}>
            Sửa
          </Btn>
          <Btn size="small" onClick={() => open(<RoleForm role={{ ...r, id: '', name: r.name + ' (bản sao)', isBuiltin: false }} onSaved={() => (reload(), close())} />)}>
            Sao chép
          </Btn>
          <Btn
            size="small"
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
        </Space>
      ),
    },
  ];
  return (
    <Panel
      title="Vai trò & quyền"
      subtitle="Quyền là hợp của các vai trò được gán; không có quy tắc cấm. Xóa ⇒ Sửa ⇒ Xem."
      action={
        <Btn icon="plus" kind="primary" onClick={() => open(<RoleForm onSaved={() => (reload(), close())} />)}>
          Thêm vai trò
        </Btn>
      }
    >
      <DataTable columns={columns} rows={data.roles} rowKey={(r) => r.id} />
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
      {editing && role!.usage ? <Note>Vai trò đang được dùng ở {role!.usage} phân công — thay đổi áp dụng ngay cho các người dùng đó.</Note> : null}
      <FormGrid>
        <FormField label="Tên vai trò" required htmlFor="f-role-name">
          <Input id="f-role-name" required value={name} onChange={(e) => setName(e.target.value)} />
        </FormField>
        <FormField label="Mô tả" htmlFor="f-role-description">
          <Input id="f-role-description" value={description} onChange={(e) => setDescription(e.target.value)} />
        </FormField>
      </FormGrid>
      <PermGrid grid={grid} onChange={setGrid} />
    </Modal>
  );
}

/* ───────── Gán vai trò ───────── */
interface Assignment {
  id: string;
  user: { fullName: string; email: string };
  role: string;
  project: string;
  grantedAt: string;
}

function Assignments() {
  const { data, error, reload } = useLoad<{ assignments: Assignment[] }>('/admin/assignments');
  const users = useLoad<{ users: User[] }>('/admin/users').data;
  const roles = useLoad<{ roles: Role[] }>('/admin/roles').data;
  const projects = useStore((s) => s.projects);
  if (error) return <Empty message={error} />;
  if (!data) return <Loading />;
  const columns: Column<Assignment>[] = [
    {
      key: 'user',
      title: 'Người dùng',
      primary: true,
      className: () => 'ui-name',
      render: (a) => (
        <>
          {a.user.fullName}
          <small className="ui-sub">{a.user.email}</small>
        </>
      ),
    },
    { key: 'role', title: 'Vai trò', render: (a) => <Pill value={a.role} /> },
    { key: 'project', title: 'Phạm vi', render: (a) => a.project || '—' },
    { key: 'grantedAt', title: 'Ngày gán', className: () => 'ui-nowrap', render: (a) => vnDateTime(a.grantedAt) },
    {
      key: 'actions',
      title: '',
      className: () => 'ui-row-actions',
      render: (a) => (
        <Btn size="small" kind="danger" onClick={() => del(`/admin/assignments/${a.id}`).then(() => (reload(), toast('Đã bỏ vai trò.'))).catch(fail)}>
          Bỏ
        </Btn>
      ),
    },
  ];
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
      <DataTable columns={columns} rows={data.assignments} rowKey={(a) => a.id} />
    </Panel>
  );
}

function AssignForm({
  users,
  roles,
  projects,
  onSaved,
  initialUserId = '',
  intro,
}: {
  users: User[];
  roles: Role[];
  projects: { id: string; label: string }[];
  onSaved: () => void;
  /** Chọn sẵn người dùng (vừa thêm từ AMS). */
  initialUserId?: string;
  intro?: ReactNode;
}) {
  const [v, setV] = useState({ userId: initialUserId, roleId: '', projectId: '' });
  return (
    <Modal title="Gán vai trò" onSubmit={async () => (await post('/admin/assignments', { ...v, projectId: v.projectId === '*' ? null : v.projectId }), onSaved())}>
      {intro}
      <FormGrid>
        <FormField label="Người dùng" required htmlFor="f-assign-user">
          <Select
            id="f-assign-user"
            value={v.userId || undefined}
            placeholder="Chọn người dùng"
            onChange={(x) => setV({ ...v, userId: x ?? '' })}
            options={users.map((u) => ({ value: u.id, label: u.fullName + ' · ' + u.email }))}
            showSearch={{ filterOption: normFilter }}
          />
        </FormField>
        <FormField label="Vai trò" required htmlFor="f-assign-role">
          <Select id="f-assign-role" value={v.roleId || undefined} placeholder="Chọn vai trò" onChange={(x) => setV({ ...v, roleId: x ?? '' })} options={roles.map((r) => ({ value: r.id, label: r.name }))} showSearch={{ filterOption: normFilter }} />
        </FormField>
        <FormField label="Phạm vi" required wide htmlFor="f-assign-scope">
          <Select
            id="f-assign-scope"
            value={v.projectId || undefined}
            placeholder="Chọn gói thầu"
            onChange={(x) => setV({ ...v, projectId: x ?? '' })}
            options={[{ value: '*', label: 'Tất cả gói thầu' }, ...projects.map((p) => ({ value: p.id, label: p.label }))]}
            showSearch={{ filterOption: normFilter }}
          />
        </FormField>
      </FormGrid>
    </Modal>
  );
}

/* ───────── Ma trận hiệu lực ───────── */
interface EffectiveRow {
  id: string;
  code: string | null;
  title: string;
  grid: Record<ModuleKey, ModulePerm>;
}

function Effective() {
  const users = useLoad<{ users: User[] }>('/admin/users').data;
  const [userId, setUserId] = useState('');
  const { data } = useLoad<{ projects: EffectiveRow[] }>(userId ? `/admin/effective/${userId}` : null, [userId]);
  const short = (p: ModulePerm) => [p.view ? 'X' : '', p.edit ? 'S' : '', p.delete ? 'Xó' : '', p.advance ? 'C' : ''].filter(Boolean).join('/') || '—';
  const columns: Column<EffectiveRow>[] = [
    {
      key: 'project',
      title: 'Gói thầu',
      primary: true,
      className: () => 'ui-name',
      render: (p) => (
        <>
          {p.code || '—'}
          <small className="ui-sub">{p.title}</small>
        </>
      ),
    },
    ...MODULES.map(([m, l]) => ({ key: m, title: l, className: (p: EffectiveRow) => 'ui-nowrap' + (p.grid[m].view ? '' : ' ui-muted'), render: (p: EffectiveRow) => short(p.grid[m]) })),
  ];
  return (
    <Panel title="Ma trận hiệu lực" subtitle="Quyền thực tế của một người dùng ở từng gói × phân hệ (chỉ đọc). X = Xem, S = Sửa, Xó = Xóa, C = Chuyển giai đoạn.">
      <Toolbar>
        <Select
          className="ui-filter"
          aria-label="Người dùng"
          value={userId || undefined}
          placeholder="Chọn người dùng"
          onChange={(x) => setUserId(x ?? '')}
          options={(users?.users ?? []).map((u) => ({ value: u.id, label: u.fullName + ' · ' + u.email }))}
          showSearch={{ filterOption: normFilter }}
          popupMatchSelectWidth={false}
        />
      </Toolbar>
      {data ? <DataTable columns={columns} rows={data.projects} rowKey={(p) => p.id} /> : <Empty message="Chọn người dùng để xem ma trận." />}
    </Panel>
  );
}

/* ───────── Nhật ký hệ thống ───────── */
interface SystemRow {
  id: string;
  at: string;
  action: string;
  detail: string;
  userName: string | null;
  ip: string | null;
  projectCode: string | null;
}

function SystemAudit() {
  const [q, setQ] = useState('');
  const { data, error } = useLoad<{ rows: SystemRow[] }>(`/admin/audit${q ? '?q=' + encodeURIComponent(q) : ''}`, [q]);
  const columns: Column<SystemRow>[] = [
    { key: 'at', title: 'Thời điểm', className: () => 'ui-nowrap', render: (r) => vnDateTime(r.at) },
    { key: 'action', title: 'Thao tác', primary: true, render: (r) => r.action },
    { key: 'detail', title: 'Chi tiết', className: () => 'ui-log', render: (r) => [r.projectCode, r.detail].filter(Boolean).join(' · ') },
    { key: 'user', title: 'Người thực hiện', render: (r) => r.userName ?? '—' },
    { key: 'ip', title: 'IP', render: (r) => r.ip ?? '—' },
  ];
  return (
    <Panel title="Nhật ký hệ thống" subtitle="Đăng nhập, mật khẩu, người dùng, vai trò, xuất dữ liệu, thùng rác. Giờ Việt Nam.">
      <Toolbar>
        <SearchBox placeholder="Tìm thao tác, email, mã gói" value={q} onChange={setQ} />
      </Toolbar>
      {error ? <Empty message={error} /> : !data ? <Loading /> : <DataTable columns={columns} rows={data.rows} rowKey={(r) => r.id} cards />}
    </Panel>
  );
}

/* ───────── Thùng rác ───────── */
interface TrashRow {
  id: string;
  code?: string;
  title: string;
  deletedAt: string;
  deletedBy: string | null;
}

function Trash() {
  const { data, error, reload } = useLoad<{ projects: TrashRow[] }>('/admin/trash');
  if (error) return <Empty message={error} />;
  if (!data) return <Loading />;
  const columns: Column<TrashRow>[] = [
    {
      key: 'title',
      title: 'Gói thầu',
      primary: true,
      className: () => 'ui-name',
      render: (p) => (
        <>
          {p.title}
          <small className="ui-sub">{p.code}</small>
        </>
      ),
    },
    { key: 'deletedAt', title: 'Ngày xóa', className: () => 'ui-nowrap', render: (p) => vnDateTime(p.deletedAt) },
    { key: 'deletedBy', title: 'Người xóa', render: (p) => p.deletedBy ?? '—' },
    {
      key: 'actions',
      title: '',
      className: () => 'ui-row-actions',
      render: (p) => (
        <Space size={4} wrap>
          <Btn size="small" onClick={() => post(`/admin/trash/${p.id}/restore`).then(async () => (reload(), await refreshAll(), toast('Đã khôi phục gói thầu.'))).catch(fail)}>
            Khôi phục
          </Btn>
          <Btn
            size="small"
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
        </Space>
      ),
    },
  ];
  return (
    <Panel title="Thùng rác" subtitle="Gói thầu đã xóa mềm. Khôi phục bị chặn nếu mã đã có gói khác dùng. Xóa vĩnh viễn không hoàn tác được.">
      <DataTable columns={columns} rows={data.projects} rowKey={(p) => p.id} />
    </Panel>
  );
}

/* ───────── Cài đặt ───────── */
function Settings() {
  const { data, reload } = useLoad<{ settings: Record<string, unknown>; env: Record<string, unknown> }>('/admin/settings');
  const roles = useLoad<{ roles: Role[] }>('/admin/roles').data;
  if (!data) return <Loading />;
  const current = String(data.settings.creator_default_role_id ?? '');
  return (
    <Stack>
      <Panel title="Vai trò mặc định của người tạo gói" subtitle="Người tạo gói thầu tự được gán vai trò này tại gói mới.">
        <Select
          className="ui-filter"
          aria-label="Vai trò mặc định"
          value={current || undefined}
          onChange={(x) =>
            put('/admin/settings', { creator_default_role_id: x })
              .then(() => (reload(), toast('Đã lưu cài đặt.')))
              .catch(fail)
          }
          options={(roles?.roles ?? []).map((r) => ({ value: r.id, label: r.name }))}
          popupMatchSelectWidth={false}
        />
      </Panel>
      <Panel title="Chính sách phiên & hệ thống" subtitle="Đặt bằng biến môi trường (docs/VAN_HANH.md).">
        <Facts
          items={[
            ['Phiên hết hạn sau', String(data.env.sessionMaxAgeHours) + ' giờ không hoạt động'],
            ['Khóa tạm khi đăng nhập sai', String(data.env.loginMaxFailures) + ' lần · ' + String(data.env.loginLockMinutes) + ' phút'],
            ['Dung lượng tệp tối đa', String(data.env.uploadMaxMb) + ' MB'],
            ['Ngày cố định (APP_TODAY)', String(data.env.appToday ?? 'Không — theo ngày thực')],
            ['Email nhắc hạn (đợt 2)', data.env.mailEnabled ? 'Đang bật' : 'Chưa bật'],
          ]}
        />
      </Panel>
      <Panel title="Đăng nhập SSO qua AMS" subtitle="Đặt bằng biến môi trường SSO_CLIENT_ID, AMS_API_URL, SSO_REDIRECT_URI, SSO_TOKEN_KEY, PASSWORD_LOGIN_ENABLED (docs/VAN_HANH.md).">
        <Facts
          className="ui-break"
          items={[
            ['Đăng nhập SSO', data.env.ssoEnabled ? 'Đang bật · client ' + String(data.env.ssoClientId) : 'Chưa bật'],
            ['Địa chỉ callback (đăng ký trên AMS)', String(data.env.ssoRedirectUri ?? '—')],
            ['Địa chỉ AMS', String(data.env.amsApiUrl ?? '—')],
            ['Khóa mã hóa token AMS', data.env.ssoTokenKey ? 'Đã cấu hình' : 'Chưa cấu hình — không tìm được người dùng trên AMS'],
            ['Đăng nhập bằng mật khẩu', data.env.passwordLoginEnabled ? 'Đang bật' : 'Đã tắt'],
          ]}
        />
      </Panel>
    </Stack>
  );
}
