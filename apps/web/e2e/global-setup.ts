import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

/** Chặn CSDL thật + đặt lại CSDL e2e (migrate deploy → xóa sạch → seed → người dùng nghiệp vụ) trước khi chạy. */
export default function setup() {
  const db = process.env.E2E_DATABASE_URL ?? 'postgresql://goithau:goithau-dev@localhost:5433/goithau_e2e_test';
  const host = new URL(db).hostname;
  if (!['localhost', '127.0.0.1', '::1'].includes(host) && process.env.ALLOW_REMOTE_TEST_DB !== '1') throw new Error('Từ chối chạy Playwright vào CSDL không phải máy cục bộ: ' + host);
  const api = path.resolve(here, '../../api');
  const env = { ...process.env, DATABASE_URL: db };
  execFileSync(process.execPath, [path.join(api, 'node_modules/prisma/build/index.js'), 'migrate', 'deploy'], { cwd: api, env, stdio: 'inherit' });
  execFileSync(process.execPath, [path.join(api, 'node_modules/tsx/dist/cli.mjs'), 'test/e2e-reset.ts'], { cwd: api, env, stdio: 'inherit' });
}
