/** Đăng nhập (mật khẩu + SSO qua AMS — T23), buộc đổi mật khẩu lần đầu, trang Tài khoản (PLAN §7.11, §8.6). */
import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Card, Form, Input, Typography, type InputRef } from 'antd';
import { LockOutlined, UserOutlined } from '@ant-design/icons';
import { useStore } from '../store';
import { get, post } from '../lib/api';
import { Btn, Facts, FormField, FormGrid, Loading, Note, PageHead, Panel, Stack } from '../ui';

/** Bắt đầu đăng nhập SSO (điều hướng toàn trang → máy chủ → AMS). */
export const SSO_LOGIN_URL = '/api/auth/sso/login';
/** Đăng xuất khỏi AMS (điều hướng toàn trang; AMS tự quay về trang đăng nhập đã đăng ký cho client). */
export const SSO_LOGOUT_URL = '/api/auth/sso/logout';

/** Thông điệp cho mã lỗi `?sso_error=` máy chủ trả về sau callback SSO (T23). */
export function ssoErrorMessage(code: string | null): string | null {
  if (code === 'no_access') return 'Bạn không có quyền truy cập phần mềm Quản trị gói thầu.';
  if (code === 'locked') return 'Tài khoản đang bị khóa. Vui lòng liên hệ quản trị viên.';
  if (code === 'disabled') return 'Đăng nhập SSO chưa được bật trên máy chủ.';
  if (code) return 'Đăng nhập SSO không thành công. Vui lòng thử lại.';
  return null;
}

/**
 * Địa chỉ bắt đầu SSO, kèm trang đang mở để quay lại sau khi đăng nhập (như đăng nhập mật khẩu giữ nguyên trang);
 * trang gốc / trang đăng nhập → máy chủ đưa về trang chủ.
 */
export function ssoLoginHref(): string {
  const url = new URL(window.location.href);
  url.searchParams.delete('sso_error');
  const here = url.pathname + url.search;
  return here === '/' || url.pathname === '/login' ? SSO_LOGIN_URL : SSO_LOGIN_URL + '?returnTo=' + encodeURIComponent(here);
}

/** Đọc `?sso_error=` (không sửa URL — xóa bằng `clearSsoError` trong effect, an toàn với StrictMode). */
export const readSsoError = () => new URLSearchParams(window.location.search).get('sso_error');
export function clearSsoError() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('sso_error')) return;
  url.searchParams.delete('sso_error');
  window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
}

/** Đăng xuất: phiên SSO → điều hướng toàn trang tới máy chủ để đăng xuất luôn khỏi AMS (hướng dẫn SSO §5). */
export async function logout(after?: () => void) {
  const r = await post<{ ssoLogoutUrl?: string }>('/auth/logout').catch(() => null);
  if (r?.ssoLogoutUrl) {
    window.location.assign(r.ssoLogoutUrl);
    return;
  }
  useStore.setState({ status: 'login', boot: null, bundles: {}, projects: [] });
  after?.();
}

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

/** Cách đăng nhập máy chủ đang bật; lỗi mạng → coi như chỉ có mật khẩu (như trước khi có SSO). */
function useLoginOptions() {
  const [options, setOptions] = useState<{ sso: boolean; password: boolean } | null>(null);
  useEffect(() => {
    let alive = true;
    get<{ sso: boolean; password: boolean }>('/auth/options')
      .then((r) => alive && setOptions({ sso: !!r.sso, password: !!r.password }))
      .catch(() => alive && setOptions({ sso: false, password: true }));
    return () => {
      alive = false;
    };
  }, []);
  return options;
}

