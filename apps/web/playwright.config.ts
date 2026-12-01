/**
 * Playwright (PLAN §10.6): luồng chính ở 1440/390/360px, không lỗi console. Chạy: `pnpm --filter @goithau/web test:ui`
 * Cần E2E_DATABASE_URL trỏ tới CSDL test trên máy cục bộ (tên chứa "test" hoặc "e2e" — có chốt chặn).
 * Tự khởi động API (cổng 3200, APP_TODAY=2026-12-01) và Vite (5273). Dùng Chrome cài sẵn (PW_CHANNEL, mặc định "chrome").
 */
import { defineConfig, devices } from '@playwright/test';

const db = process.env.E2E_DATABASE_URL ?? 'postgresql://goithau:goithau-dev@localhost:5433/goithau_e2e_test';
const api = { DATABASE_URL: db, PORT: '3200', APP_TODAY: '2026-12-01', COOKIE_SECURE: 'false', TRUST_PROXY: '1', LOGIN_MAX_FAILURES: '50' };

export default defineConfig({
  testDir: './e2e',
  timeout: 90_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  globalSetup: './e2e/global-setup.ts',
  use: { baseURL: 'http://localhost:5273', channel: process.env.PW_CHANNEL ?? 'chrome', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop-1440', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, channel: process.env.PW_CHANNEL ?? 'chrome' }, testIgnore: /mobile.spec.ts/ },
    { name: 'mobile-390', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, channel: process.env.PW_CHANNEL ?? 'chrome' }, testMatch: /mobile\.spec\.ts/ },
    { name: 'mobile-360', use: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, channel: process.env.PW_CHANNEL ?? 'chrome' }, testMatch: /mobile\.spec\.ts/ },
  ],
  webServer: [
    {
      command: 'node node_modules/tsx/dist/cli.mjs src/main.ts',
      cwd: '../api',
      url: 'http://localhost:3200/api/health',
      env: api,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: 'node node_modules/vite/bin/vite.js --port 5273 --strictPort',
      url: 'http://localhost:5273',
      env: { API_URL: 'http://localhost:3200' },
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});

export const E2E_DB = db;
