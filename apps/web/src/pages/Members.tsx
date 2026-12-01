/** Tab "Thành viên" của trang gói (PLAN §6.6–6.7): người + vai trò ở gói; thêm/bỏ theo quy tắc chống leo thang (máy chủ kiểm). */
import { useEffect, useState } from 'react';
import { Select } from 'antd';
import { MODULE_LABEL, type ModulePerm } from '@goithau/shared';
import { Btn, DataTable, Empty, FormField, FormGrid, Loading, Modal, Note, Panel, Pill, Stack, confirmDialog, normFilter, type Column } from '../ui';
import { canNow, useStore } from '../store';
import { del, get, post } from '../lib/api';

interface MemberData {
  members: { id: string; scope: 'project' | 'all'; user: { id: string; fullName: string; email: string; isSystemAdmin: boolean }; role: { id: string; name: string }; grantedAt: string }[];
  roles: { id: string; name: string; grid: Record<string, ModulePerm> }[];
  users: { id: string; fullName: string; email: string }[];
}
type Member = MemberData['members'][number];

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
  if (!data) return <Loading />;
  const add = () =>
    useStore.getState().openDialog(
      <AddMember
        data={data}
        onDone={async (userId, roleId) => {
          await post(`/projects/${projectId}/members`, { userId, roleId });
          useStore.getState().closeDialog();
          useStore.getState().toast('Đã gán vai trò.', 'success');
          await reload();
        }}
      />,
    );
  const columns: Column<Member>[] = [
    {
      key: 'user',
      title: 'Người dùng',
      primary: true,
      className: () => 'ui-name',
      render: (m) => (
        <>
          {m.user.fullName}
          <small className="ui-sub">{m.user.email}</small>
        </>
      ),
    },
    { key: 'role', title: 'Vai trò', render: (m) => <Pill value={m.role.name} /> },
    { key: 'scope', title: 'Phạm vi', render: (m) => (m.scope === 'all' ? 'Tất cả gói thầu' : 'Gói này') },
    { key: 'grantedAt', title: 'Ngày gán', className: () => 'ui-nowrap', render: (m) => new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(m.grantedAt)) },
    {
      key: 'actions',
      title: '',
      actions: true,
      className: () => 'ui-row-actions',
      render: (m) =>
        canEdit && m.scope === 'project' ? (
          <Btn
            kind="danger"
            size="small"
            onClick={() =>
              confirmDialog({
                title: 'Bỏ vai trò',
                body: `Bỏ vai trò ${m.role.name} của ${m.user.fullName} tại gói thầu này?`,
                submit: 'Bỏ vai trò',
                danger: true,
                onConfirm: async () => {
                  await del(`/projects/${projectId}/members/${m.id}`);
                  useStore.getState().closeDialog();
                  useStore.getState().toast('Đã bỏ vai trò.', 'success');
                  await reload();
                },
              })
            }
          >
            Bỏ
          </Btn>
        ) : null,
    },
  ];
  return (
    <Stack>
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
        <DataTable columns={columns} rows={data.members} rowKey={(m) => m.id} cards />
      </Panel>
    </Stack>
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
      <FormGrid>
        <FormField label="Người dùng" required htmlFor="f-member-user">
          <Select
            id="f-member-user"
            value={userId || undefined}
            placeholder="Chọn người dùng"
            onChange={(v) => setUserId(v ?? '')}
            options={data.users.map((u) => ({ value: u.id, label: u.fullName + ' · ' + u.email }))}
            showSearch={{ filterOption: normFilter }}
          />
        </FormField>
        <FormField label="Vai trò" required htmlFor="f-member-role">
          <Select
            id="f-member-role"
            value={roleId || undefined}
            placeholder="Chọn vai trò"
            onChange={(v) => setRoleId(v ?? '')}
            options={data.roles.map((r) => ({ value: r.id, label: r.name }))}
            showSearch={{ filterOption: normFilter }}
          />
        </FormField>
      </FormGrid>
      {role ? (
        <Note>
          {Object.entries(role.grid)
            .filter(([, g]) => g.view)
            .map(([m, g]) => MODULE_LABEL[m] + ': ' + ['Xem', g.edit ? 'Sửa' : '', g.delete ? 'Xóa' : '', g.advance ? 'Chuyển giai đoạn' : ''].filter(Boolean).join(', '))
            .join(' · ')}
        </Note>
      ) : null}
      <Note>Chỉ gán được vai trò có quyền nằm trong quyền của bạn tại gói này; không tự sửa quyền của mình.</Note>
    </Modal>
  );
}
