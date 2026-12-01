/**
 * Ma trận quyền (PLAN §10.1): mỗi vai trò mẫu × mỗi route trong ROUTE_RULES × gói được gán / không gán →
 * kỳ vọng tính bằng `decide()` (cùng `can()`), gọi API thật kiểm mã trạng thái (không 2xx khi bị từ chối).
 * Kèm: quyền mức trường tài chính, nhật ký/tệp không lộ phân hệ không được Xem, chống leo thang khi gán thành viên.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ROLE_TEMPLATES, registerTypes } from '@goithau/shared';
import { ROUTE_RULES, decide } from '../src/common/route-rules';
import { AccessService } from '../src/common/access';
import { PrismaService } from '../src/common/prisma.service';
import { addRecord, assign, bundle, closeApp, createProject, getApp, prisma, resetDb, roleId, userAgent, type TestAgent } from './helpers';

let app: Awaited<ReturnType<typeof getApp>>;
let admin: TestAgent;
let pA: string;
let pB: string;
const access = new AccessService(prisma as unknown as PrismaService);

beforeAll(async () => {
  app = await getApp();
  await resetDb();
  ({ ag: admin } = await userAgent(app, { email: 'root@test.local', admin: true }));
  pA = (await createProject(admin, { code: 'A-1', title: 'Gói A' })).id;
  pB = (await createProject(admin, { code: 'B-1', title: 'Gói B' })).id;
  await addRecord(admin, pA, 'revenue', { title: 'Nghiệm thu đợt 1', due: '2026-11-01', amount: 5000000000, status: 'Đã ghi nhận' });
  await addRecord(admin, pA, 'invoice', { title: 'HĐ 004', status: 'Đã xuất', date: '2026-10-01', due: '2026-12-31', amount: 100, vat: 10 });
});
afterAll(async () => {
  await closeApp();
  await prisma.$disconnect();
});

/** Đường dẫn cụ thể cho route mẫu. */
function concrete(path: string, projectId: string) {
  return path
    .replace(':id', projectId)
    .replace(':type', 'docs')
    .replace(':recordId', '00000000-0000-4000-8000-000000000001')
    .replace(':kind', 'quan-he')
    .replace(':nodeId', '00000000-0000-4000-8000-000000000002')
    .replace(':assignmentId', '00000000-0000-4000-8000-000000000003')
    .replace(':userId', '00000000-0000-4000-8000-000000000004');
}

describe('ma trận quyền theo ROUTE_RULES', () => {
  for (const tpl of ROLE_TEMPLATES) {
    it(`vai trò "${tpl.name}" gán ở gói A`, async () => {
      const email = 'r' + ROLE_TEMPLATES.indexOf(tpl) + '@test.local';
      const { ag, user } = await userAgent(app, { email });
      await assign(user.id, pA, tpl.name);
      const actor = await access.actorFor((await prisma.user.findUniqueOrThrow({ where: { id: user.id } }))!);
      for (const [key, rule] of Object.entries(ROUTE_RULES)) {
        if (rule.kind !== 'module' || rule.scope !== 'project') continue;
        const [method, path] = key.split(' ') as [string, string];
        for (const pid of [pA, pB]) {
          const params: Record<string, string> = { id: pid, type: 'docs' };
          const expected = decide(rule, actor, params);
          const url = concrete(path, pid);
          // version -1: thao tác có kiểm version dừng ở 409 (không phá dữ liệu dùng cho các test sau)
          const b = { version: -1 };
          const call = method === 'GET' ? ag.get(url) : method === 'POST' ? ag.post(url, b) : method === 'PUT' ? ag.put(url, b) : method === 'PATCH' ? ag.patch(url, b) : ag.del(url, b);
          const res = await call;
          if (expected === 'ok') expect([200, 201, 400, 404, 409], `${tpl.name} ${key} ${pid === pA ? 'A' : 'B'} → ${res.status} ${JSON.stringify(res.body).slice(0, 120)}`).toContain(res.status);
          else expect(res.status, `${tpl.name} ${key} ${pid === pA ? "A" : "B"} kỳ vọng ${expected} ${JSON.stringify(res.body)}`).toBe(expected);
        }
      }
      // route quản trị luôn bị từ chối
      expect((await ag.get('/api/admin/users')).status).toBe(403);
    });
  }
});

