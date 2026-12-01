/**
 * Port nguyên văn quy tắc kiểm tra v8 (PLAN §1.4.7): `raciRules`, `diagramRules`, `recordRules`, `checks`,
 * `validateLinks`, `validateDiagramLinks`, `assertDeletable` + bất biến của `parseBackup` (chạy trên phạm vi gói).
 * `checks` sửa trực tiếp `row` như v8 (mặc định bidDate, unit, chuẩn hóa số đợt).
 */
import type { Dataset } from './dataset';
import { C, catalogTypes, projectFields, registers, type FieldDef, type Row } from './registry';
import { fail, normalized, sum } from './text';
import { stepOverrides } from './bid';
import { gross } from './calc';
import { refsFor } from './refs';
import { validatedFields } from './validation';
import { wfFields } from './forms';

export function raciRules(type: string, row: Row) {
  if (!['raci', 'raciFlow', 'raciResult'].includes(type)) return;
  if (type === 'raciResult' && row.share !== null && row.share !== undefined && (row.share < 0 || row.share > 100))
    fail('Tỷ trọng quản trị phải từ 0 đến 100%.');
  if (type === 'raciResult' && row.share !== null && row.share !== undefined && (!row.pool || !row.period || !row.metric))
    fail('Nhập mã nhóm, kỳ và tên chỉ tiêu trước khi phân bổ tỷ trọng.');
  if (row.status !== 'Đã xác nhận') return;
  const keys =
    type === 'raci'
      ? ['rUnit', 'aUnit', 'output', 'owner', 'confirmed']
      : type === 'raciFlow'
        ? ['raciId', 'fromUnit', 'checkUnit', 'signUnit', 'toUnit', 'documents']
        : ['unitId', 'scope', 'basis', 'owner', 'confirmed'];
  if (keys.some((k) => !row[k]))
    fail('Chưa đủ thông tin để xác nhận. Bổ sung vai trò, đầu ra / luồng chứng từ và thông tin xác nhận; hoặc lưu Dự thảo.');
  if (!row.docId && !row.link) fail('Cần liên kết hồ sơ căn cứ trước khi xác nhận.');
  if (type === 'raciResult' && (!row.legalRole || row.legalRole === 'Chưa xác minh')) fail('Vai trò pháp lý chưa được xác minh.');
}

export function diagramRules(type: string, r: Row) {
  if (type === 'diagramNode') {
    if (r.x < 0 || r.y < 0 || r.x > 2400 || r.y > 2400 || r.width < 180 || r.width > 1500 || r.height < 80 || r.height > 1800)
      fail('Vị trí hoặc kích thước ngoài phạm vi cho phép.');
    if (['partnerId', 'departmentId', 'personId'].filter((k) => r[k]).length > 1) fail('Mỗi khối chỉ liên kết một đơn vị, bộ phận hoặc nhân sự.');
  }
  if (type === 'diagramEdge' && r.fromNode === r.toNode) fail('Hai đầu đường nối phải là hai khối khác nhau.');
}

export function recordRules(type: string, row: Row) {
  raciRules(type, row);
  diagramRules(type, row);
  if (type === 'docs' && row.kind === 'Hồ sơ thầu') stepOverrides(row.bidOverrides);
  if (type === 'tasks' && row.status === 'Hoàn tất' && row.actual !== 100) fail('Công việc hoàn tất cần có tiến độ thực tế 100%.');
  if (type === 'tasks' && row.done && row.status !== 'Hoàn tất') fail('Chọn trạng thái hoàn tất khi nhập ngày hoàn thành thực tế.');
  if (type === 'gates' && row.status === 'Không áp dụng' && !row.notes) fail('Nhập lý do điều kiện không áp dụng.');
  if (type === 'invoice') {
    if (row.status === 'Đã xuất' && (!row.date || gross(row) <= 0)) fail('Hóa đơn đã xuất cần có ngày xuất và tổng tiền lớn hơn 0.');
    if (row.paid > gross(row) || row.retained > gross(row) - row.paid) fail('Tiền đã thu và khoản giữ lại vượt tổng giá trị hóa đơn.');
    if (row.status !== 'Đã xuất' && (row.paid || row.retained)) fail('Chỉ ghi nhận thu tiền và khoản giữ lại cho hóa đơn đã xuất.');
  }
}

