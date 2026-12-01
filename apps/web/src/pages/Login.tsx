/** Đăng nhập, buộc đổi mật khẩu lần đầu, trang Tài khoản (PLAN §7.11, §8.6). */
import { useState } from 'react';
import { Alert, Button, Card, Form, Input, Typography } from 'antd';
import { LockOutlined, UserOutlined } from '@ant-design/icons';
import { useStore } from '../store';
import { post } from '../lib/api';
import { Btn, Facts, FormField, FormGrid, Note, PageHead, Panel, Stack } from '../ui';

function LoginBrand() {
  return (
    <div className="ui-login-brand">
      <img src="/act-group-logo.jpg" alt="Logo ACT Group" />
      <div>
        <strong>ACT Group</strong>
        <small>Quản trị gói thầu</small>
      </div>
    </div>
  );
}

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useStore((s) => s.load);
  return (
    <div className="ui-login">
      <Card className="ui-login-card">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError('');
            try {
              const r = await post<{ mustChangePassword: boolean }>('/auth/login', { email, password });
              if (r.mustChangePassword) useStore.getState().setStatus('password');
              else await load();
            } catch (err) {
              setError((err as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <LoginBrand />
          <Typography.Title level={3}>Đăng nhập</Typography.Title>
          <Form layout="vertical" component={false}>
            {/* T17: nhận email hoặc tên đăng nhập (vd. "admin") — không dùng type="email" */}
            <Form.Item label="Email hoặc tên đăng nhập" htmlFor="login-email">
              <Input
                id="login-email"
                size="large"
                prefix={<UserOutlined />}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Form.Item>
            <Form.Item label="Mật khẩu" htmlFor="login-password">
              <Input.Password id="login-password" size="large" prefix={<LockOutlined />} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </Form.Item>
          </Form>
          {error ? <Alert className="ui-form-error" type="error" showIcon title={error} /> : null}
          <Button type="primary" size="large" htmlType="submit" block loading={busy} style={{ marginTop: 16 }}>
            {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
          </Button>
        </form>
      </Card>
    </div>
  );
}

function ChangePasswordForm({ onDone, first }: { onDone: () => void; first?: boolean }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  return (
    <form
      className="ui-password"
      onSubmit={async (e) => {
        e.preventDefault();
        setError('');
        if (next !== again) return setError('Mật khẩu nhập lại không khớp.');
        try {
          await post('/auth/change-password', { currentPassword: current, newPassword: next });
          onDone();
        } catch (err) {
          setError((err as Error).message);
        }
      }}
    >
      {first ? <Note>Đây là lần đăng nhập đầu tiên với mật khẩu tạm. Vui lòng đặt mật khẩu mới (tối thiểu 8 ký tự).</Note> : null}
      <FormGrid>
        <FormField label="Mật khẩu hiện tại" required wide htmlFor="pw-current">
          <Input.Password id="pw-current" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
        </FormField>
        <FormField label="Mật khẩu mới" required htmlFor="pw-next">
          <Input.Password id="pw-next" autoComplete="new-password" required minLength={8} value={next} onChange={(e) => setNext(e.target.value)} />
        </FormField>
        <FormField label="Nhập lại mật khẩu mới" required htmlFor="pw-again">
          <Input.Password id="pw-again" autoComplete="new-password" required minLength={8} value={again} onChange={(e) => setAgain(e.target.value)} />
        </FormField>
      </FormGrid>
      {error ? <Alert className="ui-form-error" type="error" showIcon title={error} /> : null}
      <Button type="primary" htmlType="submit" style={{ marginTop: 12 }}>
        Đổi mật khẩu
      </Button>
    </form>
  );
}

export function ForceChangePassword() {
  const load = useStore((s) => s.load);
  return (
    <div className="ui-login">
      <Card className="ui-login-card">
        <LoginBrand />
        <Typography.Title level={3}>Đổi mật khẩu</Typography.Title>
        <ChangePasswordForm first onDone={() => void load()} />
        <div style={{ marginTop: 12 }}>
          <Btn kind="link" onClick={() => post('/auth/logout').finally(() => useStore.getState().setStatus('login'))}>
            Đăng xuất
          </Btn>
        </div>
      </Card>
    </div>
  );
}

export function Account() {
  const boot = useStore((s) => s.boot);
  return (
    <>
      <PageHead title="Tài khoản" subtitle="Thông tin đăng nhập, đổi mật khẩu và phiên làm việc." />
      <Stack>
        <Panel title="Thông tin">
          <Facts
            items={[
              ['Họ tên', boot?.user.fullName],
              ['Email / tên đăng nhập', boot?.user.email],
              ['Quyền hệ thống', [boot?.user.isSystemAdmin ? 'Quản trị hệ thống' : '', boot?.user.canCreateProject ? 'Được tạo gói thầu' : ''].filter(Boolean).join(' · ') || '—'],
            ]}
          />
        </Panel>
        <Panel title="Đổi mật khẩu" subtitle="Đổi mật khẩu sẽ đăng xuất các phiên khác.">
          <ChangePasswordForm onDone={() => useStore.getState().toast('Đã đổi mật khẩu.', 'success')} />
        </Panel>
        <Panel
          title="Phiên đăng nhập"
          subtitle="Đăng xuất khỏi các thiết bị khác đang dùng tài khoản này."
          action={
            <Btn
              onClick={() =>
                post<{ revoked: number }>('/auth/logout-others')
                  .then((r) => useStore.getState().toast('Đã đăng xuất ' + r.revoked + ' phiên khác.', 'success'))
                  .catch((e) => useStore.getState().toast((e as Error).message, 'error'))
              }
            >
              Đăng xuất các phiên khác
            </Btn>
          }
        />
      </Stack>
    </>
  );
}
