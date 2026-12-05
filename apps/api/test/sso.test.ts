/**
 * Đăng nhập SSO qua AMS (T23) với AMS giả lập: bắt đầu/callback/state, quy tắc vào được (đã thêm + có quyền), gắn theo mã
 * nhân viên, tài khoản SSO không có mật khẩu, đăng xuất qua AMS, tìm/thêm người dùng từ AMS bằng token SSO của quản trị.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import { agent, assign, closeApp, getApp, prisma, resetDb, userAgent, type TestAgent } from './helpers';
import { startFakeAms, type FakeAms } from './fake-ams';
import { openToken } from '../src/common/ams';
import { safeReturnTo } from '../src/modules/auth.module';

const CLIENT_ID = 'GOITHAU_TEST';
const REDIRECT_URI = 'http://localhost:5173/api/auth/sso/callback';
const ENV_KEYS = ['SSO_CLIENT_ID', 'AMS_API_URL', 'SSO_REDIRECT_URI', 'SSO_TOKEN_KEY', 'PASSWORD_LOGIN_ENABLED'] as const;
const savedEnv: Record<string, string | undefined> = {};
const NO_PASSWORD = 'Tài khoản đăng nhập bằng AMS (SSO) không có mật khẩu trong phần mềm. Đổi mật khẩu tại AMS.';

let app: Awaited<ReturnType<typeof getApp>>;
let ams: FakeAms;
let boss: TestAgent;

/** Trọn vòng SSO: /sso/login → AMS Authorize (chọn thẳng người dùng mẫu) → /sso/callback. */
async function ssoLogin(operId: number, opts: { ag?: TestAgent; returnTo?: string } = {}) {
  const ag = opts.ag ?? agent(app);
  const start = await ag.get('/api/auth/sso/login' + (opts.returnTo !== undefined ? '?returnTo=' + encodeURIComponent(opts.returnTo) : ''));
  expect(start.status).toBe(302);
  const authorize = new URL(start.headers.location);
  authorize.searchParams.set('as', String(operId));
  const fromAms = await fetch(authorize, { redirect: 'manual' });
  expect(fromAms.status).toBe(302);
  const back = new URL(fromAms.headers.get('location')!);
  expect(back.origin + back.pathname).toBe(REDIRECT_URI);
  const res = await ag.get(back.pathname + back.search);
  expect(res.status).toBe(302);
  return { ag, location: String(res.headers.location) };
}

const auditRows = (action: string) => prisma.auditLog.findMany({ where: { action }, orderBy: { id: 'asc' } });

beforeAll(async () => {
  for (const k of ENV_KEYS) savedEnv[k] = process.env[k];
  ams = await startFakeAms({ clientId: CLIENT_ID, redirectUri: REDIRECT_URI, logoutRedirect: 'http://localhost:5173/login' });
  process.env.SSO_CLIENT_ID = CLIENT_ID;
  process.env.AMS_API_URL = ams.url;
  process.env.SSO_REDIRECT_URI = REDIRECT_URI;
  process.env.SSO_TOKEN_KEY = randomBytes(32).toString('base64');
  delete process.env.PASSWORD_LOGIN_ENABLED;
  app = await getApp();
  await resetDb();
  ({ ag: boss } = await userAgent(app, { email: 'boss@test.local', admin: true, canCreate: true }));
});

afterAll(async () => {
  for (const k of ENV_KEYS) if (savedEnv[k] === undefined) delete process.env[k];
  else process.env[k] = savedEnv[k];
  await ams?.close();
  await closeApp();
  await prisma.$disconnect();
});

