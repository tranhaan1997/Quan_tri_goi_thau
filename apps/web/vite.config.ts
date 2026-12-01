import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': { target: process.env.API_URL ?? 'http://localhost:3000', changeOrigin: true } } },
  // Source map sinh để tra lỗi nhưng không gắn sourceMappingURL vào bundle (nginx chặn *.map) — PLAN §7.11
  build: { sourcemap: 'hidden', chunkSizeWarningLimit: 2000 },
  test: { environment: 'jsdom', setupFiles: ['src/test-setup.ts'], exclude: ['e2e/**', 'node_modules/**', 'dist/**'], testTimeout: 120_000 },
});
