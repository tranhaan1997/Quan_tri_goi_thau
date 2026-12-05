# ACT Group · Quản trị gói thầu

Hệ thống điều hành gói thầu xây lắp từ pháp lý, nguồn lực, thi công đến hoàn công, quyết toán, hóa đơn và P&L — chuyển đổi
từ bản **v8** (SPA JavaScript tĩnh trên ChatGPT Sites, lưu dữ liệu trong trình duyệt) sang **NestJS + React + PostgreSQL**
chạy trên máy chủ nội bộ bằng Docker. Kế hoạch chi tiết: [`docs/PLAN_CHUYEN_DOI.md`](docs/PLAN_CHUYEN_DOI.md);
trạng thái và quyết định: [`docs/TRIEN_KHAI.md`](docs/TRIEN_KHAI.md).

**Nguyên tắc**: giữ 100% nghiệp vụ v8 (31 loại bản ghi, 346 trường, mọi công thức, kiểm tra và thông điệp tiếng Việt) —
công thức được port nguyên văn vào `packages/shared` và kiểm bằng golden test chạy chính mã v8 trong `node:vm`.
Thêm nền tảng doanh nghiệp: CSDL dùng chung, đăng nhập, phân quyền ma trận phân hệ × gói, nhật ký người sửa, chống ghi đè,
tệp đính kèm, xuất Excel/PDF, sao lưu máy chủ.

## Công nghệ

Node.js 22 · pnpm 10 workspace · TypeScript 5 strict · NestJS 11 (chạy bằng `tsx`) · Prisma 6 · PostgreSQL 16 · zod 4 ·
React 18 + Vite 6 + zustand (giao diện dùng lại CSS/markup v8 — xem `docs/TRIEN_KHAI.md` T11) · exceljs · html2canvas + jspdf · vitest, supertest, Playwright ·
Docker Compose + Nginx + Portainer GitOps.

## Cấu trúc

```
├─ apps/api            NestJS: prisma/ (schema, migrations, sql/, seed.ts), src/common (phiên, quyền, nhật ký, luồng ghi,
│                      bộ ánh xạ v8, digest, lưu tệp), src/modules (auth, admin, bootstrap, projects, registers, reports,
│                      files, jobs), test/ (API, ma trận quyền, kiểm thử mô hình)
├─ apps/web            React SPA + Ant Design 6 (giao diện antd chuẩn — T14)
├─ packages/shared     registry (schema-v8.json + overrides.ts + generated/), hàm nghiệp vụ port từ v8, can(), golden/
├─ tools/schema-extract  chạy v8 trong vm → registry/schema-v8.json
├─ tools/codegen         registry → Prisma model, CHECK/trigger SQL, zod, kiểu TS, mapper, danh sách tuỳ chọn
├─ tools/v8-fixtures     nạp tệp JSON định dạng v8 (bộ dữ liệu đào tạo)
├─ infra/              docker-compose*.yml, Dockerfile.*, nginx/, backup/, .env.example
└─ docs/               mã gốc v8 (oracle — KHÔNG di chuyển/xóa), kế hoạch, quy tắc, vận hành, hướng dẫn
```

## Chạy trên máy phát triển

Lệnh dưới chạy trong **Git Bash**, đứng ở thư mục gốc repo. Cần **Node.js 22 trở lên**, **Docker Desktop đang chạy**, và `corepack` (có sẵn với Node). API và Prisma **không tự đọc** `infra/.env`: mỗi cửa sổ terminal phải nạp biến trước khi migrate, seed hoặc chạy API.

Mở ứng dụng tại http://localhost:5173. API lắng nghe http://localhost:3000/api (trang kiểm tra: http://localhost:3000/api/health). Vite chuyển `/api` sang cổng 3000. Dev lưu tệp đính kèm ở `apps/api/storage/files`, không cần MinIO.

### Lần đầu

**1. Tạo file môi trường** (file này đã nằm trong `.gitignore`, không commit):

```bash
cp infra/.env.example infra/.env
```

Sửa ba chỗ trong `infra/.env`:

| Biến | Giá trị khi chạy local bằng HTTP |
|---|---|
| `POSTGRES_PASSWORD` | Một mật khẩu máy dev, ví dụ `goithau-dev` |
| `DATABASE_URL` | `postgresql://goithau:<cùng mật khẩu>@localhost:5433/goithau` |
| `COOKIE_SECURE` | `false` — để `true` thì đăng nhập bằng `http://` bị đẩy ra ngay |

