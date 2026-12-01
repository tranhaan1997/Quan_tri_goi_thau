/**
 * Bộ ánh xạ DUY NHẤT CSDL ↔ "dạng bản ghi v8" (PLAN §7.5), sinh từ registry (TABLE_META):
 *  - Decimal → number; @db.Date → 'YYYY-MM-DD'; khối lượng (numeric, ghi bằng chuỗi số JS) → number đúng từng bit;
 *  - text/date/select/ref/url/suggest NULL → không có khóa; số thường mặc định 0; moneyOptional → number | null;
 *  - trường cũ dạng số (không có cột) → 0 như `parseBackup` của v8 chuẩn hóa;
 *  - kèm id, type, project, stage (gates/gói), version, updatedAt, updatedBy.
 * Hàm shared CHỈ nhận dữ liệu đã qua bộ ánh xạ này (Phụ lục D #8).
 */
import { CODE_UNIQUE_TYPES, TABLE_META, normalized, type Row } from '@goithau/shared';
import { Prisma } from '@prisma/client';
import { dateOnly } from './clock';

const toNumber = (v: unknown): number => (v instanceof Prisma.Decimal ? v.toNumber() : typeof v === 'bigint' ? Number(v) : (v as number));
const toDay = (v: unknown): string => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v));

/** Bản ghi CSDL → dạng v8. */
export function toV8(type: string, db: Record<string, any>): Row {
  const meta = TABLE_META[type]!;
  const row: Row = { id: db.id, type };
  if (type !== 'project') row.project = db.projectId;
  for (const c of meta.columns) {
    const v = db[c.key];
    switch (c.kind) {
      case 'money':
      case 'signed':
      case 'quantity':
        row[c.key] = v === null || v === undefined ? 0 : toNumber(v);
        break;
      case 'moneyOptional':
        row[c.key] = v === null || v === undefined ? null : toNumber(v);
        break;
      case 'date':
        if (v !== null && v !== undefined) row[c.key] = toDay(v);
        break;
      default:
        if (v !== null && v !== undefined && v !== '') row[c.key] = v;
    }
  }
  for (const k of meta.legacyNumeric) row[k] = 0;
  if (meta.extra.includes('title') && db.title) row.title = db.title;
  if (meta.extra.includes('stage')) row.stage = db.stage;
  if (db.version !== undefined) row.version = db.version;
  if (db.updatedAt) row.updatedAt = (db.updatedAt as Date).toISOString();
  if (db.updatedBy) row.updatedBy = db.updatedBy;
  return row;
}

/** Dạng v8 → dữ liệu Prisma (chỉ cột được lưu; trường cũ bị bỏ). */
export function toDb(type: string, row: Row): Record<string, any> {
  const meta = TABLE_META[type]!;
  const data: Record<string, any> = {};
  for (const c of meta.columns) {
    const v = row[c.key];
    const empty = v === undefined || v === null || v === '';
    switch (c.kind) {
      case 'money':
      case 'signed':
        data[c.key] = empty ? 0 : v;
        break;
      case 'quantity':
        // chuỗi số JS ngắn nhất → numeric chính xác → Number() trả lại đúng giá trị double ban đầu
        data[c.key] = empty ? '0' : String(v);
        break;
      case 'moneyOptional':
        data[c.key] = empty ? null : v;
        break;
      case 'date':
        data[c.key] = empty ? null : dateOnly(String(v));
        break;
      default:
        data[c.key] = empty ? null : v;
    }
  }
  if (meta.extra.includes('title')) data.title = row.title ?? null;
  if (meta.extra.includes('stage')) data.stage = row.stage ?? 0;
  if (type === 'project' || CODE_UNIQUE_TYPES.includes(type)) data.codeNorm = row.code ? normalized(row.code) : null;
  return data;
}

/** Chỉ giữ các khóa dữ liệu (bỏ version/updatedAt…) — để so sánh trước/sau trong nhật ký. */
export function auditShape(row: Row | null | undefined) {
  if (!row) return null;
  const { version: _v, updatedAt: _u, updatedBy: _b, ...rest } = row;
  return rest;
}
