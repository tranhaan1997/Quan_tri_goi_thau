import type ExcelJS from 'exceljs';

/** Chặn công thức khi xuất Excel (PLAN §7.10): chuỗi bắt đầu bằng = + - @ (hoặc tab/CR) thêm dấu nháy đơn. */
export const safeCell = (v: string) => (/^[=+\-@\t\r]/.test(v) ? "'" + v : v);

/* ───────── kiểu dáng bảng (T22) — GIỮ ĐỒNG BỘ với apps/web/src/lib/export-xlsx.ts (xuất từng bảng ở trình duyệt) ───────── */

export const EXCEL_CREATOR = 'ACT Group · Quản trị gói thầu';
/** Dòng tiêu đề cột (dòng 1–3 là khối tiêu đề, dòng 4 trống). */
export const HEADER_ROW = 5;
const MIN_WIDTH = 8;
const MAX_WIDTH = 50;
const MONEY_TYPES = ['money', 'moneyOptional', 'signed'];
const COLORS = { title: '101C32', muted: '595959', header: '205BEA', border: 'D9D9D9', zebra: 'F7F9FC' };
/** Màu nhãn trạng thái (bảng màu Tag của antd như `Pill`): chữ + nền nhạt; `late` = ngày quá hạn (chữ đỏ như `ui-late`). */
export const TONE_STYLE: Record<string, { font: string; fill?: string }> = {
  green: { font: '389E0D', fill: 'F6FFED' },
  amber: { font: 'D46B08', fill: 'FFF7E6' },
  red: { font: 'CF1322', fill: 'FFF1F0' },
  purple: { font: '531DAB', fill: 'F9F0FF' },
  '': { font: '0958D9', fill: 'E6F4FF' },
  gray: { font: '595959', fill: 'FAFAFA' },
  late: { font: 'CF1322' },
};
const argb = (hex: string) => 'FF' + hex;
const solid = (hex: string): ExcelJS.Fill => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: argb(hex) } });
const thin: Partial<ExcelJS.Border> = { style: 'thin', color: { argb: argb(COLORS.border) } };
const BORDER: Partial<ExcelJS.Borders> = { top: thin, left: thin, bottom: thin, right: thin };

/** Định dạng số theo từng ô: tiền và số nguyên không có phần lẻ (tránh "3," trên máy dùng dấu thập phân kiểu Việt Nam). */
export function numFmtOf(value: number, type?: string): string {
  if (MONEY_TYPES.includes(type ?? '') || Math.abs(value - Math.round(value)) < 0.0005) return '#,##0;[Red]-#,##0';
  return '#,##0.###;[Red]-#,##0.###';
}

/** Độ dài hiển thị gần đúng của một ô (để tính độ rộng cột). */
function displayLength(v: ExcelJS.CellValue, numFmt?: string): number {
  if (v === null || v === undefined) return 0;
  if (v instanceof Date) return 10;
  if (typeof v === 'number') return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: numFmt?.includes('.###') ? 3 : 0 }).format(v).length;
  return Math.max(...String(v).split(/\r?\n/).map((line) => line.length));
}

/** "dd/mm/yyyy hh:mm" theo giờ Việt Nam. */
export function stampText(at: Date): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  return `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}`;
}

/** Dòng 3 của khối tiêu đề (cách viết như báo cáo PDF). */
export const metaLine = (at: Date, author: string | undefined, count?: number) =>
  'Ngày lập ' + stampText(at) + (author ? ' · Người lập ' + author : '') + (count === undefined ? '' : ' · ' + count.toLocaleString('vi-VN') + ' dòng');

export interface TableSpec {
  title: string;
  /** Dòng 2: phạm vi · bộ lọc (bỏ trống thì không có dòng này). */
  info?: string;
  /** Dòng 3: ngày lập · người lập · số dòng. */
  meta: string;
  headers: string[];
  /** Kiểu từng cột (`money`, `quantity`, `date`…) để chọn định dạng số. */
  types?: (string | undefined)[];
  /** Giá trị đã chuyển (chuỗi đã chặn công thức, số, ngày). */
  rows: ExcelJS.CellValue[][];
  /** Màu từng ô: tones[dòng][chỉ số cột] = khóa của `TONE_STYLE`. */
  tones?: (Record<number, string> | undefined)[];
}

/** Ghi một bảng có khối tiêu đề vào sheet trống. */
export function writeTable(ws: ExcelJS.Worksheet, spec: TableSpec) {
  const n = Math.max(1, spec.headers.length);
  const top = (row: number, text: string, font: Partial<ExcelJS.Font>) => {
    const cell = ws.getCell(row, 1);
    cell.value = safeCell(text);
    cell.font = font;
  };
  top(1, spec.title, { size: 16, bold: true, color: { argb: argb(COLORS.title) } });
  ws.getRow(1).height = 24;
  if (spec.info) top(2, spec.info, { size: 11, color: { argb: argb(COLORS.muted) } });
  top(3, spec.meta, { size: 10, italic: true, color: { argb: argb(COLORS.muted) } });

  // độ rộng tối thiểu theo tiêu đề cột (tiêu đề được xuống dòng: lấy từ dài nhất, tối đa 24 ký tự cả cụm)
  const widths = spec.headers.map((h) => Math.max(Math.min(h.length, 24), ...h.split(/\s+/).map((w) => w.length)));
  const head = ws.getRow(HEADER_ROW);
  spec.headers.forEach((h, i) => {
    const cell = head.getCell(i + 1);
    cell.value = safeCell(h);
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = solid(COLORS.header);
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = BORDER;
  });
  head.height = 30;

  spec.rows.forEach((values, r) => {
    const row = ws.getRow(HEADER_ROW + 1 + r);
    for (let i = 0; i < n; i++) {
      const cell = row.getCell(i + 1);
      const v = values[i] ?? null;
      cell.value = v;
      cell.border = BORDER;
      let horizontal: 'left' | 'center' | 'right' = 'left';
      if (v instanceof Date) {
        cell.numFmt = 'dd/mm/yyyy';
        horizontal = 'center';
      } else if (typeof v === 'number') {
        cell.numFmt = numFmtOf(v, spec.types?.[i]);
        horizontal = 'right';
      }
      cell.alignment = { vertical: 'top', horizontal, wrapText: typeof v === 'string' };
      const toneKey = spec.tones?.[r]?.[i];
      const tone = toneKey === undefined ? undefined : TONE_STYLE[toneKey];
      if (tone?.fill) cell.fill = solid(tone.fill);
      else if (r % 2 === 1) cell.fill = solid(COLORS.zebra);
      if (tone) cell.font = { color: { argb: argb(tone.font) } };
      widths[i] = Math.max(widths[i] ?? 0, displayLength(v, cell.numFmt));
    }
  });

  widths.forEach((w, i) => (ws.getColumn(i + 1).width = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, w + 2))));
  // chỉ cố định các dòng (cố định cả cột đầu sẽ cắt chữ tiêu đề dòng 1 ở mép cột)
  ws.views = [{ state: 'frozen', xSplit: 0, ySplit: HEADER_ROW, showGridLines: false }];
  ws.autoFilter = { from: { row: HEADER_ROW, column: 1 }, to: { row: HEADER_ROW, column: n } };
}