Giữ `POSTGRES_HOST_PORT=5433` (cổng 5432 thường đã bị ứng dụng khác dùng). `ADMIN_EMAIL` là tài khoản quản trị seed tạo, mặc định `admin@act.local`.

**2. Bật PostgreSQL** (lần đầu Docker tải ảnh `postgres:16`):

```bash
docker compose --env-file infra/.env -f infra/docker-compose.yml up -d postgres
docker compose --env-file infra/.env -f infra/docker-compose.yml ps
```

Đợi dòng `postgres` thành `healthy`. Mật khẩu trong `.env` chỉ được ghi vào volume **lúc tạo dữ liệu lần đầu**. Volume đã tồn tại với mật khẩu khác thì container vẫn chạy nhưng Prisma báo `P1000 Authentication failed`.

**3. Cài phụ thuộc và sinh mã:**

```bash
corepack enable
corepack pnpm install
corepack pnpm codegen
```

`codegen` sinh Prisma, kiểu và schema từ registry. Nếu registry không đổi thì nội dung không đổi. Trên Windows, `git status` đôi khi vẫn hiện các tệp sinh ra dù `git diff` rỗng (xuống dòng LF/CRLF); khi đó `git restore` đúng những tệp đó.

**4. Tạo bảng và tài khoản quản trị.** Nạp biến từ `.env` rồi chạy trong `apps/api`:

```bash
set -a && source infra/.env && set +a
cd apps/api
node_modules/.bin/prisma generate
node_modules/.bin/prisma migrate deploy
node_modules/.bin/tsx prisma/seed.ts
```

Seed in **một lần** dòng `Mật khẩu tạm (chỉ hiện một lần): …`. Copy mật khẩu đó. Chạy lại seed không đổi mật khẩu nếu tài khoản đã có.

**5. Chạy API** — cửa sổ này để mở. Sửa code API thì Ctrl+C rồi chạy lại (không tự reload):

```bash
set -a && source infra/.env && set +a
cd apps/api
node_modules/.bin/tsx src/main.ts
```

Thấy `API đang chạy tại http://localhost:3000/api`. Mở http://localhost:3000/api/health phải ra `"status":"ok"`.

**6. Chạy giao diện** — cửa sổ Git Bash thứ hai, thư mục gốc:

```bash
cd apps/web
node_modules/.bin/vite
```

Mở http://localhost:5173.

**7. Đăng nhập** bằng `ADMIN_EMAIL` và mật khẩu tạm. Lần đầu ứng dụng buộc đổi mật khẩu (tối thiểu 8 ký tự). Sau đó tạo người dùng và gán quyền tại Quản trị › Người dùng và Vai trò & quyền.

Bộ dữ liệu đào tạo (không bắt buộc để mở app), từ thư mục gốc, API và CSDL đang chạy:

```bash
set -a && source infra/.env && set +a
export APP_TODAY=2026-12-01
corepack pnpm fixtures:load docs/fixtures/dao-tao-v8.json
```

### Những lần sau

Docker Desktop phải đang chạy. Không cần `pnpm install`, `codegen`, migrate hay seed nếu không kéo mã mới và không có migration mới.

Cửa sổ 1 — CSDL rồi API:

```bash
docker compose --env-file infra/.env -f infra/docker-compose.yml up -d postgres
set -a && source infra/.env && set +a
cd apps/api
node_modules/.bin/tsx src/main.ts
```

Sau khi kéo mã có migration mới, trước khi chạy API, vẫn trong `apps/api` (biến môi trường đã nạp):

```bash
node_modules/.bin/prisma migrate deploy
```

Cửa sổ 2 — giao diện:

```bash
cd apps/web
node_modules/.bin/vite
```

Có `pnpm-lock.yaml` mới thì chạy lại `corepack pnpm install` ở thư mục gốc trước.

### Đăng nhập SSO ở máy dev (AMS giả lập)

Mặc định SSO tắt (`SSO_CLIENT_ID` trống) — chỉ đăng nhập mật khẩu. Muốn thử SSO (quyết định T23) không cần AMS thật:

```bash
# Cửa sổ 3 — AMS giả lập: http://127.0.0.1:3299/Api/, client GOITHAU_DEV, 6 người dùng mẫu (apps/api/test/fake-ams.ts)
cd apps/api && node_modules/.bin/tsx test/fake-ams-server.ts
```

