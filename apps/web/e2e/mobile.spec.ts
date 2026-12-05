/**
 * Di động 390/360px (PLAN §8.8, §10.6): không cuộn ngang, ngăn kéo điều hướng, bảng thành thẻ, không lỗi console;
 * hộp thoại nhập liệu toàn màn hình với tiêu đề và nút Lưu đứng yên (T20).
 */
import { expect, test } from '@playwright/test';
import { ENTRY, login, loginAdmin, nav, watchErrors } from './fixtures';

test('tổng quan + danh mục trên điện thoại', async ({ page }) => {
  const errors = watchErrors(page);
  await login(page, ENTRY.email, ENTRY.password);
  await expect(page.getByRole('heading', { name: 'Tổng quan gói thầu' })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await expect(nav(page)).toBeHidden();
  await page.getByRole('button', { name: 'Mở điều hướng' }).click();
  await expect(nav(page)).toBeVisible();
  await nav(page).getByRole('link', { name: 'Danh mục gói thầu' }).click();
  await expect(page.getByRole('heading', { name: 'Danh mục gói thầu' })).toBeVisible();
  await expect(nav(page)).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test('trang đăng nhập SSO trên điện thoại: nút SSO, thông báo không có quyền, biểu mẫu mật khẩu thu gọn (T23)', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/?sso_error=no_access');
  await expect(page.getByRole('alert').filter({ hasText: 'Bạn không có quyền truy cập phần mềm Quản trị gói thầu.' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Đăng nhập bằng tài khoản AMS (SSO)' })).toBeInViewport();
  await expect(page.getByLabel('Email hoặc tên đăng nhập')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  await page.getByRole('button', { name: 'Đăng nhập bằng mật khẩu' }).click();
  await expect(page.getByLabel('Email hoặc tên đăng nhập')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Đăng nhập', exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test('hộp thoại nhập liệu toàn màn hình: chỉ thân cuộn, tiêu đề và nút Lưu đứng yên (T20)', async ({ page }) => {
  const errors = watchErrors(page);
  await loginAdmin(page);
  await page.getByRole('button', { name: 'Thêm gói thầu' }).first().click();
  const d = page.getByRole('dialog', { name: 'Thêm gói thầu' });
  await expect(d).toBeVisible();
  // khung cao đúng màn hình (đợi hết hiệu ứng phóng to khi mở)
  const frame = d.locator('.ant-modal-container');
  await expect.poll(async () => Math.abs((await frame.boundingBox())!.height - page.viewportSize()!.height)).toBeLessThanOrEqual(1);
  const body = d.locator('.ant-modal-body');
  await body.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await expect(d.getByText('Thêm gói thầu', { exact: true })).toBeInViewport();
  await expect(d.getByRole('button', { name: 'Lưu gói thầu' })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  // không tự đặt con trỏ trên điện thoại (bàn phím ảo sẽ che nửa màn hình)
  expect(await page.evaluate(() => ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName ?? ''))).toBe(false);
  await d.getByRole('button', { name: 'Hủy' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(errors).toEqual([]);
});
