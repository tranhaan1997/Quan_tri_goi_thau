/**
 * Bộ sinh dữ liệu có seed (LCG) cho golden test và kiểm thử dựa trên mô hình (PLAN §9.3, §10.4).
 * Đa số thao tác hợp lệ (để tập dữ liệu phong phú), ~20% có một trường sai cố ý; phân bố chạm biên: ngày quanh hôm nay,
 * khối lượng sát tổng (±1e-9), hóa đơn đúng bằng tổng, bước 17/18/19/20, mốc "Bắt đầu bước", điều chỉnh số ngày,
 * tỷ trọng RACI 0/100/101. Tự tạo bản ghi tiền đề (hạng mục → công việc → đợt → báo cáo).
 */
import { Dataset } from '../dataset';
import { C, catalogTypes, registers, type FieldDef, type Row } from '../registry';
import { wfFields } from '../forms';
import { shiftDay } from '../datetime';
import { refsFor } from '../refs';

export class Rng {
  constructor(private s: number) {
    this.s = s >>> 0 || 1;
  }
  next() {
    this.s = (Math.imul(1664525, this.s) + 1013904223) >>> 0;
    return this.s / 4294967296;
  }
  int(n: number) {
    return Math.floor(this.next() * n);
  }
  pick<T>(arr: readonly T[]): T {
    return arr[this.int(arr.length)]!;
  }
  chance(p: number) {
    return this.next() < p;
  }
}

export const uuidFor = (n: number) => '00000000-0000-4000-9000-' + n.toString(16).padStart(12, '0');

const WORDS = ['Hạ tầng', 'Cáp quang', 'Tuyến ống', 'Trạm BTS', 'Nghiệm thu', 'Đội 1', 'Kéo cáp', 'Hàn nối', 'IBS', 'Ống nhựa', 'Đà Nẵng', 'Đường dây'];
const BAD_TEXT = ['', '   ', 'x'.repeat(1001)];

export interface GenOp {
  op: 'project' | 'record' | 'advance' | 'remove' | 'seedDepartments' | 'seedRaci' | 'diagram' | 'moveNode' | 'importCatalog';
  args: unknown[];
}

function textValue(rng: Rng, f: FieldDef, type: string): string {
  if (f.key === 'code') return (type === 'tasks' ? 'CV-' : type === 'workitems' ? 'HM-' : 'M-') + rng.int(type === 'workitems' ? 8 : 25);
  if (f.key === 'predecessor') return rng.chance(0.5) ? '' : 'CV-' + rng.int(25);
  if (f.key === 'fullName') return rng.pick(['Nguyễn Văn A', 'Trần Thị B', 'Lê Văn C', 'Phạm D']);
  if (f.key === 'unit') return rng.pick(['m', 'km', 'bộ', 'người', 'cái']);
  if (f.key === 'bidOverrides') return rng.pick(['', '', '', '7=3', '7=3\n8=0', '18=5', '21=10', '3 = 4', '19=2']);
  if (f.key === 'title' && type === 'departments') return rng.pick([...C.departmentNames, 'Tổ đội A']);
  if (f.key === 'pool') return rng.pick(['', 'KQ-1', 'KQ-2']);
  if (f.key === 'period') return rng.pick(['', '2026', 'Q4']);
  if (f.key === 'metric') return rng.pick(['', 'Doanh thu', 'Lợi nhuận']);
  if (!f.required && rng.chance(0.25)) return '';
  const n = 1 + rng.int(3);
  return Array.from({ length: n }, () => rng.pick(WORDS)).join(' ');
}

const dateValue = (rng: Rng, today: string) => shiftDay(today, rng.pick([-40, -20, -10, -2, -1, 0, 1, 2, 5, 10, 30, 60]));

function numberValue(rng: Rng, f: FieldDef): number | string {
  if (f.type === 'quantity') return rng.pick([1, 2, 5, 10, 12.5, 100, 0.3, 0.1 + 0.2, 50]);
  if (f.type === 'signed') return rng.pick([0, 1000000, -500000, 350000000, -8]);
  if (f.type === 'percent') return rng.pick([0, 50, 100]);
  if (f.type === 'moneyOptional' && rng.chance(0.3)) return '';
  return rng.pick([0, 1000000, 400000000, 4000000000, 2500000000, 200000000, 18500000000]);
}

