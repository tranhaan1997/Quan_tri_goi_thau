/**
 * Phần submit của `recordEditor` / `projectEditor` / `advance` (v8 app.js) thành hàm thuần (PLAN §1.4.8, §7.4).
 * Thứ tự kiểm tra và tác dụng phụ giữ đúng v8 (quyết định thông báo lỗi nào hiện trước).
 */
import type { Dataset } from './dataset';
import { C, FINANCE_PROJECT_FIELDS, bidKeys, registers, type Row } from './registry';
import { fail, normalized } from './text';
import { validatedFields } from './validation';
import { wfFields } from './forms';
import { checks, recordRules } from './rules';
import { linkedTitle } from './refs';
import { passed } from './calc';

export type MakeId = () => string;

/** Trường cũ không có trên biểu mẫu nhưng đã có giá trị → giữ nguyên (danh sách giữ của `recordEditor`). */
export const KEEP_KEYS = ['owner', 'work', 'ready', 'weight', 'plan', 'actual', 'status', 'start', 'due', 'done'];

export interface PrepareRecordInput {
  type: string;
  /** Giá trị từ biểu mẫu (chuỗi hoặc số; rỗng = ''/null/không có khóa). */
  values: Record<string, any>;
  existing?: Row | null;
  project: Row;
  makeId: MakeId;
  /** Trường người dùng không có quyền sửa → giữ giá trị cũ (PLAN §2.8, §6.4). */
  lockedKeys?: string[];
}

/** Dựng bản ghi cuối như v8 trước khi `change()`; ném BizError với thông điệp v8. */
export function prepareRecord(ds: Dataset, input: PrepareRecordInput): Row {
  const { type, existing, project: p, makeId } = input;
  if (!registers[type]) fail('Bản ghi nghiệp vụ không hợp lệ.');
  const values = { ...input.values };
  for (const key of input.lockedKeys ?? []) values[key] = existing?.[key] ?? '';
  const edit = wfFields(type, existing);
  const fields: Row = validatedFields(values, edit);
  if (type === 'docs' && fields.kind !== 'Hồ sơ thầu') for (const key of bidKeys) delete fields[key];
  for (const key of KEEP_KEYS) {
    if (existing?.[key] !== undefined && !edit.some((f) => f.key === key)) fields[key] = existing[key];
  }
  const row: Row = { ...fields, id: existing?.id || makeId(), project: p.id, type };
  checks(ds, type, row, p, existing);
  recordRules(type, row);
  if (type === 'tasks' && row.predecessor && normalized(row.code) === normalized(row.predecessor))
    fail('Mã công việc trước phải khác mã công việc hiện tại.');
  row.title = linkedTitle(ds, type, row);
  if (type === 'gates') row.stage = existing?.stage ?? p.stage;
  return row;
}

/** Chi tiết nhật ký của thao tác ghi bản ghi: "<tiêu đề>[ · <trạng thái>]". */
export const recordDetail = (row: Row) => row.title + (row.status ? ' · ' + row.status : '');
export const recordAction = (type: string, existing: boolean) => (existing ? 'Cập nhật ' : 'Thêm ') + registers[type]!.label;

export interface PrepareProjectInput {
  values: Record<string, any>;
  existing?: Row | null;
  /** Mọi gói khác (chưa xóa) để kiểm tra mã trùng: {id, code}. */
  otherProjects: { id: string; code?: string }[];
  makeId: MakeId;
  /** Không có quyền Sửa `finance` → giữ nguyên nhóm trường giá trị (PLAN §6.4). */
  keepFinance?: boolean;
}

/** Giá trị mặc định của nhóm trường tài chính khi người tạo gói không có quyền sửa tài chính. */
const FINANCE_DEFAULTS: Record<string, any> = {
  estimateStatus: C.noInfo,
  bidStatus: C.noInfo,
  contractStatus: C.noInfo,
  estimateGross: null,
  bidGross: null,
  contractGross: null,
  contractVat: null,
  contract: 0,
  budget: 0,
  remaining: null,
};

export function prepareProject(input: PrepareProjectInput): Row {
  const { existing, makeId } = input;
  const values = { ...input.values };
  if (input.keepFinance) for (const key of FINANCE_PROJECT_FIELDS) values[key] = existing ? (existing[key] ?? null) : FINANCE_DEFAULTS[key];
  const edit = wfFields('project', existing);
  const fields: Row = validatedFields(values, edit);
  if (fields.code && input.otherProjects.some((p) => p.id !== existing?.id && normalized(p.code) === normalized(fields.code)))
    fail('Mã gói thầu đã tồn tại.');
  for (const k of ['estimate', 'bid', 'contract']) {
    if (fields[k + 'Status'] !== C.noInfo && fields[k + 'Gross'] === null) fail('Nhập số tiền cho giá đã chọn trạng thái dự kiến hoặc chính thức.');
    if (fields[k + 'Status'] === C.noInfo && fields[k + 'Gross'] !== null) fail('Chọn trạng thái dự kiến hoặc chính thức cho giá đã nhập.');
  }
  if (fields.contractVat !== null) {
    if (fields.contractGross === null || fields.contractVat > fields.contractGross) fail('VAT cần có giá hợp đồng gồm VAT và không vượt giá đó.');
    fields.contract = fields.contractGross - fields.contractVat;
  }
  return { ...fields, ...(existing?.unit ? { unit: existing.unit } : {}), id: existing?.id || makeId(), type: 'project', stage: existing?.stage || 0 } as Row;
}

/** v8 `setGates`: điều kiện mẫu của giai đoạn, trạng thái "Chưa đạt". */
export function setGates(id: string, stage: number, makeId: MakeId): Row[] {
  return (C.gateTemplates[stage] || []).map((name) => ({ id: makeId(), project: id, type: 'gates', stage, title: name, status: 'Chưa đạt' }));
}

/** Điều kiện chuyển giai đoạn (v8 `advance`): đủ điều kiện GĐ hiện tại và mọi điều kiện ≤ GĐ hiện tại đã đạt. */
export function canAdvance(ds: Dataset, p: Row): boolean {
  const gates = ds.projectRows(p.id, 'gates');
  return !(p.stage >= 6 || !gates.some((r) => r.stage === p.stage) || gates.some((r) => r.stage <= p.stage && !passed(r)));
}

export function advanceProject(ds: Dataset, p: Row, makeId: MakeId) {
  if (!canAdvance(ds, p)) fail('Chưa đủ điều kiện chuyển giai đoạn.');
  const next = p.stage + 1;
  return {
    project: { ...p, stage: next } as Row,
    gates: setGates(p.id, next, makeId),
    detail: C.stages[p.stage] + ' → ' + C.stages[next],
  };
}
