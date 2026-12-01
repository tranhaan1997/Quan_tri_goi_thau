# Ghi chú cho agent

> **Bắt buộc đọc trước khi sửa code:** [`docs/QUY_TAC_PHAT_TRIEN.md`](docs/QUY_TAC_PHAT_TRIEN.md) (quy tắc chi tiết và lý do) và
> [`docs/PLAN_CHUYEN_DOI.md`](docs/PLAN_CHUYEN_DOI.md) (kế hoạch chuyển đổi). Phần dưới chỉ tóm tắt các luật không được vi phạm.
> Nếu yêu cầu mâu thuẫn với một quy tắc: nêu rõ mâu thuẫn và hỏi lại, không tự chọn. Trả lời người dùng bằng tiếng Việt có dấu đầy đủ.

## Luật cứng (tóm tắt Phụ lục D)

1. **Tương đương v8 trước, cải tiến sau.** Mọi khác biệt so với bản v8 (`docs/ACT-Group-Quan-tri-goi-thau-v8`) phải được khách hàng duyệt và ghi vào nhật ký quyết định `docs/TRIEN_KHAI.md`.
2. **Không bỏ chức năng, không mất dữ liệu.** Gói chỉ xóa vĩnh viễn qua Thùng rác. Trường không có trên biểu mẫu hoặc người dùng không có quyền sửa → giữ nguyên giá trị cũ.
3. **Chuỗi tiếng Việt giữ nguyên văn**: nhãn, 55 danh sách tuỳ chọn, thông báo lỗi, tên thao tác nhật ký, văn bản hướng dẫn trên trang.
4. **Registry là nguồn duy nhất**: sửa schema → sửa `packages/shared/src/registry/overrides.ts` (hoặc trích lại `schema-v8.json`) → `pnpm codegen` → migration mới. **Không sửa tay** khối `// <generated:domain>` trong `schema.prisma`, `prisma/sql/checks.sql`, `prisma/sql/triggers.sql`, `registry/generated/*`.
5. **Hàm shared thuần** (không Node/DOM/DB), port nguyên văn từ v8, có golden test so với mã v8 chạy thật trong `node:vm`. Golden **thất bại** nếu thiếu mã v8. **Không di chuyển/xóa** `docs/ACT-Group-Quan-tri-goi-thau-v8`.
6. **Quyền luôn kiểm ở API** bằng `can()` (`packages/shared/src/access.ts`); giao diện dùng cùng hàm. **Mọi route phải khai báo trong `ROUTE_RULES`** (`apps/api/src/common/route-rules.ts`) — thiếu là guard trả 500 và test `permissions.test.ts` đỏ.
7. **Mọi thao tác ghi** đi qua `WriteService.run` (`apps/api/src/common/write.ts`): transaction READ COMMITTED + `advisoryLock('project:<id>')` TRƯỚC mọi lần đọc + kiểm `version` (409) + bất biến toàn gói (`validateProjectItems`) + nhật ký + `recordPatch` + `data_version + 1` + digest.
8. Hàm shared **chỉ nhận dữ liệu đã qua `row-mapper.ts`** (không truyền `Decimal`/`Date` của Prisma).
9. Constructor NestJS: `@Inject(Lớp)` cho **mọi** tham số (tsx không phát decorator metadata → thiếu là `undefined` lúc chạy).
10. **Không sửa migration đã áp dụng** ở môi trường dùng chung; migration phải chạy được trên dữ liệu có sẵn; thay đổi phá vỡ dùng expand/contract.
11. **Không chạy test API/Playwright vào CSDL không phải máy cục bộ** (test xóa toàn bộ dữ liệu). Chốt chặn `apps/api/test/db-guard.ts`: chỉ `localhost` và tên CSDL chứa `test`. Không commit bí mật, chứng chỉ, dữ liệu thật, `infra/.env`.
12. Giao diện Ant Design 6 qua `apps/web/src/ui.tsx` (quyết định T14); **cấm** `window.alert/confirm/prompt`; CSS bổ sung chỉ ở `styles/app.css` (tiền tố `ui-`); không dùng API antd lỗi thời (cảnh báo làm Playwright đỏ); kiểm 1440 và 390px.
13. Tệp chỉ qua `StorageService`; xem trước chỉ loại an toàn với CSP sandbox; xuất Excel **chặn công thức** (`safeCell`).
14. Biến môi trường mới: cập nhật đồng thời `infra/.env.example`, khối env của `infra/docker-compose.prod.yml`, `docs/VAN_HANH.md` và env Playwright.
15. Cập nhật tài liệu cùng mã; báo cáo trung thực phần chưa làm/chưa kiểm/bị bỏ qua. Test "xanh" có thể do bị bỏ qua — luôn đọc số `skipped` (phải = 0).
16. Commit `<phạm vi>: <mô tả tiếng Việt có dấu>` (vd. `api: thêm bộ máy sổ dùng chung`), `git add` từng tệp; chỉ commit/push khi được yêu cầu; production chỉ cập nhật qua nhánh `release`.

