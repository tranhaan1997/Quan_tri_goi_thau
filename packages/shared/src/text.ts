/** Port nguyên văn từ v8 app.js / catalog-import.js (PLAN Phụ lục B). */

/** Lỗi nghiệp vụ: thông điệp tiếng Việt giữ nguyên như v8 (`throw Error('…')`). API trả 400 với thông điệp này. */
export class BizError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BizError';
  }
}
export const fail = (message: string): never => {
  throw new BizError(message);
};

/** Chữ thường 'vi', bỏ dấu NFD, đ→d (tìm kiếm, so mã). */
export const normalized = (value: unknown) =>
  String(value ?? '')
    .toLocaleLowerCase('vi')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replaceAll('đ', 'd');

export const num = (value: unknown): number => (Number.isFinite(value) ? (value as number) : 0);
export const tranche = (s: number, n: number) => s + n;
export const sum = (rows: Record<string, any>[], key: string) => rows.map((row) => num(row[key])).reduce(tranche, 0);

/** Token tiêu đề cột khi nhập danh mục: bỏ dấu, bỏ ký tự đặc biệt. */
export const headerToken = (text: unknown) => normalized(text).replace(/[^a-z0-9]/g, '');

/** Thoát ký tự HTML (dùng cho xuất SVG/HTML; React tự thoát khi render). */
export const esc = (value: unknown) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** So sánh chuỗi tiếng Việt (sắp xếp). */
export const viCompare = (a: unknown, b: unknown) => String(a ?? '').localeCompare(String(b ?? ''), 'vi');

/** `label.toLocaleLowerCase('vi')` dùng trong thông điệp v8. */
export const lowerVi = (s: string) => s.toLocaleLowerCase('vi');
