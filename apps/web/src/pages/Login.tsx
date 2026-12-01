/** Đăng nhập, buộc đổi mật khẩu lần đầu, trang Tài khoản (PLAN §7.11, §8.6). */
import { useState } from 'react';
import { useStore } from '../store';
import { post } from '../lib/api';
import { Btn, PageHead, Panel } from '../ui';

export function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useStore((s) => s.load);
  return (
    <div className="ui-login">
      <form
        className="panel ui-login-card"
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
        <div className="brand ui-login-brand">
          <img className="brand-logo" src="/act-group-logo.jpg" alt="Logo ACT Group" />
          <div>
            <strong>ACT Group</strong>
            <small>Quản trị gói thầu</small>
          </div>
        </div>
        <h1>Đăng nhập</h1>
        <label className="field">
          <span>Email</span>
          <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          <span>Mật khẩu</span>
          <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <p className="form-error" role="alert">
          {error}
        </p>
        <button className="btn primary" type="submit" disabled={busy}>
          {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </button>
      </form>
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
      {first ? <p className="notes">Đây là lần đăng nhập đầu tiên với mật khẩu tạm. Vui lòng đặt mật khẩu mới (tối thiểu 8 ký tự).</p> : null}
      <div className="form-grid">
        <label className="field wide">
          <span>Mật khẩu hiện tại *</span>
          <input type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
        </label>
        <label className="field">
          <span>Mật khẩu mới *</span>
          <input type="password" autoComplete="new-password" required minLength={8} value={next} onChange={(e) => setNext(e.target.value)} />
        </label>
        <label className="field">
          <span>Nhập lại mật khẩu mới *</span>
          <input type="password" autoComplete="new-password" required minLength={8} value={again} onChange={(e) => setAgain(e.target.value)} />
        </label>
      </div>
      <p className="form-error" role="alert">
        {error}
      </p>
      <div className="actions">
        <button className="btn primary" type="submit">
          Đổi mật khẩu
        </button>
      </div>
    </form>
  );
}

export function ForceChangePassword() {
  const load = useStore((s) => s.load);
  return (
    <div className="ui-login">
      <div className="panel ui-login-card">
        <h1>Đổi mật khẩu</h1>
        <ChangePasswordForm first onDone={() => void load()} />
        <Btn onClick={() => post('/auth/logout').finally(() => useStore.getState().setStatus('login'))}>Đăng xuất</Btn>
      </div>
    </div>
  );
}

export function Account() {
  const boot = useStore((s) => s.boot);
  return (
    <>
      <PageHead title="Tài khoản" subtitle="Thông tin đăng nhập, đổi mật khẩu và phiên làm việc." />
      <div className="stack">
        <Panel title="Thông tin">
          <div className="project-facts">
            <div>
              <small>Họ tên</small>
              {boot?.user.fullName}
            </div>
            <div>
              <small>Email</small>
              {boot?.user.email}
            </div>
            <div>
              <small>Quyền hệ thống</small>
              {[boot?.user.isSystemAdmin ? 'Quản trị hệ thống' : '', boot?.user.canCreateProject ? 'Được tạo gói thầu' : ''].filter(Boolean).join(' · ') || '—'}
            </div>
          </div>
        </Panel>
        <Panel title="Đổi mật khẩu" subtitle="Đổi mật khẩu sẽ đăng xuất các phiên khác.">
          <div className="panel-body">
            <ChangePasswordForm onDone={() => useStore.getState().toast('Đã đổi mật khẩu.')} />
          </div>
        </Panel>
        <Panel
          title="Phiên đăng nhập"
          subtitle="Đăng xuất khỏi các thiết bị khác đang dùng tài khoản này."
          action={
            <Btn
              onClick={() =>
                post<{ revoked: number }>('/auth/logout-others')
                  .then((r) => useStore.getState().toast('Đã đăng xuất ' + r.revoked + ' phiên khác.'))
                  .catch((e) => useStore.getState().toast((e as Error).message))
              }
            >
              Đăng xuất các phiên khác
            </Btn>
          }
        />
      </div>
    </>
  );
}
