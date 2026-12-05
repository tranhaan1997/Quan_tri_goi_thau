/**
 * Đăng nhập SSO qua AMS (T23) với AMS giả lập: người chưa được thêm → thông báo không có quyền, đăng nhập bằng tài khoản
 * AMS khác; quản trị SSO tìm trên AMS → Thêm → gán vai trò → người đó đăng nhập SSO vào được; đăng xuất đi qua AMS;
 * quản trị đăng nhập mật khẩu không tìm được trên AMS → thêm theo mã nhân viên; tài khoản chờ gắn AMS ở lần SSO đầu tiên.
 */
import { expect, test, type Page } from '@playwright/test';
import { AMS, field, loginAdmin, loginSso, pick, watchErrors } from './fixtures';

test.describe.configure({ mode: 'serial' });

const NO_ACCESS = 'Bạn không có quyền truy cập phần mềm Quản trị gói thầu.';
const SSO_BUTTON = 'Đăng nhập bằng tài khoản AMS (SSO)';

async function logoutViaMenu(page: Page, name: string) {
  await page.getByRole('button', { name: 'Tài khoản: ' + name }).click();
  await page.getByRole('menuitem', { name: 'Đăng xuất' }).click();
}

test('chưa được thêm vào phần mềm → thông báo không có quyền; đăng nhập bằng tài khoản AMS khác', async ({ page }) => {
  const errors = watchErrors(page);
  await loginSso(page, AMS.planner);
  const alert = page.getByRole('alert').filter({ hasText: NO_ACCESS });
  await expect(alert).toBeVisible();
  await expect(alert).toContainText('Vui lòng liên hệ quản trị hệ thống để được cấp quyền truy cập.');
  await expect(page).not.toHaveURL(/sso_error/);
  await expect(page.getByRole('link', { name: SSO_BUTTON })).toBeVisible();
  // Đăng xuất khỏi AMS → về trang đăng nhập; SSO lại phải chọn người dùng (phiên AMS đã xóa)
  await alert.getByRole('link', { name: 'Đăng nhập bằng tài khoản AMS khác' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Đăng nhập', exact: true })).toBeVisible();
  await page.getByRole('link', { name: SSO_BUTTON }).click();
  await expect(page.getByRole('heading', { name: 'Đăng nhập AMS (giả lập)' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('quản trị SSO: tìm trên AMS → Thêm → gán vai trò; người được thêm đăng nhập SSO vào được; đăng xuất qua AMS', async ({ page }) => {
  const errors = watchErrors(page);
  await loginSso(page, AMS.admin);
  await expect(page.getByRole('heading', { name: 'Tổng quan gói thầu' })).toBeVisible();
  await page.goto('/admin/users');
  await page.getByRole('button', { name: 'Thêm từ AMS' }).click();
  const picker = page.getByRole('dialog', { name: 'Thêm người dùng từ AMS' });
  await expect(picker).toBeVisible();
  await expect(picker.getByText('Nhập tối thiểu 3 ký tự để tìm')).toBeVisible();
  await picker.getByLabel('Tìm nhân viên trên AMS').fill('ACT002');
  await picker.getByRole('button', { name: 'Thêm ' + AMS.planner }).click();
  // thêm xong → mở ngay biểu mẫu gán vai trò, chọn sẵn người vừa thêm
  const assign = page.getByRole('dialog', { name: 'Gán vai trò' });
  await expect(assign).toBeVisible();
  await expect(assign).toContainText(AMS.planner + ' chưa có vai trò nào nên chưa vào được phần mềm.');
  await pick(page, 'Vai trò', 'Chỉ xem');
  await pick(page, 'Phạm vi', 'Tất cả gói thầu');
  await assign.getByRole('button', { name: 'Lưu dữ liệu' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const row = page.getByRole('row').filter({ hasText: AMS.planner });
  await expect(row).toContainText('SSO');
  await expect(row).toContainText('Mã NV ACT002 · Phòng Kế hoạch');
  await expect(row.getByRole('button', { name: 'Đặt lại mật khẩu' })).toHaveCount(0);
  // tìm lại: người vừa thêm hiện "Đã có tài khoản"
  await page.getByRole('button', { name: 'Thêm từ AMS' }).click();
  await picker.getByLabel('Tìm nhân viên trên AMS').fill('Kế Hoạch');
  await expect(picker.getByText('Đã có tài khoản')).toBeVisible();
  await picker.getByRole('button', { name: 'Đóng', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // đăng xuất (qua AMS) rồi đăng nhập SSO bằng người vừa thêm
  await logoutViaMenu(page, AMS.admin);
  await expect(page).toHaveURL(/\/login$/);
  await loginSso(page, AMS.planner);
  await expect(page.getByRole('heading', { name: 'Tổng quan gói thầu' })).toBeVisible();
  await page.goto('/account');
  await expect(page.getByText('Tài khoản AMS (SSO)', { exact: true })).toBeVisible();
  await expect(page.getByText('Mã nhân viên', { exact: true })).toBeVisible();
  await expect(page.getByText('Đổi mật khẩu sẽ đăng xuất các phiên khác.')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('quản trị đăng nhập mật khẩu: không tìm được trên AMS → thêm theo mã nhân viên; tài khoản chờ gắn AMS', async ({ page }) => {
  const errors = watchErrors(page);
  await loginAdmin(page);
  await page.goto('/admin/users');
  await page.getByRole('button', { name: 'Thêm từ AMS' }).click();
  const picker = page.getByRole('dialog', { name: 'Thêm người dùng từ AMS' });
  await picker.getByLabel('Tìm nhân viên trên AMS').fill('ACT006');
  await expect(picker.getByRole('alert').filter({ hasText: 'Tìm trên AMS cần đăng nhập bằng tài khoản AMS (SSO).' })).toBeVisible();
  await picker.getByRole('button', { name: 'Thêm theo mã nhân viên' }).click();
  await expect(picker.getByRole('tab', { name: 'Thêm theo mã nhân viên' })).toHaveAttribute('aria-selected', 'true');
  await (await field(page, 'Mã nhân viên')).fill('ACT006');
  await (await field(page, 'Họ tên')).fill(AMS.pending);
  await picker.getByRole('button', { name: 'Thêm người dùng' }).click();
  const assign = page.getByRole('dialog', { name: 'Gán vai trò' });
  await expect(assign).toBeVisible();
  await assign.getByRole('button', { name: 'Hủy' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const row = page.getByRole('row').filter({ hasText: AMS.pending });
  await expect(row).toContainText('Chờ gắn AMS ở lần đăng nhập SSO đầu tiên');
  await expect(row).toContainText('Mã NV ACT006');
  await expect(row.getByRole('button', { name: 'Đặt lại mật khẩu' })).toHaveCount(0);
  await expect(row.getByRole('button', { name: 'Gỡ gắn AMS' })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('tài khoản chờ gắn: lần đăng nhập SSO đầu tiên gắn AMS; chưa có vai trò → không có quyền', async ({ page }) => {
  const errors = watchErrors(page);
  await loginSso(page, AMS.pending);
  await expect(page.getByRole('alert').filter({ hasText: NO_ACCESS })).toBeVisible();
  await page.getByRole('link', { name: 'Đăng nhập bằng tài khoản AMS khác' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await loginSso(page, AMS.admin);
  await expect(page.getByRole('heading', { name: 'Tổng quan gói thầu' })).toBeVisible();
  await page.goto('/admin/users');
  const row = page.getByRole('row').filter({ hasText: AMS.pending });
  await expect(row).toContainText('Mã NV ACT006 · Phòng Tài chính kế toán'); // phòng ban lấy theo AMS khi gắn
  await expect(row).not.toContainText('Chờ gắn AMS');
  await expect(row.getByRole('button', { name: 'Gỡ gắn AMS' })).toBeVisible();
  // không tự gỡ gắn AMS của chính mình
  await expect(page.getByRole('row').filter({ hasText: AMS.admin }).getByRole('button', { name: 'Gỡ gắn AMS' })).toHaveCount(0);
  // nhật ký hệ thống ghi lần từ chối và lần gắn tài khoản
  await page.goto('/admin/audit');
  await expect(page.getByRole('cell', { name: 'Gắn tài khoản AMS', exact: true }).first()).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Đăng nhập SSO bị từ chối', exact: true }).first()).toBeVisible();
  expect(errors).toEqual([]);
});
