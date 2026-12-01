import { defineConfig } from 'vitest/config';

// Test API dùng chung một CSDL nên chạy tuần tự. globalSetup chặn chạy khi DATABASE_URL không phải máy cục bộ
// (test xóa/tạo dữ liệu) — xem test/db-guard.ts. APP_TODAY cố định để số liệu ổn định.
export default defineConfig({
  test: {
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 120_000,
    globalSetup: ['./test/global-setup.ts'],
    env: { NODE_ENV: 'test', APP_TODAY: '2026-12-01', COOKIE_SECURE: 'false', TZ: 'Asia/Ho_Chi_Minh' },
  },
});