/** Giá trị sai cố ý cho một trường (kiểm tra thông điệp lỗi). */
function badValue(rng: Rng, f: FieldDef): any {
  switch (f.type) {
    case 'select':
      return rng.pick(['Giá trị lạ', '']);
    case 'date':
      return rng.pick(['2026-02-30', '2026-13-01', 'abc', '']);
    case 'url':
      return rng.pick(['ftp://bad', 'not a url']);
    case 'ref':
      return rng.pick([uuidFor(999999), '']);
    case 'money':
    case 'moneyOptional':
    case 'signed':
    case 'quantity':
    case 'percent':
      return rng.pick(['abc', -5, 1e16, 1.5, 0, '']);
    default:
      return rng.pick(BAD_TEXT);
  }
}

/** Giá trị ngẫu nhiên cho biểu mẫu của một loại. */
export function randomValues(rng: Rng, ds: Dataset, type: string, project: Row, existing?: Row | null): Record<string, any> {
  const fields = wfFields(type, existing);
  const out: Record<string, any> = existing ? { ...existing } : {};
  const today = ds.today;
  for (const f of fields) {
    if (existing && rng.chance(0.6)) continue; // sửa một phần trường
    let v: any;
    switch (f.type) {
      case 'select':
        v = !f.required && rng.chance(0.15) ? '' : rng.pick(f.options!);
        if (f.key === 'bidStep') v = rng.pick(['7', '17', '18', '19', '20', '1', '3', '21', '6']);
        break;
      case 'suggest':
        v = rng.pick([...(f.options ?? []), 'Khác']);
        break;
      case 'date':
        v = !f.required && rng.chance(0.3) ? '' : dateValue(rng, today);
        break;
      case 'url':
        v = rng.pick(['https://example.com/hs', 'http://ho-so.local/a', '', '']);
        break;
      case 'ref': {
        const choices = refsFor(ds, project, f.source!).filter((r) => r.id !== existing?.id);
        v = choices.length && (f.required || rng.chance(0.8)) ? rng.pick(choices).id : '';
        break;
      }
      case 'money':
      case 'moneyOptional':
      case 'signed':
      case 'quantity':
      case 'percent':
        v = numberValue(rng, f);
        if (type === 'raciResult' && f.key === 'share') v = rng.pick([0, 50, 100, 101, '', 30]);
        if (type === 'diagramNode' && ['x', 'y'].includes(f.key)) v = rng.pick([0, 40, 400, 2400, 1200]);
        if (type === 'diagramNode' && f.key === 'width') v = rng.pick([180, 400, 1500]);
        if (type === 'diagramNode' && f.key === 'height') v = rng.pick([80, 200, 1800]);
        break;
      default:
        v = textValue(rng, f, type);
    }
    out[f.key] = v;
  }
  if (out.start && out.due && out.start > out.due && rng.chance(0.85)) [out.start, out.due] = [out.due, out.start];
  if (out.effective && out.expiry && out.effective > out.expiry && rng.chance(0.85)) [out.effective, out.expiry] = [out.expiry, out.effective];
  if (type === 'tasks' && out.workId) {
    const work = ds.lookup(out.workId);
    const used = ds
      .projectRows(project.id, 'tasks')
      .filter((t) => t.workId === out.workId && t.id !== existing?.id)
      .reduce((a, t) => a + t.assigned, 0);
    const room = (work?.quantity ?? 0) - used;
    if (work?.quantity && room > 0) out.assigned = rng.pick([room, room / 2, room + 1e-9, room / 4, room + 1e-7]);
    else if (!work?.quantity) out.assigned = rng.pick([5, 10, 2.5]);
  }
  if (type === 'phases' && out.parentId) {
    const task = ds.lookup(out.parentId);
    const others = ds.projectRows(project.id, 'phases').filter((r) => r.parentId === out.parentId && r.id !== existing?.id);
    if (!existing || rng.chance(0.3)) out.number = rng.chance(0.85) ? String(others.length + 1) : rng.pick(['1', '01', '0', 'abc', '2']);
    const room = (task?.assigned ?? 0) - others.reduce((a, r) => a + r.quantity, 0);
    if (room > 0) out.quantity = rng.pick([room, room / 2, room + 1e-9, room / 3]);
    out.start = shiftDay(today, -rng.int(15));
    out.due = shiftDay(out.start, rng.int(20));
    out.materialDate = out.start;
    if (existing) {
      const done = ds
        .projectRows(project.id, 'reports')
        .filter((r) => r.parentId === existing.id)
        .reduce((a, r) => a + r.quantity, 0);
      if (done > 0 && rng.chance(0.5)) out.quantity = rng.pick([done, done + 1e-9, done - 1e-9]);
      if (rng.chance(0.4)) {
        out.status = 'Hoàn thành';
        out.done = today;
      } else if (out.status === 'Hoàn thành' && !out.done) out.status = 'Đang thi công';
      if (out.status !== 'Hoàn thành') out.done = '';
    } else {
      out.status = rng.pick(['Chưa bắt đầu', 'Đang thi công', 'Tạm dừng', 'Đang thi công']);
      out.done = '';
    }
  }
  if (type === 'reports' && out.parentId) {
    const phase = ds.lookup(out.parentId);
    if (phase) {
      const others = ds.projectRows(project.id, 'reports').filter((r) => r.parentId === phase.id && r.id !== existing?.id);
      const room = phase.quantity - others.reduce((a, r) => a + r.quantity, 0);
      out.quantity = room > 0 ? rng.pick([room, room / 2, room / 4, room + 1e-9]) : rng.pick([1, 0.5]);
      out.date = shiftDay(phase.start ?? today, rng.int(8));
    }
  }
  if (type === 'resourceLog' && rng.chance(0.5)) out.quantity = rng.pick([1, 5, 100, 2400]);
  if (type === 'invoice' && rng.chance(0.5)) {
    out.status = 'Đã xuất';
    out.amount = 1000000;
    out.vat = 100000;
    out.paid = rng.pick([0, 500000, 1100000, 1100001]);
    out.retained = rng.pick([0, 100000, 600000]);
    out.date = shiftDay(today, -5);
  } else if (type === 'invoice' && out.status !== 'Đã xuất') {
    out.paid = rng.chance(0.9) ? 0 : 5;
    out.retained = 0;
  }
  if (type === 'people' && rng.chance(0.6)) {
    out.kind = rng.pick(['Đội trưởng thi công', 'Giám sát thi công']);
    out.status = 'Đã phân công';
    out.fullName = rng.chance(0.95) ? rng.pick(['Nguyễn Văn A', 'Trần Thị B']) : '';
  }
  if (type === 'gates' && rng.chance(0.7)) {
    out.status = rng.pick(['Đạt', 'Đạt', 'Không áp dụng']);
    if (out.status === 'Không áp dụng' && rng.chance(0.85)) out.notes = 'Không thuộc phạm vi';
  }
  if (type === 'docs' && rng.chance(0.6)) {
    out.kind = 'Hồ sơ thầu';
    out.bidMethod = rng.pick(C.bidMethods);
    out.bidChannel = rng.pick(['Qua mạng', 'Trực tiếp']);
    out.bidDateBasis = rng.pick(['Đã hoàn thành bước', 'Bắt đầu bước']);
    if (!out.bidStep) out.bidStep = rng.pick(['7', '17', '18', '19', '20']);
  }
  if (['raci', 'raciFlow', 'raciResult'].includes(type) && out.status === 'Đã xác nhận' && rng.chance(0.3)) out.status = 'Dự thảo';
  if (type === 'diagramNode') for (const k of ['partnerId', 'departmentId', 'personId']) if (rng.chance(0.6)) out[k] = '';
  if (rng.chance(0.2) && fields.length) {
    const f = rng.pick(fields);
    out[f.key] = badValue(rng, f);
  }
  return out;
}