## Lệnh

`pnpm` có thể không có trong PATH — dùng `corepack pnpm …` hoặc gọi thẳng `node_modules/.bin`:

| Việc | Lệnh |
|---|---|
| Cài phụ thuộc | `corepack pnpm install` |
| Trích lại schema từ v8 / kiểm tra snapshot | `node tools/schema-extract/extract.mjs` / `node tools/schema-extract/extract.mjs --check` |
| Sinh mã từ registry (idempotent) | `corepack pnpm codegen` |
| Typecheck shared / API | `cd packages/shared && node_modules/.bin/tsc --noEmit -p .` · `cd apps/api && node_modules/.bin/tsc --noEmit -p .` |
| Test shared + golden (2.000 tập mặc định, ≈ 2 phút) | `cd packages/shared && node_modules/.bin/vitest run` (rút gọn: `GOLDEN_SETS=50`) |
| Prisma | `cd apps/api && node_modules/.bin/prisma generate` · `… prisma migrate deploy` |
| Test API (cần CSDL test) | `cd apps/api && DATABASE_URL=postgresql://goithau:goithau-dev@localhost:5433/goithau_test node_modules/.bin/vitest run` |
| Kiểm thử mô hình (quy mô) | `MODEL_SEEDS=4 MODEL_OPS=80` (CI rút gọn), tăng khi chạy hằng đêm |
| Chạy API dev | `cd apps/api && DATABASE_URL=… node_modules/.bin/tsx src/main.ts` (không watch → sửa API cần khởi động lại) |
| Chạy web dev | `cd apps/web && node_modules/.bin/vite` (proxy `/api` → `http://localhost:3000`) |

## Môi trường dev thường dùng

- PostgreSQL 16 trong Docker (`infra/docker-compose.yml`, project `act-goithau`) tại **`localhost:5433`** (cổng riêng để chạy song song ACTES ở 5432): CSDL dev `goithau`, CSDL test `goithau_test`.
- API `:3000` (`tsx src/main.ts`), Vite `:5173` (HMR), MinIO chỉ bật khi cần (`--profile files`); dev mặc định lưu tệp ở `apps/api/storage/files`.
- `APP_TODAY` cố định "hôm nay" cho test/đào tạo (test API đặt `2026-12-01` trong `vitest.config.ts`).

## Mã gốc v8 và tài liệu

- Oracle: `docs/ACT-Group-Quan-tri-goi-thau-v8/dist/*.js` — 8 tệp sửa đè nhau theo thứ tự `index.html`; **luôn dùng cấu hình hiệu lực** (`registry/schema-v8.json`), không đọc rời từng tệp. Tìm theo tên hàm, không theo số dòng.
- `docs/TRIEN_KHAI.md` (trạng thái + nhật ký quyết định), `docs/RA_SOAT_TUONG_DUONG.md`, `docs/VAN_HANH.md`, `docs/HUONG_DAN_PHAN_QUYEN.md`, `docs/HUONG_DAN_SU_DUNG.md`.
