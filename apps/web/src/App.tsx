/**
 * Khung ứng dụng trên Ant Design 6 (quyết định T14): Layout chuẩn — thanh điều hướng bên trái màu tối như v8 (T16) gồm 3 nhóm menu v8
 * (+ Quản trị), header có breadcrumb "ACT Group / <trang>", tìm nhanh Ctrl+K, "Làm mới dữ liệu", menu người dùng; chân trang
 * có số phiên bản. Máy tính (≥ 992px): thanh điều hướng thu gọn còn biểu tượng / mở rộng bằng nút trên header (T15), trạng thái
 * nhớ theo trình duyệt; header đứng yên, chỉ vùng nội dung bên dưới cuộn (T18). Điện thoại/máy tính bảng (< 992px): menu thành
 * ngăn kéo (nút "Mở điều hướng"), cuộn cả trang như cũ. Lazy load theo nhóm
 * trang; menu lọc theo quyền. Chức năng giữ nguyên PLAN §8.1, §8.3.
 */
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { BrowserRouter, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Alert, Avatar, Breadcrumb, Button, Drawer, Dropdown, Grid, Input, Layout, Menu, Modal as AntModal, type InputRef, type MenuProps } from 'antd';
import { MenuFoldOutlined, MenuOutlined, MenuUnfoldOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import { MODULE_KEYS, groups, normalized, shortRow, type ModuleKey } from '@goithau/shared';
import { DialogHost, Empty, Icon, Loading, Toast } from './ui';
import { canNow, refreshAll, useStore } from './store';
import { post } from './lib/api';
import { Account, ForceChangePassword, Login, clearSsoError, logout, readSsoError, ssoErrorMessage } from './pages/Login';
import { Catalog, Dashboard } from './pages/Dashboard';
import { NAV, tabLabel } from './lib/nav';
import { NAV_COLORS } from './theme';

const ProjectPage = lazy(() => import('./pages/ProjectPage').then((m) => ({ default: m.ProjectPage })));
const ModuleRoute = lazy(() => import('./pages/modules/ModulePage').then((m) => ({ default: m.ModuleRoute })));
const FinanceRoute = lazy(() => import('./pages/modules/Finance').then((m) => ({ default: () => <m.FinancePage p={null} /> })));
const History = lazy(() => import('./pages/History').then((m) => ({ default: m.History })));
const Admin = lazy(() => import('./pages/admin/Admin').then((m) => ({ default: m.Admin })));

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

/**
 * Trạng thái thu gọn thanh điều hướng (T15): chỉ là tiện ích hiển thị của từng người xem, lưu `localStorage` của trình
 * duyệt — không phải dữ liệu nghiệp vụ. Trình duyệt chặn bộ nhớ (cửa sổ riêng tư…) → mặc định mở rộng, không báo lỗi.
 */
const SIDER_KEY = 'goithau.sider.collapsed';
function readSiderCollapsed() {
  try {
    return window.localStorage.getItem(SIDER_KEY) === '1';
  } catch {
    return false;
  }
}
function writeSiderCollapsed(collapsed: boolean) {
  try {
    window.localStorage.setItem(SIDER_KEY, collapsed ? '1' : '0');
  } catch {
    /* không lưu được thì chỉ giữ trong phiên hiện tại */
  }
}

/** Mục menu đang chọn theo đường dẫn. */
function activeKey(pathname: string) {
  if (pathname === '/') return 'home';
  if (pathname.startsWith('/projects')) return 'projects';
  if (pathname.startsWith('/admin')) return 'admin';
  if (pathname.startsWith('/m/')) return pathname.split('/')[2] ?? '';
  return pathname.split('/')[1] ?? '';
}

function Brand() {
  return (
    <div className="ui-brand">
      <img className="ui-brand-logo" src="/act-group-logo.jpg" alt="Logo ACT Group" />
      <div>
        <strong>ACT Group</strong>
        <small>Quản trị gói thầu</small>
      </div>
    </div>
  );
}

function NavMenu({ onNavigate }: { onNavigate: () => void }) {
  const menu = useVisibleMenu();
  const boot = useStore((s) => s.boot);
  const location = useLocation();
  const items: MenuProps['items'] = [
    ...menu.map(([group, entries]) => ({
      type: 'group' as const,
      key: 'g-' + group,
      label: group,
      children: entries.map(([key, label, icon]) => ({
        key,
        icon: <Icon name={icon} />,
        label: (
          <NavLink to={pathOf(key)} end={key === 'home'}>
            {label}
          </NavLink>
        ),
      })),
    })),
    ...(boot?.user.isSystemAdmin
      ? [
          {
            type: 'group' as const,
            key: 'g-admin',
            label: 'Quản trị',
            children: [{ key: 'admin', icon: <Icon name="users" />, label: <NavLink to="/admin/users">Quản trị hệ thống</NavLink> }],
          },
        ]
      : []),
  ];
  return (
    <nav className="ui-nav" aria-label="Điều hướng chính">
      <Menu mode="inline" theme="dark" items={items} selectedKeys={[activeKey(location.pathname)]} onClick={onNavigate} />
    </nav>
  );
}

function usePageTitle() {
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
  return title;
}

function UserMenu({ compact }: { compact: boolean }) {
  const boot = useStore((s) => s.boot);
  const navigate = useNavigate();
  const name = boot?.user.fullName ?? '?';
  return (
    <Dropdown
      trigger={['click']}
      placement="bottomRight"
      menu={{
        items: [
          { key: 'account', label: boot?.user.authSource === 'sso' ? 'Tài khoản' : 'Tài khoản & đổi mật khẩu' },
          { type: 'divider' },
          { key: 'logout', label: 'Đăng xuất', danger: true },
        ],
        onClick: ({ key }) => {
          if (key === 'account') navigate('/account');
          // phiên SSO: máy chủ trả ssoLogoutUrl → điều hướng toàn trang để đăng xuất luôn khỏi AMS (T23)
          else void logout(() => navigate('/'));
        },
      }}
    >
      <Button type="text" className="ui-user-btn" aria-label={'Tài khoản: ' + name}>
        <Avatar size={28} style={{ background: '#e8efff', color: '#1d4fd1', fontWeight: 600 }}>
          {name.split(' ').slice(-1)[0]![0]!.toUpperCase()}
        </Avatar>
        {compact ? null : <span>{name}</span>}
      </Button>
    </Dropdown>
  );
}

/** Tìm nhanh Ctrl+K: gói và trang trong dữ liệu đã được phép (PLAN §8.5). */
function CommandPalette({ onClose }: { onClose: () => void }) {
  const projects = useStore((s) => s.projects);
  const menu = useVisibleMenu();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const input = useRef<InputRef>(null);
  const items = useMemo(() => {
    const pages = menu.flatMap(([, entries]) => entries.map(([key, label]) => ({ label, hint: 'Trang', to: pathOf(key) })));
    const ps = projects.map((p) => ({ label: shortRow(p), hint: [p.client, p.province].filter(Boolean).join(' · '), to: `/projects/${p.id}` }));
    const n = normalized(q);
    return [...pages, ...ps].filter((i) => normalized(i.label + ' ' + i.hint).includes(n)).slice(0, 30);
  }, [q, projects, menu]);
  const go = (to: string) => (navigate(to), onClose());
  return (
    <AntModal open title="Tìm nhanh" footer={null} onCancel={onClose} afterOpenChange={(o) => o && input.current?.focus()} width={620}>
      <Input
        ref={input}
        autoFocus
        size="large"
        prefix={<SearchOutlined />}
        placeholder="Tìm gói thầu hoặc trang… (Esc để đóng)"
        aria-label="Tìm gói thầu hoặc trang"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && items[0]) go(items[0].to);
        }}
      />
      <div className="ui-palette-list">
        {items.length ? (
          items.map((i) => (
            <button type="button" className="ui-palette-item" key={i.to} onClick={() => go(i.to)}>
              <b>{i.label}</b>
              <small>{i.hint}</small>
            </button>
          ))
        ) : (
          <Empty message="Không có kết quả." />
        )}
      </div>
    </AntModal>
  );
}

