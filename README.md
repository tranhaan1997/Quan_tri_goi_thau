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

## Chạy môi trường phát triển

```bash
cp infra/.env.example infra/.env            # đặt POSTGRES_PASSWORD, DATABASE_URL (cổng 5433), COOKIE_SECURE=false khi dev HTTP
docker compose --env-file infra/.env -f infra/docker-compose.yml up -d postgres
corepack pnpm install
corepack pnpm codegen                       # sinh lại mã từ registry (không đổi nếu registry không đổi)
cd apps/api
export DATABASE_URL=postgresql://goithau:<mật khẩu>@localhost:5433/goithau
node_modules/.bin/prisma generate
node_modules/.bin/prisma migrate deploy
node_modules/.bin/tsx prisma/seed.ts        # 5 vai trò mẫu + tài khoản quản trị (ADMIN_EMAIL); mật khẩu tạm in ra MỘT lần
node_modules/.bin/tsx src/main.ts           # API http://localhost:3000/api (kiểm tra: /api/health)
# cửa sổ khác:
cd apps/web && node_modules/.bin/vite       # giao diện http://localhost:5173 (proxy /api → :3000)
```

Đăng nhập bằng tài khoản quản trị → đổi mật khẩu tạm → tạo người dùng, gán vai trò (Quản trị › Người dùng / Vai trò & quyền).
Bộ dữ liệu đào tạo (staging): `corepack pnpm fixtures:load docs/fixtures/dao-tao-v8.json` với `APP_TODAY` cố định.

## Kiểm thử

| Bộ test | Lệnh | Ghi chú |
|---|---|---|
| Shared + golden + snapshot schema | `cd packages/shared && node_modules/.bin/vitest run` | 2.000 tập ngẫu nhiên × 60 thao tác so với v8 (`GOLDEN_SETS`, `GOLDEN_OPS`) |
| API tích hợp, ma trận quyền, mô hình | `cd apps/api && DATABASE_URL=…/goithau_test node_modules/.bin/vitest run` | Chỉ chạy được với CSDL cục bộ có tên chứa `test` |
| Typecheck | `corepack pnpm typecheck` | |
| Codegen ổn định | `corepack pnpm codegen && git diff --exit-code` | Sinh lại phải không đổi |
| Web unit + so khớp giao diện với v8 | `cd apps/web && node_modules/.bin/vitest run` | `parity.test.tsx` so từng ô bảng với HTML của `registerTable` v8 |
| E2E | `cd apps/web && node_modules/.bin/playwright test` | Tự chạy API :3200 + Vite :5273 trên CSDL `goithau_e2e_test` (`E2E_DATABASE_URL`); dùng Chrome cài sẵn (`PW_CHANNEL`). Trước mỗi lần phát hành |
| Hiệu năng | `cd apps/api && DATABASE_URL=…/goithau_perf_test node_modules/.bin/tsx test/perf.ts` | 100 gói / 30.000 báo cáo ngày; ngưỡng PLAN §10.1 |

Triển khai, sao lưu, khôi phục: [`docs/VAN_HANH.md`](docs/VAN_HANH.md). Quy tắc phát triển: [`docs/QUY_TAC_PHAT_TRIEN.md`](docs/QUY_TAC_PHAT_TRIEN.md).
