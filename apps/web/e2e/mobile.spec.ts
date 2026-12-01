/** Di động 390/360px (PLAN §8.8, §10.6): không cuộn ngang, ngăn kéo điều hướng, bảng thành thẻ, không lỗi console. */
import { expect, test } from '@playwright/test';
import { ENTRY, login, nav, watchErrors } from './fixtures';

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
