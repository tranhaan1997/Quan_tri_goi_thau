/**
 * Sinh bộ dữ liệu đào tạo docs/fixtures/dao-tao-v8.json (PLAN §9.2) — TẤT ĐỊNH.
 * Dựng qua engine TS (prepareRecord/advance/seed… — đã chứng minh tương đương v8 bằng golden) để mọi bản ghi đi đúng
 * luồng thêm/sửa của v8, rồi kiểm lại bằng `parseBackup` THẬT của v8. Chỉ dùng mô hình mới (không trường cũ).
 * 5 gói theo 5 gói minh họa XL-2601…XL-2605 của v8, ở các giai đoạn khác nhau; ngày tương đối APP_TODAY = 2026-12-01.
 * Chạy: pnpm --filter @goithau/api exec tsx ../../tools/v8-fixtures/build-training.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import { createEngine } from '../../packages/shared/src/golden/engine';
import { C, registers, shiftDay, type Row } from '../../packages/shared/src/index';
import { uuidFromId, validateWithV8 } from './load';

export const TRAINING_TODAY = '2026-12-01';
const rel = (days: number) => shiftDay(TRAINING_TODAY, days);

export function buildTraining() {
  const engine = createEngine(TRAINING_TODAY);
  let serial = 0;
  const history: { at: string; project: string; code: string; action: string; detail: string }[] = [];
  let clock = Date.parse('2026-08-01T02:00:00Z');
  const log = (p: Row, action: string, detail: string) => {
    clock += 37 * 60_000;
    history.push({ at: new Date(clock).toISOString(), project: p.id, code: p.code ?? '', action, detail });
  };
  const call = <T = any>(name: string, ...args: unknown[]): T => {
    engine.queueIds(Array.from({ length: 80 }, () => uuidFromId('dao-tao:' + ++serial)));
    const r = (engine as any)[name](...args);
    if (!r.ok) throw new Error(`${name}: ${r.error}\n${JSON.stringify(args).slice(0, 600)}`);
    return r.value as T;
  };
  const get = (id: string) => engine.ds().lookup(id)!;
  const add = (p: Row, type: string, values: Record<string, unknown>): string => {
    const r = call<{ row: Row }>('record', type, values, null, p.id);
    log(get(p.id), 'Thêm ' + registers[type]!.label, r.row.title + (r.row.status ? ' · ' + r.row.status : ''));
    return r.row.id;
  };
  const update = (p: Row, id: string, changes: Record<string, unknown>) => {
    const cur = get(id);
    const r = call<{ row: Row }>('record', cur.type, { ...cur, ...changes }, id, p.id);
    return r.row.id;
  };

  interface Spec {
    code: string;
    title: string;
    client: string;
    owner: string;
    stage: number;
    contract: number;
    budget: number;
    remaining: number | null;
    start: number;
    due: number;
    province: string;
    leadUnit: string;
    site: string;
  }
  const specs: Spec[] = [
    { code: 'XL-2601', title: 'Hạ tầng viễn thông KCN An Phú', client: 'CĐT KCN An Phú', owner: 'Nguyễn Minh Quân', stage: 2, contract: 18500000000, budget: 14700000000, remaining: 7100000000, start: -40, due: 44, province: 'Đồng Nai', leadUnit: 'ACT Telecom', site: 'KCN An Phú, Đồng Nai' },
    { code: 'XL-2602', title: 'Tuyến cáp quang khu đô thị Đông Nam', client: 'Ban QLDA Đông Nam', owner: 'Trần Thế Anh', stage: 4, contract: 9800000000, budget: 8100000000, remaining: 850000000, start: -80, due: 20, province: 'TP.HCM', leadUnit: 'ACT NET', site: 'Khu đô thị Đông Nam' },
    { code: 'XL-2603', title: 'Hệ thống phủ sóng trong tòa nhà Riverside', client: 'CĐT Riverside', owner: 'Lê Hoàng Nam', stage: 1, contract: 14300000000, budget: 12100000000, remaining: null, start: -16, due: 65, province: 'Hà Nội', leadUnit: 'ACT IDS', site: 'Tòa nhà Riverside' },
    { code: 'XL-2604', title: 'Cải tạo mạng ngoại vi cụm công nghiệp Bắc An', client: 'Ban QLDA Bắc An', owner: 'Vũ Anh Duy', stage: 5, contract: 7600000000, budget: 6130000000, remaining: 220000000, start: -120, due: -4, province: 'Bắc Ninh', leadUnit: 'ACT Service', site: 'CCN Bắc An' },
    { code: 'XL-2605', title: 'Hạ tầng kỹ thuật tòa nhà Central', client: 'CĐT Central', owner: 'Phạm Quốc Việt', stage: 0, contract: 8200000000, budget: 6700000000, remaining: null, start: -4, due: 94, province: 'Đà Nẵng', leadUnit: 'ACT Solution', site: 'Tòa nhà Central' },
  ];

  for (const [index, s] of specs.entries()) {
    const vat = s.contract / 10;
    const created = call<{ row: Row }>('project', {
      title: s.title,
      code: s.code,
      client: s.client,
      taxId: '010' + (2345678 + index * 1111),
      investment: 'Dự án ' + s.title,
      mainWork: 'Cung cấp vật tư, thi công lắp đặt, nghiệm thu và bàn giao hạ tầng viễn thông theo hồ sơ thiết kế được duyệt.',
      leadUnit: s.leadUnit,
      province: s.province,
      site: s.site,
      contractRef: s.stage > 0 ? `HĐ-${s.code}/2026` : '',
      signedDate: s.stage > 0 ? rel(s.start - 10) : '',
      owner: s.owner,
      estimateStatus: 'Chính thức',
      estimateGross: Math.round(s.contract * 1.18),
      bidStatus: 'Chính thức',
      bidGross: Math.round(s.contract * 1.12),
      contractStatus: s.stage > 0 ? 'Chính thức' : 'Dự kiến',
      contractGross: s.contract + vat,
      contractVat: vat,
      startStatus: 'Kế hoạch',
      start: rel(s.start),
      dueStatus: index % 2 ? 'Yêu cầu của CĐT' : 'Kế hoạch',
      due: rel(s.due),
      budget: s.budget,
      remaining: s.remaining ?? '',
      notes: 'Bộ dữ liệu đào tạo — số liệu minh họa, không phải dữ liệu thật.',
    }, null);
    const p = created.row;
    log(p, 'Tạo gói thầu', p.title);

    // Điều kiện các giai đoạn trước: Đạt → chuyển giai đoạn đến stage mong muốn
    for (let stage = 0; stage < s.stage; stage++) {
      for (const g of engine.ds().projectRows(p.id, 'gates').filter((x) => x.stage === stage))
        update(p, g.id, { status: 'Đạt', owner: s.owner, due: rel(s.start + stage * 15), notes: 'Đã có biên bản xác nhận.', link: 'https://ho-so.act.local/' + s.code + '/gd' + stage });
      const r = call<{ detail: string }>('advance', p.id);
      log(get(p.id), 'Chuyển giai đoạn', r.detail);
    }
    // Giai đoạn hiện tại: đạt một phần (gói đã đóng không có điều kiện)
    const current = engine.ds().projectRows(p.id, 'gates').filter((x) => x.stage === s.stage);
    current.forEach((g, i) => {
      if (i === 0) update(p, g.id, { status: 'Đạt', owner: s.owner, due: rel(2) });
      else if (i === 1 && index % 2) update(p, g.id, { status: 'Không áp dụng', notes: 'Không thuộc phạm vi gói thầu.' });
      else update(p, g.id, { owner: 'Phụ trách hồ sơ', due: rel(5 + i) });
    });

    /* ── Tổ chức ── */
    const cdt = add(p, 'partners', { title: s.client, kind: 'Chủ đầu tư', owner: 'Đại diện CĐT', taxId: '010' + (9000000 + index), contact: '024 3' + (100000 + index), duty: 'Phê duyệt, nghiệm thu, thanh toán.' });
    const act = add(p, 'partners', { title: 'Công ty CP ' + s.leadUnit, kind: 'Nhà thầu thi công hạ tầng viễn thông', parentId: cdt, owner: s.owner, duty: 'Thi công, quản lý chất lượng, hoàn công.' });
    const tvgs = add(p, 'partners', { title: 'Công ty Tư vấn giám sát Sao Việt', kind: 'Tư vấn giám sát', parentId: cdt, owner: 'Kỹ sư giám sát', duty: 'Giám sát thi công, xác nhận khối lượng.' });
    const ntp = add(p, 'partners', { title: 'Công ty TNHH Xây lắp Minh Phát', kind: 'Nhà thầu phụ', parentId: act, duty: 'Thi công tuyến ống theo hợp đồng thầu phụ.' });
    const seeded = call<{ added: Row[] }>('seedDepartments', p.id);
    log(get(p.id), 'Bổ sung bộ phận mẫu', seeded.added.map((r) => r.title).join(', '));
    const dept = (name: string) => engine.ds().projectRows(p.id, 'departments').find((d) => d.title === name)!.id;
    const chief = add(p, 'people', { title: 'Chỉ huy trưởng', fullName: s.owner, kind: 'Chỉ huy trưởng / QLDA', parentId: dept('Ban Điều hành Dự án'), unit: s.leadUnit, contact: '09' + (12345670 + index), status: 'Đã phân công', duty: 'Điều hành chung công trường.' });
    const team1 = add(p, 'people', { title: 'Đội trưởng đội 1', fullName: ['Đỗ Văn Hùng', 'Ngô Đức Long', 'Bùi Thanh Sơn', 'Hoàng Văn Tâm', 'Đinh Quang Huy'][index], kind: 'Đội trưởng thi công', parentId: dept('Bộ phận Điều hành thi công'), unit: s.leadUnit, status: 'Đã phân công' });
    const team2 = add(p, 'people', { title: 'Đội trưởng đội 2', fullName: ['Phan Văn Lực', 'Mai Xuân Bách', 'Trịnh Văn Khôi', 'Lý Văn Đạt', 'Hồ Sỹ Nguyên'][index], kind: 'Đội trưởng thi công', parentId: dept('Bộ phận Điều hành thi công'), unit: s.leadUnit, status: 'Đã phân công' });
    const sup = add(p, 'people', { title: 'Giám sát thi công', fullName: ['Nguyễn Thị Hạnh', 'Lê Thu Trang', 'Vũ Thị Mai', 'Trần Minh Châu', 'Phạm Thu Hà'][index], kind: 'Giám sát thi công', parentId: dept('Bộ phận Giám sát thi công'), unit: s.leadUnit, status: 'Đã phân công' });
    add(p, 'people', { title: 'Phụ trách ATLĐ–VSMT–PCCN', kind: 'Phụ trách ATLĐ–VSMT–PCCN', parentId: dept('Bộ phận ATLĐ–VSMT–PCCN'), status: 'Nhu cầu', duty: 'Cần bố trí trước khi khởi công.' });

    /* ── Danh mục ── */
    const hm1 = add(p, 'workitems', { code: 'HM-01', title: 'Tuyến ống trục chính', unit: 'm', quantity: 1200 });
    const hm2 = add(p, 'workitems', { code: 'HM-02', title: 'Kéo cáp quang', unit: 'm', quantity: 3000 });
    const hm3 = add(p, 'workitems', { code: 'HM-03', title: 'Hàn nối và đo kiểm', parentId: hm2, unit: 'mối', quantity: 120 });
    add(p, 'materials', { code: 'VT-01', title: 'Cáp quang 24FO', unit: 'm', provider: 'ACT', kind: 'Vật tư chính', criteria: 'ITU-T G.652D', brand: 'Vina-OFC hoặc tương đương', origin: 'Việt Nam' });
    add(p, 'materials', { code: 'VT-02', title: 'Ống HDPE D40/33', unit: 'm', provider: 'CĐT', kind: 'Vật tư chính', origin: 'Việt Nam' });
    add(p, 'materials', { code: 'VT-03', title: 'Băng keo cảnh báo cáp', unit: 'cuộn', provider: 'ACT', kind: 'Vật tư phụ' });
    add(p, 'equipment', { code: 'TB-01', title: 'Máy hàn cáp quang', kind: 'Thiết bị thi công', unit: 'bộ', brand: 'Fujikura', origin: 'Nhật Bản' });
    add(p, 'equipment', { code: 'PT-01', title: 'Xe tải 2,5 tấn', kind: 'Phương tiện', unit: 'xe', origin: 'Hàn Quốc' });
    add(p, 'protective', { code: 'BH-01', title: 'Mũ bảo hộ', unit: 'cái', origin: 'Việt Nam' });
    add(p, 'vendors', { code: 'NCC-01', title: 'Công ty TNHH Xây lắp Minh Phát', kind: 'Nhà thầu phụ', taxId: '0108765432', owner: 'Ông Minh', contact: '0912 000 111', duty: 'Thi công đào rãnh, kéo ống.' });
    add(p, 'terms', { title: 'Tạm ứng 30% giá trị hợp đồng', kind: 'Tạm ứng và thanh quyết toán', milestone: 'Bắt đầu thi công', ref: 'Điều 5.1', notes: 'Bảo lãnh tạm ứng bằng giá trị tạm ứng.' });
    add(p, 'terms', { title: 'Bảo hành 12 tháng', kind: 'Bảo lãnh và bảo hành', milestone: 'Nghiệm thu chính thức', ref: 'Điều 9' });

    /* ── Thi công ── */
    const finished = s.stage >= 3;
    const started = s.stage >= 2 || index === 2;
    const t1 = add(p, 'tasks', { title: 'Thi công tuyến ống trục chính', code: 'CV-01', area: 'Mũi 1', workId: hm1, teamId: team1, supervisorId: sup, assigned: 1200, issueDate: started && !finished ? rel(-6) : '', issue: started && !finished ? 'Vướng mặt bằng đoạn B2 do chưa giải tỏa.' : '', solution: started && !finished ? 'Đề nghị CĐT bàn giao mặt bằng trước ngày ' + rel(5).split('-').reverse().join('/') + '.' : '' });
    const t2 = add(p, 'tasks', { title: 'Kéo cáp quang tuyến chính', code: 'CV-02', area: 'Mũi 2', predecessor: 'CV-01', workId: hm2, teamId: team2, supervisorId: sup, assigned: 1800 });
    const t3 = add(p, 'tasks', { title: 'Hàn nối và đo kiểm suy hao', code: 'CV-03', workId: hm3, teamId: team2, supervisorId: sup, assigned: 120 });
    add(p, 'norms', { workId: hm1, kind: 'Bình thường', shift: 'Ban ngày', unit: 'm', productivity: 60 });
    add(p, 'norms', { workId: hm2, kind: 'Khó khăn', shift: 'Ban đêm', unit: 'm', productivity: 150 });
    add(p, 'conditions', { title: 'Bàn giao mặt bằng tuyến trục', workId: hm1, status: finished ? 'Đảm bảo hoàn toàn' : 'Đảm bảo một phần', notes: 'Đoạn B2 chờ giải tỏa.' });

    const phase = (task: string, number: string, start: number, due: number, quantity: number, reports: [number, number][], complete: boolean) => {
      const id = add(p, 'phases', { parentId: task, number, materialDate: rel(start - 3), siteDate: rel(start - 2), quantity, start: rel(start), due: rel(due), status: reports.length ? 'Đang thi công' : 'Chưa bắt đầu' });
      let last = start;
      for (const [day, q] of reports) {
        add(p, 'reports', { parentId: id, date: rel(day), quantity: q, notes: 'Thi công theo kế hoạch ngày.' });
        last = Math.max(last, day);
      }
      if (complete) update(p, id, { status: 'Hoàn thành', done: rel(last) });
      return id;
    };
    if (finished) {
      phase(t1, '1', s.start, s.start + 20, 1200, [[s.start + 2, 300], [s.start + 8, 400], [s.start + 15, 500]], true);
      phase(t2, '1', s.start + 10, s.start + 35, 900, [[s.start + 12, 450], [s.start + 20, 450]], true);
      phase(t2, '2', s.start + 25, s.start + 45, 900, [[s.start + 30, 600], [s.start + 40, 300]], true);
      phase(t3, '1', s.start + 40, s.start + 55, 120, [[s.start + 45, 70], [s.start + 50, 50]], true);
    } else if (started) {
      phase(t1, '1', s.start, s.start + 18, 600, [[s.start + 3, 200], [s.start + 9, 250], [s.start + 15, 150]], true);
      phase(t1, '2', s.start + 19, 12, 600, [[-12, 120], [-6, 150], [-1, 90]], false);
      phase(t2, '1', -10, 20, 900, [[-8, 150], [-3, 100]], false);
      phase(t3, '1', 5, 30, 120, [], false);
    } else {
      phase(t1, '1', 3, 30, 1200, [], false);
    }

    /* ── Nguồn lực ── */
    const r1 = add(p, 'resources', { title: 'Cáp quang 24FO', kind: 'Vật tư ACT cấp', workId: hm2, unit: 'm', design: 3000, needed: 3000, due: rel(started ? -15 : 10), ownerId: chief, source: 'Kho ACT miền Bắc', unitOrg: 'Phòng Vật tư' });
    add(p, 'resourceLog', { parentId: r1, kind: 'Đã đảm bảo', date: rel(-20), quantity: started ? 3000 : 1200, notes: 'Phiếu xuất kho số PX-' + (101 + index) });
    if (!started) add(p, 'resourceLog', { parentId: r1, kind: 'Dự kiến', date: rel(8), quantity: 1800 });
    const r2 = add(p, 'resources', { title: 'Tổ thi công tuyến trục', kind: 'Nhân lực', unit: 'người', needed: 16, due: rel(-25), ownerId: team1 });
    add(p, 'resourceLog', { parentId: r2, kind: 'Đã đảm bảo', date: rel(-26), quantity: 16 });
    const r3 = add(p, 'resources', { title: 'Máy hàn cáp quang', kind: 'Thiết bị', unit: 'bộ', needed: 3, due: rel(-2), ownerId: chief, issueDate: rel(-3), issue: 'Thiếu 1 máy hàn do đang bảo dưỡng.', solution: 'Thuê ngoài 1 máy trong 2 tuần.' });
    add(p, 'resourceLog', { parentId: r3, kind: 'Đã đảm bảo', date: rel(-5), quantity: finished ? 3 : 2 });
    if (!finished) add(p, 'resourceLog', { parentId: r3, kind: 'Dự kiến', date: rel(4), quantity: 1 });

    /* ── Pháp lý & hồ sơ ── */
    const bidVariants = [
      { bidMethod: 'Đấu thầu rộng rãi', bidChannel: 'Qua mạng', bidScenario: 'Thông thường', bidStep: '20', bidDateBasis: 'Đã hoàn thành bước', approvalDate: rel(s.start - 20) },
      { bidMethod: 'Đấu thầu hạn chế', bidChannel: 'Qua mạng', bidScenario: 'Nhanh', bidStep: '20', bidDateBasis: 'Đã hoàn thành bước', approvalDate: rel(s.start - 25) },
      { bidMethod: 'Chỉ định', directMode: 'Rút gọn', bidChannel: 'Trực tiếp', bidScenario: 'Thông thường', bidStep: '17', bidDateBasis: 'Bắt đầu bước' },
      { bidMethod: 'Chào hàng cạnh tranh', bidChannel: 'Qua mạng', bidScenario: 'Thông thường', bidStep: '20', bidDateBasis: 'Đã hoàn thành bước' },
      { bidMethod: 'Chào hàng cạnh tranh', bidChannel: 'Trực tiếp', bidScenario: 'Nhanh', bidStep: '9', bidDateBasis: 'Đã hoàn thành bước', bidOverrides: '10=2\n12=3' },
    ][index]!;
    const bidDoc = add(p, 'docs', { title: 'Hồ sơ dự thầu ' + s.code, kind: 'Hồ sơ thầu', ref: 'HSDT-' + s.code, status: s.stage > 0 ? 'Đã ký' : 'Đã nộp', ownerId: chief, submitted: rel(s.start - 45), bidDate: rel(s.start - 30), ...bidVariants });
    const contractDoc = s.stage > 0 ? add(p, 'docs', { title: 'Hợp đồng thi công ' + s.code, kind: 'Hợp đồng / Phụ lục', ref: `HĐ-${s.code}/2026`, status: 'Đã ký', ownerId: chief, partner: s.client, effective: rel(s.start - 10), link: 'https://ho-so.act.local/' + s.code + '/hop-dong.pdf' }) : '';
    add(p, 'docs', { title: 'Bảo lãnh thực hiện hợp đồng', kind: 'Bảo lãnh / Bảo hiểm', ref: 'BL-' + (2201 + index), status: 'Đã duyệt / Có hiệu lực', effective: rel(s.start - 8), expiry: rel(index === 0 ? -3 : 120), unit: 'Ngân hàng TMCP Công Thương' });
    add(p, 'docs', { title: 'Biện pháp thi công tổng thể', kind: 'Biện pháp thi công', status: s.stage > 1 ? 'Đã duyệt / Có hiệu lực' : 'Cần bổ sung', due: rel(s.stage > 1 ? -30 : 4), ownerId: sup, issueDate: s.stage > 1 ? '' : rel(-2), issue: s.stage > 1 ? '' : 'Tư vấn yêu cầu bổ sung biện pháp an toàn khi thi công ban đêm.', solution: s.stage > 1 ? '' : 'Bổ sung phụ lục an toàn, trình lại trong tuần.' });

    /* ── RACI ── */
    const raciSeed = call<{ added: Row[] }>('seedRaci', p.id);
    log(get(p.id), 'Bổ sung khung RACI', 'Thêm ' + raciSeed.added.length + ' nhóm chưa phân công');
    const raci1 = raciSeed.added[2]!.id; // Hợp đồng với CĐT & phân giao nội bộ
    update(p, raci1, { rUnit: act, aUnit: act, cUnits: 'Tư vấn giám sát', iUnits: 'Phòng Tài chính – Kế toán', ownerId: chief, output: 'Hợp đồng ký với CĐT và quyết định phân giao nội bộ', handoff: 'Bàn giao bản gốc cho Pháp chế', docId: contractDoc || bidDoc, status: 'Đã xác nhận', owner: s.owner, confirmed: rel(s.start - 5) });
    update(p, raciSeed.added[7]!.id, { rUnit: act, aUnit: tvgs, output: 'Biên bản nghiệm thu giai đoạn', status: 'Chờ xác nhận' });
    add(p, 'raciFlow', { title: 'Hồ sơ thanh toán đợt', raciId: raci1, kind: 'Hóa đơn / Thanh toán', fromUnit: act, checkUnit: tvgs, signUnit: act, toUnit: cdt, documents: 'Biên bản nghiệm thu, bảng xác nhận khối lượng, hóa đơn', sla: '5 ngày làm việc', status: 'Dự thảo' });
    add(p, 'raciResult', { title: 'Ghi nhận doanh thu ' + s.leadUnit, unitId: act, raciId: raci1, legalRole: 'Nhà thầu ký với CĐT', contractUnit: act, invoiceUnit: act, revenueUnit: act, costUnit: act, scope: 'Toàn bộ phạm vi hợp đồng', pool: 'KQ-' + s.code, period: '2026', metric: 'Doanh thu', basis: 'Theo giá trị nghiệm thu', share: 60, status: 'Dự thảo' });
    add(p, 'raciResult', { title: 'Phần thầu phụ Minh Phát', unitId: ntp, legalRole: 'Nhà thầu phụ', scope: 'Đào rãnh, kéo ống', pool: 'KQ-' + s.code, period: '2026', metric: 'Doanh thu', basis: 'Theo hợp đồng thầu phụ', share: index === 0 ? 40 : 30, status: 'Dự thảo' });

    /* ── Sơ đồ ── */
    if (index === 0 || index === 1) {
      for (const kind of C.diagramKinds) {
        call('diagram', p.id, kind, index === 0 ? 'template' : 'existing');
        log(get(p.id), 'Thiết kế sơ đồ', kind);
      }
    }

    /* ── Phối hợp, chất lượng, hoàn công ── */
    add(p, 'coord', { title: 'Giải phóng mặt bằng đoạn B2', kind: 'Mặt bằng', partner: s.client, owner: s.owner, priority: started && !finished ? 'Khẩn' : 'Bình thường', due: rel(1), status: finished ? 'Đã đóng' : 'Đang xử lý', issueDate: rel(-6), notes: 'Họp hiện trường với CĐT ngày ' + rel(-2).split('-').reverse().join('/') + '.' });
    add(p, 'coord', { title: 'Xác nhận thay đổi hướng tuyến', kind: 'Thay đổi / Phát sinh', partner: 'Tư vấn giám sát', owner: s.owner, priority: 'Cao', due: rel(-5), status: 'Chờ xác nhận', issueDate: rel(-12) });
    add(p, 'quality', { title: 'Kiểm tra mối hàn tuyến A1', kind: 'Sai lỗi chất lượng (NCR)', criteria: 'TCVN 8665:2011', owner: 'QA/QC công trường', due: rel(1), result: started && !finished ? 'Không đạt' : 'Đạt', status: started && !finished ? 'Đang xử lý' : 'Đã đóng', notes: 'Hàn lại 3 mối, đo OTDR.' });
    add(p, 'quality', { title: 'Kiểm tra vật tư cáp đầu vào', kind: 'Kiểm tra vật tư đầu vào', owner: 'QA/QC công trường', due: rel(-20), result: 'Đạt', status: 'Đã đóng', link: 'https://ho-so.act.local/' + s.code + '/kiem-tra-vat-tu.pdf' });
    add(p, 'close', { title: 'Nộp bản vẽ hoàn công', kind: 'Bản vẽ hoàn công', ref: 'HC-01', owner: s.owner, due: rel(s.stage >= 4 ? -10 : 3), status: s.stage >= 4 ? 'Đã xác nhận' : 'Đang lập' });
    if (s.stage >= 4) add(p, 'close', { title: 'Hồ sơ quyết toán', kind: 'Quyết toán', ref: 'QT-01', owner: s.owner, due: rel(15), status: 'Đã nộp', amount: s.contract });

    /* ── Tài chính ── */
    add(p, 'changes', { title: 'Điều chỉnh tuyến ống kỹ thuật', ref: 'PL-01', owner: s.owner, amount: index === 3 ? -120000000 : 350000000, due: rel(-7), status: s.stage > 0 ? 'Đã duyệt' : 'Đề xuất' });
    if (s.stage > 0) {
      add(p, 'revenue', { title: 'Khối lượng nghiệm thu đợt 1', ref: 'BBNT-01', due: rel(-12), amount: Math.round(s.contract * (finished ? 0.95 : 0.34)), status: 'Đã ghi nhận' });
      add(p, 'revenue', { title: 'Khối lượng nghiệm thu đợt 2', ref: 'BBNT-02', due: rel(25), amount: Math.round(s.contract * 0.3), status: 'Dự kiến' });
      add(p, 'cost', { title: 'Chi phí thi công lũy kế', kind: 'Chi phí chung', ref: 'PO-' + s.code, committed: Math.round(s.budget * 0.8), amount: Math.round(s.budget * (finished ? 0.92 : 0.44)), due: rel(-1) });
      add(p, 'cost', { title: 'Vật tư cáp quang', kind: 'Vật tư', committed: 1200000000, amount: 950000000, due: rel(-15) });
      add(p, 'invoice', { title: 'HĐ 00' + (1 + index), ref: 'Đợt 1', date: rel(-30), due: rel(-3), status: 'Đã xuất', amount: 4000000000, vat: 400000000, paid: 2500000000, retained: 200000000, received: rel(-10), link: 'https://ho-so.act.local/' + s.code + '/hoa-don-1.pdf' });
      add(p, 'invoice', { title: 'HĐ dự kiến đợt 2', ref: 'Đợt 2', due: rel(40), status: 'Dự kiến', amount: 3000000000, vat: 300000000 });
    }
  }
  const items = engine.items();
  return { version: 1, items, history, showDemo: false };
}

if (require.main === module) {
  const data = buildTraining();
  const parsed = validateWithV8(data, TRAINING_TODAY);
  const out = path.resolve(__dirname, '../../docs/fixtures/dao-tao-v8.json');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(data, null, 2) + '\n');
  const types: Record<string, number> = {};
  for (const r of parsed.items) types[r.type] = (types[r.type] ?? 0) + 1;
  console.log(`Đã ghi ${out}: ${parsed.items.length} bản ghi (qua parseBackup của v8).`);
  console.log(JSON.stringify(types));
}