/** Kiểm tra liên bản ghi trong gói (v8 `checks`). `batch` = bản ghi chưa lưu cùng lô (nhập danh mục). */
export function checks(ds: Dataset, type: string, row: Row, parent: Row, existing?: Row | null, batch: Row[] = []) {
  const today = ds.today;
  const all = [...ds.projectRows(parent.id), ...batch];
  const required = wfFields(type, existing).filter((x) => x.required);
  for (const field of required)
    if (row[field.key] === null || row[field.key] === undefined || row[field.key] === '')
      fail('Vui lòng nhập ' + field.label.toLocaleLowerCase('vi') + '.');
  for (const field of registers[type]!.fields.filter((x) => x.source)) {
    if (!row[field.key]) continue;
    const expected = field.source === 'team' || field.source === 'supervisor' ? 'people' : field.source;
    const target = all.find((x) => x.id === row[field.key] && x.type === expected);
    if (!target) fail('Chọn ' + field.label.toLocaleLowerCase('vi') + ' thuộc gói thầu này.');
    if ((field.source === 'team' || field.source === 'supervisor') && !refsFor(ds, parent, field.source!).some((r) => r.id === target!.id))
      fail('Chọn nhân sự đã phân công đúng vai trò.');
  }
  if (row.parentId && ['partners', 'departments', 'workitems'].includes(type)) {
    const seen = new Set([existing?.id || row.id]);
    let cursor = row.parentId;
    while (cursor) {
      if (seen.has(cursor)) fail('Quan hệ cấp trên không được tạo vòng lặp.');
      seen.add(cursor);
      cursor = all.find((x) => x.id === cursor)?.parentId;
    }
  }
  if (type === 'docs') {
    if (row.expiry && row.effective && row.expiry < row.effective) fail('Ngày hết hiệu lực phải từ ngày có hiệu lực trở đi.');
    if (row.kind === 'Hồ sơ thầu') {
      if (!row.bidMethod || !row.bidChannel || !row.bidStep) fail('Chọn hình thức lựa chọn nhà thầu, hình thức đấu thầu và bước pháp lý hiện tại.');
      row.bidDate ||= today;
      stepOverrides(row.bidOverrides);
    }
  }
  if (type === 'people' && row.status === 'Đã phân công' && !row.fullName) fail('Nhập họ tên nhân sự đã phân công.');
  if (['tasks', 'resources', 'resourceLog', 'phases', 'norms'].includes(type)) {
    const key = ({ tasks: 'assigned', resources: 'needed', resourceLog: 'quantity', phases: 'quantity', norms: 'productivity' } as Record<string, string>)[type]!;
    if (!(row[key] > 0)) fail('Khối lượng, số lượng hoặc năng suất phải lớn hơn 0.');
  }
  if (
    row.code &&
    ['tasks', ...catalogTypes].includes(type) &&
    all.some((r) => r.id !== existing?.id && r.id !== row.id && r.type === type && normalized(r.code) === normalized(row.code))
  )
    fail('Mã đã tồn tại trong gói thầu.');
  if (type === 'tasks') {
    const work = all.find((r) => r.id === row.workId)!;
    const assigned = sum(all.filter((r) => r.type === 'tasks' && r.workId === row.workId && r.id !== existing?.id), 'assigned') + row.assigned;
    if (work.quantity > 0 && assigned > work.quantity + 1e-8) fail('Tổng khối lượng giao vượt tổng khối lượng hạng mục.');
    if (sum(all.filter((r) => r.type === 'phases' && r.parentId === existing?.id), 'quantity') > row.assigned + 1e-8)
      fail('Khối lượng giao thấp hơn tổng khối lượng các đợt đã lập.');
    row.unit ||= work.unit;
  }
  if (type === 'workitems' && row.quantity > 0 && sum(all.filter((r) => r.type === 'tasks' && r.workId === existing?.id), 'assigned') > row.quantity + 1e-8)
    fail('Tổng khối lượng hạng mục thấp hơn khối lượng đã giao.');
  if (type === 'phases') {
    if (!/^\d{1,4}$/.test(row.number) || Number(row.number) < 1) fail('Đợt thi công phải là số nguyên dương.');
    row.number = String(Number(row.number));
    const others = all.filter((r) => r.type === 'phases' && r.parentId === row.parentId && r.id !== existing?.id);
    if (others.some((r) => r.number === row.number)) fail('Công việc đã có đợt này.');
    const work = all.find((r) => r.id === row.parentId)!;
    if (work.assigned > 0 && sum(others, 'quantity') + row.quantity > work.assigned + 1e-8) fail('Tổng khối lượng các đợt vượt khối lượng giao cho công việc.');
    const done = sum(all.filter((r) => r.type === 'reports' && r.parentId === existing?.id), 'quantity');
    if (done > row.quantity + 1e-8) fail('Khối lượng đợt thấp hơn khối lượng lũy kế.');
    if (all.some((r) => r.type === 'reports' && r.parentId === existing?.id && row.done && r.date > row.done))
      fail('Ngày hoàn thành thực tế không được trước ngày báo cáo đã lưu.');
    if (row.status !== 'Hoàn thành' && row.done) fail('Chọn trạng thái hoàn thành khi nhập ngày hoàn thành thực tế.');
    if (row.status === 'Hoàn thành' && (!row.done || done + 1e-8 < row.quantity)) fail('Cần đủ sản lượng lũy kế và ngày hoàn thành thực tế để đóng đợt.');
  }
  if (type === 'reports') {
    const phase = all.find((r) => r.id === row.parentId)!;
    const others = all.filter((r) => r.type === 'reports' && r.parentId === row.parentId && r.id !== existing?.id);
    if (phase.done && row.date > phase.done) fail('Ngày báo cáo không được sau ngày hoàn thành thực tế.');
    if (others.some((r) => r.date === row.date)) fail('Đợt đã có báo cáo ngày này.');
    if (sum(others, 'quantity') + row.quantity > phase.quantity + 1e-8) fail('Lũy kế vượt khối lượng giao của đợt.');
    if (phase.status === 'Hoàn thành' && sum(others, 'quantity') + row.quantity + 1e-8 < phase.quantity)
      fail('Mở lại đợt thi công trước khi giảm sản lượng lũy kế.');
  }
}