describe('SSO qua AMS — đăng nhập (T23)', () => {
  it('options; tắt đăng nhập mật khẩu → 403, nhưng chỉ có hiệu lực khi SSO đã bật', async () => {
    expect((await agent(app).get('/api/auth/options')).body).toMatchObject({ sso: true, password: true });
    process.env.PASSWORD_LOGIN_ENABLED = 'false';
    try {
      expect((await agent(app).get('/api/auth/options')).body).toMatchObject({ sso: true, password: false });
      const r = await agent(app).post('/api/auth/login', { email: 'boss@test.local', password: 'Matkhau@123' });
      expect(r.status).toBe(403);
      expect(r.body.code).toBe('PASSWORD_LOGIN_DISABLED');
      process.env.SSO_CLIENT_ID = '';
      expect((await agent(app).get('/api/auth/options')).body).toMatchObject({ sso: false, password: true });
      expect((await agent(app).post('/api/auth/login', { email: 'boss@test.local', password: 'Matkhau@123' })).status).toBe(200);
      expect((await agent(app).get('/api/auth/sso/login')).headers.location).toBe('/?sso_error=disabled');
    } finally {
      process.env.SSO_CLIENT_ID = CLIENT_ID;
      delete process.env.PASSWORD_LOGIN_ENABLED;
    }
  });

  it('bắt đầu: chuyển sang AMS Authorize đúng tham số + cookie trạng thái; returnTo chỉ nhận đường dẫn nội bộ', async () => {
    const r = await agent(app).get('/api/auth/sso/login?returnTo=' + encodeURIComponent('//evil.example/x'));
    expect(r.status).toBe(302);
    const loc = new URL(r.headers.location);
    expect(loc.origin + loc.pathname).toBe(ams.url + 'Sso/Authorize');
    expect(loc.searchParams.get('client_id')).toBe(CLIENT_ID);
    expect(loc.searchParams.get('redirect_uri')).toBe(REDIRECT_URI);
    expect(loc.searchParams.get('response_type')).toBe('code');
    expect(loc.searchParams.get('state')).toMatch(/^[0-9a-f]{64}$/);
    const cookie = ([] as string[]).concat(r.headers['set-cookie'] ?? []).find((c) => c.startsWith('goithau_sso='))!;
    expect(cookie).toMatch(/Path=\/api\/auth\/sso/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    const saved = JSON.parse(Buffer.from(decodeURIComponent(cookie.split(';')[0]!.slice('goithau_sso='.length)), 'base64url').toString('utf8'));
    expect(saved.s).toBe(loc.searchParams.get('state'));
    expect(saved.r).toBe('/');
    for (const bad of ['//evil.example', '/\\evil.example', 'https://evil.example', 'evil', '/api/auth/sso/logout', '/a\u0000b', ''])
      expect(safeReturnTo(bad)).toBe('/');
    expect(safeReturnTo('/projects/abc?tab=1')).toBe('/projects/abc?tab=1');
  });

  it('callback thiếu cookie/sai state/thiếu code → failed, không tạo phiên, không gọi AMS', async () => {
    const before = await prisma.session.count();
    const a = agent(app);
    expect((await a.get('/api/auth/sso/callback?code=abc&state=def')).headers.location).toBe('/?sso_error=failed');
    const start = await a.get('/api/auth/sso/login');
    const state = new URL(start.headers.location).searchParams.get('state')!;
    expect((await a.get(`/api/auth/sso/callback?code=abc&state=${'0'.repeat(64)}`)).headers.location).toBe('/?sso_error=failed');
    // cookie trạng thái đã bị xóa sau lần callback trước → state đúng cũng không dùng lại được
    expect((await a.get(`/api/auth/sso/callback?code=abc&state=${state}`)).headers.location).toBe('/?sso_error=failed');
    await a.get('/api/auth/sso/login');
    expect((await a.get('/api/auth/sso/callback?error=access_denied')).headers.location).toBe('/?sso_error=failed');
    expect((await a.get('/api/auth/me')).status).toBe(401);
    expect(await prisma.session.count()).toBe(before);
  });

  it('người chưa được thêm vào phần mềm → no_access + nhật ký "Đăng nhập SSO bị từ chối" tra được theo mã NV', async () => {
    const { ag, location } = await ssoLogin(102);
    expect(location).toBe('/?sso_error=no_access');
    expect((await ag.get('/api/auth/me')).status).toBe(401);
    const denied = await auditRows('Đăng nhập SSO bị từ chối');
    expect(denied.at(-1)!.detail).toContain('Trần Thị Kế Hoạch');
    expect(denied.at(-1)!.detail).toContain('Chưa được thêm vào phần mềm');
    const found = await boss.get('/api/admin/audit?q=act002');
    expect(found.body.rows.some((r: { action: string }) => r.action === 'Đăng nhập SSO bị từ chối')).toBe(true);
  });

  it('thêm theo mã NV → đăng nhập SSO gắn AMS; chưa có quyền (kể cả vai trò rỗng) → no_access; có quyền → vào được', async () => {
    const created = await boss.post('/api/admin/users/sso', { employeeCode: 'act002', fullName: 'Trần Thị Kế Hoạch' });
    expect(created.status).toBe(201);
    expect(created.body.user).toMatchObject({ email: 'act002', authSource: 'sso', employeeCode: 'act002', ssoBound: false, mustChangePassword: false });
    const id = created.body.user.id as string;
    expect((await boss.post('/api/admin/users/sso', { employeeCode: 'ACT002', fullName: 'Trùng mã' })).body.message).toBe('Mã nhân viên đã được dùng cho tài khoản khác.');
    expect((await boss.post('/api/admin/users/sso', { employeeCode: 'NV 01', fullName: 'Mã có dấu cách' })).body.message).toBe(
      'Vui lòng nhập email (mã nhân viên không dùng làm tên đăng nhập được).',
    );
    expect((await boss.post('/api/admin/users/sso', { employeeCode: 'ACT0X', fullName: 'Trùng email', email: 'BOSS@test.local' })).body.message).toBe(
      'Email hoặc tên đăng nhập đã được dùng cho tài khoản khác.',
    );

    // Lần đầu: gắn AMS theo mã NV (không phân biệt hoa thường) nhưng chưa có quyền → no_access
    expect((await ssoLogin(102)).location).toBe('/?sso_error=no_access');
    let user = await prisma.user.findUniqueOrThrow({ where: { id } });
    expect(user.ssoSubject).toBe('102');
    expect(user.department).toBe('Phòng Kế hoạch'); // phòng ban lấy theo AMS ngay khi gắn
    expect(user.lastLoginAt).toBeNull(); // bị từ chối → chưa tính là đăng nhập
    expect((await auditRows('Gắn tài khoản AMS')).at(-1)!.detail).toContain('act002');
    expect((await auditRows('Đăng nhập SSO bị từ chối')).at(-1)!.detail).toContain('Chưa được phân quyền');

    // Vai trò không có quyền nào không tính
    const empty = await boss.post('/api/admin/roles', { name: 'Vai trò rỗng', grid: {} });
    expect(empty.status).toBe(201);
    expect((await boss.post('/api/admin/assignments', { userId: id, projectId: null, roleId: empty.body.id })).status).toBe(201);
    expect((await ssoLogin(102)).location).toBe('/?sso_error=no_access');

    await assign(id, null, 'Chỉ xem');
    const { ag, location } = await ssoLogin(102, { returnTo: '/projects' });
    expect(location).toBe('/projects');
    const boot = await ag.get('/api/bootstrap');
    expect(boot.status).toBe(200);
    expect(boot.body.user).toMatchObject({ id, authSource: 'sso', employeeCode: 'act002', mustChangePassword: false });
    user = await prisma.user.findUniqueOrThrow({ where: { id } });
    expect(user.department).toBe('Phòng Kế hoạch');
    expect(user.lastLoginAt).not.toBeNull();
    const session = await prisma.session.findFirstOrThrow({ where: { userId: id, revokedAt: null } });
    expect(session.authMethod).toBe('sso');
    expect(session.amsToken).toBeNull(); // không phải quản trị → không lưu token AMS
    expect((await auditRows('Đăng nhập')).at(-1)!.detail).toBe('act002 · SSO');
  });

  it('tài khoản SSO không có mật khẩu: không đăng nhập mật khẩu, không đổi/đặt lại mật khẩu', async () => {
    const user = await prisma.user.findFirstOrThrow({ where: { email: 'act002' } });
    const login = await agent(app).post('/api/auth/login', { email: 'act002', password: 'Matkhau@123' });
    expect(login.status).toBe(401);
    expect(login.body.message).toBe('Email hoặc mật khẩu không đúng.');
    await prisma.authThrottle.deleteMany({});
    const { ag } = await ssoLogin(102);
    const change = await ag.post('/api/auth/change-password', { currentPassword: 'x', newPassword: 'Moi@123456' });
    expect(change.status).toBe(400);
    expect(change.body.message).toBe(NO_PASSWORD);
    const reset = await boss.post(`/api/admin/users/${user.id}/reset-password`, {});
    expect(reset.status).toBe(400);
    expect(reset.body.message).toBe(NO_PASSWORD);
    // CSDL chặn tài khoản SSO có mật khẩu và tài khoản mật khẩu gắn AMS (không liên kết)
    await expect(prisma.user.update({ where: { id: user.id }, data: { passwordHash: 'x' } })).rejects.toThrow();
    const pw = await prisma.user.findFirstOrThrow({ where: { email: 'boss@test.local' } });
    await expect(prisma.user.update({ where: { id: pw.id }, data: { ssoSubject: '999' } })).rejects.toThrow();
  });

  it('đăng xuất: phiên SSO trả ssoLogoutUrl, phiên mật khẩu thì không; /sso/logout thu hồi phiên rồi sang AMS chỉ kèm client_id', async () => {
    const { ag } = await ssoLogin(102);
    const out = await ag.post('/api/auth/logout', {});
    expect(out.body).toMatchObject({ success: true, ssoLogoutUrl: '/api/auth/sso/logout' });
    expect((await ag.get('/api/auth/me')).status).toBe(401);
    const pw = await userAgent(app, { email: 'nhanvien@test.local' });
    const pwOut = await pw.ag.post('/api/auth/logout', {});
    expect(pwOut.body.ssoLogoutUrl).toBeUndefined();

    const again = await ssoLogin(102);
    const r = await again.ag.get('/api/auth/sso/logout');
    expect(r.status).toBe(302);
    expect(r.headers.location).toBe(`${ams.url}Sso/Logout?client_id=${CLIENT_ID}`);
    expect((await again.ag.get('/api/auth/me')).status).toBe(401);
  });

  it('tài khoản bị khóa → locked', async () => {
    const user = await prisma.user.findFirstOrThrow({ where: { email: 'act002' } });
    expect((await boss.post(`/api/admin/users/${user.id}/lock`, {})).status).toBe(200);
    expect((await ssoLogin(102)).location).toBe('/?sso_error=locked');
    expect((await auditRows('Đăng nhập SSO bị từ chối')).at(-1)!.detail).toContain('Tài khoản đang bị khóa');
    expect((await boss.post(`/api/admin/users/${user.id}/unlock`, {})).status).toBe(200);
  });
});

describe('SSO qua AMS — quản trị tìm và thêm người dùng (T23)', () => {
  let ssoAdmin: TestAgent;

  beforeAll(async () => {
    const r = await boss.post('/api/admin/users/sso', { employeeCode: 'ACT001', fullName: 'Quản trị AMS', isSystemAdmin: true });
    expect(r.status).toBe(201);
    const login = await ssoLogin(101);
    expect(login.location).toBe('/');
    ssoAdmin = login.ag;
  });

  it('token AMS của quản trị lưu mã hóa (không lưu token thô)', async () => {
    const admin = await prisma.user.findFirstOrThrow({ where: { ssoSubject: '101' } });
    const s = await prisma.session.findFirstOrThrow({ where: { userId: admin.id, revokedAt: null }, orderBy: { createdAt: 'desc' } });
    expect(s.authMethod).toBe('sso');
    expect(s.amsToken).toMatch(/^v1\./);
    expect(s.amsTokenExpiresAt!.getTime()).toBeGreaterThan(Date.now());
    const plain = openToken(s.amsToken!, s.tokenHash);
    expect(plain).toBeTruthy();
    expect(s.amsToken).not.toContain(plain!);
    expect(openToken(s.amsToken!, 'khac-phien')).toBeNull(); // AAD = token_hash của phiên
  });

  it('tìm trên AMS: bỏ tài khoản AMS đã khóa, đánh dấu người đã có tài khoản; kiểm độ dài khóa tìm', async () => {
    expect((await ssoAdmin.get('/api/admin/sso/operators?q=ke')).body.message).toBe('Nhập từ 3 đến 100 ký tự để tìm.');
    const r = await ssoAdmin.get('/api/admin/sso/operators?q=' + encodeURIComponent('Phòng Kế hoạch'));
    expect(r.status).toBe(200);
    const byId = Object.fromEntries((r.body.operators as { amsId: string }[]).map((o) => [o.amsId, o]));
    const existing = await prisma.user.findFirstOrThrow({ where: { ssoSubject: '102' } });
    expect(byId['102']).toMatchObject({ employeeCode: 'ACT002', fullName: 'Trần Thị Kế Hoạch', existingUserId: existing.id });
    expect(byId['104']).toMatchObject({ employeeCode: 'ACT004', username: 'nhanvien.moi', email: null, department: 'Phòng Kế hoạch', position: 'Nhân viên', existingUserId: null });
    expect((await ssoAdmin.get('/api/admin/sso/operators?q=nghi%20viec')).body.operators).toEqual([]);
  });

  it('thêm từ kết quả AMS: máy chủ tìm lại và dùng dữ liệu AMS (bỏ qua dữ liệu client gửi); trùng → 400', async () => {
    const before = ams.searchCalls;
    const r = await ssoAdmin.post('/api/admin/users/sso', { amsId: '104', q: 'Phòng Kế hoạch', fullName: 'Tên client tự đặt', email: 'gia@x.test' });
    expect(r.status).toBe(201);
    expect(r.body.user).toMatchObject({ fullName: 'Phạm Thị Nhân Viên', email: 'nhanvien.moi', employeeCode: 'ACT004', department: 'Phòng Kế hoạch', ssoBound: true, amsId: '104', authSource: 'sso' });
    expect(ams.searchCalls).toBe(before + 1);
    expect(ams.lastSearchKey).toBe('Phòng Kế hoạch');
    expect((await auditRows('Tạo người dùng')).at(-1)!.detail).toBe('nhanvien.moi · SSO · Mã NV ACT004 · AMS 104');
    expect((await ssoAdmin.post('/api/admin/users/sso', { amsId: '104', q: 'Phòng Kế hoạch' })).body.message).toBe('Nhân viên này đã có tài khoản trong phần mềm.');
    expect((await ssoAdmin.post('/api/admin/users/sso', { amsId: '103', q: 'Phòng Kế hoạch' })).body.message).toBe('Không tìm thấy nhân viên này trên AMS. Tìm lại rồi thử thêm.');
    expect((await ssoAdmin.post('/api/admin/users/sso', { amsId: '105', q: 'nghiviec' })).body.message).toBe('Không tìm thấy nhân viên này trên AMS. Tìm lại rồi thử thêm.');
    // Người vừa thêm chưa có quyền → đăng nhập SSO bị từ chối
    expect((await ssoLogin(104)).location).toBe('/?sso_error=no_access');
  });

  it('lỗi tìm kiếm: không phải quản trị 403; phiên mật khẩu → AMS_TOKEN_MISSING; AMS từ chối / token hết hạn → mã lỗi đúng', async () => {
    const member = (await ssoLogin(102)).ag;
    expect((await member.get('/api/admin/sso/operators?q=Phòng')).status).toBe(403);
    expect((await member.post('/api/admin/users/sso', { employeeCode: 'ACT009', fullName: 'X' })).status).toBe(403);

    const pw = await boss.get('/api/admin/sso/operators?q=' + encodeURIComponent('Phòng Kế hoạch'));
    expect(pw.status).toBe(400);
    expect(pw.body.code).toBe('AMS_TOKEN_MISSING');

    ams.rejectSystems = true;
    try {
      const rej = await ssoAdmin.get('/api/admin/sso/operators?q=' + encodeURIComponent('Phòng Kế hoạch'));
      expect(rej.status).toBe(502);
      expect(rej.body.code).toBe('AMS_REJECTED');
    } finally {
      ams.rejectSystems = false;
    }

    // Hạn lưu trong phiên đã qua → báo hết hạn, không gọi AMS
    const admin = await prisma.user.findFirstOrThrow({ where: { ssoSubject: '101' } });
    const calls = ams.searchCalls;
    await prisma.session.updateMany({ where: { userId: admin.id, revokedAt: null }, data: { amsTokenExpiresAt: new Date(Date.now() - 1000) } });
    const local = await ssoAdmin.get('/api/admin/sso/operators?q=' + encodeURIComponent('Phòng Kế hoạch'));
    expect(local.body.code).toBe('AMS_SESSION_EXPIRED');
    expect(ams.searchCalls).toBe(calls);
    await prisma.session.updateMany({ where: { userId: admin.id, revokedAt: null }, data: { amsTokenExpiresAt: new Date(Date.now() + 3600_000) } });

    // AMS báo token hết hạn (-2) → AMS_SESSION_EXPIRED; đăng nhập SSO lại (làm mới phiên AMS) là tìm được tiếp
    ams.expireTokens();
    expect((await ssoAdmin.get('/api/admin/sso/operators?q=' + encodeURIComponent('Phòng Kế hoạch'))).body.code).toBe('AMS_SESSION_EXPIRED');
    const fresh = await ssoLogin(101, { ag: ssoAdmin, returnTo: '/admin/users' });
    expect(fresh.location).toBe('/admin/users');
    expect((await ssoAdmin.get('/api/admin/sso/operators?q=' + encodeURIComponent('Phòng Kế hoạch'))).status).toBe(200);
  });

  it('gỡ gắn AMS: thu hồi phiên, tài khoản quay lại chờ gắn; chỉ sửa mã NV khi chưa gắn; không tự gỡ', async () => {
    const target = await prisma.user.findFirstOrThrow({ where: { ssoSubject: '102' } });
    const member = (await ssoLogin(102)).ag;
    const un = await ssoAdmin.post(`/api/admin/users/${target.id}/sso-unbind`, {});
    expect(un.status).toBe(200);
    expect(un.body.user).toMatchObject({ ssoBound: false, amsId: null, employeeCode: 'act002' });
    expect((await member.get('/api/auth/me')).status).toBe(401);

    const body = { email: target.email, fullName: target.fullName, version: un.body.user.version };
    expect((await ssoAdmin.put(`/api/admin/users/${target.id}`, { ...body, employeeCode: 'ACT004' })).body.message).toBe('Mã nhân viên đã được dùng cho tài khoản khác.');
    const fixed = await ssoAdmin.put(`/api/admin/users/${target.id}`, { ...body, employeeCode: 'ACT006' });
    expect(fixed.status).toBe(200);
    expect(fixed.body.user.employeeCode).toBe('ACT006');
    // Người có mã ACT006 đăng nhập → gắn vào tài khoản này (vẫn giữ vai trò đã gán)
    expect((await ssoLogin(106)).location).toBe('/');
    expect((await prisma.user.findUniqueOrThrow({ where: { id: target.id } })).ssoSubject).toBe('106');

    const bound = await prisma.user.findFirstOrThrow({ where: { ssoSubject: '104' } });
    const edit = await ssoAdmin.put(`/api/admin/users/${bound.id}`, { email: bound.email, fullName: bound.fullName, employeeCode: 'ACT104' });
    expect(edit.body.message).toBe('Tài khoản đã gắn AMS — không sửa được mã nhân viên. Gỡ gắn AMS trước nếu cần sửa.');
    // Không gửi mã NV → giữ nguyên
    const keep = await ssoAdmin.put(`/api/admin/users/${bound.id}`, { email: bound.email, fullName: 'Phạm Thị Nhân Viên (đổi tên)' });
    expect(keep.status).toBe(200);
    expect(keep.body.user.employeeCode).toBe('ACT004');

    const self = await prisma.user.findFirstOrThrow({ where: { ssoSubject: '101' } });
    expect((await ssoAdmin.post(`/api/admin/users/${self.id}/sso-unbind`, {})).body.message).toBe('Không tự gỡ gắn AMS của tài khoản mình.');
    const pwUser = await prisma.user.findFirstOrThrow({ where: { email: 'boss@test.local' } });
    expect((await ssoAdmin.post(`/api/admin/users/${pwUser.id}/sso-unbind`, {})).body.message).toBe('Tài khoản chưa gắn với AMS.');
  });

  it('danh sách người dùng và nhật ký hệ thống có thông tin SSO', async () => {
    const list = await ssoAdmin.get('/api/admin/users');
    const sso = (list.body.users as { authSource: string; employeeCode: string | null }[]).filter((u) => u.authSource === 'sso');
    expect(sso.map((u) => u.employeeCode).sort()).toEqual(['ACT001', 'ACT004', 'ACT006']);
    const audit = await ssoAdmin.get('/api/admin/audit');
    const actions = new Set((audit.body.rows as { action: string }[]).map((r) => r.action));
    for (const a of ['Đăng nhập SSO bị từ chối', 'Gắn tài khoản AMS', 'Tạo người dùng', 'Đăng nhập']) expect(actions.has(a)).toBe(true);
    const settings = await ssoAdmin.get('/api/admin/settings');
    expect(settings.body.env).toMatchObject({ ssoEnabled: true, ssoClientId: CLIENT_ID, ssoRedirectUri: REDIRECT_URI, ssoTokenKey: true, passwordLoginEnabled: true });
  });
});
