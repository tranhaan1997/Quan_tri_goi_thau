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
| `SSO_CLIENT_ID` | Mã client đăng ký trên AMS (vd. `GOITHAU`). Trống = tắt SSO, chỉ đăng nhập mật khẩu (mục 11) |
| `AMS_API_URL` | API của AMS, kết thúc bằng `/Api/` (mặc định `https://ams.vienthongact.vn/Api/`) |
| `SSO_REDIRECT_URI` | Callback đăng ký trên AMS, phải trùng tuyệt đối. Trống = `PUBLIC_APP_URL` + `/api/auth/sso/callback` |
| `SSO_TOKEN_KEY` | **Bí mật**: khóa mã hóa token AMS lưu trong phiên quản trị (để tìm người dùng trên AMS) — `openssl rand -base64 32`. Trống = không tìm được trên AMS, vẫn thêm theo mã nhân viên. Đổi khóa → quản trị đăng nhập SSO lại để tìm tiếp |
| `PASSWORD_LOGIN_ENABLED` | `false` = tắt đăng nhập bằng mật khẩu (chỉ có hiệu lực khi SSO đã bật). Mặc định `true` (mật khẩu là cách dự phòng) |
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
| Bấm "Đăng nhập bằng tài khoản AMS (SSO)" → AMS hiện trang lỗi, không quay về | `SSO_CLIENT_ID` chưa đăng ký trên AMS hoặc `SSO_REDIRECT_URI` lệch với Redirect URI đã đăng ký (mục 11) |
| SSO xong về trang đăng nhập với "Đăng nhập SSO không thành công…" | `logs api` (dòng `SSO callback`): AMS không kết nối được (`AMS_API_URL`, mạng từ máy chủ ra AMS), mã đăng nhập hết hạn/đã dùng, hoặc mở callback trong trình duyệt khác. Thử đăng nhập lại |
| Người dùng báo "Bạn không có quyền truy cập phần mềm…" | Quản trị › Nhật ký hệ thống, lọc "Đăng nhập SSO bị từ chối": chi tiết ghi tên, mã NV, mã AMS và lý do (chưa được thêm / chưa được phân quyền / đang bị khóa) → thêm người dùng hoặc gán vai trò (mục 11) |
| Tìm trên AMS báo "Phiên AMS đã hết hạn…" | Bấm "Làm mới phiên AMS" (đăng nhập SSO lại, thường không phải nhập mật khẩu) rồi tìm tiếp |
| Tìm trên AMS báo AMS từ chối / không kết nối được / cần đăng nhập SSO | Dùng "Thêm theo mã nhân viên"; quản trị đăng nhập bằng mật khẩu thì không tìm được trên AMS (không có token AMS) |

## 9. Quản trị người dùng và quyền
- Quản trị › **Người dùng**: tạo (mật khẩu tạm + buộc đổi lần đầu), sửa, khóa/mở khóa (khóa thu hồi mọi phiên), cờ "Quản trị hệ thống" và "Được tạo gói thầu".
  Người dùng đăng nhập SSO: **Thêm từ AMS** (tìm trên AMS hoặc thêm theo mã nhân viên) rồi gán vai trò — mục 11.
- Quản trị › **Vai trò & quyền**: lưới phân hệ × Xem/Sửa/Xóa/Chuyển giai đoạn; sửa vai trò ảnh hưởng mọi người đang giữ vai trò (hiện số người dùng).
- Gán vai trò theo gói hoặc "Tất cả gói thầu"; kiểm bằng **Ma trận hiệu lực** trước khi bàn giao. Chi tiết: `docs/HUONG_DAN_PHAN_QUYEN.md`.
- Thùng rác: khôi phục gói (bị chặn nếu mã đã có gói khác dùng) hoặc xóa vĩnh viễn (kèm tệp đính kèm).

## 10. Checklist UAT
Người dùng nghiệp vụ kiểm và ký từng dòng **Phụ lục A** của `docs/PLAN_CHUYEN_DOI.md` trên staging (A.1–A.13). Ghi kết quả vào
`docs/RA_SOAT_TUONG_DUONG.md`; khác biệt cần quyết định đưa vào `docs/TRIEN_KHAI.md`.