describe('quyền mức trường & dữ liệu tổng hợp', () => {
  it('"Nhập liệu" không thấy trường giá trị, P&L, nhật ký tài chính; sửa gói không ghi đè trường giá trị', async () => {
    const { ag, user } = await userAgent(app, { email: 'nhaplieu@test.local' });
    await assign(user.id, pA, 'Nhập liệu');
    const boot = (await ag.get('/api/bootstrap')).body;
    expect(boot.projects.map((p: any) => p.id)).toEqual([pA]);
    const p = boot.projects[0];
    expect(p.contract).toBeUndefined();
    expect(p.contractGross).toBeUndefined();
    expect(boot.digests[pA].financial).toBeNull();
    expect((await ag.get('/api/finance')).status).toBe(403);
    const b = await bundle(ag, pA);
    expect(b.rows.some((r) => ['revenue', 'invoice'].includes(r.type))).toBe(false);
    const audit = (await ag.get(`/api/audit?projectId=${pA}`)).body.rows;
    expect(audit.some((r: any) => r.module === 'finance')).toBe(false);
    expect(audit.some((r: any) => r.action === 'Tạo gói thầu')).toBe(true);
    // "Nhập liệu" không có Sửa project → 403
    expect((await ag.put(`/api/projects/${pA}`, { fields: { title: 'x' }, version: 1 })).status).toBe(403);
  });

  it('Quản lý gói không có finance Sửa (vai trò tùy chỉnh) → sửa gói giữ nguyên trường giá trị', async () => {
    const { ag, user } = await userAgent(app, { email: 'qlkhongtc@test.local' });
    const role = await admin.post('/api/admin/roles', { name: 'Quản lý không tài chính', grid: { project: { view: true, edit: true }, gates: { view: true }, finance: { view: true } } });
    expect(role.status, JSON.stringify(role.body)).toBe(201);
    await prisma.userProjectRole.create({ data: { id: crypto.randomUUID(), userId: user.id, projectId: pA, roleId: role.body.id } });
    const b = await bundle(ag, pA);
    const p = b.rows.find((r) => r.type === 'project');
    expect(p.contract).toBe(10000000000);
    const r = await ag.put(`/api/projects/${pA}`, { fields: { ...p, title: 'Gói A sửa', contractStatus: 'Chưa có thông tin', contractGross: '', contractVat: '', contract: 0, budget: 1 }, version: p.version });
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    const after = r.body.recordPatch.projects.upsert[0];
    expect(after.title).toBe('Gói A sửa');
    expect(after.contract).toBe(10000000000);
    expect(after.budget).toBe(8000000000);
  });

  it('chống leo thang: Quản lý gói chỉ gán vai trò nằm trong quyền mình, tại chính gói, không tự gán', async () => {
    const { ag, user } = await userAgent(app, { email: 'qlg@test.local' });
    await assign(user.id, pA, 'Quản lý gói');
    const { user: target } = await userAgent(app, { email: 'target@test.local' });
    const ok = await ag.post(`/api/projects/${pA}/members`, { userId: target.id, roleId: await roleId('Nhập liệu') });
    expect(ok.status, JSON.stringify(ok.body)).toBe(201);
    const self = await ag.post(`/api/projects/${pA}/members`, { userId: user.id, roleId: await roleId('Chỉ xem') });
    expect(self.body.message).toBe('Không tự sửa quyền của mình.');
    const bigger = await admin.post('/api/admin/roles', { name: 'Toàn quyền nhật ký', grid: { history: { view: true }, members: { view: true, edit: true }, project: { view: true, edit: true, delete: true }, gates: { view: true, edit: true, advance: true }, finance: { view: true, edit: true, delete: true }, docs: { view: true, edit: true, delete: true }, coord: { view: true, edit: true, delete: true } } });
    const okBigger = await ag.post(`/api/projects/${pA}/members`, { userId: target.id, roleId: bigger.body.id });
    expect(okBigger.status).toBe(201);
    const { user: entry } = await userAgent(app, { email: 'entry@test.local' });
    await assign(entry.id, pA, 'Chỉ xem');
    const limited = await admin.post('/api/admin/roles', { name: 'Thành viên hạn chế', grid: { project: { view: true }, members: { view: true, edit: true } } });
    await prisma.userProjectRole.create({ data: { id: crypto.randomUUID(), userId: entry.id, projectId: pA, roleId: limited.body.id } });
    const { ag: entryAg } = await userAgent(app, { email: 'entry@test.local' });
    const escalate = await entryAg.post(`/api/projects/${pA}/members`, { userId: target.id, roleId: await roleId('Quản lý gói') });
    expect(escalate.body.message).toBe('Vai trò có quyền vượt quá quyền của bạn tại gói thầu này.');
    // ngoài gói → 404 (không lộ gói)
    expect((await ag.post(`/api/projects/${pB}/members`, { userId: target.id, roleId: await roleId('Chỉ xem') })).status).toBe(404);
  });

  it('người ngoài gói không thấy gói (404) và không có trong danh mục', async () => {
    const { ag } = await userAgent(app, { email: 'outsider@test.local' });
    expect((await ag.get(`/api/projects/${pA}/bundle`)).status).toBe(404);
    expect((await ag.get('/api/bootstrap')).body.projects).toEqual([]);
    expect((await ag.get(`/api/registers/docs?scope=all`)).status).toBe(403);
  });

  it('"Tất cả gói" (Ban lãnh đạo) thấy mọi gói, chỉ đọc', async () => {
    const { ag, user } = await userAgent(app, { email: 'bld@test.local' });
    await assign(user.id, null, 'Ban lãnh đạo');
    const boot = (await ag.get('/api/bootstrap')).body;
    expect(boot.projects.map((p: any) => p.id).sort()).toEqual([pA, pB].sort());
    expect(boot.digests[pA].financial.revenue).toBe(5000000000);
    expect((await addRecord(ag, pA, 'docs', { title: 'x', kind: 'Pháp lý', status: 'Chưa nộp' })).status).toBe(403);
    const reg = await ag.get('/api/registers/revenue?scope=all');
    expect(reg.body.rows.filter((r: any) => r.type === 'revenue')).toHaveLength(1);
  });
});

