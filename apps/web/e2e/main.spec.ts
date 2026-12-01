/**
 * Luồng chính E2E (PLAN §10.6): đăng nhập + đổi mật khẩu lần đầu → tạo gói → 3 điều kiện GĐ0 → "Không áp dụng" thiếu lý do
 * bị chặn → chuyển giai đoạn; hồ sơ thầu hiện/ẩn trường + dự báo; phân quyền Nhập liệu; hai người cùng sửa → 409.
 */
import { expect, test } from '@playwright/test';
import { ENTRY, loginAdmin, login, pick, type, watchErrors } from './fixtures';

test.describe.configure({ mode: 'serial' });

let projectUrl = '';

test('tạo gói, điều kiện giai đoạn, chuyển giai đoạn', async ({ page }) => {
  const errors = watchErrors(page);
  await loginAdmin(page);
  await page.getByRole('button', { name: 'Thêm gói thầu' }).first().click();
  await expect(page.getByRole('heading', { name: 'Thêm gói thầu' })).toBeVisible();
  await type(page, 'Tên gói thầu', 'Gói E2E hạ tầng viễn thông');
  await type(page, 'Mã gói thầu', 'E2E-01');
  await type(page, 'Tên doanh nghiệp CĐT', 'CĐT Kiểm thử');
  await type(page, 'Nội dung công việc chính', 'Thi công hạ tầng');
  await pick(page, 'Đơn vị chủ trì', 'ACT Telecom');
  await pick(page, 'Tỉnh / Thành phố', 'Hà Nội');
  await pick(page, 'Giá hợp đồng gồm VAT · trạng thái', 'Chưa có thông tin');
  await pick(page, 'Ngày bắt đầu · trạng thái', 'Chưa có thông tin');
  await pick(page, 'Ngày hoàn thành · trạng thái', 'Chưa có thông tin');
  await page.getByRole('button', { name: 'Lưu gói thầu' }).click();
  await expect(page.getByRole('heading', { name: 'Gói E2E hạ tầng viễn thông' })).toBeVisible();
  projectUrl = page.url();
  const gates = page.locator('.gate-row');
  await expect(gates).toHaveCount(3);
  await expect(page.getByRole('button', { name: 'Chuyển giai đoạn' })).toBeDisabled();
  // "Không áp dụng" thiếu lý do → chặn với thông điệp v8
  await gates.nth(0).getByRole('button', { name: 'Cập nhật điều kiện' }).click();
  await pick(page, 'Trạng thái', 'Không áp dụng');
  await page.getByRole('button', { name: 'Lưu dữ liệu' }).click();
  await expect(page.locator('dialog .form-error')).toHaveText('Nhập lý do điều kiện không áp dụng.');
  await type(page, 'Căn cứ xác nhận / Lý do không áp dụng', 'Không thuộc phạm vi gói');
  await page.getByRole('button', { name: 'Lưu dữ liệu' }).click();
  await expect(page.locator('dialog')).toHaveCount(0);
  // bản ghi vừa sửa chuyển xuống cuối như v8 → chọn theo trạng thái "Chưa đạt"
  for (let i = 0; i < 2; i++) {
    await gates.filter({ hasText: 'Chưa đạt' }).first().getByRole('button', { name: 'Cập nhật điều kiện' }).click();
    await pick(page, 'Trạng thái', 'Đạt');
    await page.getByRole('button', { name: 'Lưu dữ liệu' }).click();
    await expect(page.locator('dialog')).toHaveCount(0);
  }
  await page.getByRole('button', { name: 'Chuyển giai đoạn' }).click();
  await expect(page.locator('dialog')).toContainText('E2E-01 sẽ chuyển sang Chuẩn bị thi công.');
  await page.getByRole('button', { name: 'Xác nhận chuyển giai đoạn' }).click();
  await expect(page.locator('.project-facts')).toContainText('Chuẩn bị thi công');
  await expect(page.locator('.gate-list').first().locator('.gate-row')).toHaveCount(3);
  await expect(page.locator('details .gate-row')).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('hồ sơ thầu: trường đấu thầu hiện/ẩn, dự báo phê duyệt, bảng tiến độ pháp lý', async ({ page }) => {
  const errors = watchErrors(page);
  await loginAdmin(page);
  await page.goto(projectUrl + '/docs');
  await page.getByRole('button', { name: 'Thêm hồ sơ' }).click();
  await type(page, 'Tên hồ sơ', 'HSMT E2E');
  await expect(page.locator('dialog label.field').filter({ hasText: 'Hình thức lựa chọn nhà thầu' })).toBeHidden();
  await pick(page, 'Nhóm hồ sơ', 'Hồ sơ thầu');
  await expect(page.locator('dialog label.field').filter({ hasText: 'Hình thức lựa chọn nhà thầu' })).toBeVisible();
  await expect(page.locator('dialog label.field').filter({ hasText: 'Quy trình chỉ định' })).toBeHidden();
  await pick(page, 'Trạng thái', 'Đã nộp');
  await pick(page, 'Hình thức lựa chọn nhà thầu', 'Chỉ định');
  await expect(page.locator('dialog label.field').filter({ hasText: 'Quy trình chỉ định' })).toBeVisible();
  await pick(page, 'Hình thức đấu thầu', 'Trực tiếp');
  await pick(page, 'Tiến độ pháp lý đấu thầu hiện tại', '7');
  await expect(page.locator('[data-forecast]')).toContainText('Phê duyệt kết quả lựa chọn nhà thầu ·');
  await expect(page.locator('[data-forecast]')).toContainText('Dự báo');
  await page.getByRole('button', { name: 'Lưu dữ liệu' }).click();
  await expect(page.locator('dialog')).toHaveCount(0);
  await expect(page.locator('.panel').filter({ hasText: 'Thông tin tiến độ pháp lý gói thầu' })).toContainText('Đang đấu thầu');
  expect(errors).toEqual([]);
});

test('phân quyền: Nhập liệu không thấy P&L và trường giá trị; Thành viên', async ({ page, browser }) => {
  await loginAdmin(page);
  await page.goto(projectUrl + '/members');
  await page.getByRole('button', { name: 'Thêm thành viên' }).click();
  await page.locator('dialog select').nth(0).selectOption({ label: 'Nhân viên nhập liệu · ' + ENTRY.email });
  await page.locator('dialog select').nth(1).selectOption({ label: 'Nhập liệu' });
  await page.getByRole('button', { name: 'Gán vai trò' }).click();
  await expect(page.locator('table')).toContainText('Nhân viên nhập liệu');
  const ctx = await browser.newContext();
  const other = await ctx.newPage();
  const errors = watchErrors(other);
  await login(other, ENTRY.email, ENTRY.password);
  await expect(other.getByRole('heading', { name: 'Tổng quan gói thầu' })).toBeVisible();
  await expect(other.locator('.sidebar')).not.toContainText('P&L & công nợ');
  await other.goto(projectUrl);
  await expect(other.locator('.tabs')).not.toContainText('P&L & công nợ');
  await expect(other.locator('.project-facts')).toContainText('Giá hợp đồng gồm VAT');
  await expect(other.getByRole('button', { name: 'Sửa thông tin' })).toHaveCount(0);
  expect(errors).toEqual([]);
  await ctx.close();
});

test('hai người cùng sửa một bản ghi → người sau nhận 409', async ({ page, browser }) => {
  await loginAdmin(page);
  await page.goto(projectUrl);
  const ctx = await browser.newContext();
  const other = await ctx.newPage();
  await login(other, ENTRY.email, ENTRY.password);
  await expect(other.getByRole('heading', { name: 'Tổng quan gói thầu' })).toBeVisible();
  await other.goto(projectUrl);
  // cả hai mở cùng một điều kiện
  await page.locator('.gate-row').nth(0).getByRole('button', { name: 'Cập nhật điều kiện' }).click();
  await other.locator('.gate-row').nth(0).getByRole('button', { name: 'Cập nhật điều kiện' }).click();
  await type(page, 'Người phụ trách', 'Người A');
  await page.getByRole('button', { name: 'Lưu dữ liệu' }).click();
  await expect(page.locator('dialog')).toHaveCount(0);
  await type(other, 'Người phụ trách', 'Người B');
  await other.getByRole('button', { name: 'Lưu dữ liệu' }).click();
  await expect(other.locator('dialog .form-error')).toHaveText('Dữ liệu vừa được người khác cập nhật. Mở lại biểu mẫu để thao tác trên dữ liệu mới.');
  await ctx.close();
});