/** Bất biến tham chiếu + cây không vòng lặp (thông điệp "Bản sao…" giữ nguyên v8). */
export function validateLinks(items: Row[]) {
  const index = new Map(items.map((row) => [row.id, row]));
  for (const row of items) {
    if (row.type === 'project') continue;
    for (const field of registers[row.type]!.fields.filter((f) => f.source)) {
      if (!row[field.key]) continue;
      const target = index.get(row[field.key]);
      const expected = ['team', 'supervisor'].includes(field.source!) ? 'people' : field.source;
      if (target?.type !== expected || target!.project !== row.project)
        fail('Bản sao có liên kết không hợp lệ trong ' + registers[row.type]!.label + '.');
    }
    if (!['partners', 'departments', 'workitems'].includes(row.type) || !row.parentId) continue;
    const seen = new Set([row.id]);
    let cursor = row.parentId;
    while (cursor) {
      if (seen.has(cursor)) fail('Quan hệ cấp trên trong bản sao có vòng lặp.');
      seen.add(cursor);
      cursor = index.get(cursor)?.parentId;
    }
  }
}

export function validateDiagramLinks(items: Row[]) {
  const map = new Map(items.map((r) => [r.id, r]));
  for (const e of items.filter((r) => r.type === 'diagramEdge'))
    for (const key of ['fromNode', 'toNode']) {
      const n = map.get(e[key]);
      if (n?.kind === 'Phân khu' || n?.diagram !== e.diagram) fail('Đường nối phải nối các khối thông tin trong cùng sơ đồ.');
    }
}

export function assertDeletable(ds: Dataset, row: Row) {
  const linked = ds
    .projectRows(row.project)
    .some((other) => registers[other.type]!.fields.some((f) => f.source && other[f.key] === row.id));
  if (linked) fail('Bản ghi còn được sử dụng trong gói thầu. Hãy cập nhật hoặc xóa bản ghi liên kết trước.');
  if (row.type === 'reports' && ds.lookup(row.parentId)?.status === 'Hoàn thành' && row.quantity > 0)
    fail('Mở lại đợt thi công trước khi xóa báo cáo sản lượng.');
}

const titleField: FieldDef = { key: 'title', label: 'Nội dung', type: 'text', required: true };

/**
 * Bất biến của `parseBackup` (v8) áp trên MỘT gói sau mỗi lần ghi (PLAN §7.4 bước 5): validatedFields lại trên bản ghi cuối,
 * tham chiếu đúng loại & cùng gói, cây không vòng lặp, đường nối sơ đồ, `gates.stage ≤ project.stage`, giai đoạn hợp lệ.
 * Mã gói duy nhất kiểm ở tầng dịch vụ (cần mọi gói). Trả về bản ghi đã chuẩn hóa như parseBackup.
 */
export function validateProjectItems(items: Row[]): Row[] {
  const out = items.map((row) => {
    if (row.type === 'project') {
      if (!Number.isInteger(row.stage) || row.stage < 0 || row.stage >= C.stages.length) fail('Giai đoạn gói thầu không hợp lệ.');
      const p = validatedFields(row, projectFields);
      return { ...p, id: row.id, type: 'project', stage: row.stage } as Row;
    }
    if (!Object.hasOwn(registers, row.type)) fail('Bản ghi nghiệp vụ không hợp lệ.');
    const record = validatedFields(row, registers[row.type]!.fields);
    if (row.title && !record.title) record.title = validatedFields({ title: row.title }, [titleField]).title;
    recordRules(row.type, record);
    if (row.type === 'gates' && (!Number.isInteger(row.stage) || row.stage < 0 || row.stage >= C.gateTemplates.length))
      fail('Checklist có giai đoạn không hợp lệ.');
    return { ...record, id: row.id, type: row.type, project: row.project, ...(row.type === 'gates' ? { stage: row.stage } : {}) } as Row;
  });
  const parents = new Map(out.filter((row) => row.type === 'project').map((row) => [row.id, row]));
  if (out.some((r) => r.type !== 'project' && (!parents.has(r.project!) || (r.type === 'gates' && r.stage > parents.get(r.project!)!.stage))))
    fail('Bản ghi không khớp với gói thầu.');
  validateLinks(out);
  validateDiagramLinks(out);
  return out;
}
