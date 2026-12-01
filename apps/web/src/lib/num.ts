/**
 * Nhập số kiểu Việt Nam (PLAN §8.7): ô tiền chấp nhận "1.000.000" và "1000000" (số nguyên); khối lượng chấp nhận dấu phẩy
 * thập phân "12,5" (và "12.5"). Giá trị gửi API là số JS hoặc chuỗi rỗng — validatedFields của shared quyết định hợp lệ.
 */
import { monetary } from '@goithau/shared';

export function parseNumberInput(raw: string, type: string): string | number {
  const s = String(raw ?? '').trim().replace(/\s+/g, '');
  if (!s) return '';
  if (monetary.has(type)) {
    // tiền: dấu chấm/phẩy là phân cách nghìn khi đúng nhóm 3 chữ số
    if (/^-?\d{1,3}([.,]\d{3})+$/.test(s)) return Number(s.replace(/[.,]/g, ''));
    const n = Number(s.replace(',', '.'));
    return Number.isFinite(n) ? n : s;
  }
  // khối lượng / %: "1.234,5" → 1234.5; "12,5" → 12.5; "12.5" → 12.5
  let t = s;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  else t = t.replace(',', '.');
  const n = Number(t);
  return Number.isFinite(n) && t !== '' ? n : s;
}

/** Hiển thị số trong ô nhập (vi-VN). */
export function formatNumberInput(v: unknown, type: string): string {
  if (v === '' || v === null || v === undefined) return '';
  if (typeof v !== 'number') return String(v);
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: monetary.has(type) ? 0 : 20, useGrouping: true }).format(v);
}
