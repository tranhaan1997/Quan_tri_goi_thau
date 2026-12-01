/**
 * Chặn chạy test vào CSDL thật (Phụ lục D #11). Test tích hợp xóa và tạo dữ liệu nên chỉ chạy với CSDL trên chính máy này
 * và tên CSDL phải chứa "test". CSDL test riêng ở máy khác: đặt ALLOW_REMOTE_TEST_DB=1.
 */
export const LOCAL_DB_HOSTS = ['localhost', '127.0.0.1', '::1'];

export function testDbProblem(url: string | undefined, allowRemote = process.env.ALLOW_REMOTE_TEST_DB === '1'): string | null {
  const raw = String(url ?? '').trim();
  if (!raw) return 'Thiếu DATABASE_URL cho test API (vd. postgresql://goithau:…@localhost:5433/goithau_test).';
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return 'Từ chối chạy test: DATABASE_URL không đúng định dạng URL.';
  }
  const host = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!LOCAL_DB_HOSTS.includes(host) && !allowRemote)
    return `Từ chối chạy test: DATABASE_URL trỏ tới máy "${host}", không phải máy cục bộ. Test xóa và tạo dữ liệu — không bao giờ chạy vào CSDL thật.`;
  if (!/test/i.test(parsed.pathname)) return 'Từ chối chạy test: tên CSDL phải chứa "test" (test xóa toàn bộ dữ liệu nghiệp vụ).';
  return null;
}
