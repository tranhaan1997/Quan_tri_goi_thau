/** Tab "Thành viên" của trang gói (PLAN §6.6–6.7): người + vai trò ở gói; thêm/bỏ theo quy tắc chống leo thang (máy chủ kiểm). */
import { useEffect, useState } from 'react';
import { MODULE_LABEL, type ModulePerm } from '@goithau/shared';
import { Btn, Empty, Modal, Panel, Pill, Table, confirmDialog } from '../ui';
import { canNow, useStore } from '../store';
import { del, get, post } from '../lib/api';

interface MemberData {
  members: { id: string; scope: 'project' | 'all'; user: { id: string; fullName: string; email: string; isSystemAdmin: boolean }; role: { id: string; name: string }; grantedAt: string }[];
  roles: { id: string; name: string; grid: Record<string, ModulePerm> }[];
  users: { id: string; fullName: string; email: string }[];
}

export function Members({ projectId }: { projectId: string }) {
  const [data, setData] = useState<MemberData | null>(null);
  const [error, setError] = useState('');
  const canEdit = canNow(projectId, 'members', 'edit');
  const reload = () =>
    get<MemberData>(`/projects/${projectId}/members`)
      .then(setData)
      .catch((e) => setError((e as Error).message));
  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId]);
  if (error) return <Empty message={error} />;
  if (!data) return <Empty message="Đang tải…" />;
  const add = () =>
    useStore.getState().openDialog(
      <AddMember
        data={data}
        onDone={async (userId, roleId) => {
          await post(`/projects/${projectId}/members`, { userId, roleId });
          useStore.getState().closeDialog();
          useStore.getState().toast('Đã gán vai trò.');
          await reload();
        }}
      />,
    );
  return (
    <div className="stack">
      <Panel
        title="Thành viên & phân quyền gói"
        subtitle="Vai trò quyết định quyền Xem / Sửa / Xóa theo từng phân hệ của gói. RACI là phân công nghiệp vụ, không phải quyền truy cập phần mềm."
        action={
          canEdit ? (
            <Btn icon="plus" kind="primary" onClick={add}>
              Thêm thành viên
            </Btn>
          ) : undefined
        }
      >
        <Table heads={['Người dùng', 'Vai trò', 'Phạm vi', 'Ngày gán', '']} count={data.members.length}>
          {data.members.map((m) => (
            <tr key={m.id}>
              <td className="name-cell">
                {m.user.fullName}
                <small>{m.user.email}</small>
              </td>
              <td>
                <Pill value={m.role.name} />
              </td>
              <td>{m.scope === 'all' ? 'Tất cả gói thầu' : 'Gói này'}</td>
              <td className="nowrap">{new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(m.grantedAt))}</td>
              <td>
                {canEdit && m.scope === 'project' ? (
                  <Btn
                    kind="danger"
                    onClick={() =>
                      confirmDialog({
                        title: 'Bỏ vai trò',
                        body: `Bỏ vai trò ${m.role.name} của ${m.user.fullName} tại gói thầu này?`,
                        submit: 'Bỏ vai trò',
                        danger: true,
                        onConfirm: async () => {
                          await del(`/projects/${projectId}/members/${m.id}`);
                          useStore.getState().closeDialog();
                          useStore.getState().toast('Đã bỏ vai trò.');
                          await reload();
                        },
                      })
                    }
                  >
                    Bỏ
                  </Btn>
                ) : null}
              </td>
            </tr>
          ))}
        </Table>
      </Panel>
    </div>
  );
}

function AddMember({ data, onDone }: { data: MemberData; onDone: (userId: string, roleId: string) => Promise<void> }) {
  const [userId, setUserId] = useState('');
  const [roleId, setRoleId] = useState('');
  const role = data.roles.find((r) => r.id === roleId);
  return (
    <Modal
      title="Thêm thành viên"
      submitText="Gán vai trò"
      onSubmit={() => {
        if (!userId || !roleId) throw new Error('Chọn người dùng và vai trò.');
        return onDone(userId, roleId);
      }}
    >
      <div className="form-grid">
        <label className="field">
          <span>Người dùng *</span>
          <select required value={userId} onChange={(e) => setUserId(e.target.value)}>
            <option value="">Chọn người dùng</option>
            {data.users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.fullName} · {u.email}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Vai trò *</span>
          <select required value={roleId} onChange={(e) => setRoleId(e.target.value)}>
            <option value="">Chọn vai trò</option>
            {data.roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {role ? (
        <p className="notes">
          {Object.entries(role.grid)
            .filter(([, g]) => g.view)
            .map(([m, g]) => MODULE_LABEL[m] + ': ' + ['Xem', g.edit ? 'Sửa' : '', g.delete ? 'Xóa' : '', g.advance ? 'Chuyển giai đoạn' : ''].filter(Boolean).join(', '))
            .join(' · ')}
        </p>
      ) : null}
      <p className="notes">Chỉ gán được vai trò có quyền nằm trong quyền của bạn tại gói này; không tự sửa quyền của mình.</p>
    </Modal>
  );
}
