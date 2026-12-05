import { expect, type Locator, type Page } from '@playwright/test';

export const ADMIN = { email: 'admin@e2e.local', temp: 'Admin@12345', password: 'Admin@123456' };
export const ENTRY = { email: 'nhaplieu@e2e.local', password: 'Matkhau@123' };

/** Gom lỗi console/trang — mọi spec kết thúc phải rỗng (PLAN §10.6). Cảnh báo `[antd: …]` (API lỗi thời) cũng tính là lỗi. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/status of (401|403|404|409|400)/.test(m.text())) errors.push(m.text());
  });
  return errors;
}

/** Hộp thoại đang mở (Modal của antd). */
export const dialog = (page: Page) => page.getByRole('dialog');
/** Khung hộp thoại nằm giữa màn hình theo chiều dọc (T20); đợi hết hiệu ứng phóng to khi mở. */
export async function expectCentered(page: Page, frame: Locator) {
  const height = page.viewportSize()!.height;
  await expect
    .poll(async () => {
      const box = await frame.boundingBox();
      return box ? Math.abs(box.y + box.height / 2 - height / 2) : Infinity;
    })
    .toBeLessThanOrEqual(2);
}
/** Điều hướng chính (thanh bên trên máy tính, ngăn kéo trên điện thoại). */
export const nav = (page: Page) => page.getByRole('navigation', { name: 'Điều hướng chính' });

/** Đăng nhập bằng mật khẩu. SSO bật (T23) thì biểu mẫu mật khẩu thu gọn sau nút "Đăng nhập bằng mật khẩu". */
export async function login(page: Page, email: string, password: string) {
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'Đăng nhập bằng mật khẩu' });
  const emailBox = page.getByLabel('Email hoặc tên đăng nhập');
  await expect(toggle.or(emailBox)).toBeVisible();
  if (await toggle.isVisible()) await toggle.click();
  await emailBox.fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
}

/** Người dùng mẫu của AMS giả lập (apps/api/test/fake-ams.ts). */
export const AMS = {
  admin: 'Nguyễn Văn Quản Trị', // OPER_ID 101, ACT001 — quản trị SSO tạo sẵn bởi e2e-reset
  planner: 'Trần Thị Kế Hoạch', // OPER_ID 102, ACT002 — chưa có tài khoản
  pending: 'Đỗ Thị Chờ Gắn', // OPER_ID 106, ACT006
};

/**
 * Đăng nhập SSO: nút SSO → trang chọn người dùng của AMS giả lập → quay về phần mềm. Chỉ dùng khi trình duyệt chưa có
 * phiên AMS (ngữ cảnh mới hoặc vừa đăng xuất khỏi AMS) — có phiên thì AMS cho qua luôn, không hiện trang chọn.
 */
export async function loginSso(page: Page, amsUser: string) {
  await page.goto('/');
  await page.getByRole('link', { name: 'Đăng nhập bằng tài khoản AMS (SSO)' }).click();
  await expect(page.getByRole('heading', { name: 'Đăng nhập AMS (giả lập)' })).toBeVisible();
  await page.getByRole('link', { name: amsUser, exact: true }).click();
}

/** Đăng nhập quản trị; lần đầu đổi mật khẩu tạm. */
export async function loginAdmin(page: Page) {
  await login(page, ADMIN.email, ADMIN.password);
  const failed = page.getByText('Email hoặc mật khẩu không đúng.');
  await Promise.race([failed.waitFor(), page.getByRole('heading', { name: 'Tổng quan gói thầu' }).waitFor()]);
  if (await failed.isVisible()) {
    await login(page, ADMIN.email, ADMIN.temp);
    await expect(page.getByRole('heading', { name: 'Đổi mật khẩu' })).toBeVisible();
    await page.getByLabel('Mật khẩu hiện tại', { exact: true }).fill(ADMIN.temp);
    await page.getByLabel('Mật khẩu mới', { exact: true }).fill(ADMIN.password);
    await page.getByLabel('Nhập lại mật khẩu mới', { exact: true }).fill(ADMIN.password);
    await page.getByRole('button', { name: 'Đổi mật khẩu' }).click();
  }
  await expect(page.getByRole('heading', { name: 'Tổng quan gói thầu' })).toBeVisible();
}

/**
 * Ô nhập theo nhãn trường trong hộp thoại: ưu tiên nhãn trùng khớp (trường bắt buộc có dấu "* " phía trước trong tên truy cập
 * của antd), không có thì nhãn chứa chuỗi (như bản cũ).
 */
export async function field(page: Page, label: string): Promise<Locator> {
  const d = dialog(page);
  await d.waitFor();
  for (const name of [label, '* ' + label]) {
    const exact = d.getByLabel(name, { exact: true });
    if (await exact.count()) return exact.first();
  }
  return d.getByLabel(label).first();
}

/** Chọn giá trị của ô chọn (Select antd) theo nhãn trường: gõ để lọc rồi bấm đúng tùy chọn (`title` trùng khớp hoặc regex). */
export async function pick(page: Page, label: string, option: string | RegExp, search = typeof option === 'string' ? option : '') {
  const box = await field(page, label);
  await box.click();
  if (search) await box.fill(search);
  // chỉ lấy tùy chọn trong popup của chính ô này (popup cũ của ô khác có thể còn trong DOM khi đang ẩn dần)
  const id = await box.getAttribute('id');
  const popup = page.locator('.ant-select-dropdown').filter({ has: page.locator(`[id="${id}_list"]`) });
  const options = popup.locator('.ant-select-item-option');
  const target = typeof option === 'string' ? options.and(page.locator(`[title="${option}"]`)) : options.filter({ hasText: option });
  await target.first().click();
}
export async function type(page: Page, label: string, value: string) {
  const box = await field(page, label);
  await box.fill(value);
  await box.blur();
}
