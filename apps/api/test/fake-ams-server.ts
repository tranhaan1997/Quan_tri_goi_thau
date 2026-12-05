/**
 * Chạy AMS giả lập độc lập (Playwright, thử SSO ở máy dev khi chưa có client AMS thật) — xem README "SSO ở máy dev".
 *   cd apps/api && node_modules/.bin/tsx test/fake-ams-server.ts
 * Biến: FAKE_AMS_PORT (3299) · FAKE_AMS_CLIENT_ID (GOITHAU_DEV) ·
 *       FAKE_AMS_REDIRECT_URI (http://localhost:5173/api/auth/sso/callback) · FAKE_AMS_LOGOUT_REDIRECT (http://localhost:5173/login)
 * API cần: SSO_CLIENT_ID=<FAKE_AMS_CLIENT_ID>, AMS_API_URL=http://127.0.0.1:<FAKE_AMS_PORT>/Api/ (máy chủ chỉ nghe 127.0.0.1), SSO_REDIRECT_URI=<FAKE_AMS_REDIRECT_URI>.
 */
import { startFakeAms } from './fake-ams';

startFakeAms({
  port: Number(process.env.FAKE_AMS_PORT ?? 3299),
  host: process.env.FAKE_AMS_HOST ?? '127.0.0.1',
  clientId: process.env.FAKE_AMS_CLIENT_ID ?? 'GOITHAU_DEV',
  redirectUri: process.env.FAKE_AMS_REDIRECT_URI ?? 'http://localhost:5173/api/auth/sso/callback',
  logoutRedirect: process.env.FAKE_AMS_LOGOUT_REDIRECT ?? 'http://localhost:5173/login',
}).then(
  (ams) => console.log(`AMS giả lập chạy tại ${ams.url} — ${ams.users.length} người dùng mẫu`),
  (e: Error) => {
    console.error('Không khởi động được AMS giả lập:', e.message);
    process.exit(1);
  },
);