export function randomProjectValues(rng: Rng, today: string, existing?: Row | null): Record<string, any> {
  const fields = wfFields('project', existing);
  const out: Record<string, any> = existing ? { ...existing } : {};
  for (const f of fields) {
    if (existing && rng.chance(0.5)) continue;
    if (f.type === 'select') out[f.key] = !f.required && rng.chance(0.1) ? '' : rng.pick(f.options!);
    else if (f.type === 'date') out[f.key] = rng.chance(0.2) ? '' : dateValue(rng, today);
    else if (f.type === 'money' || f.type === 'moneyOptional') out[f.key] = rng.chance(0.3) ? '' : rng.pick([0, 5000000000, 18500000000, 1650000000]);
    else out[f.key] = f.key === 'code' ? rng.pick(['XL-01', 'XL-02', 'xl-01', 'XL-03', '', 'Gói đ', 'XL-04', 'XL-05']) : textValue(rng, f, 'project');
  }
  if (out.start && out.due && out.start > out.due && rng.chance(0.85)) [out.start, out.due] = [out.due, out.start];
  for (const k of ['estimate', 'bid', 'contract']) {
    if (rng.chance(0.9)) {
      const has = rng.chance(0.6);
      out[k + 'Status'] = has ? rng.pick(['Dự kiến', 'Chính thức']) : C.noInfo;
      out[k + 'Gross'] = has ? rng.pick([11000000000, 5500000000]) : '';
    }
  }
  out.contractVat = out.contractGross && rng.chance(0.4) ? rng.pick([1000000000, 500000000, 99999999999]) : '';
  if (rng.chance(0.15) && fields.length) {
    const f = rng.pick(fields);
    out[f.key] = badValue(rng, f);
  }
  return out;
}

