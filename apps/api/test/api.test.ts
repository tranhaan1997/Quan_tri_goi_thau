/** Test tích hợp API (PLAN §10.1): luồng chính, quy tắc liên bản ghi, 409, idempotency, ghi đồng thời, nhập danh mục, sơ đồ, thùng rác. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { addRecord, agent, bundle, closeApp, createProject, getApp, prisma, resetDb, userAgent, type TestAgent } from './helpers';

let admin: TestAgent;
let app: Awaited<ReturnType<typeof getApp>>;

beforeAll(async () => {
  app = await getApp();
  await resetDb();
  ({ ag: admin } = await userAgent(app, { email: 'boss@test.local', admin: true, canCreate: true }));
});
afterAll(async () => {
  await closeApp();
  await prisma.$disconnect();
});

describe('đăng nhập & phiên', () => {
  it('health, sai mật khẩu, CSRF, buộc đổi mật khẩu lần đầu', async () => {
    const a = agent(app);
    expect((await a.get('/api/health')).body.status).toBe('ok');
    const bad = await a.post('/api/auth/login', { email: 'admin@test.local', password: 'sai' });
    expect(bad.status).toBe(401);
    expect(bad.body.message).toBe('Email hoặc mật khẩu không đúng.');
    const ok = await a.post('/api/auth/login', { email: 'ADMIN@test.local', password: 'Admin@12345' });
    expect(ok.body.mustChangePassword).toBe(true);
    expect((await a.get('/api/bootstrap')).body.code).toBe('MUST_CHANGE_PASSWORD');
    const noCsrf = await a.raw.post('/api/auth/change-password').send({ currentPassword: 'Admin@12345', newPassword: 'Moi@123456' });
    expect(noCsrf.status).toBe(403);
    expect((await a.post('/api/auth/change-password', { currentPassword: 'Admin@12345', newPassword: 'ngan' })).body.message).toBe('Mật khẩu cần tối thiểu 8 ký tự.');
    expect((await a.post('/api/auth/change-password', { currentPassword: 'Admin@12345', newPassword: 'Moi@123456' })).status).toBe(200);
    const boot = await a.get('/api/bootstrap');
    expect(boot.status).toBe(200);
    expect(boot.body.serverToday).toBe('2026-12-01');
    expect(boot.headers['x-perm-version']).toBeDefined();
  });

  it('sai 5 lần → khóa tạm (429), thông điệp không lộ email', async () => {
    const a = agent(app);
    for (let i = 0; i < 5; i++) expect((await a.post('/api/auth/login', { email: 'khongco@test.local', password: 'x' })).status).toBe(401);
    const locked = await a.post('/api/auth/login', { email: 'khongco@test.local', password: 'x' });
    expect(locked.status).toBe(429);
    await prisma.authThrottle.deleteMany({});
  });

  it('tên đăng nhập (T17): tạo người dùng bằng tên ngắn hoặc email, đăng nhập không phân biệt hoa thường, chặn sai dạng/trùng', async () => {
    const created = await admin.post('/api/admin/users', { email: 'kythuat', fullName: 'Kỹ thuật', password: 'Matkhau@123' });
    expect(created.status).toBe(201);
    expect(created.body.user.email).toBe('kythuat');
    expect((await admin.post('/api/admin/users', { email: 'moi@test.local', fullName: 'Người mới' })).status).toBe(201);
    for (const bad of ['ab', 'a b', 'tên', '.admin', 'x@y'])
      expect((await admin.post('/api/admin/users', { email: bad, fullName: 'Sai' })).body.message).toBe('Email hoặc tên đăng nhập không hợp lệ.');
    expect((await admin.post('/api/admin/users', { email: 'KyThuat', fullName: 'Trùng' })).body.message).toBe('Email hoặc tên đăng nhập đã được dùng cho tài khoản khác.');
    const a = agent(app);
    const ok = await a.post('/api/auth/login', { email: ' KYTHUAT ', password: 'Matkhau@123' });
    expect(ok.status).toBe(200);
    expect(ok.body.mustChangePassword).toBe(true);
    expect((await agent(app).post('/api/auth/login', { email: 'kythuat', password: 'sai-mat-khau' })).body.message).toBe('Email hoặc mật khẩu không đúng.');
    await prisma.authThrottle.deleteMany({});
  });
});

describe('gói thầu, điều kiện, chuyển giai đoạn', () => {
  let pid: string;
  it('tạo gói: GĐ0 + 3 điều kiện "Chưa đạt"; giá HĐ trước VAT = gồm VAT − VAT', async () => {
    const r = await createProject(admin);
    pid = r.id;
    const p = r.recordPatch.projects.upsert[0];
    expect(p.stage).toBe(0);
    expect(p.contract).toBe(10000000000);
    const gates = r.recordPatch.rows.gates.upsert;
    expect(gates.map((g: any) => g.status)).toEqual(['Chưa đạt', 'Chưa đạt', 'Chưa đạt']);
    expect(r.recordPatch.digests[pid].financial.revised).toBe(10000000000);
  });
  it('mã trùng (bỏ dấu, hoa thường) bị chặn; cặp trạng thái giá ↔ số tiền', async () => {
    const dup = await admin.post('/api/projects', { fields: { title: 'Khác', code: 'xl-2601', client: 'A', mainWork: 'x', leadUnit: 'ACT NET', province: 'Huế', estimateStatus: 'Chưa có thông tin', bidStatus: 'Chưa có thông tin', contractStatus: 'Chưa có thông tin', startStatus: 'Chưa có thông tin', dueStatus: 'Chưa có thông tin' } });
    expect(dup.body.message).toBe('Mã gói thầu đã tồn tại.');
    const pair = await admin.post('/api/projects', { fields: { title: 'Khác', client: 'A', mainWork: 'x', leadUnit: 'ACT NET', province: 'Huế', estimateStatus: 'Dự kiến', bidStatus: 'Chưa có thông tin', contractStatus: 'Chưa có thông tin', startStatus: 'Chưa có thông tin', dueStatus: 'Chưa có thông tin' } });
    expect(pair.body.message).toBe('Nhập số tiền cho giá đã chọn trạng thái dự kiến hoặc chính thức.');
  });
  it('idempotency: cùng requestId → cùng kết quả, không tạo trùng', async () => {
    const requestId = randomUUID();
    const body = { fields: { title: 'Gói idem', client: 'A', mainWork: 'x', leadUnit: 'ACT NET', province: 'Huế', estimateStatus: 'Chưa có thông tin', bidStatus: 'Chưa có thông tin', contractStatus: 'Chưa có thông tin', startStatus: 'Chưa có thông tin', dueStatus: 'Chưa có thông tin' }, requestId };
    const a = await admin.post('/api/projects', body);
    const b = await admin.post('/api/projects', body);
    expect(a.body.id).toBe(b.body.id);
    expect(await prisma.bidPackage.count({ where: { title: 'Gói idem' } })).toBe(1);
  });
  it('"Không áp dụng" cần lý do; chuyển giai đoạn chỉ khi đủ, sinh điều kiện GĐ1; 409 khi sửa bản cũ', async () => {
    const b = await bundle(admin, pid);
    const gates = b.rows.filter((r) => r.type === 'gates');
    const blocked = await admin.post(`/api/projects/${pid}/advance`, {});
    expect(blocked.body.message).toBe('Chưa đủ điều kiện chuyển giai đoạn.');
    const na = await admin.put(`/api/projects/${pid}/records/gates/${gates[0].id}`, { fields: { title: gates[0].title, status: 'Không áp dụng' }, version: gates[0].version });
    expect(na.body.message).toBe('Nhập lý do điều kiện không áp dụng.');
    for (const g of gates) {
      const r = await admin.put(`/api/projects/${pid}/records/gates/${g.id}`, { fields: { title: g.title, status: 'Đạt', owner: 'Nguyễn Văn A' }, version: g.version });
      expect(r.status, JSON.stringify(r.body)).toBe(200);
      expect(r.body.recordPatch.rows.gates.upsert[0].version).toBe(g.version + 1);
    }
    const stale = await admin.put(`/api/projects/${pid}/records/gates/${gates[0].id}`, { fields: { title: 'x', status: 'Đạt' }, version: gates[0].version });
    expect(stale.status).toBe(409);
    expect(stale.body.message).toBe('Dữ liệu vừa được người khác cập nhật. Mở lại biểu mẫu để thao tác trên dữ liệu mới.');
    const adv = await admin.post(`/api/projects/${pid}/advance`, {});
    expect(adv.status, JSON.stringify(adv.body)).toBe(200);
    expect(adv.body.recordPatch.projects.upsert[0].stage).toBe(1);
    expect(adv.body.recordPatch.rows.gates.upsert).toHaveLength(3);
    expect(adv.body.recordPatch.rows.gates.upsert[0].stage).toBe(1);
    const del = await admin.del(`/api/projects/${pid}/records/gates/${gates[0].id}`, {});
    expect(del.body.message).toBe('Điều kiện chuyển giai đoạn không xóa được.');
  });

  it('hồ sơ thầu: trường đấu thầu, ngày ghi nhận trống → hôm nay; nhóm khác → xóa trường đấu thầu; tình trạng pháp lý', async () => {
    const miss = await addRecord(admin, pid, 'docs', { title: 'HSMT', kind: 'Hồ sơ thầu', status: 'Đã nộp', bidMethod: 'Đấu thầu rộng rãi' });
    expect(miss.body.message).toBe('Chọn hình thức lựa chọn nhà thầu, hình thức đấu thầu và bước pháp lý hiện tại.');
    const r = await addRecord(admin, pid, 'docs', { title: 'HSMT', kind: 'Hồ sơ thầu', status: 'Đã nộp', bidMethod: 'Đấu thầu rộng rãi', bidChannel: 'Qua mạng', bidStep: '7', bidScenario: 'Thông thường', bidDateBasis: 'Đã hoàn thành bước' });
    expect(r.status, JSON.stringify(r.body)).toBe(201);
    const doc = r.body.recordPatch.rows.docs.upsert[0];
    expect(doc.bidDate).toBe('2026-12-01');
    expect(r.body.recordPatch.digests[pid].legal).toEqual(['Đang đấu thầu', 'amber']);
    const other = await admin.put(`/api/projects/${pid}/records/docs/${doc.id}`, { fields: { ...doc, kind: 'Pháp lý' }, version: doc.version });
    expect(other.status, JSON.stringify(other.body)).toBe(200);
    const updated = other.body.recordPatch.rows.docs.upsert[0];
    expect(updated.bidMethod).toBeUndefined();
    expect(updated.bidStep).toBeUndefined();
    const badOverride = await addRecord(admin, pid, 'docs', { title: 'HS2', kind: 'Hồ sơ thầu', status: 'Đã nộp', bidMethod: 'Chỉ định', bidChannel: 'Trực tiếp', bidStep: '3', bidOverrides: '4=1\n4=2' });
    expect(badOverride.body.message).toBe('Các dòng điều chỉnh phải có dạng số bước=số ngày. Mỗi bước chỉ nhập một lần.');
  });

  it('thi công: hạng mục → nhân sự → công việc → đợt → báo cáo; tiến độ; ràng buộc tổng; xóa còn tham chiếu', async () => {
    const wi = await addRecord(admin, pid, 'workitems', { code: 'HM-01', title: 'Kéo cáp', unit: 'm', quantity: 100 });
    const workId = wi.body.id;
    const team = await addRecord(admin, pid, 'people', { title: 'Đội trưởng', fullName: 'Lê Văn C', kind: 'Đội trưởng thi công', status: 'Đã phân công' });
    const sup = await addRecord(admin, pid, 'people', { title: 'Giám sát', fullName: 'Trần Thị B', kind: 'Giám sát thi công', status: 'Đã phân công' });
    const wrongRole = await addRecord(admin, pid, 'tasks', { title: 'Kéo cáp tuyến A', code: 'CV-01', workId, teamId: sup.body.id, supervisorId: sup.body.id, assigned: 60 });
    expect(wrongRole.body.message).toBe('Chọn nhân sự đã phân công đúng vai trò.');
    const over = await addRecord(admin, pid, 'tasks', { title: 'Kéo cáp tuyến A', code: 'CV-01', workId, teamId: team.body.id, supervisorId: sup.body.id, assigned: 100.1 });
    expect(over.body.message).toBe('Tổng khối lượng giao vượt tổng khối lượng hạng mục.');
    const task = await addRecord(admin, pid, 'tasks', { title: 'Kéo cáp tuyến A', code: 'CV-01', workId, teamId: team.body.id, supervisorId: sup.body.id, assigned: 60 });
    expect(task.status, JSON.stringify(task.body)).toBe(201);
    expect(task.body.recordPatch.rows.tasks.upsert[0].unit).toBe('m');
    const phase = await addRecord(admin, pid, 'phases', { parentId: task.body.id, number: '01', materialDate: '2026-11-20', quantity: 60, start: '2026-11-21', due: '2026-12-10', status: 'Đang thi công' });
    expect(phase.status, JSON.stringify(phase.body)).toBe(201);
    const ph = phase.body.recordPatch.rows.phases.upsert[0];
    expect(ph.number).toBe('1');
    expect(ph.title).toBe('Đợt 1 · CV-01 · Kéo cáp tuyến A');
    const rep = await addRecord(admin, pid, 'reports', { parentId: ph.id, date: '2026-11-25', quantity: 30 });
    expect(rep.status).toBe(201);
    expect(rep.body.recordPatch.rows.reports.upsert[0].title).toBe('25/11/2026 · Đợt 1 · CV-01 · Kéo cáp tuyến A');
    const prog = rep.body.recordPatch.digests[pid].progress;
    expect(prog.actual).toBe(50);
    const same = await addRecord(admin, pid, 'reports', { parentId: ph.id, date: '2026-11-25', quantity: 1 });
    expect(same.body.message).toBe('Đợt đã có báo cáo ngày này.');
    const del = await admin.del(`/api/projects/${pid}/records/workitems/${workId}`, { version: 1 });
    expect(del.body.message).toBe('Bản ghi còn được sử dụng trong gói thầu. Hãy cập nhật hoặc xóa bản ghi liên kết trước.');
  });

  it('ghi đồng thời: 2 báo cáo song song cùng vượt khối lượng đợt → đúng 1 bị chặn', async () => {
    const b = await bundle(admin, pid);
    const ph = b.rows.find((r) => r.type === 'phases');
    const [x, y] = await Promise.all([addRecord(admin, pid, 'reports', { parentId: ph.id, date: '2026-11-26', quantity: 20 }), addRecord(admin, pid, 'reports', { parentId: ph.id, date: '2026-11-27', quantity: 20 })]);
    const statuses = [x.status, y.status].sort();
    expect(statuses).toEqual([201, 400]);
    expect([x.body.message, y.body.message]).toContain('Lũy kế vượt khối lượng giao của đợt.');
  });

  it('hóa đơn: quy tắc thu/giữ lại; P&L & công nợ trong digest', async () => {
    const bad = await addRecord(admin, pid, 'invoice', { title: 'HĐ 001', status: 'Dự kiến', amount: 100, vat: 10, paid: 5 });
    expect(bad.body.message).toBe('Chỉ ghi nhận thu tiền và khoản giữ lại cho hóa đơn đã xuất.');
    const ok = await addRecord(admin, pid, 'invoice', { title: 'HĐ 001', status: 'Đã xuất', date: '2026-10-01', due: '2026-11-01', amount: 1000000000, vat: 100000000, paid: 500000000, retained: 100000000 });
    expect(ok.status, JSON.stringify(ok.body)).toBe(201);
    const f = ok.body.recordPatch.digests[pid].financial;
    expect(f.receivable).toBe(600000000);
    expect(f.late).toBe(500000000);
    expect(ok.body.recordPatch.digests[pid].alerts.some((a: any) => a.type === 'invoice' && a.overdue)).toBe(true);
  });

  it('nhập danh mục: xem trước = nhập thật; bỏ dòng trùng; mã cha ở dòng sau; lỗi "Dòng N · …"', async () => {
    const rows = [
      ['Mã hạng mục', 'Tên hạng mục công việc', 'Mã hạng mục cha', 'Đơn vị tính', 'Tổng khối lượng của hạng mục'],
      ['HM-02', 'Lắp tủ', 'HM-03', 'bộ', '5'],
      ['HM-01', 'Trùng', '', 'm', '1'],
      ['HM-03', 'Thiết bị', '', 'bộ', ''],
    ];
    const dry = await admin.post(`/api/projects/${pid}/import/workitems?dryRun=1`, { rows });
    expect(dry.status, JSON.stringify(dry.body)).toBe(200);
    expect(dry.body.preview.summary).toBe('2 dòng mới · 1 dòng trùng được bỏ qua.');
    expect(await prisma.workItem.count({ where: { projectId: pid } })).toBe(1);
    const real = await admin.post(`/api/projects/${pid}/import/workitems`, { rows });
    expect(real.body.preview).toEqual(dry.body.preview);
    expect(await prisma.workItem.count({ where: { projectId: pid } })).toBe(3);
    const missing = await admin.post(`/api/projects/${pid}/import/workitems?dryRun=1`, { rows: [['Tên hạng mục công việc'], ['A']] });
    expect(missing.body.message).toBe('Thiếu cột: Mã hạng mục, Đơn vị tính. Tải mẫu để xem tên cột.');
    const lineErr = await admin.post(`/api/projects/${pid}/import/workitems?dryRun=1`, { rows: [rows[0], ['HM-09', 'X', 'KHONGCO', 'm', '1']] });
    expect(lineErr.body.message).toBe('Dòng 2 · Không tìm thấy mã hạng mục cha.');
  });

  it('sơ đồ: mẫu theo ảnh (9 khối, 10 đường nối), không ghi đè; kéo khối gộp nhật ký 1 phút', async () => {
    const t = await admin.post(`/api/projects/${pid}/diagrams/${encodeURIComponent('Mối quan hệ')}/template`, {});
    expect(t.status, JSON.stringify(t.body)).toBe(200);
    expect(t.body.recordPatch.rows.diagramNode.upsert).toHaveLength(9);
    expect(t.body.recordPatch.rows.diagramEdge.upsert).toHaveLength(10);
    const again = await admin.post(`/api/projects/${pid}/diagrams/quan-he/template`, {});
    expect(again.body.message).toBe('Sơ đồ đã có thiết kế. Hãy chỉnh các khối / đường nối hiện có; không ghi đè để tránh mất tùy chỉnh.');
    const node = t.body.recordPatch.rows.diagramNode.upsert[2];
    const m1 = await admin.patch(`/api/projects/${pid}/diagram-nodes/${node.id}/position`, { x: 100.6, y: 3000, version: node.version });
    expect(m1.status, JSON.stringify(m1.body)).toBe(200);
    const moved = m1.body.recordPatch.rows.diagramNode.upsert[0];
    expect([moved.x, moved.y]).toEqual([101, 2400]);
    await admin.patch(`/api/projects/${pid}/diagram-nodes/${node.id}/position`, { x: 200, y: 200, version: moved.version });
    expect(await prisma.auditLog.count({ where: { recordId: node.id, action: 'Di chuyển khối sơ đồ' } })).toBe(1);
    // đổi khối thành Phân khu khi đang có đường nối → bất biến sơ đồ chặn
    const b = await bundle(admin, pid);
    const linked = b.rows.find((r) => r.id === node.id);
    const zone = await admin.put(`/api/projects/${pid}/records/diagramNode/${node.id}`, { fields: { ...linked, kind: 'Phân khu' }, version: linked.version });
    expect(zone.body.message).toBe('Đường nối phải nối các khối thông tin trong cùng sơ đồ.');
  });

  it('khung bộ phận / RACI: bổ sung lần 2 không trùng', async () => {
    const d1 = await admin.post(`/api/projects/${pid}/seed/departments`, {});
    expect(d1.body.recordPatch.rows.departments.upsert).toHaveLength(7);
    const d2 = await admin.post(`/api/projects/${pid}/seed/departments`, {});
    expect(d2.body.message).toBe('Các bộ phận mẫu đã có trong gói thầu.');
    const r1 = await admin.post(`/api/projects/${pid}/seed/raci`, {});
    expect(r1.body.recordPatch.rows.raci.upsert).toHaveLength(12);
    expect((await admin.post(`/api/projects/${pid}/seed/raci`, {})).body.message).toBe('Đã có đủ nhóm nghiệp vụ trong khung.');
  });

  it('nhật ký: tên thao tác v8 + người thực hiện; tìm bỏ dấu', async () => {
    const r = await admin.get(`/api/audit?projectId=${pid}&q=${encodeURIComponent('chuyen giai doan')}`);
    expect(r.body.rows[0].action).toBe('Chuyển giai đoạn');
    expect(r.body.rows[0].detail).toBe('Pháp lý & hợp đồng → Chuẩn bị thi công');
    expect(r.body.rows[0].userName).toBe('boss');
    const all = await admin.get(`/api/audit?projectId=${pid}`);
    const actions = new Set(all.body.rows.map((x: any) => x.action));
    for (const a of ['Tạo gói thầu', 'Cập nhật Điều kiện chuyển giai đoạn', 'Thêm Pháp lý & hồ sơ', 'Nhập Hạng mục công việc', 'Thiết kế sơ đồ', 'Bổ sung bộ phận mẫu', 'Bổ sung khung RACI'])
      expect(actions.has(a), a).toBe(true);
  });

  it('xóa mềm → thùng rác → khôi phục bị chặn nếu mã đã bị dùng → xóa vĩnh viễn', async () => {
    const p2 = await createProject(admin, { code: 'XL-9001', title: 'Gói xóa' });
    expect((await admin.del(`/api/projects/${p2.id}`, {})).status).toBe(200);
    expect((await admin.get(`/api/projects/${p2.id}/bundle`)).status).toBe(404);
    const p3 = await createProject(admin, { code: 'xl-9001', title: 'Gói dùng lại mã' });
    expect((await admin.post(`/api/admin/trash/${p2.id}/restore`, {})).body.message).toBe('Mã gói thầu đã tồn tại.');
    await admin.del(`/api/projects/${p3.id}`, {});
    expect((await admin.post(`/api/admin/trash/${p2.id}/restore`, {})).status).toBe(200);
    await admin.del(`/api/projects/${p2.id}`, {});
    expect((await admin.del(`/api/admin/trash/${p2.id}`)).status).toBe(200);
    expect(await prisma.bidPackage.findUnique({ where: { id: p2.id } })).toBeNull();
  });

  it('workbook gói: tệp xlsx đọc lại được', async () => {
    const r = await admin.raw.get(`/api/projects/${pid}/export.xlsx`).buffer(true).parse((res, cb) => {
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    expect(r.status).toBe(200);
    const ExcelJS = (await import('exceljs')).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(r.body as never);
    expect(wb.getWorksheet('Thông tin gói')).toBeTruthy();
    expect(wb.getWorksheet('P&L')).toBeTruthy();
    // bố cục T22: khối tiêu đề 4 dòng + tiêu đề cột (dòng 5) + 3 dòng dữ liệu
    const ws = wb.getWorksheet('Hạng mục công việc')!;
    expect(ws.rowCount).toBe(8);
    expect(ws.getCell('A1').value).toBe('Hạng mục công việc');
    expect(String(ws.getCell('A2').value)).toMatch(/^Gói thầu: /);
    expect(String(ws.getCell('A3').value)).toMatch(/^Ngày lập \d{2}\/\d{2}\/\d{4} \d{2}:\d{2} · Người lập .+ · 3 dòng$/);
    expect(ws.getCell('A5').value).toBe('Nội dung');
    expect(ws.views[0]).toMatchObject({ state: 'frozen', ySplit: 5 });
    const info = wb.getWorksheet('Thông tin gói')!;
    expect(info.getCell('A5').value).toBe('Trường');
    expect(info.getCell('A6').value).toBe('Giai đoạn kiểm soát');
    // ô ngày có định dạng ngày, ô số có định dạng số không để lại dấu thập phân thừa
    const cells: { value: unknown; numFmt: string }[] = [];
    for (const sheet of wb.worksheets) sheet.eachRow((row, n) => n > 5 && row.eachCell((c) => void cells.push(c)));
    const dates = cells.filter((c) => c.value instanceof Date);
    expect(dates.length).toBeGreaterThan(0);
    expect(dates.every((c) => c.numFmt === 'dd/mm/yyyy')).toBe(true);
    const numbers = cells.filter((c) => typeof c.value === 'number');
    expect(numbers.length).toBeGreaterThan(0);
    expect(numbers.every((c) => ['#,##0;[Red]-#,##0', '#,##0.###;[Red]-#,##0.###'].includes(c.numFmt))).toBe(true);
  });
});