/** Thông báo khi AMS đã xác thực nhưng phần mềm từ chối (chưa được thêm/chưa phân quyền, bị khóa) hoặc SSO lỗi. */
function SsoErrorAlert({ code }: { code: string }) {
  const title = ssoErrorMessage(code)!;
  if (code === 'no_access')
    return (
      <Alert
        className="ui-login-alert"
        type="warning"
        showIcon
        role="alert"
        title={title}
        description={
          <>
            <p className="ui-login-alert-text">
              Tài khoản AMS đã đăng nhập thành công nhưng chưa được thêm vào hoặc chưa được phân quyền. Vui lòng liên hệ quản trị hệ thống để được cấp quyền truy cập.
            </p>
            <Button size="small" href={SSO_LOGOUT_URL}>
              Đăng nhập bằng tài khoản AMS khác
            </Button>
          </>
        }
      />
    );
  return <Alert className="ui-login-alert" type="error" showIcon role="alert" title={title} />;
}

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [ssoError] = useState(readSsoError);
  const [showPassword, setShowPassword] = useState(false);
  const emailRef = useRef<InputRef>(null);
  const options = useLoginOptions();
  const load = useStore((s) => s.load);
  useEffect(clearSsoError, []);
  useEffect(() => {
    if (showPassword) emailRef.current?.focus();
  }, [showPassword]);
  const sso = !!options?.sso;
  const passwordOn = !!options?.password;
  // SSO bật: nút SSO là chính, biểu mẫu mật khẩu thu gọn (dự phòng); SSO tắt: biểu mẫu như trước
  const formVisible = passwordOn && (!sso || showPassword);
  return (
    <div className="ui-login">
      <Card className="ui-login-card">
        <LoginBrand />
        <Typography.Title level={3}>Đăng nhập</Typography.Title>
        {ssoError ? <SsoErrorAlert code={ssoError} /> : null}
        {options ? null : <Loading />}
        {sso ? (
          <div className="ui-login-sso">
            <Button type="primary" size="large" block href={ssoLoginHref()}>
              Đăng nhập bằng tài khoản AMS (SSO)
            </Button>
            {passwordOn && !showPassword ? (
              <Button type="link" block className="ui-login-switch" onClick={() => setShowPassword(true)}>
                Đăng nhập bằng mật khẩu
              </Button>
            ) : null}
          </div>
        ) : null}
        {formVisible ? (
          <form
            className={sso ? 'ui-login-password' : undefined}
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
            <Form layout="vertical" component={false}>
              {/* T17: nhận email hoặc tên đăng nhập (vd. "admin") — không dùng type="email" */}
              <Form.Item label="Email hoặc tên đăng nhập" htmlFor="login-email">
                <Input
                  id="login-email"
                  ref={emailRef}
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
            <Button type={sso ? 'default' : 'primary'} size="large" htmlType="submit" block loading={busy} style={{ marginTop: 16 }}>
              {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
            </Button>
          </form>
        ) : null}
        {options && !options.sso && !options.password ? <Alert className="ui-login-alert" type="error" showIcon title="Chưa có cách đăng nhập nào được bật trên máy chủ." /> : null}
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
          <Btn kind="link" onClick={() => void logout()}>
            Đăng xuất
          </Btn>
        </div>
      </Card>
    </div>
  );
}

export function Account() {
  const boot = useStore((s) => s.boot);
  const sso = boot?.user.authSource === 'sso';
  return (
    <>
      <PageHead title="Tài khoản" subtitle={sso ? 'Thông tin đăng nhập và phiên làm việc.' : 'Thông tin đăng nhập, đổi mật khẩu và phiên làm việc.'} />
      <Stack>
        <Panel title="Thông tin">
          <Facts
            items={[
              ['Họ tên', boot?.user.fullName],
              ['Email / tên đăng nhập', boot?.user.email],
              ...(sso
                ? ([
                    ['Đăng nhập bằng', 'Tài khoản AMS (SSO)'],
                    ['Mã nhân viên', boot?.user.employeeCode || '—'],
                  ] as [string, string][])
                : []),
              ['Quyền hệ thống', [boot?.user.isSystemAdmin ? 'Quản trị hệ thống' : '', boot?.user.canCreateProject ? 'Được tạo gói thầu' : ''].filter(Boolean).join(' · ') || '—'],
            ]}
          />
          {sso ? <Note className="ui-note-after">Tài khoản đăng nhập qua AMS không có mật khẩu trong phần mềm này. Đổi mật khẩu tại AMS.</Note> : null}
        </Panel>
        {sso ? null : (
          <Panel title="Đổi mật khẩu" subtitle="Đổi mật khẩu sẽ đăng xuất các phiên khác.">
            <ChangePasswordForm onDone={() => useStore.getState().toast('Đã đổi mật khẩu.', 'success')} />
          </Panel>
        )}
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