## 11. Đăng nhập SSO qua AMS (quyết định T23)
AMS xác thực người dùng (đăng nhập một lần); **vai trò và quyền vẫn quản lý trong phần mềm** như mục 9. Tài khoản SSO là tài
khoản riêng (kiểu "SSO", không có mật khẩu trong phần mềm), **không** tự liên kết với tài khoản mật khẩu cũ dù trùng email.
Đăng nhập bằng mật khẩu giữ làm dự phòng (thu gọn dưới nút SSO) — tắt bằng `PASSWORD_LOGIN_ENABLED=false` khi không cần nữa.

### 11.1. Đăng ký client trên AMS (việc của quản trị AMS, làm một lần cho mỗi môi trường)
`ams.vienthongact.vn` › **Hệ thống › SSO Client** › **Thêm client** (hướng dẫn tích hợp SSO của AMS, mục 3). Mỗi client chỉ có
**một** Redirect URI (khớp tuyệt đối, không phân biệt hoa thường) → mỗi môi trường (dev, staging, production) một client riêng.

| Trường trên biểu mẫu AMS | Dev (Vite, máy lập trình) | Staging / production |
|---|---|---|
| Client ID * (không đổi được sau khi tạo) | `GOITHAU_DEV` | `GOITHAU` (staging: `GOITHAU_STAGING`) |
| Tên hiển thị * | `Quản trị gói thầu (Dev)` | `Quản trị gói thầu` |
| Redirect URI * | `http://localhost:5173/api/auth/sso/callback` | `https://<tên miền>/api/auth/sso/callback` |
| Redirect URI sau đăng xuất | `http://localhost:5173/login` | `https://<tên miền>/login` |
| Base URL | để trống (chỉ dùng cho Nextcloud) | để trống |
| Audience | để trống (mặc định `ams`; phần mềm không kiểm) | để trống |
| Thời hạn token (phút) | giữ `30` (AMS hiện chưa áp dụng cột này — hướng dẫn SSO mục 4b) | giữ `30` |
| Ghi chú | vd. `Phần mềm Quản trị gói thầu ACT Group — môi trường dev (Vite localhost:5173). Vai trò/quyền quản lý trong phần mềm.` | tương tự, ghi môi trường |

Rồi đặt trong `infra/.env` và khởi động lại `api`: `SSO_CLIENT_ID` = Client ID, `SSO_REDIRECT_URI` = Redirect URI (hoặc để trống khi
`PUBLIC_APP_URL` đúng tên miền), `SSO_TOKEN_KEY`; `AMS_API_URL` giữ mặc định `https://ams.vienthongact.vn/Api/`. Dev phải mở phần mềm
bằng đúng `http://localhost:5173` (không dùng `127.0.0.1:5173` — cookie trạng thái SSO gắn với tên máy, callback sẽ báo lỗi).
Kiểm nhanh client đã đăng ký đúng: mở `https://ams.vienthongact.vn/Api/Sso/Authorize?client_id=<Client ID>&redirect_uri=<Redirect URI>&state=x&response_type=code`
— chưa đăng ký/sai Redirect URI thì AMS hiện trang "Ứng dụng chưa được đăng ký" (HTTP 400). Kiểm cấu hình phần mềm tại Quản trị ›
Cài đặt › "Đăng nhập SSO qua AMS". AMS không có khóa dịch vụ cho API danh bạ: tìm người dùng trên AMS dùng chính token SSO của quản trị
đang đăng nhập (lưu mã hóa trong phiên, chỉ với quản trị hệ thống).
**Không nối môi trường đã thử bằng AMS giả lập sang AMS thật** khi còn tài khoản gắn người dùng mẫu (mã AMS 101–106, mã NV ACT001–ACT006):
OPER_ID/mã NV giả có thể trùng người thật — khóa các tài khoản đó trước.

### 11.2. Quy tắc truy cập
- Đăng nhập SSO khớp tài khoản theo **mã AMS (OPER_ID)**; chưa có thì gắn vào tài khoản SSO **chờ gắn** có cùng **mã nhân viên**
  (không phân biệt hoa thường) — chỉ ở lần đăng nhập đầu tiên. Không bao giờ khớp theo email.
- Vào được khi tài khoản **Hoạt động** và có ít nhất một quyền: Quản trị hệ thống, Được tạo gói thầu, hoặc một vai trò có quyền
  Xem. Ngược lại trang đăng nhập báo "Bạn không có quyền truy cập phần mềm Quản trị gói thầu." và ghi nhật ký
  "Đăng nhập SSO bị từ chối" (Quản trị › Nhật ký hệ thống).
