/** Golden lưới biên (PLAN §10.3): so hàm TS với hàm v8 chạy thật trên các giá trị biên. */
import { beforeAll, describe, expect, it } from 'vitest';
import { createOracle, type Oracle } from './oracle';
import { canonJson } from './canon';
import { normalized, headerToken } from '../text';
import { dateValid, dateText, shiftDay, elapsed } from '../datetime';
import { vnd, tvnd } from '../format';
import { validLink, validatedFields } from '../validation';
import { approval, bidDayColumn, stepOverrides, stepLabel, forecastLine } from '../bid';
import { C, fieldsOf, ALL_TYPES, registers, projectFields } from '../registry';
import { wfFields, formDefaults } from '../forms';
import { csvRows, catalogHeaders } from '../catalogImport';
import { diagramTemplate, diagramFromExisting, fitDiagramScale, diagramPort, edgeGeometry } from '../diagram';
import { raciRules, diagramRules, recordRules } from '../rules';
import { tone } from '../calc';
import { Dataset } from '../dataset';
import { shortRow } from '../refs';
import { uuidFor } from './generator';

let o: Oracle;
beforeAll(() => {
  o = createOracle('2026-12-01');
  o.setData([]);
});
const tryTs = (fn: () => unknown) => {
  try {
    return { ok: true, value: JSON.parse(JSON.stringify(fn() ?? null)) };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
};
const same = (oracle: { ok: boolean; value?: unknown; error?: string }, ts: { ok: boolean; value?: unknown; error?: string }) =>
  expect(canonJson(ts)).toBe(canonJson(oracle.ok ? { ok: true, value: oracle.value ?? null } : oracle));

describe('chuỗi, ngày, số', () => {
  const strings = ['Đường Đá', 'ĐỘI THI CÔNG', 'Hạ tầng  KCN', '', 'Ánh Ửng Ỹ', 'abc-123 #', null, undefined, 12, 'đ', 'Ðặc biệt'];
  it('normalized, headerToken', () => {
    for (const s of strings) {
      same(o.fn('normalized', s), tryTs(() => normalized(s)));
      same(o.fn('headerToken', s), tryTs(() => headerToken(s)));
    }
  });
  it('dateValid, dateText, shiftDay, elapsed', () => {
    for (const d of ['2026-02-28', '2026-02-29', '2024-02-29', '2026-13-01', '2026-1-01', 'abc', '', '2026-12-31', '0000-01-01']) {
      same(o.fn('dateValid', d), tryTs(() => dateValid(d)));
      same(o.fn('dateText', d), tryTs(() => dateText(d)));
    }
    for (const [d, n] of [['2026-12-31', 1], ['2024-02-28', 1], ['2026-03-01', -1], ['2026-01-01', 365]] as const) {
      same(o.fn('shiftDay', d, n), tryTs(() => shiftDay(d, n)));
      same(o.fn('elapsed', d, '2026-12-01'), tryTs(() => elapsed(d, '2026-12-01')));
    }
  });
  it('vnd, tvnd, validLink, tone', () => {
    for (const n of [0, 1, -1, 1234567.891234, 1e15, 0.1 + 0.2, 18500000000, -350000000, 1e-9, 2.5])
      same(o.fn('vnd', n), tryTs(() => vnd(n))), same(o.fn('tvnd', n), tryTs(() => tvnd(n)));
    for (const u of ['https://a.b', 'http://x', 'ftp://x', 'javascript:alert(1)', '', 'abc', 'https://ví dụ.vn/a b'])
      same(o.fn('validLink', u), tryTs(() => validLink(u)));
    for (const s of ['Hoàn tất', 'Khẩn', 'Chưa đạt', 'Dự kiến', 'Khác', 'Đã ký', undefined]) same(o.fn('tone', s), tryTs(() => tone(s)));
  });
});

describe('validatedFields mọi trường × giá trị biên', () => {
  const values = ['', '   ', null, undefined, 'x', 'x'.repeat(1000), 'x'.repeat(1001), 'x'.repeat(8001), 0, -1, 1.5, 100, 101, 1e15, 1e15 + 2, '12', '1.000', '  7 ', 'abc',
    '2026-02-29', '2026-03-01', 'https://a.b', 'ftp://a', 'Chưa có thông tin', 'Hồ sơ thầu', 'Đạt', '7', true, {}];
  it('khớp nguyên văn kết quả/thông điệp', () => {
    for (const type of ALL_TYPES) {
      const fields = fieldsOf(type);
      for (const f of fields)
        for (const v of values) {
          const data = { [f.key]: v };
          const expr = type === 'project' ? 'validatedFields(__args[0], projectFields.filter(f=>f.key===__args[1]))' : 'validatedFields(__args[0], registers[__args[2]].fields.filter(f=>f.key===__args[1]))';
          same(o.expr(expr, data, f.key, type), tryTs(() => validatedFields(data, fields.filter((x) => x.key === f.key))));
        }
    }
  });
  it('liên trường bắt đầu/hạn/hoàn thành', () => {
    for (const d of [{ start: '2026-12-02', due: '2026-12-01' }, { start: '2026-12-01', due: '2026-12-01' }, { start: '2026-12-02', done: '2026-12-01' }])
      same(o.expr('validatedFields(__args[0], registers.phases.fields.filter(f=>["start","due","done"].includes(f.key)))', d), tryTs(() =>
        validatedFields(d, registers.phases!.fields.filter((f) => ['start', 'due', 'done'].includes(f.key))),
      ));
  });
  it('wfFields, formDefaults, catalogHeaders', () => {
    for (const type of ALL_TYPES) {
      for (const ex of [undefined, { ready: 5 }, { ready: 0, contractGross: 5, start: '2026-01-01', unit: 'ACT Telecom' }]) {
        // v8 dựng trường bằng f(key,label,type,options=null) → bỏ `options: null` (schema trích không giữ khóa rỗng)
        const ov = o.fn<Record<string, unknown>[]>('wfFields', type, ex);
        if (ov.ok) ov.value = ov.value.map(({ options, ...rest }) => (options == null ? rest : { ...rest, options }));
        same(ov, tryTs(() => wfFields(type, ex as never)));
        same(o.fn('formDefaults', type, ex ?? {}), tryTs(() => formDefaults(type, ex ?? {})));
      }
    }
    for (const t of ['materials', 'equipment', 'protective', 'vendors', 'workitems', 'terms']) {
      const ov = o.fn<Record<string, unknown>[]>('catalogHeaders', t);
      if (ov.ok) ov.value = ov.value.map(({ options, ...rest }) => (options == null ? rest : { ...rest, options }));
      same(ov, tryTs(() => catalogHeaders(t)));
    }
  });
});

describe('pháp lý đấu thầu: 21 bước × 4 hình thức × 2 quy trình × 2 kịch bản × 2 mốc × điều chỉnh', () => {
  it('approval / bidDayColumn / stepLabel', () => {
    const overrides = ['', '7=3', '18=0\n17=1', '9=4000', 'abc', '7=1\n7=2'];
    let n = 0;
    for (const step of [...C.bidSteps, '', '0'])
      for (const bidMethod of [...C.bidMethods, undefined])
        for (const directMode of ['Thông thường', 'Rút gọn'])
          for (const bidScenario of ['Thông thường', 'Nhanh'])
            for (const bidDateBasis of ['Đã hoàn thành bước', 'Bắt đầu bước'])
              for (const bidDate of ['', '2026-11-20'])
                for (const ov of overrides) {
                  if (n++ % 3 && ov) continue;
                  const doc = { bidStep: step, bidMethod, directMode, bidScenario, bidDateBasis, bidDate, bidOverrides: ov };
                  same(o.fn('approval', doc), tryTs(() => approval(doc as never, '2026-12-01')));
                  same(o.fn('bidDayColumn', doc), tryTs(() => bidDayColumn(doc as never)));
                }
    for (const s of [...C.bidSteps, '99']) same(o.fn('stepLabel', s), tryTs(() => stepLabel(s)));
    expect(n).toBeGreaterThan(5000);
  });
  it('approvalDate thực tế + stepOverrides', () => {
    same(o.fn('approval', { approvalDate: '2026-10-01', bidStep: '7' }), tryTs(() => approval({ approvalDate: '2026-10-01', bidStep: '7' } as never, '2026-12-01')));
    for (const raw of ['', '1=0', '21=3650', '21=3651', '22=1', ' 3 = 4 \n\n5=6', '3=4\n3=5', 'x=1', '3=-1'])
      same(o.expr('[...stepOverrides(__args[0])]', raw), tryTs(() => [...stepOverrides(raw)]));
  });
  it('dòng dự báo trong biểu mẫu = bindBidEditor', () => {
    const doc = { kind: 'Hồ sơ thầu', bidStep: '7', bidMethod: 'Đấu thầu rộng rãi', bidScenario: 'Nhanh', bidDateBasis: 'Bắt đầu bước' };
    const a = approval({ ...doc, bidDate: '2026-12-01' } as never, '2026-12-01')!;
    expect(forecastLine(doc as never, '2026-12-01')).toBe('Phê duyệt kết quả lựa chọn nhà thầu · ' + dateText(a.date) + ' · Dự báo · ' + a.remaining + ' ngày lịch');
  });
});

describe('quy tắc bản ghi', () => {
  it('raciRules / diagramRules / recordRules', () => {
    const cases: [string, Record<string, unknown>][] = [
      ['raci', { status: 'Đã xác nhận' }],
      ['raci', { status: 'Đã xác nhận', rUnit: 'a', aUnit: 'b', output: 'x', owner: 'y', confirmed: '2026-01-01' }],
      ['raci', { status: 'Đã xác nhận', rUnit: 'a', aUnit: 'b', output: 'x', owner: 'y', confirmed: '2026-01-01', link: 'https://a' }],
      ['raciResult', { share: 101 }],
      ['raciResult', { share: 50 }],
      ['raciResult', { share: 0, pool: 'a', period: 'b', metric: 'c' }],
      ['raciResult', { status: 'Đã xác nhận', unitId: 'u', scope: 's', basis: 'b', owner: 'o', confirmed: 'c', docId: 'd', legalRole: 'Chưa xác minh' }],
      ['raciFlow', { status: 'Đã xác nhận', raciId: 'r', fromUnit: 'a', checkUnit: 'b', signUnit: 'c', toUnit: 'd', documents: 'x', docId: 'z' }],
      ['diagramNode', { x: -1, y: 0, width: 180, height: 80 }],
      ['diagramNode', { x: 0, y: 0, width: 180, height: 80, partnerId: 'a', personId: 'b' }],
      ['diagramEdge', { fromNode: 'a', toNode: 'a' }],
      ['gates', { status: 'Không áp dụng' }],
      ['invoice', { status: 'Đã xuất', amount: 0, vat: 0 }],
      ['invoice', { status: 'Đã xuất', date: '2026-01-01', amount: 100, vat: 10, paid: 100, retained: 11 }],
      ['invoice', { status: 'Dự kiến', amount: 100, vat: 10, paid: 0, retained: 1 }],
      ['tasks', { status: 'Hoàn tất', actual: 90 }],
      ['docs', { kind: 'Hồ sơ thầu', bidOverrides: 'x' }],
    ];
    for (const [type, row] of cases) {
      same(o.fn('raciRules', type, row), tryTs(() => raciRules(type, row as never)));
      same(o.fn('diagramRules', type, row), tryTs(() => diagramRules(type, row as never)));
      same(o.fn('recordRules', type, row), tryTs(() => recordRules(type, row as never)));
    }
  });
});

describe('nhập danh mục, sơ đồ, khung mẫu', () => {
  it('csvRows', () => {
    for (const raw of ['﻿a,b\r\n1,2', 'sep=;\na;b\n1;2', 'a\tb\n"x\ty"\tz', 'a,"b ""q"""\n1,2\n', 'a,"b\n', 'a;b,c\n1;2', '"multi\nline",x', ''])
      same(o.fn('csvRows', raw), tryTs(() => csvRows(raw)));
  });
  it('diagramTemplate (cùng ID) + diagramPort + đường nối', () => {
    const p = { id: uuidFor(1), type: 'project', title: 'P', client: 'CĐT', stage: 0 };
    for (const kind of C.diagramKinds) {
      const ids = Array.from({ length: 40 }, (_, i) => uuidFor(100 + i));
      o.queueIds(ids);
      const queue = [...ids];
      const rows = diagramTemplate(p, kind, () => queue.shift()!);
      same(o.fn('diagramTemplate', p, kind), { ok: true, value: rows });
      const nodes = rows.filter((r) => r.type === 'diagramNode');
      for (const n of nodes) for (const side of ['Trên', 'Dưới', 'Trái', 'Phải']) same(o.fn('diagramPort', n, side), tryTs(() => diagramPort(n, side)));
      // đường nối: so chuỗi path trong SVG của v8
      o.setData([p, ...rows]);
      const svg = o.expr('diagramSvg(lookup(__args[0]), __args[1], projectRows(__args[0],"diagramNode").filter(n=>n.diagram===__args[1]), projectRows(__args[0],"diagramEdge").filter(n=>n.diagram===__args[1]))', p.id, kind);
      const paths = [...String(svg.ok ? svg.value : '').matchAll(/<path d="(M[^"]*)" fill="none"/g)].map((m) => m[1]);
      const edges = rows.filter((r) => r.type === 'diagramEdge');
      expect(paths).toEqual(edges.map((e) => edgeGeometry(nodes.find((n) => n.id === e.fromNode)!, nodes.find((n) => n.id === e.toNode)!, e).d));
    }
  });
  it('diagramFromExisting', () => {
    const p = { id: uuidFor(1), type: 'project', title: 'P', client: 'CĐT', stage: 0 };
    const deps = [
      { id: uuidFor(2), project: p.id, type: 'departments', title: 'Ban Giám đốc', kind: 'Ban Giám đốc' },
      { id: uuidFor(3), project: p.id, type: 'departments', title: 'Ban Điều hành Dự án', kind: 'Ban Điều hành Dự án', parentId: uuidFor(2) },
      { id: uuidFor(4), project: p.id, type: 'departments', title: 'Bộ phận A', kind: 'Bộ phận', parentId: uuidFor(3) },
      { id: uuidFor(5), project: p.id, type: 'departments', title: 'Bộ phận B', kind: 'Bộ phận', parentId: uuidFor(3) },
    ];
    o.setData([p, ...deps]);
    for (const kind of C.diagramKinds) {
      const ids = Array.from({ length: 20 }, (_, i) => uuidFor(200 + i));
      o.queueIds(ids);
      const queue = [...ids];
      same(o.fn('diagramFromExisting', p, kind), tryTs(() => diagramFromExisting(new Dataset([p, ...deps], '2026-12-01'), p, kind, () => queue.shift()!)));
    }
  });
  it('fitDiagramScale (như tests/raci.cjs)', () => {
    for (const [vw, vh] of [[320, 568], [390, 844], [844, 390], [1366, 768], [1920, 1080]])
      for (const [w, h] of [[1510, 1110], [1970, 1390]]) {
        const args = [w, h, vw - 48, Math.max(200, Math.min(850, vh * 0.72)) - 24] as const;
        same(o.fn('fitDiagramScale', ...args), tryTs(() => fitDiagramScale(...args)));
      }
  });
  it('shortRow', () => {
    for (const r of [undefined, { type: 'people', title: 'Vị trí', fullName: 'A' }, { type: 'people', title: 'Vị trí' }, { type: 'workitems', code: 'HM', title: 'X' }, { type: 'docs', title: 'Y' }])
      same(o.fn('shortRow', r), tryTs(() => shortRow(r as never)));
  });
});

describe('tests/raci.cjs của v8 (khẳng định port sang shared)', () => {
  it('RACI: xác nhận thiếu căn cứ bị chặn, tỷ trọng ngoài 0–100, cô lập gói, thứ tự menu', () => {
    const r = { id: 'r1', project: 'p1', type: 'raci', title: 'Nghiệm thu', status: 'Dự thảo', rUnit: 'u1', aUnit: 'u1' };
    expect(() => raciRules('raci', { ...r, status: 'Đã xác nhận' })).toThrow();
    expect(() => raciRules('raciResult', { share: 101 } as never)).toThrow();
    expect(() => raciRules('raciResult', { share: 50 } as never)).toThrow();
    raciRules('raci', { ...r, status: 'Đã xác nhận', output: 'Biên bản nghiệm thu', owner: 'Người kiểm tra', confirmed: '2026-11-29', link: 'https://example.com/evidence' });
    const groups = (o.v8.get('groups') as [string, [string][]][])[1]![1].slice(0, 3).map((x) => x[0]).join(',');
    expect(groups).toBe('docs,raci,organization');
    expect(projectFields.length).toBe(28);
  });
});