const TYPE_WEIGHTS: [string, number][] = [
  ['workitems', 5],
  ['people', 5],
  ['tasks', 9],
  ['phases', 10],
  ['reports', 12],
  ['resources', 4],
  ['resourceLog', 5],
  ['docs', 6],
  ['gates', 5],
  ['partners', 3],
  ['departments', 3],
  ['raci', 2],
  ['raciFlow', 2],
  ['raciResult', 2],
  ['diagramNode', 1],
  ['diagramEdge', 2],
  ['coord', 2],
  ['quality', 2],
  ['close', 1],
  ['changes', 2],
  ['revenue', 2],
  ['cost', 2],
  ['invoice', 3],
  ['norms', 1],
  ['conditions', 1],
  ['materials', 1],
  ['equipment', 1],
  ['protective', 1],
  ['vendors', 1],
  ['terms', 1],
];
const totalWeight = TYPE_WEIGHTS.reduce((s, [, w]) => s + w, 0);
function pickType(rng: Rng) {
  let r = rng.next() * totalWeight;
  for (const [t, w] of TYPE_WEIGHTS) {
    r -= w;
    if (r < 0) return t;
  }
  return 'docs';
}

/** Thao tác ngẫu nhiên tiếp theo trên tập dữ liệu hiện tại. */
export function randomOp(rng: Rng, ds: Dataset): GenOp {
  const projects = ds.projects();
  if (!projects.length || rng.chance(0.03)) return { op: 'project', args: [randomProjectValues(rng, ds.today), null] };
  const p = rng.pick(projects);
  const roll = rng.next();
  if (roll < 0.03) return { op: 'project', args: [randomProjectValues(rng, ds.today, p), p.id] };
  if (roll < 0.06) return { op: 'advance', args: [p.id] };
  if (roll < 0.085) {
    const rows = ds.projectRows(p.id);
    if (rows.length) return { op: 'remove', args: [rng.pick(rows).id] };
  }
  if (roll < 0.09 && projects.length > 1) return { op: 'remove', args: [p.id] };
  if (roll < 0.1) return { op: 'seedDepartments', args: [p.id] };
  if (roll < 0.11) return { op: 'seedRaci', args: [p.id] };
  if (roll < 0.125) return { op: 'diagram', args: [p.id, rng.pick(C.diagramKinds), rng.pick(['template', 'existing'])] };
  if (roll < 0.135) {
    const nodes = ds.projectRows(p.id, 'diagramNode');
    if (nodes.length) return { op: 'moveNode', args: [rng.pick(nodes).id, rng.int(2401), rng.int(2401)] };
  }
  if (roll < 0.15) {
    const type = rng.pick(catalogTypes);
    const heads = registers[type]!.fields.map((f) => (f.key === 'parentId' ? 'Mã hạng mục cha' : rng.chance(0.2) ? f.key : f.label));
    const lines: string[][] = [heads];
    const n = 1 + rng.int(4);
    for (let i = 0; i < n; i++) {
      const v = randomValues(rng, ds, type, p, null);
      lines.push(
        registers[type]!.fields.map((f) =>
          f.key === 'parentId'
            ? rng.pick(['', '', 'HM-1', 'HM-2', 'XX'])
            : f.type === 'select' && v[f.key]
              ? String(v[f.key]).toUpperCase()
              : String(v[f.key] ?? ''),
        ),
      );
    }
    return { op: 'importCatalog', args: [type, p.id, lines] };
  }
  let type = pickType(rng);
  const has = (t: string) => ds.projectRows(p.id, t).length > 0;
  const staff = (role: string) => refsFor(ds, p, role).length > 0;
  if (type === 'reports' && !has('phases')) type = 'phases';
  if (type === 'phases' && !has('tasks')) type = 'tasks';
  if (type === 'tasks' && (!staff('team') || !staff('supervisor'))) type = 'people';
  if (type === 'tasks' && !has('workitems')) type = 'workitems';
  if (type === 'resourceLog' && !has('resources')) type = 'resources';
  if (type === 'resources' && !has('people')) type = 'people';
  if (type === 'norms' && !has('workitems')) type = 'workitems';
  if (type === 'diagramEdge' && ds.projectRows(p.id, 'diagramNode').filter((n) => n.kind !== 'Phân khu').length < 2)
    return { op: 'diagram', args: [p.id, rng.pick(C.diagramKinds), 'template'] };
  const existingRows = ds.projectRows(p.id, type);
  const existing = existingRows.length && rng.chance(0.3) ? rng.pick(existingRows) : null;
  return { op: 'record', args: [type, randomValues(rng, ds, type, p, existing), existing?.id ?? null, p.id] };
}
