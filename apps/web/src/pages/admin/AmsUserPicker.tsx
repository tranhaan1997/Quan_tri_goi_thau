/**
 * Thêm người dùng đăng nhập SSO (T23): tìm nhân viên trên AMS (`Systems/Operators_Search` bằng token SSO của quản trị,
 * như ô tìm nhân viên của AMS: tối thiểu 3 ký tự, chờ 300 ms) rồi bấm "Thêm", hoặc thêm theo mã nhân viên (tài khoản tự
 * gắn AMS ở lần đăng nhập SSO đầu tiên). Vai trò và quyền gán tiếp trong phần mềm như tài khoản thường.
 */
import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Checkbox, Input, Space, Tabs } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { ApiError, get, post } from '../../lib/api';
import { useStore } from '../../store';
import { DataTable, Empty, FormField, FormGrid, Loading, Modal, Note, Pill, type Column } from '../../ui';
import { SSO_LOGIN_URL } from '../Login';

export interface AmsOperator {
  amsId: string;
  employeeCode: string | null;
  fullName: string;
  username: string | null;
  email: string | null;
  department: string | null;
  position: string | null;
  existingUserId: string | null;
}
export interface AddedUser {
  id: string;
  fullName: string;
  email: string;
}

const MIN_KEY = 3;
/** Đăng nhập SSO lại (im lặng khi phiên AMS của trình duyệt còn) để lấy token AMS mới, rồi quay về trang Người dùng. */
const REFRESH_URL = SSO_LOGIN_URL + '?returnTo=' + encodeURIComponent('/admin/users');

interface SearchState {
  key: string;
  loading: boolean;
  rows: AmsOperator[] | null;
  error: ApiError | null;
}

function SearchError({ error, onManual }: { error: ApiError; onManual: () => void }) {
  if (error.code === 'AMS_SESSION_EXPIRED')
    return (
      <Alert
        className="ui-ams-alert"
        type="warning"
        showIcon
        title={error.message}
        action={
          <Button size="small" href={REFRESH_URL}>
            Làm mới phiên AMS
          </Button>
        }
      />
    );
  return (
    <Alert
      className="ui-ams-alert"
      type="warning"
      showIcon
      title={error.message}
      action={
        <Button size="small" onClick={onManual}>
          Thêm theo mã nhân viên
        </Button>
      }
    />
  );
}