describe('tệp đính kèm', () => {
  it('tải lên / danh sách / xem trước / tải về / xóa; chỉ xem không tải lên; magic bytes', async () => {
    const doc = await addRecord(admin, pA, 'docs', { title: 'Hợp đồng', kind: 'Hợp đồng / Phụ lục', status: 'Đã ký' });
    const up = await admin.raw
      .post('/api/files')
      .set('x-goithau-csrf', '1')
      .field('projectId', pA)
      .field('recordType', 'docs')
      .field('recordId', doc.body.id)
      .attach('file', Buffer.from('Nội dung biên bản'), { filename: 'Biên bản.txt', contentType: 'text/plain' });
    expect(up.status, JSON.stringify(up.body)).toBe(201);
    expect(up.body.file.fileName).toBe('Biên bản.txt');
    const fake = await admin.raw
      .post('/api/files')
      .set('x-goithau-csrf', '1')
      .field('projectId', pA)
      .field('recordType', 'docs')
      .field('recordId', doc.body.id)
      .attach('file', Buffer.from('<html>'), { filename: 'gia.pdf', contentType: 'application/pdf' });
    expect(fake.body.message).toBe('Nội dung tệp không khớp với đuôi tệp.');
    const list = await admin.get(`/api/files?projectId=${pA}&recordType=docs&recordId=${doc.body.id}`);
    expect(list.body.files).toHaveLength(1);
    const id = list.body.files[0].id;
    const dl = await admin.get(`/api/files/${id}/download`);
    expect(dl.headers['content-disposition']).toMatch(/^attachment/);
    expect(dl.headers['content-security-policy']).toContain('sandbox');
    const pv = await admin.get(`/api/files/${id}/preview`);
    expect(pv.headers['content-type']).toContain('text/plain');
    const { ag: viewer, user } = await userAgent(app, { email: 'viewer@test.local' });
    await assign(user.id, pA, 'Chỉ xem');
    const denied = await viewer.raw
      .post('/api/files')
      .set('x-goithau-csrf', '1')
      .field('projectId', pA)
      .field('recordType', 'docs')
      .field('recordId', doc.body.id)
      .attach('file', Buffer.from('x'), { filename: 'a.txt' });
    expect(denied.status).toBe(403);
    expect((await viewer.get(`/api/files/${id}/download`)).status).toBe(200);
    expect((await viewer.del(`/api/files/${id}`)).status).toBe(403);
    expect((await admin.del(`/api/files/${id}`)).status).toBe(200);
  });
});

describe('ROUTE_RULES', () => {
  it('mọi route của app đã khai báo quyền', async () => {
    const server = app.getHttpAdapter().getInstance() as { _router?: { stack: { route?: { path: string; methods: Record<string, boolean> } }[] }; router?: { stack: { route?: { path: string; methods: Record<string, boolean> } }[] } };
    const stack = (server.router ?? server._router)?.stack ?? [];
    const routes = stack.filter((l) => l.route).flatMap((l) => Object.keys(l.route!.methods).map((m) => `${m.toUpperCase()} ${l.route!.path}`));
    expect(routes.length).toBeGreaterThan(40);
    for (const r of routes) expect(ROUTE_RULES[r], r).toBeDefined();
    expect(registerTypes.length).toBe(30);
  });
});
