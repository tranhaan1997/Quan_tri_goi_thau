/**
 * Luồng chính E2E (PLAN §10.6): đăng nhập + đổi mật khẩu lần đầu → tạo gói → 3 điều kiện GĐ0 → "Không áp dụng" thiếu lý do
 * bị chặn → chuyển giai đoạn; hồ sơ thầu hiện/ẩn trường + dự báo; phân quyền Nhập liệu; hai người cùng sửa → 409;
 * thanh điều hướng thu gọn/mở rộng (T15); hộp thoại nhập liệu khung cố định, tóm tắt lỗi, gợi ý tiền, hỏi trước khi bỏ thay đổi (T20);
 * ô số định dạng kiểu Việt Nam ngay khi gõ (T21).
 * Giao diện antd (quyết định T14): cùng luồng và điều kiện kiểm như bản dựng bằng CSS v8, chỉ đổi cách tìm phần tử.
 */
import { expect, test } from '@playwright/test';
import { ENTRY, dialog, expectCentered, field, loginAdmin, login, nav, pick, type, watchErrors } from './fixtures';

test.describe.configure({ mode: 'serial' });

let projectUrl = '';

test('tạo gói, điều kiện giai đoạn, chuyển giai đoạn', async ({ page }) => {
  const errors = watchErrors(page);
  await loginAdmin(page);
  await page.getByRole('button', { name: 'Thêm gói thầu' }).first().click();
  await expect(page.getByRole('dialog', { name: 'Thêm gói thầu' })).toBeVisible();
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
  const gates = page.locator('.ui-gate-current .ui-gate-row');
  await expect(gates).toHaveCount(3);
  await expect(page.getByRole('button', { name: 'Chuyển giai đoạn' })).toBeDisabled();
  // "Không áp dụng" thiếu lý do → chặn với thông điệp v8
  await gates.nth(0).getByRole('button', { name: 'Cập nhật điều kiện' }).click();
  await pick(page, 'Trạng thái', 'Không áp dụng');
  await page.getByRole('button', { name: 'Lưu dữ liệu' }).click();
  await expect(dialog(page).locator('.ui-form-error')).toHaveText('Nhập lý do điều kiện không áp dụng.');
  await expect(dialog(page).locator('.ui-form-error')).toBeInViewport(); // lỗi máy chủ ở chân hộp thoại (T20)
  await type(page, 'Căn cứ xác nhận / Lý do không áp dụng', 'Không thuộc phạm vi gói');
  await page.getByRole('button', { name: 'Lưu dữ liệu' }).click();
  await expect(dialog(page)).toHaveCount(0);
  // bản ghi vừa sửa chuyển xuống cuối như v8 → chọn theo trạng thái "Chưa đạt"
  for (let i = 0; i < 2; i++) {
    await gates.filter({ hasText: 'Chưa đạt' }).first().getByRole('button', { name: 'Cập nhật điều kiện' }).click();
    await pick(page, 'Trạng thái', 'Đạt');
    await page.getByRole('button', { name: 'Lưu dữ liệu' }).click();
    await expect(dialog(page)).toHaveCount(0);
  }
  await page.getByRole('button', { name: 'Chuyển giai đoạn' }).click();
  await expect(dialog(page)).toContainText('E2E-01 sẽ chuyển sang Chuẩn bị thi công.');
  await expectCentered(page, dialog(page).locator('.ant-modal-container')); // hộp thoại nhỏ ở giữa màn hình (T20)
  await page.getByRole('button', { name: 'Xác nhận chuyển giai đoạn' }).click();
  await expect(page.locator('.ui-project-facts')).toContainText('Chuẩn bị thi công');
  await expect(page.locator('.ui-gate-current .ui-gate-row')).toHaveCount(3);
  await expect(page.locator('.ui-gate-history .ui-gate-row')).toHaveCount(3);
  expect(errors).toEqual([]);
});