export function AmsUserPicker({ onAdded }: { onAdded: (user: AddedUser) => void }) {
  const [tab, setTab] = useState<'search' | 'manual'>('search');
  const [q, setQ] = useState('');
  const [search, setSearch] = useState<SearchState>({ key: '', loading: false, rows: null, error: null });
  const [adding, setAdding] = useState('');
  const [m, setM] = useState({ employeeCode: '', fullName: '', email: '', isSystemAdmin: false, canCreateProject: false });
  const seq = useRef(0);

  useEffect(() => {
    const key = q.trim();
    const my = ++seq.current;
    if (key.length < MIN_KEY) {
      setSearch({ key, loading: false, rows: null, error: null });
      return;
    }
    setSearch((s) => ({ ...s, key, loading: true, error: null }));
    const timer = setTimeout(() => {
      get<{ operators: AmsOperator[] }>('/admin/sso/operators?q=' + encodeURIComponent(key))
        .then((r) => my === seq.current && setSearch({ key, loading: false, rows: r.operators, error: null }))
        .catch((e) => my === seq.current && setSearch({ key, loading: false, rows: null, error: e instanceof ApiError ? e : new ApiError((e as Error).message, 0) }));
    }, 300);
    return () => clearTimeout(timer);
  }, [q]);

  const add = async (op: AmsOperator) => {
    setAdding(op.amsId);
    try {
      // Máy chủ tìm lại trên AMS theo đúng khóa đã tìm và lấy dữ liệu của AMS (không dùng dữ liệu hiển thị ở đây)
      const r = await post<{ user: AddedUser }>('/admin/users/sso', { amsId: op.amsId, q: search.key });
      onAdded(r.user);
    } catch (e) {
      useStore.getState().toast((e as Error).message, 'error');
    } finally {
      setAdding('');
    }
  };

  const columns: Column<AmsOperator>[] = [
    {
      key: 'name',
      title: 'Họ tên',
      primary: true,
      className: () => 'ui-name',
      render: (o) => (
        <>
          {o.fullName}
          <small className="ui-sub">{[o.employeeCode ? 'Mã NV ' + o.employeeCode : '', o.position].filter(Boolean).join(' · ') || '—'}</small>
        </>
      ),
    },
    { key: 'department', title: 'Phòng ban', render: (o) => o.department ?? '—' },
    { key: 'email', title: 'Email', className: () => 'ui-break', render: (o) => o.email ?? o.username ?? '—' },
    {
      key: 'actions',
      title: '',
      actions: true,
      className: () => 'ui-row-actions',
      render: (o) =>
        o.existingUserId ? (
          <Pill value="Đã có tài khoản" color="green" />
        ) : (
          <Button size="small" type="primary" aria-label={'Thêm ' + o.fullName} loading={adding === o.amsId} disabled={!!adding && adding !== o.amsId} onClick={() => void add(o)}>
            Thêm
          </Button>
        ),
    },
  ];

  const results =
    search.key.length < MIN_KEY ? (
      <p className="ui-ams-hint">Nhập tối thiểu 3 ký tự để tìm</p>
    ) : search.loading ? (
      <Loading message="Đang tìm..." />
    ) : search.error ? (
      <SearchError error={search.error} onManual={() => setTab('manual')} />
    ) : !search.rows?.length ? (
      <Empty message="Không tìm thấy nhân viên" />
    ) : (
      <DataTable columns={columns} rows={search.rows} rowKey={(o) => o.amsId} cards size="small" paginate={false} />
    );

  const searchPane = (
    <div className="ui-ams-search">
      <Input
        className="ui-search ui-ams-input"
        allowClear
        prefix={<SearchOutlined />}
        aria-label="Tìm nhân viên trên AMS"
        placeholder="Tìm theo họ tên, mã nhân viên, email, phòng ban"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {results}
    </div>
  );

  const manualPane = (
    <>
      <Note>
        Dùng khi không tìm được trên AMS. Tài khoản tự gắn với AMS ở lần đăng nhập SSO đầu tiên của nhân viên có mã này. Để trống email thì mã nhân viên được dùng làm tên đăng nhập hiển thị.
      </Note>
      <FormGrid>
        <FormField label="Mã nhân viên" required htmlFor="f-sso-code">
          <Input id="f-sso-code" required maxLength={50} autoCapitalize="none" spellCheck={false} value={m.employeeCode} onChange={(e) => setM({ ...m, employeeCode: e.target.value })} />
        </FormField>
        <FormField label="Họ tên" required htmlFor="f-sso-name">
          <Input id="f-sso-name" required maxLength={200} value={m.fullName} onChange={(e) => setM({ ...m, fullName: e.target.value })} />
        </FormField>
        <FormField label="Email (không bắt buộc)" wide htmlFor="f-sso-email">
          <Input id="f-sso-email" maxLength={320} autoCapitalize="none" spellCheck={false} value={m.email} onChange={(e) => setM({ ...m, email: e.target.value })} />
        </FormField>
      </FormGrid>
      <Space orientation="vertical">
        <Checkbox checked={m.isSystemAdmin} onChange={(e) => setM({ ...m, isSystemAdmin: e.target.checked })}>
          Quản trị hệ thống
        </Checkbox>
        <Checkbox checked={m.canCreateProject} onChange={(e) => setM({ ...m, canCreateProject: e.target.checked })}>
          Được tạo gói thầu
        </Checkbox>
      </Space>
    </>
  );

  return (
    <Modal
      title="Thêm người dùng từ AMS"
      wide
      focusInput
      submitText="Thêm người dùng"
      // đã gõ ở thẻ "Thêm theo mã nhân viên" (kể cả khi đang xem thẻ tìm) → hỏi trước khi đóng (T20)
      dirty={!!(m.employeeCode.trim() || m.fullName.trim() || m.email.trim())}
      onSubmit={
        tab === 'manual'
          ? async () => {
              const r = await post<{ user: AddedUser }>('/admin/users/sso', {
                employeeCode: m.employeeCode,
                fullName: m.fullName,
                email: m.email.trim() || undefined,
                isSystemAdmin: m.isSystemAdmin,
                canCreateProject: m.canCreateProject,
              });
              onAdded(r.user);
            }
          : undefined
      }
    >
      <Tabs
        className="ui-ams-tabs"
        activeKey={tab}
        onChange={(k) => setTab(k === 'manual' ? 'manual' : 'search')}
        items={[
          { key: 'search', label: 'Tìm trên AMS', children: searchPane },
          { key: 'manual', label: 'Thêm theo mã nhân viên', children: manualPane },
        ]}
      />
    </Modal>
  );
}