Trong cửa sổ API, trước `tsx src/main.ts` (sau `source infra/.env`):

```bash
export SSO_CLIENT_ID=GOITHAU_DEV AMS_API_URL=http://127.0.0.1:3299/Api/
export SSO_REDIRECT_URI=http://localhost:5173/api/auth/sso/callback
export SSO_TOKEN_KEY=$(openssl rand -base64 32)
```

Trang đăng nhập hiện nút "Đăng nhập bằng tài khoản AMS (SSO)" → trang chọn người dùng mẫu của AMS giả lập. Tạo quản trị SSO đầu tiên: đăng nhập
`ADMIN_EMAIL` bằng mật khẩu → Quản trị › Người dùng › Thêm từ AMS › Thêm theo mã nhân viên `ACT001`, tích Quản trị hệ thống → đăng xuất →
SSO bằng "Nguyễn Văn Quản Trị". Với AMS thật: đăng ký client và đặt biến theo [`docs/VAN_HANH.md`](docs/VAN_HANH.md) mục 11.

### Dừng

Ctrl+C ở cửa sổ API và cửa sổ Vite. Dữ liệu nằm trong volume Docker, lần sau `up -d postgres` là dùng tiếp:

```bash
docker compose --env-file infra/.env -f infra/docker-compose.yml stop postgres
```

### Sự cố thường gặp khi chạy local

| Hiện tượng | Cách xử lý |
|---|---|
| `Đặt POSTGRES_PASSWORD trong infra/.env` | Chưa có `infra/.env` hoặc mật khẩu để trống |
| `P1000 Authentication failed` | Volume Postgres tạo từ trước với mật khẩu khác. Trong container, kết nối local không cần mật khẩu: `docker exec -it act-goithau-postgres-1 psql -U goithau -d goithau` rồi `ALTER USER goithau WITH PASSWORD '<mật khẩu trong infra/.env>';` |
| `relation "users" already exists` khi migrate | CSDL đã có schema của một bản migration cũ, không khớp thư mục `prisma/migrations` hiện tại. Đừng xóa volume khi còn dữ liệu cần giữ |
| Đăng nhập xong bị đẩy ra | `COOKIE_SECURE` vẫn là `true` trong khi mở bằng `http://` |
| Giao diện mở nhưng gọi API lỗi | Cửa sổ API chưa chạy, hoặc terminal đó chưa `source infra/.env` |
| Cổng 5433 đã bị chiếm | Đổi `POSTGRES_HOST_PORT` và cổng trong `DATABASE_URL` cho khớp, rồi tạo lại container postgres |

## Kiểm thử

| Bộ test | Lệnh | Ghi chú |
|---|---|---|
| Shared + golden + snapshot schema | `cd packages/shared && node_modules/.bin/vitest run` | 2.000 tập ngẫu nhiên × 60 thao tác so với v8 (`GOLDEN_SETS`, `GOLDEN_OPS`) |
| API tích hợp, ma trận quyền, mô hình | `cd apps/api && DATABASE_URL=…/goithau_test node_modules/.bin/vitest run` | Chỉ chạy được với CSDL cục bộ có tên chứa `test` |
| Typecheck | `corepack pnpm typecheck` | |
| Codegen ổn định | `corepack pnpm codegen && git diff --exit-code` | Sinh lại phải không đổi |
| Web unit + so khớp giao diện với v8 | `cd apps/web && node_modules/.bin/vitest run` | `parity.test.tsx` so từng ô bảng với HTML của `registerTable` v8 |
| E2E | `cd apps/web && node_modules/.bin/playwright test` | Tự chạy API :3200 + Vite :5273 + AMS giả lập :3299 (SSO) trên CSDL `goithau_e2e_test` (`E2E_DATABASE_URL`); dùng Chrome cài sẵn (`PW_CHANNEL`). Trước mỗi lần phát hành |
| Hiệu năng | `cd apps/api && DATABASE_URL=…/goithau_perf_test node_modules/.bin/tsx test/perf.ts` | 100 gói / 30.000 báo cáo ngày; ngưỡng PLAN §10.1 |

Triển khai, sao lưu, khôi phục: [`docs/VAN_HANH.md`](docs/VAN_HANH.md). Quy tắc phát triển: [`docs/QUY_TAC_PHAT_TRIEN.md`](docs/QUY_TAC_PHAT_TRIEN.md).
