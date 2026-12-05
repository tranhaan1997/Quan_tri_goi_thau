# Quy tắc phát triển — ACT Group · Quản trị gói thầu

> Mở rộng Phụ lục D của `docs/PLAN_CHUYEN_DOI.md`. Áp dụng cho mọi người tiếp quản và trợ lý AI.
> Khi yêu cầu mâu thuẫn với một quy tắc dưới đây: **nêu mâu thuẫn và hỏi lại**, không tự chọn.

## 1. Tương đương v8 trước, cải tiến sau
- Bản gốc v8 nằm ở `docs/ACT-Group-Quan-tri-goi-thau-v8` (commit `fc6ff4e4`). Đây là **oracle** cho golden test — không di chuyển, không xóa, không sửa.
- 8 tệp v8 sửa đè cấu hình của nhau theo thứ tự nạp trong `index.html` (`data.js → bid-timeline.js → workflow-data.js → workflow.js → catalog-import.js → raci.js → diagrams.js → app.js`). **Chỉ dùng cấu hình hiệu lực** (`packages/shared/src/registry/schema-v8.json`, trích bằng `tools/schema-extract` chạy v8 trong `node:vm`).
- Mọi khác biệt hành vi/số liệu/nhãn so với v8 phải được khách hàng duyệt và ghi vào nhật ký quyết định `docs/TRIEN_KHAI.md` (§13 của kế hoạch). Khác biệt kỹ thuật không đổi hành vi người dùng (vd. kiểu cột) ghi vào mục "Quyết định kỹ thuật" của cùng tài liệu.
- *Lý do*: người dùng đã quen v8; mọi lệch nhỏ về số liệu (tiến độ, P&L, quá hạn) làm mất niềm tin vào hệ thống mới.