- Chỉ kiểm khi đăng nhập: gỡ vai trò khi người dùng đang làm việc thì họ không còn thấy gói; khóa tài khoản thì thu hồi mọi phiên.
- Đăng xuất phiên SSO đăng xuất luôn khỏi AMS (AMS đưa về Redirect URI sau đăng xuất).

### 11.3. Tạo quản trị SSO đầu tiên
1. Quản trị seed (`ADMIN_EMAIL`) đăng nhập bằng mật khẩu.
2. Quản trị › Người dùng › **Thêm từ AMS** › thẻ **Thêm theo mã nhân viên**: nhập mã NV, họ tên (email nếu muốn), tích
   **Quản trị hệ thống** → Thêm người dùng. (Quản trị đăng nhập bằng mật khẩu không tìm được trên AMS vì không có token AMS.)
3. Người đó bấm "Đăng nhập bằng tài khoản AMS (SSO)" → tài khoản tự gắn AMS → vào được với quyền quản trị.
4. Từ đây quản trị SSO dùng thẻ **Tìm trên AMS**. Có thể khóa hoặc giữ quản trị seed làm dự phòng.

### 11.4. Thêm người dùng và xử lý gắn nhầm
- **Tìm trên AMS** (tối thiểu 3 ký tự: họ tên, mã NV, email, phòng ban) → **Thêm** → phần mềm mở ngay "Gán vai trò" cho người
  vừa thêm. Máy chủ lấy họ tên, email, mã NV, phòng ban từ AMS (không dùng dữ liệu trình duyệt gửi lên). Tên đăng nhập hiển thị:
  email AMS, nếu trống hoặc đã có tài khoản khác dùng thì tên đăng nhập AMS, rồi mã NV.
- **Thêm theo mã nhân viên**: tài khoản "Chờ gắn AMS ở lần đăng nhập SSO đầu tiên". Gõ sai mã → sửa mã trong "Sửa" (chỉ sửa được
  khi chưa gắn).
- Gắn nhầm người: **Gỡ gắn AMS** (đăng xuất người đó; tài khoản tự gắn lại ở lần đăng nhập SSO tiếp theo của nhân viên có mã NV
  đang ghi) → sửa mã NV nếu cần.
- Tài khoản SSO không có "Đặt lại mật khẩu"/"Đổi mật khẩu" — mật khẩu do AMS quản lý. Họ tên/email không tự đồng bộ từ AMS
  (sửa trong phần mềm khi cần); phòng ban cập nhật theo AMS mỗi lần đăng nhập SSO.

### 11.5. Chạy SSO ở máy dev bằng AMS giả lập
`apps/api/test/fake-ams-server.ts` mô phỏng `Sso/Authorize|Token|UserInfo|Logout` và `Systems/Operators_Search` với 6 người dùng
mẫu (`apps/api/test/fake-ams.ts`; OPER_ID 101 / ACT001 là quản trị mẫu của Playwright):
```bash
cd apps/api && node_modules/.bin/tsx test/fake-ams-server.ts      # http://127.0.0.1:3299/Api/, client GOITHAU_DEV
SSO_CLIENT_ID=GOITHAU_DEV AMS_API_URL=http://127.0.0.1:3299/Api/ \
SSO_REDIRECT_URI=http://localhost:5173/api/auth/sso/callback SSO_TOKEN_KEY=$(openssl rand -base64 32) \
DATABASE_URL=… node_modules/.bin/tsx src/main.ts
```
Tạo tài khoản SSO đầu tiên theo mục 11.3 (mã NV `ACT001`). Playwright tự chạy AMS giả lập ở cổng 3299 (`apps/web/playwright.config.ts`).

### 11.6. Kiểm với AMS thật trước khi bật ở production (cần người)
1. Đăng nhập trọn vòng bằng client `GOITHAU_DEV`; đối chiếu các trường UserInfo (`id`, `employeeCode`, `email`, `departmentName`)
   — không chép token vào đâu.
2. Quản trị đăng nhập SSO › Thêm từ AMS › tìm: **token SSO có gọi được `Systems/Operators_Search` không**. Không được → dùng
   "Thêm theo mã nhân viên" và đề nghị AMS mở API danh bạ có khóa dịch vụ.
3. Đăng xuất trọn vòng (về `/login`, bấm SSO lại phải hiện trang đăng nhập AMS).
4. Người chưa được thêm đăng nhập → thông báo không có quyền; kiểm dòng nhật ký "Đăng nhập SSO bị từ chối".
