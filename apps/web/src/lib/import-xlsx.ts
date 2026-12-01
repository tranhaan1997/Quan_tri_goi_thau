/**
 * Đọc tệp nhập danh mục ở trình duyệt (PLAN §7.8): CSV UTF-8 bằng `csvRows` của shared; XLSX (trang tính đầu) bằng exceljs
 * (thay bộ giải nén ZIP tự viết của v8 — §13 #13). Trả mảng dòng (gồm dòng tiêu đề) gửi máy chủ `stageCatalog`.
 */
import ExcelJS from 'exceljs';
import { IMPORT_MAX_BYTES, csvRows } from '@goithau/shared';

function cellText(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    if ('richText' in v) return v.richText.map((t) => t.text).join('');
    if ('text' in v && typeof v.text === 'string') return v.text;
    if ('result' in v) return cellText(v.result as ExcelJS.CellValue);
    if ('error' in v) return '';
  }
  return String(v);
}

export async function xlsxRows(buffer: ArrayBuffer): Promise<string[][]> {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buffer);
  } catch {
    throw new Error('Cấu trúc tệp Excel không hợp lệ.');
  }
  const ws = wb.worksheets.find((w) => w.state !== 'veryHidden' && w.state !== 'hidden') ?? wb.worksheets[0];
  if (!ws) throw new Error('Không tìm thấy trang tính đầu tiên.');
  const rows: string[][] = [];
  ws.eachRow({ includeEmpty: true }, (row, n) => {
    const cells: string[] = [];
    row.eachCell({ includeEmpty: true }, (cell, col) => {
      if (col <= 256) cells[col - 1] = cellText(cell.value);
    });
    rows[n - 1] = Array.from(cells, (x) => x ?? '');
  });
  return Array.from(rows, (r) => r ?? []);
}

export async function readCatalogFile(file: File): Promise<string[][]> {
  if (file.size > IMPORT_MAX_BYTES) throw new Error('Tệp vượt 8 MB.');
  if (file.name.toLowerCase().endsWith('.xlsx')) return xlsxRows(await file.arrayBuffer());
  return csvRows(await file.text());
}
