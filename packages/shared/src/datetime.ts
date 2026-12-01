/**
 * Ngày thuần dạng chuỗi 'YYYY-MM-DD', so sánh bằng so sánh chuỗi như v8 (PLAN §2.9, §7.14).
 * "Hôm nay" theo Asia/Ho_Chi_Minh; máy chủ là nguồn chuẩn (serverToday).
 */

/** v8 `today()`: ngày hiện tại theo giờ Việt Nam. */
export const todayVn = (now: Date = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(now);

export const dateValid = (value: unknown): boolean => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

/** 'YYYY-MM-DD' → 'dd/mm/yyyy'; rỗng → '—'. */
export const dateText = (value: unknown) => (value ? String(value).split('-').reverse().join('/') : '—');

export const shiftDay = (date: string, days: number) => {
  const value = new Date(date + 'T00:00:00Z');
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
};

export const elapsed = (start: string, end: string) =>
  (Date.parse(end + 'T00:00:00Z') - Date.parse(start + 'T00:00:00Z')) / 86400000;

/** Giờ Việt Nam dạng ngắn (trang Nhật ký: `dateStyle:'short', timeStyle:'short'`). */
export const vnDateTime = (at: string | Date) =>
  new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(at));