test('hộp thoại gói thầu: khung cố định, tóm tắt lỗi, gợi ý tiền, hỏi trước khi bỏ thay đổi (T20)', async ({ page }) => {
  const errors = watchErrors(page);
  await loginAdmin(page);
  const open = async () => {
    await page.getByRole('button', { name: 'Thêm gói thầu' }).first().click();
    const d = page.getByRole('dialog', { name: 'Thêm gói thầu' });
    await expect(d).toBeVisible();
    return d;
  };
  const d = await open();
  const title = d.getByLabel(/Tên gói thầu$/);
  const save = d.getByRole('button', { name: 'Lưu gói thầu' });
  // mở là gõ được ngay vào ô đầu tiên
  await expect(title).toBeFocused();
  // hộp dài cao 92% cửa sổ, lề trên/dưới bằng nhau; chỉ thân hộp thoại cuộn: tiêu đề và nút Lưu luôn trong khung nhìn, lớp phủ không cuộn
  await expectCentered(page, d.locator('.ant-modal-container'));
  const body = d.locator('.ant-modal-body');
  expect(await body.evaluate((el) => el.scrollHeight > el.clientHeight + 100)).toBe(true);
  await expect(save).toBeInViewport();
  await body.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await expect(d.getByText('Thêm gói thầu', { exact: true })).toBeInViewport();
  await expect(save).toBeInViewport();
  expect(await page.locator('.ant-modal-wrap').evaluate((el) => el.scrollTop)).toBe(0);
  // bấm Lưu khi trống: tóm tắt ở chân, con trỏ về trường lỗi đầu tiên (đã cuộn lên); sửa dần thì số giảm
  await save.click();
  await expect(d.getByRole('button', { name: 'Còn 5 trường cần nhập hoặc sửa lại' })).toBeVisible();
  await expect(title).toBeFocused();
  await expect(title).toBeInViewport();
  await type(page, 'Tên gói thầu', 'Gói thử hộp thoại');
  await d.getByRole('button', { name: 'Còn 4 trường cần nhập hoặc sửa lại' }).click();
  await expect(d.getByLabel(/Tên doanh nghiệp CĐT theo Giấy phép ĐKKD$/)).toBeFocused();
  // gợi ý đọc nhanh số tiền
  await type(page, 'Giá hợp đồng gồm VAT (đồng)', '18850000000');
  await expect(d.getByText('≈ 18,85 tỷ', { exact: true })).toBeVisible();
  await type(page, 'Ngân sách chi phí trước VAT (đồng)', '850.000.000');
  await expect(d.getByText('≈ 850 triệu', { exact: true })).toBeVisible();
  // có thay đổi: Esc hỏi trước khi bỏ; "Tiếp tục nhập" giữ nguyên dữ liệu
  const ask = page.locator('.ant-modal-confirm');
  await d.getByLabel('Mã gói thầu', { exact: true }).press('Escape');
  await expect(ask).toContainText('Bỏ các thay đổi chưa lưu?');
  await expectCentered(page, ask.locator('.ant-modal-container'));
  await expect(ask).toContainText('Các thông tin vừa nhập sẽ không được lưu.');
  await expect(ask.getByRole('button', { name: 'Tiếp tục nhập' })).toBeFocused();
  await ask.getByRole('button', { name: 'Tiếp tục nhập' }).click();
  await expect(ask).toHaveCount(0);
  await expect(title).toHaveValue('Gói thử hộp thoại');
  // nút × cũng hỏi; "Bỏ thay đổi" đóng biểu mẫu
  await d.getByRole('button', { name: 'Đóng cửa sổ' }).click();
  await ask.getByRole('button', { name: 'Bỏ thay đổi' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // chưa sửa gì (hoặc gõ rồi xóa về như cũ): Esc / Hủy đóng ngay như v8
  const again = await open();
  await again.getByLabel('Mã gói thầu', { exact: true }).fill('X');
  await again.getByLabel('Mã gói thầu', { exact: true }).fill('');
  await again.getByLabel('Mã gói thầu', { exact: true }).press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const third = await open();
  await third.getByRole('button', { name: 'Hủy' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('ô số định dạng kiểu Việt Nam ngay khi gõ (T21)', async ({ page }) => {
  const errors = watchErrors(page);
  await loginAdmin(page);
  // ô tiền: dấu chấm hàng nghìn tự chèn sau từng phím, ô vẫn đang nhập
  await page.getByRole('button', { name: 'Thêm gói thầu' }).first().click();
  const d = page.getByRole('dialog', { name: 'Thêm gói thầu' });
  // gõ ngay khi hộp thoại còn đang mở ra: việc tự đặt con trỏ vào ô đầu tiên (T20) không được giành mất phím đang gõ
  const price = await field(page, 'Giá hợp đồng gồm VAT (đồng)');
  await price.pressSequentially('12229999999');
  await expect(price).toHaveValue('12.229.999.999');
  await expect(price).toBeFocused();
  await expect(d.getByText('≈ 12,23 tỷ', { exact: true })).toBeVisible();
  // Backspace ngay sau dấu chấm hàng nghìn xóa chữ số trước nó; gõ tiếp vào đúng chỗ con trỏ
  for (let i = 0; i < 3; i++) await price.press('ArrowLeft');
  await price.press('Backspace');
  await expect(price).toHaveValue('1.222.999.999');
  await price.press('8');
  await expect(price).toHaveValue('12.229.998.999');
  // gõ tay dấu chấm vẫn đúng; dấu phẩy ở ô tiền (số nguyên) bị bỏ qua
  const budget = await field(page, 'Ngân sách chi phí trước VAT (đồng)');
  await budget.pressSequentially('850.000,000');
  await expect(budget).toHaveValue('850.000.000');
  await expect(d.getByText('≈ 850 triệu', { exact: true })).toBeVisible();
  await budget.press('Escape');
  await page.locator('.ant-modal-confirm').getByRole('button', { name: 'Bỏ thay đổi' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  // ô khối lượng: dấu phẩy thập phân; phím "." hàng chính là phân cách nghìn, "." bàn phím số là dấu thập phân
  await page.goto(projectUrl + '/catalogs');
  await page.getByRole('button', { name: 'Thêm hạng mục' }).click();
  const qty = await field(page, 'Tổng khối lượng của hạng mục');
  await qty.pressSequentially('1234,5');
  await expect(qty).toHaveValue('1.234,5');
  await qty.fill('');
  await qty.pressSequentially('1.000,25');
  await expect(qty).toHaveValue('1.000,25');
  await qty.fill('');
  await qty.pressSequentially('12');
  // phím "." bàn phím số (NumLock bật): bảng phím của Playwright không sinh ký tự cho NumpadDecimal → gửi thẳng qua CDP
  const cdp = await page.context().newCDPSession(page);
  const numpadDot = { key: '.', code: 'NumpadDecimal', text: '.', unmodifiedText: '.', windowsVirtualKeyCode: 110, location: 3 };
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', ...numpadDot });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...numpadDot });
  await qty.press('5');
  await expect(qty).toHaveValue('12,5');
  // dán số kiểu Anh/Excel: đọc đúng rồi hiển thị kiểu Việt Nam; rời ô chuẩn hoá
  await qty.fill('1,234.50');
  await qty.blur();
  await expect(qty).toHaveValue('1.234,5');
  expect(errors).toEqual([]);
});

test('hồ sơ thầu: trường đấu thầu hiện/ẩn, dự báo phê duyệt, bảng tiến độ pháp lý', async ({ page }) => {
  const errors = watchErrors(page);
  await loginAdmin(page);
  await page.goto(projectUrl + '/docs');
  await page.getByRole('button', { name: 'Thêm hồ sơ' }).click();
  await type(page, 'Tên hồ sơ', 'HSMT E2E');
  await expect(dialog(page).getByLabel('Hình thức lựa chọn nhà thầu', { exact: true })).toBeHidden();
  await pick(page, 'Nhóm hồ sơ', 'Hồ sơ thầu');
  await expect(dialog(page).getByLabel('Hình thức lựa chọn nhà thầu', { exact: true })).toBeVisible();
  await expect(dialog(page).getByLabel('Quy trình chỉ định', { exact: true })).toBeHidden();
  await pick(page, 'Trạng thái', 'Đã nộp');
  await pick(page, 'Hình thức lựa chọn nhà thầu', 'Chỉ định');
  await expect(dialog(page).getByLabel('Quy trình chỉ định', { exact: true })).toBeVisible();
  await pick(page, 'Hình thức đấu thầu', 'Trực tiếp');
  await pick(page, 'Tiến độ pháp lý đấu thầu hiện tại', /^7\. /, '7.');
  await expect(page.locator('[data-forecast]')).toContainText('Phê duyệt kết quả lựa chọn nhà thầu ·');
  await expect(page.locator('[data-forecast]')).toContainText('Dự báo');
  await page.getByRole('button', { name: 'Lưu dữ liệu' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.locator('.ui-panel').filter({ hasText: 'Thông tin tiến độ pháp lý gói thầu' })).toContainText('Đang đấu thầu');
  expect(errors).toEqual([]);
});

test('phân quyền: Nhập liệu không thấy P&L và trường giá trị; Thành viên', async ({ page, browser }) => {
  await loginAdmin(page);
  await page.goto(projectUrl + '/members');
  await page.getByRole('button', { name: 'Thêm thành viên' }).click();
  await pick(page, 'Người dùng', 'Nhân viên nhập liệu · ' + ENTRY.email);
  await pick(page, 'Vai trò', 'Nhập liệu');
  await page.getByRole('button', { name: 'Gán vai trò' }).click();
  await expect(page.locator('table').first()).toContainText('Nhân viên nhập liệu');
  const ctx = await browser.newContext();
  const other = await ctx.newPage();
  const errors = watchErrors(other);
  await login(other, ENTRY.email, ENTRY.password);
  await expect(other.getByRole('heading', { name: 'Tổng quan gói thầu' })).toBeVisible();
  await expect(nav(other)).not.toContainText('P&L & công nợ');
  await other.goto(projectUrl);
  await expect(other.getByRole('tablist')).not.toContainText('P&L & công nợ');
  await expect(other.locator('.ui-project-facts')).toContainText('Giá hợp đồng gồm VAT');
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
  await page.locator('.ui-gate-current .ui-gate-row').nth(0).getByRole('button', { name: 'Cập nhật điều kiện' }).click();
  await other.locator('.ui-gate-current .ui-gate-row').nth(0).getByRole('button', { name: 'Cập nhật điều kiện' }).click();
  await type(page, 'Người phụ trách', 'Người A');
  await page.getByRole('button', { name: 'Lưu dữ liệu' }).click();
  await expect(dialog(page)).toHaveCount(0);
  await type(other, 'Người phụ trách', 'Người B');
  await other.getByRole('button', { name: 'Lưu dữ liệu' }).click();
  await expect(dialog(other).locator('.ui-form-error')).toHaveText('Dữ liệu vừa được người khác cập nhật. Mở lại biểu mẫu để thao tác trên dữ liệu mới.');
  await ctx.close();
});


test('thanh điều hướng: thu gọn còn biểu tượng, bấm biểu tượng chuyển trang, nhớ trạng thái, mở rộng lại', async ({ page }) => {
  const errors = watchErrors(page);
  await loginAdmin(page);
  const sider = page.locator('#ui-sider');
  const item = (label: string) => nav(page).locator('.ant-menu-item').filter({ hasText: label });
  await expect(sider).toHaveCSS('width', '248px');
  await page.getByRole('button', { name: 'Thu gọn thanh điều hướng' }).click();
  await expect(sider).toHaveCSS('width', '80px');
  await expect(page.getByRole('button', { name: 'Mở rộng thanh điều hướng' })).toHaveAttribute('aria-expanded', 'false');
  await expect(sider.getByText('Quản trị gói thầu')).toBeHidden();
  // bấm giữa dòng (chỉ còn biểu tượng) vẫn chuyển trang; tên mục hiện ở tooltip
  await item('Nhật ký thay đổi').click();
  await expect(page).toHaveURL(/\/history$/);
  await item('Danh mục gói thầu').hover();
  await expect(page.getByRole('tooltip')).toContainText('Danh mục gói thầu');
  // trạng thái thu gọn được nhớ sau khi tải lại trang
  await page.reload();
  await expect(sider).toHaveCSS('width', '80px');
  await page.getByRole('button', { name: 'Mở rộng thanh điều hướng' }).click();
  await expect(sider).toHaveCSS('width', '248px');
  await expect(sider.getByText('Quản trị gói thầu')).toBeVisible();
  await item('Tổng quan').click();
  await expect(page.getByRole('heading', { name: 'Tổng quan gói thầu' })).toBeVisible();
  expect(errors).toEqual([]);
});
