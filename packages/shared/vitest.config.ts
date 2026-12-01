import { defineConfig } from 'vitest/config';

// Golden test chạy mã v8 thật trong node:vm (PLAN §10.2). GOLDEN_SETS điều chỉnh số tập ngẫu nhiên (mặc định 2.000 — CI).
export default defineConfig({ test: { testTimeout: 600_000, hookTimeout: 120_000, include: ['src/**/*.test.ts'] } });
