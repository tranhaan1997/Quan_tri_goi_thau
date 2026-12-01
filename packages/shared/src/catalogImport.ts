/** Port nhập danh mục v8 (catalog-import.js): đọc CSV, khớp tiêu đề, bỏ trùng mã, phân giải mã cha. PLAN §1.4.9, §7.8. */
import type { Dataset } from './dataset';
import { catalogTypes, importParents, registers, type FieldDef, type Row } from './registry';
import { fail, headerToken, normalized, BizError } from './text';
import { validatedFields } from './validation';
import { checks } from './rules';
import type { MakeId } from './prepareWrite';

export { headerToken };
export const IMPORT_MAX_ROWS = 2000;
export const IMPORT_MAX_BYTES = 8 * 1024 * 1024;

export function catalogHeaders(type: string): (FieldDef & { heading: string })[] {
  return registers[type]!.fields.map((field) => ({ ...field, heading: field.key === 'parentId' ? importParents[type]! : field.label }));
}

/** Nội dung tệp mẫu CSV (có BOM) như `downloadCatalogTemplate`. */
export function catalogTemplateCsv(type: string): string {
  const cells = catalogHeaders(type).map((field) => '"' + field.heading.replaceAll('"', '""') + '"');
  return '﻿' + cells.join(',') + '\r\n';
}

export function csvRows(raw: string): string[][] {
  const text = raw.replace(/^﻿/, '').replace(/^sep=.\r?\n/i, '');
  const first = text.split(/\r?\n/, 1)[0] ?? '';
  const sep = (first.match(/\t/g) || []).length ? '\t' : (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [],
    cell = '',
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted && char === '"' && text[i + 1] === '"') {
      cell += '"';
      i++;
    } else if (char === '"' && (quoted || !cell)) quoted = !quoted;
    else if (!quoted && char === sep) {
      row.push(cell);
      cell = '';
    } else if (!quoted && (char === '\n' || char === '\r')) {
      if (char === '\r' && text[i + 1] === '\n') i++;
      rows.push([...row, cell]);
      row = [];
      cell = '';
    } else cell += char;
  }
  if (quoted) fail('CSV có ô văn bản chưa đóng dấu ngoặc kép.');
  if (cell || row.length) rows.push([...row, cell]);
  return rows;
}

export interface StagedCatalog {
  added: Row[];
  skipped: number[];
}

/** v8 `stageCatalog`: toàn bộ-hoặc-không; lỗi "Dòng N · …". `rows` gồm cả dòng tiêu đề. */
export function stageCatalog(ds: Dataset, type: string, p: Row, rows: unknown[][], makeId: MakeId): StagedCatalog {
  if (!catalogTypes.includes(type)) fail('Danh mục không hợp lệ.');
  const nonempty = rows.map((cells, i) => ({ cells, line: i + 1 })).filter((row) => row.cells.some((x) => String(x ?? '').trim()));
  if (nonempty.length < 2) fail('Tệp cần có dòng tiêu đề và ít nhất một dòng dữ liệu.');
  if (nonempty.length > 2001) fail('Mỗi lần nhập tối đa 2.000 dòng.');
  const headings = nonempty[0]!.cells.map(headerToken);
  const config = catalogHeaders(type);
  const schema = config.map((field) => ({ ...field, column: headings.findIndex((h) => [field.heading, field.key].map(headerToken).includes(h)) }));
  const missing = schema.filter((f) => f.required && f.column < 0).map((f) => f.heading);
  if (missing.length) fail('Thiếu cột: ' + missing.join(', ') + '. Tải mẫu để xem tên cột.');
  const pending: { row: Row; line: number; parentCode?: string }[] = [];
  const skipped: number[] = [];
  const current = ds.projectRows(p.id, type);
  const byCode = new Map(current.filter((r) => r.code).map((r) => [normalized(r.code), r.id]));
  const titles = new Set(current.map((r) => normalized(r.title)));
  const lineError = (line: number, e: unknown): never => {
    throw new BizError('Dòng ' + line + ' · ' + (e as Error).message);
  };
  for (const { cells, line } of nonempty.slice(1)) {
    try {
      const values: Record<string, any> = {};
      for (const field of schema.filter((f) => f.column >= 0)) {
        const original = String(cells[field.column] ?? '').trim();
        values[field.key] = field.type === 'select' ? field.options!.find((x) => normalized(x) === normalized(original)) || original : original;
      }
      if ((values.code && byCode.has(normalized(values.code))) || (type === 'terms' && titles.has(normalized(values.title)))) {
        skipped.push(line);
        continue;
      }
      const parentCode = values.parentId;
      delete values.parentId;
      const parsed = validatedFields(values, registers[type]!.fields);
      const row: Row = { ...parsed, id: makeId(), project: p.id, type };
      if (row.code) byCode.set(normalized(row.code), row.id);
      titles.add(normalized(row.title));
      pending.push({ row, line, parentCode });
    } catch (e) {
      lineError(line, e);
    }
  }
  for (const entry of pending) {
    if (!entry.parentCode) continue;
    entry.row.parentId = byCode.get(normalized(entry.parentCode));
    if (!entry.row.parentId) fail('Dòng ' + entry.line + ' · Không tìm thấy mã hạng mục cha.');
  }
  const added = pending.map((x) => x.row);
  for (const entry of pending) {
    try {
      checks(ds, type, entry.row, p, undefined, added);
    } catch (e) {
      lineError(entry.line, e);
    }
  }
  return { added, skipped };
}

/** "N dòng mới · M dòng trùng được bỏ qua." */
export const importSummary = (s: StagedCatalog) => s.added.length + ' dòng mới · ' + s.skipped.length + ' dòng trùng được bỏ qua.';