function Shell() {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readSiderCollapsed);
  const [palette, setPalette] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const updated = useStore((s) => s.updatedNotice);
  const checkVersions = useStore((s) => s.checkVersions);
  const boot = useStore((s) => s.boot);
  const navigate = useNavigate();
  const location = useLocation();
  const title = usePageTitle();
  const screens = Grid.useBreakpoint();
  const desktop = screens.lg !== false;
  useEffect(() => {
    useStore.setState({ navigate });
  }, [navigate]);
  // chuyển trang đóng mọi hộp thoại (PLAN §8.3)
  useEffect(() => {
    useStore.getState().closeDialog();
    setOpen(false);
    window.scrollTo?.(0, 0);
    bodyRef.current?.scrollTo?.(0, 0);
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
  const refresh = () => refreshAll().then(() => (useStore.setState({ updatedNotice: false }), useStore.getState().toast('Đã làm mới dữ liệu.', 'success')));
  useEffect(() => writeSiderCollapsed(collapsed), [collapsed]);
  const toggleSider = () => setCollapsed((c) => !c);
  const siderLabel = collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng';
  return (
    <Layout className={desktop ? 'ui-shell ui-shell-fixed' : 'ui-shell'} hasSider={desktop}>
      {desktop ? (
        <Layout.Sider id="ui-sider" className="ui-sider" theme="dark" width={248} collapsedWidth={80} collapsible collapsed={collapsed} trigger={null}>
          <Brand />
          <NavMenu onNavigate={() => undefined} />
        </Layout.Sider>
      ) : null}
      <Layout>
        <Layout.Header className="ui-header">
          <div className="ui-header-left">
            {desktop ? (
              <Button
                type="text"
                className="ui-sider-toggle"
                icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                aria-label={siderLabel}
                title={siderLabel}
                aria-expanded={!collapsed}
                aria-controls="ui-sider"
                onClick={toggleSider}
              />
            ) : (
              <>
                <Button type="text" icon={<MenuOutlined />} aria-label="Mở điều hướng" aria-expanded={open} onClick={() => setOpen(true)} />
                <img className="ui-header-logo" src="/act-group-logo.jpg" alt="ACT Group" />
              </>
            )}
            {desktop ? <Breadcrumb items={[{ title: 'ACT Group' }, { title: <strong>{title}</strong> }]} /> : <span className="ui-header-title">{title}</span>}
          </div>
          <div className="ui-header-right">
            <Button icon={<SearchOutlined />} title="Tìm nhanh (Ctrl+K)" aria-label="Tìm nhanh" onClick={() => setPalette(true)}>
              {desktop ? 'Tìm nhanh' : null}
            </Button>
            <Button icon={<ReloadOutlined />} title="Làm mới dữ liệu" aria-label="Làm mới dữ liệu" onClick={refresh}>
              {desktop ? 'Làm mới dữ liệu' : null}
            </Button>
            <UserMenu compact={!desktop} />
          </div>
        </Layout.Header>
        <div className="ui-body" ref={bodyRef}>
          {updated ? (
            <Alert
              className="ui-updated"
              type="info"
              showIcon
              role="status"
              title={
                <span>
                  <strong>Dữ liệu vừa được cập nhật.</strong> Màn hình đã tải lại theo thay đổi mới nhất trên máy chủ.
                </span>
              }
              action={
                <Button size="small" onClick={() => useStore.setState({ updatedNotice: false })}>
                  Đã hiểu
                </Button>
              }
            />
          ) : null}
          <Layout.Content className="ui-content">
            <div id="main" className="ui-main">
              <Suspense fallback={<Loading />}>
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
            </div>
          </Layout.Content>
          <Layout.Footer className="ui-footer">
            ACT Group · Quản trị gói thầu · {boot?.user.fullName} · Phiên bản {boot?.appVersion}
          </Layout.Footer>
        </div>
      </Layout>
      {desktop ? null : (
        <Drawer
          open={open}
          placement="left"
          size={280}
          onClose={() => setOpen(false)}
          title={<Brand />}
          closable={{ 'aria-label': 'Đóng điều hướng' }}
          rootClassName="ui-nav-drawer"
          styles={{ body: { padding: 0, background: NAV_COLORS.bg }, header: { padding: 0, background: NAV_COLORS.bg } }}
        >
          <NavMenu onNavigate={() => setOpen(false)} />
        </Drawer>
      )}
      {palette ? <CommandPalette onClose={() => setPalette(false)} /> : null}
    </Layout>
  );
}

export default function App() {
  const status = useStore((s) => s.status);
  const load = useStore((s) => s.load);
  // Lỗi SSO khi vẫn còn phiên (vd. "Làm mới phiên AMS" thất bại): báo bằng thông báo ngắn rồi bỏ khỏi địa chỉ
  useEffect(() => {
    if (status !== 'ready') return;
    const message = ssoErrorMessage(readSsoError());
    clearSsoError();
    if (message) useStore.getState().toast(message, 'error');
  }, [status]);
  useEffect(() => {
    load().catch(() => useStore.getState().toast('Không kết nối được máy chủ.', 'error'));
    const onError = (e: ErrorEvent) => void post('/client-errors', { message: e.message, stack: e.error?.stack, url: location.href }).catch(() => undefined);
    window.addEventListener('error', onError);
    return () => window.removeEventListener('error', onError);
  }, [load]);
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      {status === 'loading' ? <Loading /> : status === 'login' ? <Login /> : status === 'password' ? <ForceChangePassword /> : <Shell />}
      <DialogHost />
      <Toast />
    </BrowserRouter>
  );
}
