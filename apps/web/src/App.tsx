/**
 * Khung ứng dụng (PLAN §8.1, §8.3): sidebar xanh đậm 3 nhóm như v8 (+ Quản trị), topbar breadcrumb "ACT Group / <trang>"
 * + logo, menu người dùng, tìm nhanh Ctrl+K, "Làm mới dữ liệu", số phiên bản; lazy load theo nhóm trang; menu lọc theo quyền.
 * Bỏ: Sao lưu, Nhập bản sao, dải "Dữ liệu riêng trên thiết bị này", "Dữ liệu cục bộ", "Dữ liệu & chia sẻ", minh họa.
 */
import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { BrowserRouter, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { MODULE_KEYS, groups, normalized, shortRow, type ModuleKey } from '@goithau/shared';
import { DialogHost, Icon, Modal, Toast, Empty } from './ui';
import { canNow, refreshAll, useStore } from './store';
import { post } from './lib/api';
import { Account, ForceChangePassword, Login } from './pages/Login';
import { Catalog, Dashboard } from './pages/Dashboard';
import { tabLabel } from './pages/ProjectPage';

const ProjectPage = lazy(() => import('./pages/ProjectPage').then((m) => ({ default: m.ProjectPage })));
const ModuleRoute = lazy(() => import('./pages/modules/ModulePage').then((m) => ({ default: m.ModuleRoute })));
const FinanceRoute = lazy(() => import('./pages/modules/Finance').then((m) => ({ default: () => <m.FinancePage p={null} /> })));
const History = lazy(() => import('./pages/History').then((m) => ({ default: m.History })));
const Admin = lazy(() => import('./pages/admin/Admin').then((m) => ({ default: m.Admin })));

const NAV = new Map(groups.flatMap(([, entries]) => entries.map(([k, l]) => [k, l] as const)));
/** Đường dẫn của mục menu v8. */
const pathOf = (key: string) => (key === 'home' ? '/' : key === 'projects' ? '/projects' : key === 'finance' ? '/finance' : key === 'history' ? '/history' : `/m/${key}`);
/** Phân hệ cần Xem để hiện mục menu (ở ít nhất một gói hoặc Tất cả gói). */
const moduleOfNav = (key: string): ModuleKey | null => (['home', 'projects'].includes(key) ? null : (MODULE_KEYS as string[]).includes(key) ? (key as ModuleKey) : null);

function useVisibleMenu() {
  const projects = useStore((s) => s.projects);
  const boot = useStore((s) => s.boot);
  return groups
    .map(([group, entries]) => [group, entries.filter(([key]) => {
      const m = moduleOfNav(key);
      if (!m) return true;
      return boot?.user.isSystemAdmin || canNow(null, m, 'view') || projects.some((p) => canNow(p.id, m, 'view'));
    })] as const)
    .filter(([, e]) => e.length);
}

function Sidebar({ onNavigate }: { onNavigate: () => void }) {
  const menu = useVisibleMenu();
  const boot = useStore((s) => s.boot);
  const location = useLocation();
  const active = (key: string) => {
    const p = location.pathname;
    if (key === 'home') return p === '/';
    if (key === 'projects') return p.startsWith('/projects');
    return p === pathOf(key);
  };
  return (
    <aside className="sidebar" aria-label="Điều hướng chính">
      <div className="brand">
        <img className="brand-logo" src="/act-group-logo.jpg" alt="Logo ACT Group" />
        <div>
          <strong>ACT Group</strong>
          <small>Quản trị gói thầu</small>
        </div>
      </div>
      <div className="sidebody">
        {menu.map(([group, entries]) => (
          <div className="nav-group" key={group}>
            <div className="nav-title">{group}</div>
            {entries.map(([key, label, icon]) => (
              <NavLink key={key} to={pathOf(key)} end={key === 'home'} onClick={onNavigate} className={'nav-btn ' + (active(key) ? 'active' : '')} aria-current={active(key) ? 'page' : undefined}>
                <Icon name={icon} />
                {label}
              </NavLink>
            ))}
          </div>
        ))}
        {boot?.user.isSystemAdmin ? (
          <div className="nav-group">
            <div className="nav-title">Quản trị</div>
            <NavLink to="/admin/users" onClick={onNavigate} className={({ isActive }) => 'nav-btn ' + (isActive || location.pathname.startsWith('/admin') ? 'active' : '')}>
              <Icon name="users" />
              Quản trị hệ thống
            </NavLink>
          </div>
        ) : null}
      </div>
      <div className="sidefoot">
        <span className="local-dot" />
        <div>
          <b>{boot?.user.fullName}</b>
          <small>Phiên bản {boot?.appVersion}</small>
        </div>
      </div>
    </aside>
  );
}

function Breadcrumb() {
  const location = useLocation();
  const projects = useStore((s) => s.projects);
  const parts = location.pathname.split('/').filter(Boolean);
  let title = 'Tổng quan';
  if (parts[0] === 'projects') title = parts[1] ? (projects.find((p) => p.id === parts[1])?.code || projects.find((p) => p.id === parts[1])?.title || 'Gói thầu') + (parts[2] ? ' · ' + tabLabel(parts[2]) : '') : 'Danh mục gói thầu';
  else if (parts[0] === 'm') title = NAV.get(parts[1] ?? '') ?? '';
  else if (parts[0] === 'finance') title = NAV.get('finance')!;
  else if (parts[0] === 'history') title = NAV.get('history')!;
  else if (parts[0] === 'admin') title = 'Quản trị hệ thống';
  else if (parts[0] === 'account') title = 'Tài khoản';
  useEffect(() => {
    document.title = title + ' · ACT Group · Quản trị gói thầu';
  }, [title]);
  return (
    <span className="breadcrumb">
      <span>ACT Group</span>
      <span className="sep">/</span>
      <strong>{title}</strong>
    </span>
  );
}

function UserMenu() {
  const boot = useStore((s) => s.boot);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  return (
    <div className="ui-usermenu">
      <button type="button" className="btn top-btn" onClick={() => setOpen(!open)} aria-expanded={open} aria-haspopup="menu">
        <span className="avatar">{(boot?.user.fullName ?? '?').split(' ').slice(-1)[0]![0]!.toUpperCase()}</span>
        <span className="secondary-top">{boot?.user.fullName}</span>
      </button>
      {open ? (
        <div className="ui-menu" role="menu" onMouseLeave={() => setOpen(false)}>
          <button type="button" role="menuitem" onClick={() => (setOpen(false), navigate('/account'))}>
            Tài khoản & đổi mật khẩu
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() =>
              post('/auth/logout').finally(() => {
                useStore.setState({ status: 'login', boot: null, bundles: {}, projects: [] });
                navigate('/');
              })
            }
          >
            Đăng xuất
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** Tìm nhanh Ctrl+K: gói và trang trong dữ liệu đã được phép (PLAN §8.5). */
function CommandPalette({ onClose }: { onClose: () => void }) {
  const projects = useStore((s) => s.projects);
  const menu = useVisibleMenu();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const items = useMemo(() => {
    const pages = menu.flatMap(([, entries]) => entries.map(([key, label]) => ({ label, hint: 'Trang', to: pathOf(key) })));
    const ps = projects.map((p) => ({ label: shortRow(p), hint: [p.client, p.province].filter(Boolean).join(' · '), to: `/projects/${p.id}` }));
    const n = normalized(q);
    return [...pages, ...ps].filter((i) => normalized(i.label + ' ' + i.hint).includes(n)).slice(0, 30);
  }, [q, projects, menu]);
  const go = (to: string) => (navigate(to), onClose());
  return (
    <div className="ui-palette" role="dialog" aria-label="Tìm nhanh" onClick={onClose}>
      <div className="ui-palette-box" onClick={(e) => e.stopPropagation()}>
        <input
          autoFocus
          placeholder="Tìm gói thầu hoặc trang… (Esc để đóng)"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onClose();
            if (e.key === 'Enter' && items[0]) go(items[0].to);
          }}
        />
        <div className="ui-palette-list">
          {items.length ? (
            items.map((i) => (
              <button type="button" key={i.to} onClick={() => go(i.to)}>
                <b>{i.label}</b>
                <small>{i.hint}</small>
              </button>
            ))
          ) : (
            <Empty message="Không có kết quả." />
          )}
        </div>
      </div>
    </div>
  );
}

function Shell() {
  const [open, setOpen] = useState(false);
  const [palette, setPalette] = useState(false);
  const updated = useStore((s) => s.updatedNotice);
  const checkVersions = useStore((s) => s.checkVersions);
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    useStore.setState({ navigate });
  }, [navigate]);
  // chuyển trang đóng mọi hộp thoại (PLAN §8.3)
  useEffect(() => {
    useStore.getState().closeDialog();
    setOpen(false);
    window.scrollTo?.(0, 0);
  }, [location.pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette(true);
      }
    };
    const onFocus = () => void checkVersions();
    window.addEventListener('keydown', onKey);
    window.addEventListener('focus', onFocus);
    const t = setInterval(() => void checkVersions(), 60_000);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('focus', onFocus);
      clearInterval(t);
    };
  }, [checkVersions]);
  return (
    <div className={'shell ' + (open ? 'open' : '')}>
      <Sidebar onNavigate={() => setOpen(false)} />
      <div className="workspace">
        <header className="topbar">
          <button type="button" className="icon-btn menu" aria-label="Mở điều hướng" onClick={() => setOpen(!open)}>
            <Icon name="menu" />
          </button>
          <Breadcrumb />
          <div className="topright">
            <button type="button" className="btn top-btn" title="Tìm nhanh (Ctrl+K)" aria-label="Tìm nhanh" onClick={() => setPalette(true)}>
              <Icon name="grid" />
              <span className="secondary-top">Tìm nhanh</span>
            </button>
            <button
              type="button"
              className="btn top-btn"
              title="Làm mới dữ liệu"
              aria-label="Làm mới dữ liệu"
              onClick={() => refreshAll().then(() => (useStore.setState({ updatedNotice: false }), useStore.getState().toast('Đã làm mới dữ liệu.')))}
            >
              <Icon name="history" />
              <span className="secondary-top">Làm mới dữ liệu</span>
            </button>
            <UserMenu />
            <img className="header-logo" src="/act-group-logo.jpg" alt="ACT Group" />
          </div>
        </header>
        {updated ? (
          <div className="local-notice ui-updated" role="status">
            <span>
              <strong>Dữ liệu vừa được cập nhật.</strong> Màn hình đã tải lại theo thay đổi mới nhất trên máy chủ.
            </span>
            <button type="button" className="btn" onClick={() => useStore.setState({ updatedNotice: false })}>
              Đã hiểu
            </button>
          </div>
        ) : null}
        <main id="main">
          <Suspense fallback={<Empty message="Đang tải…" />}>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/projects" element={<Catalog />} />
              <Route path="/projects/:id" element={<ProjectPage />} />
              <Route path="/projects/:id/:tab" element={<ProjectPage />} />
              <Route path="/m/:module" element={<ModuleRoute />} />
              <Route path="/finance" element={<FinanceRoute />} />
              <Route path="/history" element={<History />} />
              <Route path="/admin" element={<Navigate to="/admin/users" replace />} />
              <Route path="/admin/:section" element={<Admin />} />
              <Route path="/account" element={<Account />} />
              <Route path="/login" element={<Navigate to="/" replace />} />
              <Route path="*" element={<Empty message="Không tìm thấy trang." />} />
            </Routes>
          </Suspense>
        </main>
      </div>
      {palette ? <CommandPalette onClose={() => setPalette(false)} /> : null}
    </div>
  );
}

export default function App() {
  const status = useStore((s) => s.status);
  const load = useStore((s) => s.load);
  useEffect(() => {
    load().catch(() => useStore.getState().toast('Không kết nối được máy chủ.'));
    const onError = (e: ErrorEvent) => void post('/client-errors', { message: e.message, stack: e.error?.stack, url: location.href }).catch(() => undefined);
    window.addEventListener('error', onError);
    return () => window.removeEventListener('error', onError);
  }, [load]);
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      {status === 'loading' ? <Empty message="Đang tải…" /> : status === 'login' ? <Login /> : status === 'password' ? <ForceChangePassword /> : <Shell />}
      <DialogHost />
      <Toast />
    </BrowserRouter>
  );
}

export { Modal };
