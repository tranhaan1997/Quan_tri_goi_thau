import { expect, type Page } from '@playwright/test';

export const ADMIN = { email: 'admin@e2e.local', temp: 'Admin@12345', password: 'Admin@123456' };
export const ENTRY = { email: 'nhaplieu@e2e.local', password: 'Matkhau@123' };

/** Gom lỗi console/trang — mọi spec kết thúc phải rỗng (PLAN §10.6). */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/status of (401|403|404|409|400)/.test(m.text())) errors.push(m.text());
  });
  return errors;
}

export async function login(page: Page, email: string, password: string) {
  await page.goto('/');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
}

/** Đăng nhập quản trị; lần đầu đổi mật khẩu tạm. */
export async function loginAdmin(page: Page) {
  await login(page, ADMIN.email, ADMIN.password);
  const failed = page.getByText('Email hoặc mật khẩu không đúng.');
  await Promise.race([failed.waitFor(), page.getByRole('heading', { name: 'Tổng quan gói thầu' }).waitFor()]);
  if (await failed.isVisible()) {
    await login(page, ADMIN.email, ADMIN.temp);
    await expect(page.getByRole('heading', { name: 'Đổi mật khẩu' })).toBeVisible();
    await page.getByLabel('Mật khẩu hiện tại *').fill(ADMIN.temp);
    await page.getByLabel('Mật khẩu mới *', { exact: true }).fill(ADMIN.password);
    await page.getByLabel('Nhập lại mật khẩu mới *').fill(ADMIN.password);
    await page.getByRole('button', { name: 'Đổi mật khẩu' }).click();
  }
  await expect(page.getByRole('heading', { name: 'Tổng quan gói thầu' })).toBeVisible();
}

/** Chọn giá trị của <select> theo nhãn trường trong hộp thoại. */
export async function pick(page: Page, label: string, value: string) {
  await page.locator('dialog label.field').filter({ hasText: label }).locator('select').first().selectOption(value);
}
export async function type(page: Page, label: string, value: string) {
  await page.locator('dialog label.field').filter({ hasText: label }).locator('input,textarea').first().fill(value);
}