## 2. Không bỏ chức năng, không mất dữ liệu
- Chỉ bỏ chức năng phục vụ lưu trữ trình duyệt (§13 #1, #2).
- Gói thầu chỉ **xóa mềm**; xóa vĩnh viễn duy nhất qua Thùng rác (quản trị).
- Khi sửa: trường không có trên biểu mẫu nhưng đã có giá trị được giữ nguyên (danh sách `KEEP_KEYS` của `recordEditor`); trường người dùng **không có quyền sửa** (nhóm trường giá trị của gói khi thiếu `finance` Sửa) được giữ nguyên ở máy chủ (`prepareProject({keepFinance})`).
- *Lý do*: v8 `projectEditor` dựng lại cả bản ghi từ biểu mẫu — port thẳng sẽ xóa dữ liệu của trường bị ẩn.

## 3. Chuỗi tiếng Việt giữ nguyên văn
- Nhãn trường, 55 danh sách tuỳ chọn, thông báo lỗi, tên thao tác nhật ký ("Thêm <nhãn sổ>", "Cập nhật <nhãn sổ>", "Chuyển giai đoạn"…), văn bản hướng dẫn trên trang: **không dịch, không sửa dấu, không đổi hoa/thường**.
- Nhãn và danh sách lấy từ registry — không gõ lại ở giao diện.
- Thông điệp mới (không có ở v8) phải ghi nhận trong `docs/TRIEN_KHAI.md` (vd. T5).

## 4. Registry là nguồn duy nhất — quy trình sửa schema (PLAN §4.3, §5.6)
1. Sửa `packages/shared/src/registry/overrides.ts` (tên bảng/model, phân hệ, trường cũ không tạo cột, `LOOKUP_FIELDS`, CHECK liên trường, chỉ mục duy nhất, quan hệ cha–con). Chỉ trích lại `schema-v8.json` khi mã v8 thay đổi (`node tools/schema-extract/extract.mjs`).
2. `corepack pnpm codegen` → sinh lại: khối `// <generated:domain>` + quan hệ ngược của `User` trong `apps/api/prisma/schema.prisma` (tự `prisma format`), `apps/api/prisma/sql/checks.sql`, `apps/api/prisma/sql/triggers.sql`, `packages/shared/src/registry/generated/{types,zod,mappers,options}.ts`. **Không sửa tay** các phần sinh.
3. `cd apps/api && node_modules/.bin/prisma migrate dev --create-only --name <tên>` trên CSDL dev → bổ sung SQL tay (CHECK/trigger/chỉ mục) phần thay đổi vào **cùng** migration → xem lại toàn bộ SQL.
4. **Lưu ý quan trọng**: Prisma không biểu diễn được các chỉ mục viết tay sau, nên mỗi lần `migrate dev` sẽ **đề xuất xóa** chúng — **xóa các dòng `DROP INDEX` đó** khỏi migration mới:
   `users_email_lower_key`, `user_project_roles_unique` (NULLS NOT DISTINCT), `audit_logs_search_trgm` (GIN trigram), `bid_packages_code_norm_active_key` (partial).
   CHECK và trigger Prisma không quản lý nên không bị đề xuất xóa. `migrate dev` có thể dừng chờ nhập khi phát hiện lệch — dùng `--create-only` rồi `migrate deploy`.
   Môi trường không tương tác (agent, script): `migrate dev --create-only` từ chối chạy khi có cảnh báo (vd. thêm ràng buộc duy nhất) → trên CSDL dev
   đã khớp lịch sử (`prisma migrate status`), sinh SQL bằng `prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --script`
   vào `prisma/migrations/<yyyymmddhhmmss>_<tên>/migration.sql`, rồi làm như trên (bỏ `DROP INDEX` chỉ mục viết tay, thêm SQL tay) và `migrate deploy` (T23).
5. CI: `corepack pnpm codegen && git diff --exit-code` (sinh lại phải không đổi); `node tools/schema-extract/extract.mjs --check`.
- **Không sửa migration đã áp dụng** ở môi trường dùng chung (kể cả chú thích — đổi checksum). Migration phải chạy được trên dữ liệu có sẵn; thay đổi phá vỡ dùng **expand/contract** (thêm cột → chuyển dữ liệu → đổi code → bỏ cột ở bản sau) vì `api` chạy `prisma migrate deploy` lúc khởi động với 2 bản.

## 5. Hàm shared thuần + golden test
- `packages/shared/src` chỉ chứa hàm thuần: không Node API (trừ `golden/`), không DOM, không CSDL. Dùng chung API và web.
- Port **nguyên văn** (giữ tên hàm v8, thứ tự phép tính số thực, dung sai `1e-8` và `0,01`, `Math.round`, so sánh ngày bằng chuỗi `YYYY-MM-DD`).
- Các hàm toàn cục của v8 (`activeItems`, `lookup`, `projectRows`, `today`, `view`) thay bằng tham số: `Dataset` (`dataset.ts`) và bộ lọc truyền vào.
- Lỗi nghiệp vụ ném `BizError` (`fail()`) với thông điệp v8 → API trả 400.
- Golden (`packages/shared/src/golden`):
  - `v8-loader.mjs` nạp 8 tệp v8 vào một context `vm`, đồng hồ cố định, `crypto.randomUUID` tất định/có hàng đợi ID; **thiếu mã v8 → test thất bại**, không bỏ qua.
  - `oracle.ts` dựng lại trình tự submit của `recordEditor`/`projectEditor`/`advance`/`removeEntry`/khung mẫu/nhập danh mục rồi `parseBackup` toàn tập như `save()`.
  - `engine.ts` = cùng thao tác bằng hàm shared; `generator.ts` = bộ sinh thao tác có seed (LCG), chạm biên.
  - `ops.golden.test.ts`: `GOLDEN_SETS` (mặc định 2.000) × `GOLDEN_OPS` (60) — so thành công/thất bại, nguyên văn lỗi, toàn bộ tập dữ liệu, rồi mọi công thức ở 4 "hôm nay".
  - `units.golden.test.ts`: lưới biên (định dạng, ngày, `validatedFields` mọi trường, 21 bước đấu thầu × 10 cột × mốc × điều chỉnh, CSV, sơ đồ, `tests/raci.cjs`).
- Sửa một hàm shared → chạy lại golden đầy đủ. Lỗi golden phát hiện được thu gọn thành test hồi quy cố định.

## 6. Quyền
- Quyền **luôn kiểm ở API** bằng `can()` (`packages/shared/src/access.ts`); giao diện chỉ ẩn/hiện bằng **cùng hàm** trên bảng quyền trả trong bootstrap.
- **Mọi route khai báo trong `ROUTE_RULES`** (`apps/api/src/common/route-rules.ts`): `public` / `auth` / `admin` / `createProject` / `service` (dịch vụ tự kiểm bằng `can()`, vd. tệp đính kèm) / `module` (+ `fromType` cho route sổ). `PermissionGuard` trả 500 nếu route chưa khai báo; test `permissions.test.ts` kiểm mọi route của app có trong bảng và sinh ma trận 5 vai trò mẫu × route × gói được gán/không gán.
- Gói không được Xem → **404** (không lộ sự tồn tại); có Xem nhưng thiếu thao tác → 403.
- Mọi thay đổi quyền có test. Thay đổi vai trò/gán vai trò tăng `users.perm_version` (giao diện tự tải lại quyền qua header `x-perm-version`).

## 7. Luồng ghi chuẩn (PLAN §7.4) — `WriteService.run`
1. Guard: phiên + CSRF (`x-goithau-csrf: 1`) → `ROUTE_RULES`.
2. zod sinh từ registry (`FIELD_SHAPES`) chỉ kiểm **hình dạng** (khóa hợp lệ, kiểu nguyên thủy, độ dài tối đa); khóa meta (`id`, `type`, `project`, `version`, `updatedAt`…) bị bỏ qua.
3. Transaction **READ COMMITTED** → `advisoryLock('project:<id>')` **trước mọi lần đọc** (dưới REPEATABLE READ ảnh chụp có trước khi chờ khóa nên sẽ đọc dữ liệu cũ) → nạp toàn gói dạng v8 → kiểm `version` (409 "Dữ liệu vừa được người khác cập nhật. Mở lại biểu mẫu để thao tác trên dữ liệu mới.").
4. Kiểm tra và tác dụng phụ **đúng thứ tự v8** bằng hàm shared (`prepareRecord` / `prepareProject` / `advanceProject` / `assertDeletable` / `stageCatalog`…).
5. Bất biến toàn gói `validateProjectItems` (= `parseBackup` trên phạm vi gói); mã gói duy nhất kiểm dưới khóa `project-codes`.
6. Ghi (`version + 1`, bản ghi vừa ghi có `updated_at` mới nhất → thứ tự như v8), `bid_packages.data_version + 1`, nhật ký (SAVEPOINT — lỗi nhật ký không hủy nghiệp vụ), digest.
7. Trả `recordPatch` `{rows:{[type]:{upsert, removeIds}}, projects?, digests, dataVersions}`; tạo mới nhận `requestId` (idempotency).
- Hàm shared **chỉ nhận dữ liệu đã qua `row-mapper.ts`** (Decimal → number, `@db.Date` → `'YYYY-MM-DD'`, NULL → không có khóa, khối lượng `numeric` → number đúng từng bit).
- Lô bản ghi có tham chiếu nội bộ (khung mẫu, nhập hạng mục có mã cha ở dòng sau) được `DomainService.insertRows` sắp cha trước con.

## 8. NestJS
- `@Inject(Lớp)` cho **mọi** tham số constructor (tsx/esbuild không phát decorator metadata → thiếu là `undefined` lúc chạy).
- Không truy cập Prisma bằng `where` lấy từ client; dùng `delegateOf(db, type)` với bộ lọc `{projectId, id}`.

## 9. Ngày giờ
- Ngày thuần lưu `date`, trao đổi chuỗi `YYYY-MM-DD`, so sánh như v8; thời điểm lưu `timestamptz`.
- "Hôm nay" = `serverToday()` theo `Asia/Ho_Chi_Minh`; `APP_TODAY` chỉ dùng cho test/staging/đào tạo. **Không** dùng quy tắc 08:00/17:30 của ACTES.

## 10. Kiểm thử và an toàn dữ liệu
- **Không chạy test API/Playwright vào CSDL không phải máy cục bộ**: `apps/api/test/db-guard.ts` chỉ cho `localhost` và tên CSDL chứa `test` (CSDL test ở máy khác: `ALLOW_REMOTE_TEST_DB=1`). Không gỡ chốt chặn.
- Test "xanh" có thể do bị bỏ qua — luôn đọc số `skipped` (phải = 0).
- Không commit bí mật, chứng chỉ, dữ liệu thật, `infra/.env`, `apps/api/storage/`.

## 11. Giao diện
- Ant Design 6, phong cách antd chuẩn (quyết định T14 trong `docs/TRIEN_KHAI.md`): trang dựng bằng thành phần của `apps/web/src/ui.tsx` (`PageHead`, `Panel`, `Kpi`, `DataTable`, `Modal`, `FormGrid`/`FormField`, `FilterSelect`…); theme ở `src/theme.ts`; chỉ import thẳng `antd` khi `ui.tsx` chưa có thành phần phù hợp. CSS bổ sung chỉ ở `styles/app.css`, lớp có tiền tố `ui-`. Gọi API qua `lib/api.ts` + `act()` của store.
- **Không dùng API antd lỗi thời** (vd. `Alert message` → `title`, `Modal destroyOnClose` → `destroyOnHidden`, `Card bordered` → `variant`, `Select filterOption` → `showSearch.filterOption`, `List` đã bỏ): antd in cảnh báo bằng `console.error` → Playwright đỏ. Thông báo ngắn qua `store.toast(text, kind)` (message của `App.useApp`, không dùng hàm tĩnh `message.*`).
- Nhãn cột, văn bản ô, nhãn trường và thông điệp giữ nguyên văn v8: `apps/web/src/parity.test.tsx` so từng ô `RegisterTable` với `registerTable` của v8.
- **Cấm** `window.alert/confirm/prompt` (dùng `ConfirmDialog`/`promptForm`). React tự thoát ký tự; sơ đồ không dùng `dangerouslySetInnerHTML`.
- Kiểm 1440 và 390px trước khi bàn giao.

## 12. Tệp và xuất dữ liệu
- Tệp chỉ qua `StorageService` (MinIO khi có `S3_ENDPOINT`, ổ đĩa khi dev). Tải về luôn `attachment` + CSP sandbox; xem trước chỉ ảnh/PDF/văn bản ≤ 10 MB; SVG/HTML không xem trước; kiểm magic bytes theo đuôi tệp.
- Xuất Excel **chặn công thức** (`safeCell`: giá trị bắt đầu bằng `= + - @` thêm `'`); số là số thật, ngày là ngày.

## 13. Biến môi trường
Biến mới: cập nhật đồng thời `infra/.env.example` (có chú thích tiếng Việt), khối env của `infra/docker-compose.prod.yml`, `docs/VAN_HANH.md`, env Playwright.

## 14. Tài liệu và báo cáo
- Cập nhật tài liệu cùng mã (`TRIEN_KHAI.md`, `RA_SOAT_TUONG_DUONG.md`, hướng dẫn).
- Báo cáo trung thực phần chưa làm, chưa kiểm thử, bị bỏ qua.

## 15. Git và phát hành
- Commit `<phạm vi>: <mô tả tiếng Việt có dấu>`; `git add` từng tệp; chỉ commit/push khi được yêu cầu.
- Staging triển khai theo `main`; **production chỉ cập nhật qua nhánh `release`** khi staging đã kiểm và Playwright xanh; quay lui bằng `git revert` trên `release`.
