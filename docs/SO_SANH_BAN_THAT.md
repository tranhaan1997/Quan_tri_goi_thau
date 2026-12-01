# So sánh song song với bản v8 (cho người duyệt)

> Theo `docs/PLAN_CHUYEN_DOI.md` §10.5. Mục tiêu: người duyệt nghiệp vụ xem **cùng dữ liệu, cùng ngày** trên v8 và trên hệ thống mới,
> trang nào/tab nào cũng đối chiếu được bằng ảnh chụp ở 1440px và 390px. Khác biệt phát hiện ghi vào `RA_SOAT_TUONG_DUONG.md`.

## 1. Chuẩn bị dữ liệu và ngày
1. Bộ dữ liệu: `docs/fixtures/dao-tao-v8.json` (định dạng v8 `{version:1, items, history:[], showDemo:false}`, đã qua `parseBackup` của v8).
2. Ngày cố định: cùng một ngày cho cả hai bản (vd. `2026-12-01`).
   - Hệ thống mới: `APP_TODAY=2026-12-01`, nạp dữ liệu bằng `corepack pnpm fixtures:load docs/fixtures/dao-tao-v8.json`.
   - v8: cố định giờ trình duyệt bằng `page.clock` của Playwright (12:00 giờ Việt Nam ngày đó).

## 2. Chạy v8 cục bộ
```powershell
cd docs\ACT-Group-Quan-tri-goi-thau-v8
python -m http.server 8765 --bind 127.0.0.1 --directory dist
# mở http://127.0.0.1:8765/
```

## 3. Nạp dữ liệu vào v8 và chụp ảnh (Playwright)
```ts
await page.clock.setFixedTime(new Date('2026-12-01T05:00:00Z'));           // 12:00 Asia/Ho_Chi_Minh
await page.addInitScript((raw) => localStorage.setItem('act-construction-store-v1', raw), fixtureJson);
await page.setViewportSize({ width: 1440, height: 900 });                 // rồi 390 × 844
await page.goto('http://127.0.0.1:8765/');
await page.screenshot({ path: 'so-sanh/v8/tong-quan-1440.png', fullPage: true });
```
Hệ thống mới: đăng nhập tài khoản quản trị (thấy mọi gói và mọi phân hệ), chụp cùng trang/tab ở cùng kích thước vào `so-sanh/moi/`.

## 4. Danh sách trang chụp
Tổng quan · Danh mục gói thầu · mỗi gói: 11 tab (Tổng quan gói, Pháp lý & hồ sơ, Phân công RACI, Sơ đồ tổ chức dự án, Nguồn lực,
Kế hoạch và tiến độ thi công, Phối hợp & vướng mắc, Danh mục & điều khoản, Chất lượng & an toàn, Hoàn công & quyết toán, P&L & công nợ) ·
10 trang phân hệ "Tất cả gói thầu" · P&L & công nợ · Nhật ký thay đổi · biểu mẫu thêm/sửa gói và hồ sơ thầu (dòng dự báo phê duyệt).

## 5. Kết quả

| Trang / tab | Kích thước | v8 | Bản mới | Khác biệt | Mức | Người duyệt | Ngày |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

Ghi chú: các khác biệt đã duyệt ở §13 (bỏ nút Sao lưu/Nhập bản sao, dải dữ liệu cục bộ, dữ liệu minh họa; thêm đăng nhập, menu người dùng,
tab Thành viên, cột Người thực hiện của Nhật ký, tệp đính kèm, nút xuất) không tính là sai lệch.

## Lần chạy 01/12/2026 (tự động — chờ người duyệt ký)
Lệnh: `python -m http.server 8765 --bind 127.0.0.1 --directory docs/ACT-Group-Quan-tri-goi-thau-v8/dist` + `cd apps/web && node e2e/compare.mjs`
(bản mới chạy ở http://localhost:5173 trên CSDL dev đã nạp `docs/fixtures/dao-tao-v8.json`; v8 nạp cùng tệp vào `localStorage`; cố định ngày 01/12/2026).
Ảnh lưu tại `docs/so-sanh/<trang>-<rộng>-{v8,moi}.png`.

| Trang | 1440px | 390px | Nhận xét sơ bộ (người thực hiện) | Người duyệt ký |
|---|---|---|---|---|
| Tổng quan | [v8](so-sanh/tong-quan-1440-v8.png) · [mới](so-sanh/tong-quan-1440-moi.png) | [v8](so-sanh/tong-quan-390-v8.png) · [mới](so-sanh/tong-quan-390-moi.png) | Cùng 4 KPI (5 · 59,33 tỷ · 27/22 quá hạn · 7,6 tỷ/6,8 tỷ), cùng phân bổ giai đoạn, cùng 5 cảnh báo đúng thứ tự, cùng bảng gói. Khác đã duyệt §13 #1: bỏ dải "Dữ liệu riêng trên thiết bị này", nút Sao lưu/Nhập bản sao; thêm Tìm nhanh, Làm mới dữ liệu, menu người dùng, nút Xuất Excel. | |
| Danh mục gói thầu | [v8](so-sanh/danh-muc-1440-v8.png) · [mới](so-sanh/danh-muc-1440-moi.png) | [v8](so-sanh/danh-muc-390-v8.png) · [mới](so-sanh/danh-muc-390-moi.png) | Bảng giống; ở 390px bản mới chuyển bảng thành thẻ (§8.3). | |
| Pháp lý & hồ sơ | [v8](so-sanh/phap-ly-1440-v8.png) · [mới](so-sanh/phap-ly-1440-moi.png) | [v8](so-sanh/phap-ly-390-v8.png) · [mới](so-sanh/phap-ly-390-moi.png) | Văn bản ô bảng sổ đã so tự động (`parity.test.tsx`). | |
| Kế hoạch và tiến độ thi công | [v8](so-sanh/tien-do-1440-v8.png) · [mới](so-sanh/tien-do-1440-moi.png) | [v8](so-sanh/tien-do-390-v8.png) · [mới](so-sanh/tien-do-390-moi.png) | Tình trạng thực hiện/kế hoạch/thực tế lấy từ digest (cùng hàm shared). | |
| P&L & công nợ | [v8](so-sanh/pnl-1440-v8.png) · [mới](so-sanh/pnl-1440-moi.png) | [v8](so-sanh/pnl-390-v8.png) · [mới](so-sanh/pnl-390-moi.png) | 4 KPI, 12 cột, tô đỏ theo cùng quy tắc. | |

Chưa chụp: trang gói từng tab, RACI, Sơ đồ (cần chọn gói ở v8), hộp thoại biểu mẫu — người duyệt mở trực tiếp hai bản để đối chiếu theo Phụ lục A.
