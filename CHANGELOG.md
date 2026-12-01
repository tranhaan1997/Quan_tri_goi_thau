# Nhật ký phiên bản

## 0.1.0 — 2026-12-01 — Chuyển đổi ban đầu từ v8

Chuyển đổi "ACT Group · Quản trị gói thầu" từ SPA tĩnh v8 (ChatGPT Sites, commit `fc6ff4e4`) sang NestJS + React + PostgreSQL
theo `docs/PLAN_CHUYEN_DOI.md`.

### Thêm
- **Lõi dùng chung (`packages/shared`)**: registry trích tự động từ cấu hình hiệu lực v8 (31 loại bản ghi, 346 trường, 62 trường chọn,
  37 tham chiếu); port nguyên văn công thức và quy tắc v8 (quá hạn, tiến độ, tài chính, pháp lý đấu thầu, nguồn lực, kiểm tra dữ liệu,
  `checks`, `recordRules`, bất biến `parseBackup`, nhập danh mục, sơ đồ, RACI, khung bộ phận); `can()` và 5 vai trò mẫu.
- **Golden test** chạy mã v8 thật trong `node:vm`: 2.000 tập dữ liệu ngẫu nhiên × 60 thao tác, so từng bước và mọi công thức (0 sai khác);
  lưới biên 21 bước × 10 cột × mốc × điều chỉnh; `validatedFields` mọi trường × giá trị biên; khẳng định của `tests/raci.cjs`.
- **Sinh mã** (`tools/codegen`): 31 model Prisma, CHECK danh sách/miền số/liên trường, trigger "tham chiếu cùng gói", zod, kiểu TS, mapper.
- **CSDL**: 14 bảng hệ thống + 31 bảng nghiệp vụ, migration `init` kèm CHECK, trigger, chỉ mục partial/trigram.
- **API NestJS**: đăng nhập (argon2id, phiên cookie httpOnly, CSRF, khóa tạm khi sai nhiều lần, buộc đổi mật khẩu lần đầu),
  phân quyền ma trận vai trò × phân hệ × gói với `ROUTE_RULES`, quyền mức trường tài chính, luồng ghi chuẩn (khóa gói, `version` 409,
  bất biến toàn gói, nhật ký, `recordPatch`, idempotency), bộ máy sổ 30 loại, gói thầu (tạo/sửa/xóa mềm/khôi phục/chuyển giai đoạn),
  khung bộ phận/RACI, sơ đồ mẫu/từ dữ liệu, di chuyển khối, nhập danh mục (xem trước = nhập thật), thành viên (chống leo thang),
  Tổng quan/P&L/nhật ký, tệp đính kèm (MinIO/ổ đĩa, kiểm tra magic bytes, xem trước an toàn), workbook Excel toàn gói, job định kỳ.
- **Kiểm thử**: API tích hợp (16), ma trận quyền sinh từ `ROUTE_RULES` (12), kiểm thử dựa trên mô hình oracle v8 ↔ API thật (0 sai khác).
- **Giao diện React** giữ nguyên bố cục/màu/nhãn v8 (dùng lại CSS và cấu trúc HTML của v8): Tổng quan, Danh mục, Trang gói 11 tab
  + Thành viên, 10 trang phân hệ, P&L, Nhật ký, Quản trị (người dùng, vai trò & lưới quyền, gán vai trò, ma trận hiệu lực, nhật ký hệ thống,
  thùng rác, cài đặt), Tài khoản; sơ đồ SVG kéo thả/zoom/xuất SVG-PNG-PDF; nhập CSV/XLSX; xuất Excel mọi bảng; PDF báo cáo gói;
  tệp đính kèm; tìm nhanh Ctrl+K; làm mới dữ liệu và đồng bộ 60 giây; điện thoại (bảng thành thẻ, hộp thoại toàn màn hình).
- **Kiểm thử giao diện**: so khớp tự động từng ô bảng với HTML của v8; Playwright 6 luồng (1440/390/360px); đo hiệu năng 100 gói/30.000 báo cáo.
- **Triển khai**: `docker-compose.prod.yml` (api ×2, worker, nginx TLS/HTTP, backup CSDL + tệp), Dockerfile, CI GitHub Actions;
  bộ dữ liệu đào tạo 5 gói (`docs/fixtures/dao-tao-v8.json`) + công cụ nạp tệp định dạng v8.
- Hạ tầng dev (Postgres 16, MinIO), `.env.example` có chú thích tiếng Việt; bộ tài liệu vận hành, quy tắc, hướng dẫn.

### Thay đổi so với v8 (đã ghi vào `docs/TRIEN_KHAI.md`)
- Bỏ lưu trình duyệt (Sao lưu/Nhập bản sao, dữ liệu minh họa ở production) — thay bằng CSDL máy chủ và sao lưu máy chủ.
- Xóa gói = xóa mềm (Thùng rác); nhật ký không giới hạn, có người thực hiện; khóa lạc quan `version`.
- Khối lượng lưu `numeric` ghi bằng chuỗi số JS (thay `double precision`) để giữ đúng từng bit giá trị số JS.
