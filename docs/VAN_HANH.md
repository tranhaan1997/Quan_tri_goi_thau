# Vận hành — ACT Group · Quản trị gói thầu

> Runbook theo `docs/PLAN_CHUYEN_DOI.md` §12 (mẫu ACTES). Tên dự án Compose `act-goithau`; nếu chung máy chủ với ACTES dùng
> cổng, volume, CSDL, bucket và thư mục sao lưu **riêng**.

## 1. Topology

```
Người dùng (LAN / VPN / tên miền nội bộ) ──HTTPS──► web (Nginx: SPA tĩnh + proxy /api) ──► api ×2 (NestJS)
                                                                                      worker ×1 (job định kỳ)
                                         api/worker ──► PostgreSQL 16 (volume pgdata) · MinIO (volume miniodata)
                                         backup: pg_dump hằng ngày (giữ 30 ngày) · backup-files: mc mirror tệp hằng ngày
```
- `infra/docker-compose.yml` (dev/nền): `postgres`, `minio` (profile `files`).
- `infra/docker-compose.prod.yml` (thêm khi triển khai): `api` ×2 (healthcheck `/api/health`, lệnh `prisma migrate deploy && tsx src/main.ts`), `worker` ×1 (chờ `api` healthy, `WORKER_ENABLED=true`), `web` (Nginx, tự chọn TLS/HTTP), `backup`, `backup-files`.

## 2. Biến môi trường (`infra/.env`, mẫu `infra/.env.example`)

