/**
 * Xuất Excel từng bảng ở trình duyệt (PLAN §7.10): cột và nhãn như đang hiển thị, theo bộ lọc hiện tại; ô số là số thật,
 * ô ngày là ngày; CHẶN CÔNG THỨC (giá trị bắt đầu bằng = + - @ thêm '); tên tệp `<Nhãn>_<yyyy-mm-dd>.xlsx`.
 * Mẫu nhập danh mục XLSX: dòng tiêu đề, ghi chú "Bắt buộc", danh sách chọn trỏ tới sheet ẩn `_DanhMuc`.
 */
import ExcelJS from 'exceljs';
import { catalogHeaders, catalogTemplateCsv, dateValid, registers } from '@goithau/shared';
import { saveBlob } from './api';

export const safeCell = (v: string) => (/^[=+\-@\t\r]/.test(v) ? "'" + v : v);

export interface ExportColumn {
  header: string;
  key: string;
  type?: string;
}

export function cellOf(value: unknown, type?: string): ExcelJS.CellValue {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number') return value;
  const s = String(value);
  if ((type === 'date' || /^\d{4}-\d{2}-\d{2}$/.test(s)) && dateValid(s)) return new Date(s + 'T00:00:00Z');
  return safeCell(s);
}

export async function buildWorkbook(sheetName: string, columns: ExportColumn[], rows: Record<string, unknown>[]) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'ACT Group · Quản trị gói thầu';
  const ws = wb.addWorksheet(sheetName.replace(/[\\/*?:[\]]/g, '-').slice(0, 31) || 'Dữ liệu');
  ws.columns = columns.map((c) => ({ header: c.header, key: c.key, width: Math.min(60, Math.max(12, c.header.length + 4)) }));
  ws.getRow(1).font = { bold: true };
  for (const r of rows) {
    const row = ws.addRow(Object.fromEntries(columns.map((c) => [c.key, cellOf(r[c.key], c.type)])));
    columns.forEach((c, i) => {
      const cell = row.getCell(i + 1);
      if (cell.value instanceof Date) cell.numFmt = 'dd/mm/yyyy';
      else if (typeof cell.value === 'number') cell.numFmt = ['money', 'moneyOptional', 'signed'].includes(c.type ?? '') ? '#,##0' : '#,##0.###';
    });
  }
  return wb;
}

export const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());

export async function exportTable(name: string, columns: ExportColumn[], rows: Record<string, unknown>[]) {
  const wb = await buildWorkbook(name, columns, rows);
  const buf = await wb.xlsx.writeBuffer();
  saveBlob(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${name.replace(/[\\/:*?"<>|]+/g, '-')}_${today()}.xlsx`);
}

/** Mẫu nhập danh mục XLSX (như `downloadTemplate` của ACTES). */
export async function catalogTemplateXlsx(type: string) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Danh mục');
  const lists = wb.addWorksheet('_DanhMuc', { state: 'veryHidden' });
  const headers = catalogHeaders(type);
  ws.addRow(headers.map((h) => h.heading));
  ws.addRow(headers.map((h) => (h.required ? 'Bắt buộc' : '')));
  ws.getRow(1).font = { bold: true };
  ws.getRow(2).font = { italic: true, color: { argb: 'FFA92E42' } };
  let listCol = 1;
  headers.forEach((h, i) => {
    ws.getColumn(i + 1).width = Math.max(14, h.heading.length + 4);
    if (h.type === 'select' && h.options?.length) {
      h.options.forEach((o, j) => (lists.getCell(j + 1, listCol).value = o));
      const letter = lists.getColumn(listCol).letter;
      for (let r = 3; r <= 2002; r++)
        ws.getCell(r, i + 1).dataValidation = { type: 'list', allowBlank: !h.required, formulae: [`'_DanhMuc'!$${letter}$1:$${letter}$${h.options.length}`] };
      listCol++;
    }
  });
  const buf = await wb.xlsx.writeBuffer();
  saveBlob(new Blob([buf]), `ACT-${type}-mau.xlsx`);
}

/** Mẫu CSV có BOM như v8. */
export function catalogTemplateCsvFile(type: string) {
  saveBlob(new Blob([catalogTemplateCsv(type)], { type: 'text/csv;charset=utf-8' }), `ACT-${type}-mau.csv`);
}

export const registerLabel = (type: string) => registers[type]?.label ?? type;
