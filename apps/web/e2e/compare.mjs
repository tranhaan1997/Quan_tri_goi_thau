/**
 * So sánh song song v8 ↔ bản mới cho người duyệt (PLAN §10.5): cùng bộ dữ liệu đào tạo, cùng ngày (01/12/2026), chụp từng
 * trang ở 1440 và 390px → docs/so-sanh/<trang>-<rộng>-{v8,moi}.png. Kết quả ghi vào docs/SO_SANH_BAN_THAT.md (người duyệt).
 * Điều kiện: v8 chạy `python -m http.server 8765 --bind 127.0.0.1 --directory docs/ACT-Group-Quan-tri-goi-thau-v8/dist`;
 * bản mới chạy ở NEW_URL (mặc định http://localhost:5173) trên CSDL đã nạp docs/fixtures/dao-tao-v8.json.
 * Chạy: cd apps/web && NEW_USER=… NEW_PASS=… node e2e/compare.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const out = path.join(root, 'docs/so-sanh');
fs.mkdirSync(out, { recursive: true });
const V8 = process.env.V8_URL ?? 'http://127.0.0.1:8765/';
const NEW = process.env.NEW_URL ?? 'http://localhost:5173';
const fixture = fs.readFileSync(path.join(root, 'docs/fixtures/dao-tao-v8.json'), 'utf8');
const NOW = new Date('2026-12-01T05:00:00Z');

const pages = [
  { name: 'tong-quan', v8: [], next: '/' },
  { name: 'danh-muc', v8: [['nav', 'projects']], next: '/projects' },
  { name: 'phap-ly', v8: [['nav', 'docs']], next: '/m/docs' },
  { name: 'tien-do', v8: [['nav', 'tasks']], next: '/m/tasks' },
  { name: 'pnl', v8: [['nav', 'finance']], next: '/finance' },
];

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' });
for (const width of [1440, 390]) {
  const viewport = { width, height: width > 500 ? 900 : 844 };
  // v8
  const c8 = await browser.newContext({ viewport });
  await c8.addInitScript((raw) => localStorage.setItem('act-construction-store-v1', raw), fixture);
  const p8 = await c8.newPage();
  await p8.clock.setFixedTime(NOW);
  for (const pg of pages) {
    await p8.goto(V8);
    for (const [act, type] of pg.v8) await p8.evaluate(([a, t]) => document.querySelector(`[data-act="${a}"][data-type="${t}"]`)?.click(), [act, type]);
    await p8.waitForTimeout(400);
    await p8.screenshot({ path: path.join(out, `${pg.name}-${width}-v8.png`), fullPage: true });
  }
  await c8.close();
  // bản mới
  const cn = await browser.newContext({ viewport });
  const pn = await cn.newPage();
  await pn.goto(NEW);
  // SSO bật (T23): biểu mẫu mật khẩu thu gọn sau nút "Đăng nhập bằng mật khẩu"
  const toggle = pn.getByRole('button', { name: 'Đăng nhập bằng mật khẩu' });
  const emailBox = pn.getByLabel('Email hoặc tên đăng nhập');
  await toggle.or(emailBox).first().waitFor();
  if (await toggle.isVisible()) await toggle.click();
  await emailBox.fill(process.env.NEW_USER ?? 'admin@act.local');
  await pn.getByLabel('Mật khẩu', { exact: true }).fill(process.env.NEW_PASS ?? 'Admin@123456');
  await pn.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await pn.waitForSelector('main');
  for (const pg of pages) {
    await pn.goto(NEW + pg.next);
    await pn.waitForTimeout(1200);
    await pn.screenshot({ path: path.join(out, `${pg.name}-${width}-moi.png`), fullPage: true });
  }
  await cn.close();
}
await browser.close();
console.log('Đã lưu ảnh so sánh vào', out);