| Biến | Ý nghĩa |
|---|---|
| `TZ` | Múi giờ container — `Asia/Ho_Chi_Minh` ("hôm nay" của nghiệp vụ) |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Tài khoản/CSDL PostgreSQL (mật khẩu bắt buộc, đổi khi triển khai) |
| `POSTGRES_BIND`, `POSTGRES_HOST_PORT` | Địa chỉ/cổng mở Postgres trên máy chủ (mặc định chỉ `127.0.0.1`; chung máy ACTES → cổng khác, vd. 5433) |
| `DATABASE_URL` | Chuỗi kết nối của api/worker |
| `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_BUCKET` | MinIO/S3 cho tệp đính kèm; trống `S3_ENDPOINT` → lưu ổ đĩa (dev) |
| `FILES_DIR` | Thư mục lưu tệp khi không dùng MinIO |
| `MINIO_IMAGE`, `MC_IMAGE` | Ảnh MinIO/mc ghim phiên bản (đổi sang registry nội bộ nếu cần) |
| `UPLOAD_MAX_MB` | Giới hạn một tệp tải lên (mặc định 20) |
| `PUBLIC_APP_URL` | Địa chỉ người dùng mở ứng dụng |
| `COOKIE_SECURE` | `true` khi truy cập HTTPS (cookie phiên chỉ gửi qua HTTPS) |
| `SESSION_MAX_AGE_HOURS` | Phiên hết hạn sau N giờ không hoạt động (mặc định 720 = 30 ngày; §13 #15) |
| `TRUST_PROXY` | Số lớp proxy tin cậy trước api (nginx = 1; thêm reverse proxy phía trước = 2) |
| `LOGIN_MAX_FAILURES`, `LOGIN_LOCK_MINUTES` | Sai N lần trong 15 phút (theo email hoặc IP) → khóa tạm M phút |
| `ADMIN_EMAIL` | Email hoặc tên đăng nhập (vd. `admin`, T17) của tài khoản quản trị đầu tiên do seed tạo |
| `APP_VERSION` | Phiên bản hiển thị ở chân trang |
| `APP_TODAY` | **Chỉ test/staging/đào tạo**: cố định "hôm nay". Production để trống |
| `TLS_CERT_DIR` | Thư mục `tls.crt` + `tls.key` (có → HTTPS 443; không → HTTP sau reverse proxy). Portainer: dùng đường dẫn tuyệt đối |
| `HTTP_PORT`, `HTTPS_PORT` | Cổng nginx trên máy chủ |
| `BACKUP_DIR` | Thư mục sao lưu trên máy chủ |
| `MAIL_ENABLED`, `SMTP_*`, `MAIL_DAILY_LIMIT`, `MAIL_SEND_FROM` | Đợt 2 — email nhắc hạn (chưa bật) |

Biến mới phải cập nhật đồng thời: `.env.example`, khối env của compose prod, tài liệu này, env Playwright.

## 3. Khởi động / dừng / nâng cấp
```bash
cp infra/.env.example infra/.env          # đặt mật khẩu mạnh; COOKIE_SECURE=true; PUBLIC_APP_URL=https://<tên miền>
docker compose --env-file infra/.env -f infra/docker-compose.yml -f infra/docker-compose.prod.yml up -d --build
docker compose ... ps                     # api phải "healthy"
docker compose ... logs -f api worker
docker compose ... down                   # dừng (dữ liệu nằm trong volume)
```
- Lần đầu: tạo quản trị bằng seed (mật khẩu tạm in ra **một lần**, buộc đổi lần đầu):
  `docker compose ... exec api ./node_modules/.bin/tsx prisma/seed.ts` — chạy lại an toàn (không ghi đè vai trò/tài khoản đã có).
- `api` tự chạy `prisma migrate deploy` khi khởi động; migration theo nguyên tắc expand/contract nên 2 bản api cũ/mới cùng chạy được.
- Kiểm tra: `https://<máy chủ>/api/health` → `{"status":"ok","today":"YYYY-MM-DD",…}`.

## 4. TLS
nginx (container `web`) tự chọn chế độ lúc khởi động theo `TLS_CERT_DIR`:
- **Có** `tls.crt` (chứng chỉ + CA trung gian nối tiếp) và `tls.key` (không mật khẩu, `chmod 600`) → HTTPS 443, cổng 80 chuyển hướng.
- **Không có** → chỉ HTTP cổng `HTTP_PORT`; HTTPS do reverse proxy phía trước đảm nhiệm (đặt `TRUST_PROXY=2`). Không mở `HTTP_PORT` ra ngoài mạng nội bộ.
- Thay/gia hạn chứng chỉ: chép đè hai tệp rồi `docker compose ... exec web nginx -s reload`. Đặt lịch nhắc gia hạn trước ≥ 30 ngày (HSTS 1 năm → chứng chỉ hết hạn là người dùng không vào được).
- Không commit chứng chỉ/khóa (`infra/certs/` trong `.gitignore`).

## 5. Phát hành qua Portainer GitOps
| Môi trường | Nhánh | Ghi chú |
|---|---|---|
| dev | máy lập trình | Postgres Docker (cổng 5433), api `tsx`, Vite HMR |
| staging / đào tạo | `main` (tự triển khai khi push) | `APP_TODAY` cố định, nạp bộ dữ liệu đào tạo; dùng cho UAT và đào tạo |
| production | `release` | Chỉ cập nhật `release` khi staging đã kiểm và Playwright xanh (§13 #22); quay lui bằng `git revert` trên `release` |

Portainer: Stacks → stack `act-goithau` (Repository) → **Pull and redeploy**. Biến môi trường đặt trong Portainer (không commit `.env`).

## 6. Sao lưu và khôi phục (RPO ≈ 24 giờ, RTO ≤ 4 giờ)
- Container `backup`: `pg_dump -Fc` hằng ngày vào `BACKUP_DIR`, giữ 30 ngày. Container `backup-files`: `mc mirror` bucket tệp hằng ngày (chỉ thêm, không xóa).
- **Sao chép `BACKUP_DIR` ra ngoài máy chủ mỗi ngày** (ổ mạng/NAS) — bản sao lưu nằm cùng máy không chống được hỏng đĩa.
- Khôi phục:
```bash
docker compose ... stop api worker
# 1) CSDL
docker compose ... exec backup pg_restore --clean --if-exists -d "$POSTGRES_DB" /backups/goithau-YYYYmmdd-HHMM.dump
# 2) Tệp đính kèm
docker compose ... run --rm backup-files mc mirror --overwrite /backups/files/goithau-files goithau/goithau-files
docker compose ... start api worker
```
- **Diễn tập khôi phục hằng tháng** trên máy thử: khôi phục bản mới nhất, đăng nhập, mở vài gói, tải một tệp, so số gói/bản ghi. Ghi kết quả vào nhật ký vận hành.

## 7. Giám sát
- `/api/health` (healthcheck container), nhật ký ứng dụng có `x-request-id`; lỗi phía trình duyệt ghi qua `POST /api/client-errors` (chỉ ghi log).
- Bảng `job_runs`: `session-cleanup` (03:00), `digest-refresh` (00:05), `file-cleanup` (03:30). Kiểm tra lỗi:
  `SELECT job, status, started_at, detail FROM job_runs ORDER BY started_at DESC LIMIT 20;`
- Theo dõi 2 tuần sau go-live: lỗi 5xx, thời gian phản hồi, phản hồi người dùng, `job_runs`.

## 8. Sự cố thường gặp
| Hiện tượng | Xử lý |
|---|---|
| Người dùng báo "Dữ liệu vừa được người khác cập nhật…" | Bình thường khi hai người sửa cùng bản ghi: mở lại biểu mẫu để thao tác trên dữ liệu mới |
| "Đăng nhập sai quá nhiều lần…" | Chờ `LOGIN_LOCK_MINUTES` phút, hoặc quản trị xóa dòng tương ứng trong `auth_throttle` |
| Quên mật khẩu | Quản trị › Người dùng › Đặt lại mật khẩu (mật khẩu tạm, buộc đổi lần đầu) |
| Số liệu quá hạn/tiến độ chưa đổi qua nửa đêm | Kiểm `job_runs` của `digest-refresh`; digest cũng tự tính lại khi mở gói |
| `api` không healthy sau nâng cấp | `logs api` — thường do migration lỗi; khôi phục từ bản sao lưu nếu dữ liệu bị ảnh hưởng, báo đội phát triển |
| Không tải được tệp | Kiểm MinIO (`S3_ENDPOINT`, khóa truy cập), dung lượng đĩa |
| Cookie không lưu (đăng nhập xong lại bị đẩy ra) | Đang vào bằng `http://` khi `COOKIE_SECURE=true` → dùng `https://` |

## 9. Quản trị người dùng và quyền
- Quản trị › **Người dùng**: tạo (mật khẩu tạm + buộc đổi lần đầu), sửa, khóa/mở khóa (khóa thu hồi mọi phiên), cờ "Quản trị hệ thống" và "Được tạo gói thầu".
- Quản trị › **Vai trò & quyền**: lưới phân hệ × Xem/Sửa/Xóa/Chuyển giai đoạn; sửa vai trò ảnh hưởng mọi người đang giữ vai trò (hiện số người dùng).
- Gán vai trò theo gói hoặc "Tất cả gói thầu"; kiểm bằng **Ma trận hiệu lực** trước khi bàn giao. Chi tiết: `docs/HUONG_DAN_PHAN_QUYEN.md`.
- Thùng rác: khôi phục gói (bị chặn nếu mã đã có gói khác dùng) hoặc xóa vĩnh viễn (kèm tệp đính kèm).

## 10. Checklist UAT
Người dùng nghiệp vụ kiểm và ký từng dòng **Phụ lục A** của `docs/PLAN_CHUYEN_DOI.md` trên staging (A.1–A.13). Ghi kết quả vào
`docs/RA_SOAT_TUONG_DUONG.md`; khác biệt cần quyết định đưa vào `docs/TRIEN_KHAI.md`.
