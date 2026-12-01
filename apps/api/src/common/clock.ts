import { dateValid, todayVn } from '@goithau/shared';

/**
 * "Hôm nay" của nghiệp vụ theo Asia/Ho_Chi_Minh, máy chủ là nguồn chuẩn (PLAN §7.14).
 * APP_TODAY (chỉ test/staging/đào tạo) cố định ngày để số liệu bộ dữ liệu đào tạo ổn định.
 */
export function serverToday(): string {
  const fixed = process.env.APP_TODAY?.trim();
  if (fixed && dateValid(fixed)) return fixed;
  return todayVn();
}

/** 'YYYY-MM-DD' → Date (UTC 00:00) cho cột @db.Date. */
export const dateOnly = (d: string) => new Date(d + 'T00:00:00Z');
