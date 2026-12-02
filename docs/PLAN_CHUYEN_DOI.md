# KẾ HOẠCH CHUYỂN ĐỔI HỆ THỐNG "ACT GROUP · QUẢN TRỊ GÓI THẦU"
## Từ SPA JavaScript tĩnh (ChatGPT Sites, lưu trên trình duyệt) sang nền tảng NestJS + React + PostgreSQL (máy chủ nội bộ, Docker)

> **Phạm vi**: kế hoạch chi tiết để triển khai, **chưa viết code**. Người thực hiện (lập trình viên hoặc AI hỗ trợ lập trình) làm đúng thứ tự §11; mọi khác biệt so với bản v8 phải đi qua bảng quyết định §13.
>
> **Nguồn phân tích**: `docs/ACT-Group-Quan-tri-goi-thau-v8` — bản v8 đang chạy trên ChatGPT Sites (commit `fc6ff4e4`): 8 tệp JavaScript (2.209 dòng), `style.css`, `index.html`, `tests/raci.cjs`, `HUONG-DAN.txt`. Schema hiệu lực trích bằng `node:vm`: **31 loại bản ghi, 346 trường, 62 trường chọn (55 danh sách tuỳ chọn), 37 trường tham chiếu**.
>
> **Kiến trúc tham chiếu**: `C:\Quanlycongviec_ACTES` (Quản lý công việc ACTES — đã chuyển đổi từ Google Apps Script, cùng người thực hiện): `apps/api`, `apps/web`, `packages/shared`, `infra`, `docs/PLAN_CHUYEN_DOI.md`, `docs/QUY_TAC_PHAT_TRIEN.md`.
>
> **Vị trí**: `C:\Quan_tri_goi_thau\docs\PLAN_CHUYEN_DOI.md` · **Lập ngày**: 01/12/2026 · **Trạng thái**: hướng chuyển đổi đã duyệt; các mục "cần quyết định" ở §13 chờ khách hàng (chủ sở hữu phần mềm) chốt trước GĐ 3.

---

## Mục lục
- [0. Bối cảnh và mục tiêu](#0-bối-cảnh-và-mục-tiêu)
- [1. Hiện trạng (kết quả phân tích mã nguồn v8)](#1-hiện-trạng-kết-quả-phân-tích-mã-nguồn-v8)
- [2. Nguyên tắc chuyển đổi (bắt buộc)](#2-nguyên-tắc-chuyển-đổi-bắt-buộc)
- [3. Công nghệ](#3-công-nghệ)
- [4. Kiến trúc tổng thể](#4-kiến-trúc-tổng-thể)
- [5. Thiết kế cơ sở dữ liệu](#5-thiết-kế-cơ-sở-dữ-liệu)
- [6. Phân quyền theo ma trận](#6-phân-quyền-theo-ma-trận)
- [7. Backend (NestJS)](#7-backend-nestjs)
- [8. Frontend (React)](#8-frontend-react)
- [9. Dữ liệu ban đầu và bộ dữ liệu kiểm thử](#9-dữ-liệu-ban-đầu-và-bộ-dữ-liệu-kiểm-thử)
- [10. Kiểm thử và nghiệm thu](#10-kiểm-thử-và-nghiệm-thu)
- [11. Lộ trình triển khai](#11-lộ-trình-triển-khai)
- [12. Hạ tầng, triển khai và vận hành](#12-hạ-tầng-triển-khai-và-vận-hành)
- [13. Quyết định cần khách hàng duyệt và rủi ro](#13-quyết-định-cần-khách-hàng-duyệt-và-rủi-ro)
- [14. Xác minh kế hoạch](#14-xác-minh-kế-hoạch)
- Phụ lục A — Checklist chức năng (UAT) · B — Ánh xạ hàm v8 · C — API · D — Quy tắc phát triển rút gọn · E — Từ điển dữ liệu · F — Danh sách tuỳ chọn · G — Hằng số nghiệp vụ

**Thuật ngữ**: *gói* = gói thầu (bản ghi `project` của v8); *sổ* = một loại bản ghi nghiệp vụ (`registers[type]`); *phân hệ* = nhóm sổ dùng để phân quyền; *CĐT* = chủ đầu tư của công trình (dữ liệu nghiệp vụ); *khách hàng* = chủ sở hữu phần mềm, người duyệt các quyết định §13; *KQLCNT* = kết quả lựa chọn nhà thầu; *parity / tương đương* = hành vi giống hệt v8; *golden test* = kiểm thử so hàm mới với hàm v8 chạy thật.

---

## 0. Bối cảnh và mục tiêu

### 0.1 Vì sao chuyển đổi
Bản v8 do người dùng tự xây trên ChatGPT Sites. Chính ứng dụng ghi nhận giới hạn trong hộp "Dữ liệu & chia sẻ" (`app.js › storageHelp`):
1. **Dữ liệu cục bộ**: lưu trong `localStorage` từng trình duyệt (khóa `act-construction-store-v1`, bản dự phòng `-recovery`, bản lỗi `-unreadable`). Hai thiết bị/hai người không thấy cùng dữ liệu; chuyển máy bằng tệp JSON; "Nhập bản sao" chỉ bổ sung gói chưa có, không hợp nhất thay đổi.
2. **Không có người dùng**: không đăng nhập, không phân quyền nghiệp vụ; ai mở được Site là sửa được mọi gói.
3. **Không truy vết**: nhật ký chỉ giữ 1.000 dòng gần nhất, không ghi người sửa.
4. **Không làm việc nhóm**: chỉ phát hiện xung đột giữa các thẻ trong cùng một trình duyệt.
5. **Giới hạn**: tối đa 15.000 bản ghi, tệp sao lưu ≤ 8 MB, hồ sơ chỉ là đường link (không lưu tệp), không xuất báo cáo.
6. **Phụ thuộc nền tảng**: không kiểm soát sao lưu, bảo mật, tên miền, thời gian hoạt động.

### 0.2 Mục tiêu
1. Kiến trúc chuẩn doanh nghiệp **giống ACTES** để một đội vận hành được cả hai: NestJS + Prisma + PostgreSQL; React + Vite + TypeScript + Ant Design; Docker trên máy chủ nội bộ.
2. **Giữ 100% nghiệp vụ v8**: 31 loại bản ghi, mọi công thức, kiểm tra, nhãn, danh sách chọn, thông báo lỗi tiếng Việt.
3. **Nền tảng doanh nghiệp**: CSDL dùng chung, đăng nhập, ma trận phân quyền theo phân hệ × gói, nhật ký người sửa, chống ghi đè khi nhiều người cùng sửa, sao lưu máy chủ.
4. **Nâng cấp đợt 1**: tệp đính kèm, xuất Excel, xuất PDF.
5. Dùng tốt trên máy tính và điện thoại (v8 hỗ trợ màn hình từ 320px, có chỉnh toạ độ sơ đồ trên điện thoại).

### 0.3 Quyết định đã chốt (01/12/2026)

| Hạng mục | Quyết định |
|---|---|
| Hình thức | Phần mềm độc lập, monorepo mới tại `C:\Quan_tri_goi_thau`, dựng từ khung kỹ thuật ACTES; **không** dùng chung CSDL/tài khoản với ACTES |
| Stack | Node.js 22, NestJS 11 (Express), Prisma 6, PostgreSQL 16, zod 4; React 18, Vite 6, TypeScript 5, Ant Design 6, zustand — như ACTES |
| Dữ liệu cũ | Chưa có dữ liệu thật trên v8 → **không làm công cụ di trú**; chỉ seed dữ liệu đào tạo cho thử nghiệm (có phương án dự phòng §9.4) |
| Đăng nhập | Tài khoản nội bộ email + mật khẩu (argon2id), phiên cookie httpOnly lưu trong CSDL, CSRF header — như ACTES |
| Phân quyền | **Ma trận cấu hình được**: Xem / Sửa / Xóa theo từng phân hệ × từng gói thầu, quản trị cấu hình trên giao diện |
| Nâng cấp đợt 1 | Tệp đính kèm (MinIO) + Xuất Excel / PDF |
| Đợt 2 | Email nhắc hạn / quá hạn / công nợ (dựng sẵn khung worker + outbox, chưa bật) |
| Hạ tầng | Docker Compose + Nginx (TLS/HTTP tự chọn) + Portainer GitOps như ACTES; tên stack, cổng, volume, CSDL, bucket riêng |

### 0.4 Ngoài phạm vi đợt 1
- Email/thông báo nhắc hạn (đợt 2).
- Công cụ di trú dữ liệu từ trình duyệt (không có dữ liệu thật; dự phòng §9.4).
- Đăng nhập một lần (SSO), ứng dụng di động gốc, tích hợp kế toán/ERP.
- Thay đổi công thức nghiệp vụ — chỉ sau khi chạy ổn định và qua §13.

---

## 1. Hiện trạng (kết quả phân tích mã nguồn v8)

### 1.1 Tệp mã nguồn và thứ tự nạp
`index.html` nạp theo thứ tự (thứ tự này quyết định cấu hình hiệu lực): `data.js → bid-timeline.js → workflow-data.js → workflow.js → catalog-import.js → raci.js → diagrams.js → app.js`.

| Tệp | Dòng | Nội dung chính |
|---|---|---|
| `dist/data.js` | 92 | `stages` (7), `gateTemplates` (6 giai đoạn), `lifecycle`, `issueStates`, menu `groups`, hàm dựng trường (`f`, `title`, `person`, `due`, `state`, `choice`, `desc`, `link`, `amount`), 11 sổ gốc `registers`, `projectFields` gốc, `setGates`, dữ liệu minh họa `seed()` |
| `dist/bid-timeline.js` | 339 | `bidTimeline`: 21 bước pháp lý đấu thầu × 10 cột số ngày |
| `dist/workflow-data.js` | 105 | **Sửa đè cấu hình**: thay `projectFields` (28 trường), 11 đơn vị ACT, 34 tỉnh, trường giá gồm VAT, 9 trường hồ sơ thầu, thêm tuỳ chọn/nhãn/cột cho docs, resources, tasks, coord, close; thêm 14 sổ (partners, departments, people, resourceLog, norms, conditions, phases, reports, materials, equipment, protective, vendors, workitems, terms); chèn menu |
| `dist/workflow.js` | 501 | `editRequired`, `featureLabels`, `shortRow`, `refsFor`, `wfFields`, `formDefaults`, `stepOverrides`, `bidDayColumn`, `approval`, `bidRecord`, `legalStatus`, `resourceData`, `phaseStats`, `taskStats`, `executionStatus`, `weightShare`, `checks`, `linkedTitle`, các module trang (docs, resources, tasks, organization, catalogs, coord), `orgTree`, `projectFacts`, `extendedCell`, `relatedEditor`, `validateLinks`, `assertDeletable`, `formNote`, `bindBidEditor`, `splitLegacyDepartments`, `seedDepartments` |
| `dist/catalog-import.js` | 190 | Nhập CSV/XLSX danh mục (tự giải nén ZIP + đọc XML), tải mẫu CSV, `stageCatalog` |
| `dist/raci.js` | 62 | 3 sổ RACI, `raciRules`, `raciModule`, bổ sung khung 12 nhóm |
| `dist/diagrams.js` | 114 | 2 sổ sơ đồ, `diagramRules`, `validateDiagramLinks`, `diagramSvg`, `diagramTemplate`, `diagramFromExisting`, kéo thả, zoom, xuất SVG |
| `dist/app.js` | 806 | Khung UI (render chuỗi HTML), `overdue`, `progress`, `financial`, dashboard, danh mục gói, trang gói theo tab, P&L, nhật ký, `validatedFields`, `recordRules`, `parseBackup`, đọc/ghi localStorage, `projectEditor`, `recordEditor`, `advance`, `removeEntry`, sao lưu/gộp bản sao |
| `dist/style.css` | 16 | Token màu, bố cục shell, responsive (1080/860/700/615/450/410px) |
| `tests/raci.cjs` | 63 | Chạy 8 tệp trong `node:vm`, kiểm RACI, tách bộ phận cũ, sơ đồ, zoom — **mẫu cho golden test** |

### 1.2 Mô hình lưu trữ và "cấu hình hiệu lực"
- **Một mảng phẳng**: `db = {version:1, items:[…], history:[…], showDemo}`. Mỗi bản ghi `{id, type, project, …trường}`; `type='project'` là gói, còn lại gắn gói qua `project`.
- **Siêu dữ liệu sinh giao diện**: `registers[type] = {label, help, icon, add, columns[], fields[]}`, `fields[] = {key, label, type, options?, required?, source?}`. Bảng, biểu mẫu, bộ lọc đều sinh từ đây; `workflowPages` ghi đè trang của 7 phân hệ (docs, organization, resources, tasks, coord, catalogs, raci).
- **Sửa đè nhiều lớp**: `workflow-data.js` thay toàn bộ `projectFields`, thêm tuỳ chọn ("Hồ sơ thầu", "Chưa ký - dự kiến", "Đã ký"…), đổi nhãn, đổi cột, thêm sổ, chèn menu; `raci.js`, `diagrams.js` thêm 5 sổ và menu. → **Chỉ port cấu hình hiệu lực** (trạng thái sau khi nạp đủ 8 tệp), trích bằng `vm` (§4.3); không đọc rời từng tệp.
- **Lưu**: mỗi lần lưu, `save()` chạy `parseBackup()` kiểm tra **toàn bộ** tập dữ liệu rồi ghi `localStorage` + bản dự phòng; `change()` thêm 1 dòng nhật ký `{at, project, code, action, detail}` (giữ 1.000 dòng cuối).
- **Dữ liệu minh họa**: `seed(today())` sinh 5 gói XL-2601…2605 (không lưu, hiện khi `showDemo`), chỉ xem. Seed này dùng các trường cũ (kế hoạch %, tỷ trọng của công việc, "đã sẵn sàng" của nguồn lực) mà hệ thống mới không tạo cột → **không tái sử dụng được**, phải viết bộ dữ liệu đào tạo mới (§9.2).

### 1.3 Danh mục 31 loại bản ghi
Chi tiết từng trường, kiểu, bắt buộc, danh sách, tham chiếu, quy tắc: **Phụ lục E** (sinh tự động).

| Phân hệ | Loại (`type`) — nhãn v8 — số trường |
|---|---|
| Gói thầu | `project` — Gói thầu — 28 · `gates` — Điều kiện chuyển giai đoạn — 6 |
| Pháp lý & hồ sơ | `docs` — Pháp lý & hồ sơ — 28 |
| Phân công RACI | `raci` — Phân công nhiệm vụ RACI — 18 · `raciFlow` — Luồng hồ sơ & chứng từ — 16 · `raciResult` — Vai trò pháp lý & ghi nhận kết quả — 23 |
| Sơ đồ tổ chức | `partners` — Các bên tham gia — 8 · `departments` — Bộ phận và tổ đội — 4 · `people` — Danh sách nhân sự dự án — 8 · `diagramNode` — Các khối trên sơ đồ — 14 · `diagramEdge` — Các đường nối trên sơ đồ — 13 |
| Nguồn lực | `resources` — Nguồn lực — 18 · `resourceLog` — Lộ trình và lần đảm bảo — 5 |
| Tiến độ thi công | `tasks` — Kế hoạch và tiến độ thi công — 22 · `phases` — Kế hoạch và tiến độ từng đợt — 14 · `reports` — Báo cáo ngày — 4 · `norms` — Định mức thi công bình quân ngày (08 tiếng) — 5 · `conditions` — Điều kiện thi công — 4 |
| Phối hợp & vướng mắc | `coord` — Phối hợp & vướng mắc — 10 |
| Danh mục & điều khoản | `materials` — Danh mục vật tư — 10 · `equipment` — Phương tiện và thiết bị thi công — 9 · `protective` — Danh mục bảo hộ lao động — 8 · `vendors` — Nhà thầu phụ và nhà cung cấp — 8 · `workitems` — Hạng mục công việc — 6 · `terms` — Điều khoản chính — 6 |
| Chất lượng & an toàn | `quality` — Chất lượng & an toàn — 9 |
| Hoàn công & quyết toán | `close` — Hoàn công & quyết toán — 9 |
| P&L & công nợ | `changes` — Phát sinh hợp đồng — 8 · `revenue` — Doanh thu ghi nhận — 6 · `cost` — Chi phí — 7 · `invoice` — Hóa đơn & công nợ — 12 |
| Hệ thống | `history` — Nhật ký thay đổi (không phải sổ) |

### 1.4 Công thức và quy tắc nghiệp vụ (đặc tả để port)
Mọi hàm dưới đây port **nguyên văn** vào `packages/shared` (giữ thứ tự phép tính số thực, dung sai `1e-8`, `0,01`, `Math.round`) và có golden test (§10). Ngày là chuỗi `YYYY-MM-DD`, so sánh bằng so sánh chuỗi; "hôm nay" = `today()` theo `Asia/Ho_Chi_Minh`.

#### 1.4.1 Giai đoạn và điều kiện chuyển giai đoạn
- 7 giai đoạn (Phụ lục G.1); điều kiện mẫu từng giai đoạn 0–5 (Phụ lục G.2). `setGates(id, stage)` sinh điều kiện trạng thái "Chưa đạt".
- **Tạo gói**: `stage = 0` + sinh điều kiện GĐ0. **Chuyển giai đoạn** (`advance`): chỉ khi gói không phải minh họa, `stage < 6`, có ít nhất một điều kiện của GĐ hiện tại và mọi điều kiện có `stage ≤` GĐ hiện tại đều `passed` (Đạt hoặc Không áp dụng); kết quả `stage + 1`, sinh điều kiện GĐ mới (GĐ6 không có), nhật ký "Chuyển giai đoạn" chi tiết "<GĐ cũ> → <GĐ mới>"; có hộp xác nhận "<mã> sẽ chuyển sang <GĐ mới>".
- **Điều kiện**: không xóa được; "Không áp dụng" bắt buộc ghi chú; điều kiện thêm tay nhận `stage` = GĐ hiện tại của gói; ở GĐ6 ẩn "Thêm điều kiện" và "Chuyển giai đoạn" (bất biến: `gates.stage ≤ project.stage` và `≤ 5`).
- Tổng quan gói hiển thị điều kiện GĐ hiện tại, mục mở rộng "Điều kiện các giai đoạn trước", dòng "<GĐ> · N điều kiện chưa đạt đến giai đoạn hiện tại."; nút "Chuyển giai đoạn" bị khóa khi chưa đủ.

#### 1.4.2 Quá hạn — `overdue(r)`
1. `docs`: có `expiry < hôm nay` và gói chưa ở GĐ6 → quá hạn.
2. Không có `due` hoặc `due ≥ hôm nay` → không quá hạn.
3. `invoice`: quá hạn khi `status = 'Đã xuất'` và `balance > retained` (kể cả gói đã đóng).
4. Gói ở GĐ6 → không quá hạn.
5. `resources`: còn thiếu (`gap > 0`); `gates`: chưa `passed`; `project`: `stage < 5`; các loại khác: chưa `finished` (Phụ lục G.9).

#### 1.4.3 Tiến độ
- `phaseStats(đợt)`: báo cáo của đợt sắp theo ngày; `cumulative = Σ quantity`; `actual = 100·cumulative/quantity` (0 nếu quantity = 0); khối lượng kế hoạch đến hôm nay `plan` = 0 nếu `start > hôm nay`, = `quantity` nếu `due ≤ hôm nay`, ngược lại `quantity·(elapsed(start, hôm nay)+1)/(elapsed(start, due)+1)` (ngày lịch); `latest` = ngày báo cáo cuối.
- `taskStats(công việc)`: không có đợt → dùng trường cũ (trống ở hệ thống mới → 0%, "Chưa bắt đầu"); có đợt → `quantity = assigned || Σ quantity các đợt`, `plan = 100·Σ plan/quantity`, `actual = 100·Σ cumulative/quantity`, `started` (có lũy kế > 0 hoặc có đợt khác "Chưa bắt đầu"), `complete` (quantity > 0, lũy kế ≥ quantity, mọi đợt "Hoàn thành"), `due` (hạn muộn nhất các đợt), `paused` (có đợt "Tạm dừng" và không đợt nào "Đang thi công"). `taskLabel`: Hoàn tất / Tạm dừng / Đang thực hiện / Chưa bắt đầu.
- `progress(gói)`: với mọi công việc, lấy plan/actual (chặn 100), bình quân gia quyền theo trường `weight` cũ nếu có, nếu không thì bình quân đơn giản; làm tròn `Math.round`; không có công việc → `null` ("—"). *(Xem §13 #7.)*
- `executionStatus(gói)`: mọi công việc hoàn tất → "Đã hoàn thành"; không công việc nào bắt đầu/hoàn tất → "Chưa thực hiện"; hạn gói < hôm nay hoặc có công việc chưa xong đã quá hạn → "Chậm tiến độ"; thực tế + 0,01 < kế hoạch → "Chậm tiến độ"; thực tế − 0,01 > kế hoạch → "Vượt tiến độ"; còn lại "Đúng tiến độ".
- `weightShare(công việc)` = `100·assigned / (hạng mục.quantity || Σ assigned các công việc cùng hạng mục)`; `null` nếu thiếu hạng mục hoặc tổng = 0. Chỉ hiển thị, không dùng trong `progress`.
- Lịch thi công (`timeline` + `taskTimelineRows`): công việc có đợt → mỗi đợt một thanh "Đợt n · <công việc>"; vẽ bản ghi có cả `start` và `due`; thanh nhạt = thời lượng kế hoạch, phần đậm = % thực tế; vạch "Hôm nay".

#### 1.4.4 Nguồn lực — `resourceData(r)`
`ready = r.ready (cũ, = 0) + Σ lộ trình "Đã đảm bảo"`; `pending = Σ "Dự kiến"`; `gap = max(0, needed − ready)`; trạng thái "Đã đảm bảo toàn bộ" khi `ready ≥ needed` và `needed > 0`, "Đã đảm bảo một phần" khi `ready > 0`, còn lại "Chưa đảm bảo". Lọc riêng "Thiếu nguồn lực" (`gap > 0`).

#### 1.4.5 Tài chính — `financial(gói)` (đồng)
- `signedChanges = Σ changes.amount` (trạng thái "Đã duyệt"); `revised` (HĐ điều chỉnh) `= contract + signedChanges`.
- `revenue = Σ revenue.amount` ("Đã ghi nhận"); `cost = Σ cost.amount`; `profit = revenue − cost`; `committed = Σ cost.committed`.
- `forecast = cost + remaining` nếu `remaining` là số (trống → `null`); `forecastProfit = revised − forecast`.
- Hóa đơn "Đã xuất": `gross = amount + vat`; `balance = gross − paid`; `receivable = Σ balance`; `paid`, `retained` cộng dồn; `late = Σ (balance − retained)` của hóa đơn quá hạn.
- Bảng P&L 12 cột: Gói thầu · HĐ điều chỉnh · Doanh thu · Ngân sách chi phí · Chi phí thực tế · Lệch ngân sách dự báo (`forecast − budget`, > 0 tô đỏ) · Cam kết chi · P&L đã ghi nhận (< 0 đỏ) · Biên thực tế (`profit/revenue`, 1 số lẻ, "—" khi doanh thu ≤ 0) · Ước chi cuối kỳ · P&L dự báo (< 0 đỏ) · Biên dự báo (`forecastProfit/revised`).
- Định dạng: `vnd` (vi-VN, tối đa 3 số lẻ), `tvnd` (tỷ đồng, 2 số lẻ, hậu tố " tỷ").

#### 1.4.6 Pháp lý đấu thầu
- Hồ sơ thầu = `docs` có `kind = 'Hồ sơ thầu'`; 9 trường đấu thầu chỉ hiện với nhóm này; "Quy trình chỉ định" chỉ hiện khi hình thức = "Chỉ định"; bắt buộc hình thức lựa chọn, hình thức đấu thầu, bước hiện tại; `bidDate` trống → hôm nay.
- `bidDayColumn`, `stepOverrides`, `approval` — xem Phụ lục G.3. `approval(doc)`: có `approvalDate` → thực tế; bước 18 với mốc ≠ "Bắt đầu bước" → ngày ghi nhận (thực tế nếu có `bidDate`); bước trống / > 18 / không xác định được cột → `null`; còn lại cộng số ngày (điều chỉnh hoặc mặc định) các bước từ `bước + 1` (hoặc chính bước nếu mốc "Bắt đầu bước") đến 18 vào `bidDate || hôm nay`.
- `bidRecord(gói)`: hồ sơ thầu có bước, mới nhất theo `bidDate`, rồi theo bước lớn hơn. `legalStatus(gói)`: "Đã ký Hợp đồng" nếu gói có ngày ký, hoặc có hồ sơ "Đã ký" thuộc nhóm Hồ sơ thầu / Hợp đồng-Phụ lục, hoặc hồ sơ thầu mới nhất ở bước 20 với mốc "Đã hoàn thành bước"; "Đang đấu thầu" nếu bước ≥ 7; còn lại "Chưa đấu thầu".
- Biểu mẫu hiển thị trực tiếp: "Phê duyệt kết quả lựa chọn nhà thầu · dd/mm/yyyy · Thực tế | Dự báo · N ngày lịch".

#### 1.4.7 Kiểm tra dữ liệu (thứ tự và thông điệp giữ nguyên)
1. `validatedFields(data, fields)`: rỗng + bắt buộc → "Vui lòng nhập <nhãn viết thường>."; số rỗng → 0, `moneyOptional` rỗng → `null`, chuỗi rỗng → bỏ khóa. Số: hữu hạn, |n| ≤ 1e15, không âm (trừ `signed`), % ≤ 100, tiền phải nguyên → "<Nhãn> có giá trị không hợp lệ."; chuỗi ≤ 1.000 (textarea ≤ 8.000), ngày phải có thật, URL chỉ http/https, select thuộc danh sách; cắt khoảng trắng. Liên trường: bắt đầu ≤ hạn ("Hạn hoàn thành phải từ ngày bắt đầu trở đi."), hoàn thành ≥ bắt đầu.
2. `recordRules(type, row)`: `raciRules`, `diagramRules`, `stepOverrides` (hồ sơ thầu), điều kiện "Không áp dụng" cần lý do, hóa đơn ("Đã xuất" cần ngày và tổng > 0; đã thu và giữ lại không vượt tổng; chưa xuất thì không ghi thu/giữ lại).
3. `checks(type, row, parent, existing, batch)`: bắt buộc theo `wfFields`/`editRequired`; tham chiếu phải đúng loại và thuộc gói ("Chọn <nhãn> thuộc gói thầu này."); Đội trưởng/Giám sát phải là nhân sự "Đã phân công" đúng vai trò, có họ tên; cây partners/departments/workitems không vòng lặp; hồ sơ: hết hiệu lực ≥ có hiệu lực, hồ sơ thầu đủ 3 trường; nhân sự "Đã phân công" cần họ tên; khối lượng/số lượng/năng suất > 0; mã duy nhất trong gói (công việc + 5 danh mục có mã); ràng buộc tổng khối lượng giữa hạng mục – công việc – đợt – báo cáo; quy tắc hoàn thành đợt; quy tắc ngày báo cáo (chi tiết Phụ lục E).
4. **Bất biến toàn tập** (`parseBackup` + `validateLinks` + `validateDiagramLinks`, chạy mỗi lần lưu): mọi tham chiếu đúng loại và cùng gói; cây không vòng lặp; đường nối chỉ nối khối thông tin (không phải "Phân khu") cùng sơ đồ — **kể cả khi sửa khối** (đổi loại sang Phân khu, đổi sơ đồ khi đang có đường nối); `gates.stage ≤ project.stage`; mã gói duy nhất (bỏ dấu). Hệ thống mới chạy các bất biến này trên phạm vi gói sau mỗi lần ghi (§7.4).
5. **Xóa** (`assertDeletable`): bản ghi đang được tham chiếu → "Bản ghi còn được sử dụng trong gói thầu. Hãy cập nhật hoặc xóa bản ghi liên kết trước."; báo cáo của đợt đã "Hoàn thành" có sản lượng → "Mở lại đợt thi công trước khi xóa báo cáo sản lượng."; điều kiện giai đoạn không xóa; xóa gói kèm toàn bộ bản ghi (hệ thống mới: xóa mềm, §13 #3).
6. **Gói** (`projectEditor`): mã không trùng ("Mã gói thầu đã tồn tại."); mỗi loại giá: trạng thái ≠ "Chưa có thông tin" ⇔ có số tiền; VAT cần giá HĐ gồm VAT và không vượt giá đó; có VAT thì giá HĐ trước VAT = gồm VAT − VAT.

#### 1.4.8 Tác dụng phụ khi lưu (gom vào hàm thuần `prepareWrite`; thứ tự thực hiện xen kẽ với kiểm tra đúng như v8 — xem §7.4)
- `docs`: nhóm ≠ "Hồ sơ thầu" → xóa 9 trường đấu thầu; là hồ sơ thầu → `bidDate ||= hôm nay`.
- `tasks`: `unit ||= hạng mục.unit`; "Mã công việc trước phải khác mã công việc hiện tại."
- `phases`: `number = String(Number(number))`.
- Tiêu đề sinh (`linkedTitle`), **lưu cố định lúc ghi**: đợt "Đợt n · <công việc>", báo cáo "dd/mm/yyyy · <đợt>", lộ trình "<loại> · dd/mm/yyyy · <nguồn lực>", định mức "<hạng mục> · <điều kiện>".
- `gates`: thêm mới nhận `stage` của gói; chặn thêm ở GĐ6.
- `project`: có VAT → `contract = contractGross − contractVat`; giữ `stage`.
- Khi sửa: trường không có trên biểu mẫu nhưng đã có giá trị được giữ nguyên (danh sách giữ của `recordEditor`); hệ thống mới mở rộng nguyên tắc này cho **trường người dùng không có quyền sửa** (§6.4).
- Lưu bản ghi con từ biểu mẫu cha (lộ trình/đợt/báo cáo) → mở lại biểu mẫu cha.

#### 1.4.9 RACI, sơ đồ, nhập danh mục, tìm kiếm
- **RACI**: 12 nhóm nghiệp vụ (Phụ lục G.5); ma trận R/A/C/I; kiểm tra phân bổ theo (mã nhóm, kỳ, chỉ tiêu): tổng > 100 → "Vượt 100% — cần đối soát", có dòng chưa nhập → "Còn tỷ trọng chưa nhập", < 100 → "Chưa phân bổ đủ 100%", = 100 → "Đủ 100% về số học". Các đoạn hướng dẫn nguyên tắc (A duy nhất, R ít nhất một; RACI không phải quyền phần mềm…) giữ nguyên văn.
- **Sơ đồ**: 2 loại; "Thêm mẫu theo ảnh" và "Tạo từ dữ liệu hiện có" chỉ khi sơ đồ chưa có khối (Phụ lục G.7); khối Phân khu nền mờ nét đứt, khối thường có thanh tiêu đề màu; nội dung khối lấy từ liên kết khi để trống, khối bộ phận liệt kê nhân sự; đường thẳng/gấp khúc, 4 điểm nối, mũi tên 1/2 chiều/không, nét liền/đứt, dịch nhãn; kéo ô vuông góc dưới phải để di chuyển (toạ độ làm tròn, giới hạn 0–2400); thu/phóng ×1,25/×0,8 (0,03–3), "Vừa màn hình" (cao tối đa 72% màn hình, 200–850px), "100%"; tải SVG (bỏ ô kéo).
- **Nhập danh mục** (6 loại): CSV UTF-8 (tự nhận dấu phân cách tab/;/,, bỏ BOM và dòng `sep=`) hoặc XLSX (trang tính đầu); ≤ 8 MB, ≤ 2.000 dòng; khớp tiêu đề theo nhãn hoặc khóa (bỏ dấu, bỏ ký tự đặc biệt); thiếu cột bắt buộc → "Thiếu cột: … Tải mẫu để xem tên cột."; select khớp không phân biệt hoa/dấu; bỏ qua dòng trùng mã (điều khoản: trùng tên); hạng mục phân giải "Mã hạng mục cha" (kể cả dòng cùng tệp); lỗi "Dòng N · <thông điệp>"; xem trước "N dòng mới · M dòng trùng được bỏ qua."; mẫu CSV có BOM; nhật ký "Nhập <nhãn danh mục>" chi tiết "N dòng mới".
- **Tìm kiếm, lọc, sắp xếp**: `normalized` (chữ thường 'vi', bỏ dấu NFD, đ→d), tìm "chứa". Sổ: tìm trên tên, nhóm, phụ trách, đối tác, mã, chứng từ, ghi chú, hạng mục, vướng mắc, phương án, mã gói, họ tên người phụ trách; lọc trạng thái (+ "Quá hạn"; nguồn lực + "Thiếu nguồn lực"; trạng thái suy ra cho nguồn lực/công việc), lọc nhóm; sắp quá hạn trước, rồi hạn tăng dần (trống xếp cuối). Danh mục gói: tìm mã, tên, CĐT, phụ trách, đơn vị, đơn vị chủ trì, tỉnh, dự án, MST; lọc giai đoạn.
- **Tổng quan**: cảnh báo = bản ghi (trừ điều kiện) quá hạn, nguồn lực thiếu, phối hợp "Khẩn" chưa xong, chất lượng "Không đạt" chưa xong; chỉ gói chưa đóng (hóa đơn thì mọi gói); sắp quá hạn trước rồi theo hạn; lấy 5. KPI: Gói thầu đang mở · Giá trị hợp đồng (trước VAT, gồm phát sinh đã duyệt) · Vấn đề cần xử lý (N mục quá hạn) · Công nợ phải thu (… quá hạn ngoài giữ lại).
- **Vướng mắc đồng bộ**: bản ghi docs/resources/tasks/phases có `issue`; phân loại Pháp lý và Hồ sơ / Nguồn lực / Thi công; sắp theo phân loại (so sánh 'vi') rồi ngày phát sinh mới nhất.

### 1.5 Phạm vi giao diện
- **Menu 3 nhóm**: Điều hành (Tổng quan, Danh mục gói thầu) · Nghiệp vụ (Pháp lý & hồ sơ, Phân công nhiệm vụ RACI, Sơ đồ tổ chức dự án, Nguồn lực, Kế hoạch và tiến độ thi công, Phối hợp & vướng mắc, Danh mục & điều khoản, Chất lượng & an toàn, Hoàn công & quyết toán, P&L & công nợ) · Hệ thống (Nhật ký thay đổi).
- **Trang gói** 11 tab: Tổng quan gói + 10 phân hệ theo thứ tự menu.
- **Trang phân hệ** khi chưa chọn gói: hiển thị toàn danh mục với ô "Lọc gói thầu"; RACI, Sơ đồ, Danh mục yêu cầu chọn gói.
- **Hộp thoại**: thêm/sửa gói; thêm/sửa bản ghi 30 loại (có sổ con, ghi chú hướng dẫn `formNote`); chọn gói trước khi thêm bản ghi; xác nhận xóa; xác nhận chuyển giai đoạn; nhập danh mục; tạo sơ đồ; "Dữ liệu & chia sẻ" và "Nhập bản sao" (bỏ).
- **Thông điệp toast**: giữ nguyên văn mọi thông điệp nghiệp vụ; riêng thông điệp nhắc tới trình duyệt/bản sao (vd. "Đã lưu dữ liệu trên trình duyệt này.") đổi thành câu không nhắc trình duyệt ("Đã lưu dữ liệu.") — thuộc §13 #1.

### 1.6 Điểm bất thường phát hiện khi đọc mã
Mặc định **giữ nguyên** để tương đương; đưa vào §13 để khách hàng quyết định: tiến độ chung không dùng tỷ trọng (#7); tỷ trọng RACI chỉ nhận số nguyên (#8); báo cáo ngày cho phép ngày tương lai (#9); "Hình thức đấu thầu" bắt buộc nhưng không ảnh hưởng dự báo (#14); tiêu đề sinh không tự cập nhật khi đổi tên nguồn (#19); mỗi lần kéo khối sơ đồ ghi một dòng nhật ký (#10).

---

## 2. Nguyên tắc chuyển đổi (bắt buộc)
1. **Tương đương trước, cải tiến sau.** Mọi khác biệt so với v8 phải ghi vào §13 / nhật ký quyết định `docs/TRIEN_KHAI.md` và được khách hàng duyệt.
2. **Không bỏ chức năng nghiệp vụ.** Chỉ bỏ chức năng phục vụ lưu trữ trình duyệt (§13 #1, #2).
3. **Giữ nguyên chuỗi tiếng Việt**: nhãn, 55 danh sách tuỳ chọn, thông báo lỗi, tên thao tác nhật ký, văn bản hướng dẫn trên trang. Không dịch, không sửa dấu, không đổi hoa/thường.
4. **Siêu dữ liệu là nguồn duy nhất.** Schema hiệu lực v8 → registry trong `packages/shared` → sinh Prisma model, CHECK, zod, kiểu TS, bộ ánh xạ (§4.3). Không viết tay 346 trường ở nhiều nơi.
5. **Công thức port nguyên văn** vào `packages/shared`, dùng chung API và web, có golden test so với mã v8 chạy thật.
6. **Quyền luôn kiểm tra ở API**; giao diện chỉ ẩn/hiện bằng **cùng hàm** `can()` và cùng bảng quyền theo route.
7. **Mọi thao tác ghi**: transaction READ COMMITTED + khóa theo gói + `version` (409) + bất biến toàn gói + nhật ký + `recordPatch` + tăng `data_version`.
8. **Không mất dữ liệu khi sửa**: trường không có trên biểu mẫu hoặc người dùng không có quyền sửa được giữ nguyên giá trị cũ.
9. **Ngày và giờ**: ngày thuần lưu `date`, trao đổi dạng chuỗi `YYYY-MM-DD`, so sánh như v8; thời điểm lưu `timestamptz`; "hôm nay" theo `Asia/Ho_Chi_Minh` lấy từ máy chủ. **Không** dùng quy tắc 08:00/17:30 của ACTES.

---

## 3. Công nghệ

| Lớp | Công nghệ | Lý do / khác ACTES |
|---|---|---|
| Monorepo | pnpm 10 workspace, Node.js 22 LTS, TypeScript 5 strict | Như ACTES; scope gói `@goithau/*` |
| Backend | NestJS 11 (Express), chạy bằng `tsx` (không build), `@Inject()` mọi tham số constructor | Như ACTES (tsx không phát decorator metadata) |
| CSDL | PostgreSQL 16 + Prisma 6; CHECK/trigger/chỉ mục biểu thức bằng SQL tay trong migration | Khóa chính **UUID** (khác ACTES: không có mã cũ cần giữ) |
| Kiểm tra dữ liệu | zod 4 **sinh từ registry** + quy tắc shared | Không viết tay từng schema |
| Phiên & quyền | argon2id; bảng `sessions` (token ngẫu nhiên 32 byte, lưu sha256); cookie `goithau_session` httpOnly, SameSite=Lax, Secure khi HTTPS; CSRF `x-goithau-csrf: 1`; `AccessService` + `can()` thuần | Quyền mới: ma trận vai trò × phân hệ × gói; đếm đăng nhập sai trong CSDL |
| Tệp | `StorageProvider` (MinIO ở production, ổ đĩa ở dev), multer, ≤ 20 MB | Copy từ `extras.module.ts` |
| Excel | exceljs (xuất, mẫu nhập có danh sách chọn, đọc tệp nhập ở trình duyệt) | Thay bộ giải nén ZIP tự viết của v8 |
| PDF | html2canvas + jspdf (như `dashboard-pdf.tsx`) | Báo cáo gói, P&L, sơ đồ |
| Job | `@nestjs/schedule` + `job_locks` + `job_runs`; `worker.ts` 1 bản | Đợt 1: dọn phiên, làm mới digest qua nửa đêm; không cần Redis |
| Frontend | React 18, Vite 6, antd 6 qua `ui.tsx`, zustand (`load/act/recordPatch`), `lib/api.ts`, react-router 6, dayjs | Như ACTES; không dùng TanStack Query |
| Kiểm thử | vitest, supertest, Playwright, golden `node:vm`, @testing-library/react + jsdom (so khớp giao diện với v8) | Thêm so khớp DOM và kiểm thử dựa trên mô hình |
| Triển khai | Docker Compose, Nginx, Portainer GitOps, GitHub Actions | Staging theo `main`, production theo nhánh `release` (§12.3) |

---

## 4. Kiến trúc tổng thể

### 4.1 Sơ đồ
```
Người dùng (LAN / VPN / tên miền nội bộ; máy tính & điện thoại)
        │ HTTPS
┌───────▼───────────────────────────┐
│ web: Nginx (TLS/HTTP tự chọn)      │  "/" → SPA React (tệp tĩnh)    "/api" → api
└───────┬───────────────────────────┘
┌───────▼─────────┐     ┌────────────────┐
│ api NestJS ×2   │     │ worker ×1      │  dọn phiên, làm mới digest; đợt 2: email
└───┬─────────┬───┘     └───────┬────────┘
┌───▼─────┐ ┌─▼──────┐          │
│Postgres │ │ MinIO  │◄─────────┘        backup: pg_dump hằng ngày + mc mirror tệp
│   16    │ │ (tệp)  │
└─────────┘ └────────┘
```

### 4.2 Cấu trúc monorepo
```
C:\Quan_tri_goi_thau
├─ package.json, pnpm-workspace.yaml, tsconfig.base.json, .editorconfig, .prettierrc, .gitattributes, .gitignore, .dockerignore
├─ AGENTS.md, README.md, CHANGELOG.md, .github/workflows/ci.yml
├─ apps/api
│  ├─ prisma/schema.prisma            (bảng hệ thống viết tay + khối // <generated:domain> do codegen sinh)
│  ├─ prisma/migrations/              (Prisma + SQL tay: CHECK, trigger, chỉ mục biểu thức)
│  ├─ prisma/seed.ts                  (quản trị, 5 vai trò mẫu, system_settings)
│  ├─ src/main.ts, src/worker.ts, src/app.module.ts
│  ├─ src/common/                     errors.ts, core.ts (session, guard, CSRF, audit, advisoryLock), access.ts,
│  │                                  password.ts, prisma.service.ts, row-mapper.ts, route-rules.ts, storage.ts
│  ├─ src/modules/                    auth, admin, bootstrap, projects, registers, reports, files, jobs (*.module.ts)
│  └─ test/                           db-guard, global-setup, helpers, *.test.ts (API, quyền, đồng thời, model-based)
├─ apps/web
│  ├─ src/main.tsx, App.tsx, ui.tsx, theme.ts, store.tsx
│  ├─ src/lib/                        api.ts, feedback.ts, prompt.tsx, export-xlsx.ts, import-xlsx.ts, pdf.ts, useMediaQuery.ts
│  ├─ src/components/                 RegisterTable, RecordDialog, FieldInput, RelatedEditor, Filters, Pill, KpiCard, Panel,
│  │                                  Track, StageChart, AlertList, TimelineGantt, OrgTree, Diagram, CatalogImport,
│  │                                  AttachmentPanel, ExportButton, CommandPalette
│  ├─ src/pages/                      dashboard, projects, project (tabs), modules/*, finance, history, admin/*, account, login
│  ├─ src/styles/                     legacy.css (style.css v8 trong @layer legacy), app.css, pages.css, shell.css
│  └─ e2e/                            Playwright: fixtures, *.spec.ts
├─ packages/shared/src
│  ├─ registry/                       schema-v8.json (trích từ v8), overrides.ts, index.ts, generated/{types,zod,mappers,options}.ts
│  ├─ constants.ts, text.ts (normalized), datetime.ts (todayVn, shiftDay, elapsed, dateValid, dateText), format.ts (vnd, tvnd)
│  ├─ calc.ts (overdue, progress, financial, gross, balance, passed, finished, tone), progress.ts, bid.ts, refs.ts
│  ├─ validation.ts, rules.ts, prepareWrite.ts, forms.ts, catalogImport.ts, diagram.ts, raci.ts, dashboard.ts, access.ts
│  └─ *.test.ts, golden/ (loader v8 + bộ sinh dữ liệu)
├─ tools/schema-extract/              chạy v8 trong vm → registry/schema-v8.json
├─ tools/codegen/                     registry → Prisma model, SQL CHECK/trigger, zod, kiểu TS, mapper
├─ tools/v8-fixtures/                 nạp tệp JSON định dạng v8 vào CSDL (seed đào tạo + so sánh song song)
├─ infra/                             docker-compose.yml, docker-compose.prod.yml, Dockerfile.api, Dockerfile.web, nginx/, backup/, .env.example
└─ docs/
   ├─ ACT-Group-Quan-tri-goi-thau-v8/ (mã gốc v8 — oracle cho golden test, KHÔNG di chuyển/xóa)
   ├─ fixtures/dao-tao-v8.json        (bộ dữ liệu đào tạo, định dạng v8)
   ├─ PLAN_CHUYEN_DOI.md, QUY_TAC_PHAT_TRIEN.md, TRIEN_KHAI.md, RA_SOAT_TUONG_DUONG.md, SO_SANH_BAN_THAT.md, VAN_HANH.md
   └─ HUONG_DAN_SU_DUNG.md, HUONG_DAN_PHAN_QUYEN.md
```

### 4.3 Luồng sinh mã từ siêu dữ liệu
```
docs/ACT-…-v8/dist/*.js ──(tools/schema-extract, node:vm, đúng thứ tự index.html)──► packages/shared/src/registry/schema-v8.json
        (đóng băng; test snapshot: chạy lại script phải ra đúng tệp này)
schema-v8.json + registry/overrides.ts ──(tools/codegen)──►
   • apps/api/prisma/schema.prisma        khối // <generated:domain> … // </generated:domain> (31 model)
   • apps/api/prisma/sql/checks.sql       CHECK danh sách + miền số (đưa vào migration mới khi thay đổi)
   • apps/api/prisma/sql/triggers.sql     trigger "tham chiếu cùng gói"
   • packages/shared/src/registry/generated/types.ts, zod.ts, mappers.ts, options.ts (FIXED_OPTIONS)
CI: pnpm codegen && git diff --exit-code   (sinh lại phải không đổi)
Test: information_schema của CSDL test == registry (tên cột, kiểu, NULL, CHECK)
```
`overrides.ts` chứa phần không suy ra được từ v8: tên bảng/model, phân hệ, trường cũ không tạo cột, `LOOKUP_FIELDS`, CHECK liên trường, chỉ mục duy nhất, mối quan hệ cha–con.

---

## 5. Thiết kế cơ sở dữ liệu

### 5.1 Quy ước
- Model PascalCase, trường camelCase = **khóa v8** (để bộ ánh xạ là đồng nhất), cột `@map` snake_case, bảng `@@map` snake_case tiếng Anh. Giá trị tuỳ chọn giữ tiếng Việt + CHECK.
- Khóa chính `uuid` (sinh ở ứng dụng bằng `crypto.randomUUID()`); mọi bảng nghiệp vụ có `project_id`, `created_at/by`, `updated_at/by`, `version int`.
- 1 loại `type` = 1 bảng. Bảng có mã duy nhất trong gói thêm `code_norm` = `normalized(code)` tính **bằng hàm shared** (không dùng `unaccent(lower())` vì có thể khác cách chuẩn hóa của JS).
- Không lưu giá trị suy ra (tiến độ, tình trạng, P&L…) vào bảng nghiệp vụ; chỉ cache trong `project_digests`.

### 5.2 Ánh xạ kiểu trường v8 → PostgreSQL / Prisma

| Kiểu v8 | PostgreSQL | Prisma | Ghi chú |
|---|---|---|---|
| `text` | `varchar(1000)` | `String? @db.VarChar(1000)` | Rỗng → NULL |
| `textarea` | `varchar(8000)` | `String? @db.VarChar(8000)` | |
| `url` | `varchar(1000)` + CHECK `~* '^https?://'` | `String?` | Kiểm tra chính xác bằng `validLink` (URL parse) |
| `date` | `date` | `DateTime? @db.Date` | Trao đổi/hàm shared dùng chuỗi `YYYY-MM-DD` |
| `select` | `varchar(200)` + CHECK danh sách | `String?` | `bidStep`, `phases.number` là **chuỗi** |
| `suggest` | `varchar(1000)` (`phases.number`: `varchar(4)` + CHECK số) | `String?` | Gợi ý, không ràng buộc |
| `ref` | `uuid` FK `ON DELETE NO ACTION` | `String? @db.Uuid` | Trigger kiểm tra cùng gói (§5.4f) |
| `money` | `numeric(18,0) NOT NULL DEFAULT 0`, CHECK 0..1e15 | `Decimal @db.Decimal(18,0)` | ≤ 1e15 < 2^53 nên đổi sang số JS an toàn |
| `moneyOptional` | `numeric(18,0) NULL`, CHECK 0..1e15 | `Decimal?` | Rỗng = NULL (khác 0: `financial` kiểm `Number.isFinite`) |
| `signed` | `numeric(18,0) NOT NULL DEFAULT 0`, CHECK −1e15..1e15 | `Decimal` | `labelDx/labelDy` → `integer` |
| `quantity` | `double precision NOT NULL DEFAULT 0`, CHECK 0..1e15 | `Float` | **Giống hệt số JS**, giữ đúng dung sai `1e-8` (không dùng `numeric(…,6)`) |
| `percent` | — | — | Chỉ có ở trường cũ của công việc (không tạo cột) |

### 5.3 Bảng hệ thống (13 bảng)

| Bảng | Cột chính |
|---|---|
| `users` | `id`, `email` (duy nhất theo `lower(email)`), `full_name`, `password_hash`, `status` ('Hoạt động' / 'Đã khóa'), `is_system_admin`, `can_create_project`, `must_change_password`, `perm_version int`, `last_login_at`, `created_at/updated_at`, `version`. Không xóa người dùng — chỉ khóa |
| `sessions` | `token_hash` PK, `user_id`, `created_at`, `last_seen_at`, `expires_at`, `revoked_at`, `ip`, `user_agent` |
| `auth_throttle` | `key` PK ('u:<email>' hoặc 'ip:<ip>'), `failures`, `window_start`, `locked_until` — đếm đăng nhập sai dùng chung cho 2 bản api |
| `roles` | `id`, `name` duy nhất, `description`, `is_builtin`, `created_at/updated_at`, `version` |
| `role_permissions` | `role_id`, `module`, `can_view`, `can_edit`, `can_delete`, `can_advance`; PK (`role_id`, `module`); CHECK `can_delete ⇒ can_edit ⇒ can_view`, `can_advance ⇒ can_view` và chỉ cho `module = 'gates'` |
| `user_project_roles` | `id`, `user_id`, `project_id` (NULL = "Tất cả gói thầu"), `role_id`, `granted_by`, `granted_at`; `UNIQUE NULLS NOT DISTINCT (user_id, project_id, role_id)` |
| `audit_logs` | `id bigint identity`, `at`, `user_id`, `project_id`, `project_code`, `module`, `entity_type`, `record_id`, `action`, `detail varchar(10000)`, `before jsonb`, `after jsonb`, `ip`, `user_agent`, `search_norm` (normalized của mã + thao tác + chi tiết) |
| `files` | `id`, `project_id`, `record_type`, `record_id`, `module`, `file_name`, `mime_type`, `size_bytes`, `storage_key`, `sha256`, `uploaded_by`, `uploaded_at`, `status` ('Hoạt động' / 'Đã xóa'), `deleted_by`, `deleted_at` |
| `idempotency_keys` | (`scope`, `actor_id`, `key`) PK, `fingerprint`, `response jsonb`, `created_at` |
| `system_settings` | `key` PK, `value jsonb`, `updated_by`, `updated_at` (vd. `creator_default_role_id`, chính sách phiên) |
| `project_digests` | `project_id` PK, `data_version`, `today date`, `digest jsonb`, `computed_at` |
| `job_runs`, `job_locks` | Như ACTES |

### 5.4 Bảng nghiệp vụ (31 bảng) và ràng buộc
Danh sách cột đầy đủ: **Phụ lục E**. Nhóm bảng:

| Nhóm | Bảng |
|---|---|
| Gói thầu | `bid_packages` (+ `stage`, `code_norm`, `data_version`, `deleted_at`, `deleted_by`), `stage_gates` (+ `stage`) |
| Pháp lý | `legal_documents` |
| RACI | `raci_tasks`, `raci_flows`, `raci_results` |
| Tổ chức & sơ đồ | `project_parties`, `project_departments`, `project_people`, `diagram_nodes`, `diagram_edges` |
| Nguồn lực | `resources`, `resource_commitments` |
| Thi công | `construction_tasks`, `task_phases`, `daily_reports`, `productivity_norms`, `site_conditions` |
| Phối hợp, CL, HC | `coordination_items`, `quality_checks`, `closeout_items` |
| Danh mục | `materials`, `equipment`, `protective_gear`, `vendors`, `work_items`, `contract_terms` |
| Tài chính | `contract_changes`, `revenue_entries`, `cost_entries`, `invoices` |

**a. CHECK danh sách** (sinh): mỗi trường `select` chỉ nhận giá trị thuộc danh sách ở Phụ lục F (hoặc NULL nếu không bắt buộc).

**b. CHECK miền số** (sinh): tiền 0..1e15 (signed −1e15..1e15); khối lượng 0..1e15; `> 0` cho `construction_tasks.assigned`, `resources.needed`, `resource_commitments.quantity`, `task_phases.quantity`, `productivity_norms.productivity`; `diagram_nodes`: x, y 0–2400, width 180–1500, height 80–1800; `raci_results.share` 0–100; `bid_packages.stage` 0–6; `stage_gates.stage` 0–5.

**c. CHECK liên trường** (viết tay trong `overrides.ts`, chỉ là lớp bảo vệ thứ hai — thông điệp cho người dùng đến từ hàm shared):
- `bid_packages`: với mỗi giá (estimate/bid/contract): `(x_status IS DISTINCT FROM 'Chưa có thông tin') = (x_gross IS NOT NULL)`; `contract_vat IS NULL OR (contract_gross IS NOT NULL AND contract_vat <= contract_gross AND contract = contract_gross - contract_vat)`; `start <= due`.
- `legal_documents`: `kind <> 'Hồ sơ thầu' OR (bid_method, bid_channel, bid_step NOT NULL)`; `kind = 'Hồ sơ thầu' OR (9 trường đấu thầu IS NULL)`; `expiry >= effective`.
- `project_people`: `status <> 'Đã phân công' OR full_name IS NOT NULL`.
- `stage_gates`: `status <> 'Không áp dụng' OR notes IS NOT NULL`.
- `task_phases`: `(status = 'Hoàn thành') = (done IS NOT NULL)`; `start <= due`; `done >= start`; `number ~ '^[1-9][0-9]{0,3}$'`.
- `invoices`: `status <> 'Đã xuất' OR (date IS NOT NULL AND amount + vat > 0)`; `paid <= amount + vat`; `retained <= amount + vat - paid`; `status = 'Đã xuất' OR (paid = 0 AND retained = 0)`.
- `diagram_nodes`: `num_nonnulls(partner_id, department_id, person_id) <= 1`. `diagram_edges`: `from_node_id <> to_node_id`.
- `raci_results`: `share IS NULL OR (pool, period, metric NOT NULL)`.

**d. Duy nhất**:
- `bid_packages (code_norm) WHERE code_norm IS NOT NULL AND deleted_at IS NULL` (xóa mềm giải phóng mã như v8 xóa; khôi phục bị chặn nếu mã đã có gói khác dùng).
- `(project_id, code_norm)` cho `construction_tasks`, `materials`, `equipment`, `protective_gear`, `vendors`, `work_items` (không áp dụng `contract_terms`).
- `task_phases (parent_id, number)` (đợt trong một công việc); `daily_reports (parent_id, date)` (một báo cáo/ngày/đợt).
- Hệ thống: `users lower(email)`, `roles name`, `user_project_roles` như trên.

**e. Khóa ngoại**: bản ghi → `bid_packages` `ON DELETE CASCADE` (chỉ xảy ra khi xóa vĩnh viễn từ thùng rác); tham chiếu giữa bản ghi (37 trường + quan hệ cha–con) `ON DELETE NO ACTION` (kiểm tra cuối câu lệnh nên xóa vĩnh viễn cả gói chạy được); lỗi Prisma `P2003` khi xóa → thông điệp `assertDeletable`.

**f. Trigger "tham chiếu cùng gói"** (sinh từ registry, Prisma không quản lý trigger nên không bị đề xuất xóa ở migration sau): mỗi cột tham chiếu có trigger `BEFORE INSERT OR UPDATE` gọi hàm chung `goithau_assert_same_project(bảng_đích, id_đích, project_id)`; vi phạm → lỗi (dịch vụ đã chặn trước bằng `checks` với thông điệp v8).

### 5.5 Chỉ mục
`project_id` trên mọi bảng nghiệp vụ; mọi cột tham chiếu (`parent_id`, `work_id`, `owner_id`, `team_id`, `supervisor_id`, `raci_id`, `doc_id`…); `audit_logs (project_id, at desc)`, `(record_id)`, GIN trigram trên `search_norm`; `files (record_type, record_id)`; `sessions (user_id)`; `user_project_roles (user_id)`, `(project_id)`.

### 5.6 Quy trình migration
1. Sửa registry/overrides → `pnpm codegen` → `pnpm --filter @goithau/api prisma migrate dev --name <tên>` trên CSDL dev → bổ sung SQL tay (CHECK/trigger/chỉ mục) vào cùng migration → xem lại toàn bộ SQL (xóa dòng Prisma đề xuất xóa chỉ mục biểu thức nếu có).
2. **Không sửa migration đã áp dụng** (kể cả chú thích — đổi checksum).
3. Migration phải chạy được trên dữ liệu đang có; thay đổi phá vỡ dùng **expand/contract** (thêm cột mới → chuyển dữ liệu → đổi code → bỏ cột cũ ở bản sau) vì container api chạy `prisma migrate deploy` lúc khởi động với 2 bản.

---

## 6. Phân quyền theo ma trận

### 6.1 Mô hình
- **Vai trò** (`roles`) = mẫu quyền đặt tên, quản trị tạo/sửa/sao chép; quyền của vai trò = lưới phân hệ × {Xem, Sửa, Xóa, Chuyển giai đoạn} (`role_permissions`).
- **Gán vai trò** (`user_project_roles`): người dùng × (một gói cụ thể **hoặc** "Tất cả gói thầu") × vai trò. Một người có thể có nhiều vai trò ở nhiều gói.
- **Cờ hệ thống** trên người dùng: `is_system_admin` (toàn quyền + quản trị), `can_create_project` (được tạo gói).
- Không có quy tắc "cấm" (deny) — quyền là hợp của các vai trò (§13 #18). Trường hợp cần chỉnh từng ô cho một người ở một gói: tạo vai trò riêng (§13 #17).

### 6.2 Phân hệ × thao tác (14 phân hệ)

| Mã | Phân hệ | Sổ / chức năng thuộc phân hệ | Thao tác |
|---|---|---|---|
| `project` | Thông tin gói | Thông tin gói (`project`), xuất báo cáo gói | Xem, Sửa, Xóa (xóa mềm) |
| `gates` | Điều kiện & chuyển giai đoạn | `gates`, nút "Chuyển giai đoạn" | Xem, Sửa, Chuyển giai đoạn |
| `docs` | Pháp lý & hồ sơ | `docs` | Xem, Sửa, Xóa |
| `raci` | Phân công RACI | `raci`, `raciFlow`, `raciResult`, khung RACI | Xem, Sửa, Xóa |
| `organization` | Sơ đồ tổ chức dự án | `partners`, `departments`, `people`, `diagramNode`, `diagramEdge`, khung bộ phận, tạo sơ đồ | Xem, Sửa, Xóa |
| `resources` | Nguồn lực | `resources`, `resourceLog` | Xem, Sửa, Xóa |
| `tasks` | Kế hoạch & tiến độ thi công | `tasks`, `phases`, `reports`, `norms`, `conditions` | Xem, Sửa, Xóa |
| `coord` | Phối hợp & vướng mắc | `coord` | Xem, Sửa, Xóa |
| `catalogs` | Danh mục & điều khoản | `materials`, `equipment`, `protective`, `vendors`, `workitems`, `terms`, nhập Excel | Xem, Sửa, Xóa |
| `quality` | Chất lượng & an toàn | `quality` | Xem, Sửa, Xóa |
| `close` | Hoàn công & quyết toán | `close` | Xem, Sửa, Xóa |
| `finance` | P&L & công nợ | `changes`, `revenue`, `cost`, `invoice` + trường giá trị của gói (§6.4) | Xem, Sửa, Xóa |
| `history` | Nhật ký thay đổi | Nhật ký của gói (lọc theo phân hệ được Xem) | Xem |
| `members` | Thành viên & phân quyền gói | Gán/bỏ người dùng vào gói (§6.6) | Xem, Sửa |

**Sửa** bao gồm thêm, sửa, nhập Excel, tải tệp lên; **Xóa** bao gồm xóa bản ghi và xóa tệp; **Xuất Excel/PDF** đi theo quyền Xem (chỉ xuất phần được Xem). Chuẩn hóa: Xóa ⇒ Sửa ⇒ Xem.

### 6.3 Quy tắc tính quyền hiệu lực
- `can(actor, projectId, module, action)` = `actor.isSystemAdmin` **hoặc** tồn tại vai trò gán cho actor tại `projectId` hoặc "Tất cả gói" có quyền đó.
- Gói chỉ hiện trong danh mục khi có ít nhất một quyền Xem ở gói đó.
- Trang tổng hợp (Tổng quan, P&L, sổ toàn danh mục) chỉ cộng dữ liệu của gói + phân hệ được Xem.
- Tạo gói cần `can_create_project`; người tạo tự được gán vai trò mặc định (`system_settings.creator_default_role_id`, mặc định "Quản lý gói").
- **Dữ liệu tham chiếu tối thiểu** (`LOOKUP_FIELDS[type]`) luôn trả kèm bundle để biểu mẫu và phép tính chạy đúng dù không có quyền phân hệ nguồn: `people` {id, title, fullName, kind, status, parentId}; `workitems` {id, code, title, unit, quantity, parentId}; `partners` {id, title}; `departments` {id, title, parentId}; `docs` {id, title, ref}; `raci` {id, title}; `resources` {id, title}. Test: tính toán trên dữ liệu tối thiểu cho cùng kết quả như dữ liệu đầy đủ.
- **Nhật ký** lưu cột `module`; trang Nhật ký chỉ hiện dòng thuộc phân hệ được Xem (vd. không có quyền P&L thì không thấy "Thêm Hóa đơn & công nợ · HĐ 004 · Đã xuất"). Tệp đính kèm và bản xuất theo cùng quy tắc.
- Giữ nguyên thông điệp v8: RACI là phân công nghiệp vụ, không phải quyền truy cập phần mềm.

### 6.4 Quyền mức trường — trường giá trị của gói *(mặc định, chờ duyệt §13 #11)*
- Nhóm trường tài chính của gói: `estimateStatus`, `estimateGross`, `bidStatus`, `bidGross`, `contractStatus`, `contractGross`, `contractVat`, `contract`, `budget`, `remaining`.
- Không có `finance` Xem → máy chủ **bỏ các trường này** khỏi mọi phản hồi (bootstrap, bundle, xuất); giao diện hiện "—".
- Không có `finance` Sửa → khi sửa gói, máy chủ **giữ nguyên** giá trị cũ của nhóm trường này (không lấy từ biểu mẫu; v8 `projectEditor` dựng lại cả bản ghi từ biểu mẫu nên port thẳng sẽ xóa mất dữ liệu).

### 6.5 Giá trị tổng hợp liên phân hệ (digest) *(mặc định, chờ duyệt §13 #16)*
Digest theo gói tính ở máy chủ bằng hàm shared, mỗi giá trị gắn phân hệ nguồn và lọc theo quyền người xem:

| Giá trị | Nơi hiện | Nguồn | Quy tắc mặc định |
|---|---|---|---|
| Tiến độ kế hoạch/thực tế (%), tình trạng thực hiện HĐ | Danh mục gói, Tổng quan gói, Tiến độ | `tasks` | Hiện nếu Xem `project`; chi tiết công việc cần Xem `tasks` |
| Tình trạng pháp lý | Tổng quan gói, Pháp lý | `docs` | Hiện nếu Xem `project`; nút "Xem nguồn" cần Xem `docs` |
| HĐ điều chỉnh, công nợ, P&L, KPI tiền | Tổng quan, Danh mục, Tổng quan gói, P&L | `finance` | Chỉ khi Xem `finance`; không có → "—" |
| Cảnh báo điều hành, KPI "Vấn đề cần xử lý" | Tổng quan | theo loại bản ghi | Chỉ tính bản ghi thuộc phân hệ được Xem |
| Vướng mắc đồng bộ | Phối hợp & vướng mắc | `docs`/`resources`/`tasks` | Chỉ dòng thuộc phân hệ được Xem |
| Nhân lực thi công | Nguồn lực | `organization` | Cần Xem `organization`; không có → ẩn bảng |
| Phân bổ theo giai đoạn, điều kiện giai đoạn | Tổng quan, Tổng quan gói | `project`, `gates` | Theo quyền Xem tương ứng |
| Nhãn tham chiếu trong bảng (tên hạng mục, nhân sự, đơn vị) | Mọi sổ | `catalogs`/`organization` | Luôn hiện nhãn (`LOOKUP_FIELDS`), không hiện chi tiết |

### 6.6 Quản lý thành viên — chống leo thang quyền
- Người có `members` Sửa ở gói G chỉ được gán cho **người khác** tại **chính gói G** vai trò có quyền **nằm trong** quyền hiệu lực của mình tại G (mọi phân hệ × thao tác).
- Không được gán "Tất cả gói thầu" (chỉ quản trị hệ thống); không tự sửa quyền của mình; không bỏ vai trò của quản trị hệ thống.
- Chỉ quản trị hệ thống sửa định nghĩa vai trò và vai trò mặc định của người tạo gói.

### 6.7 Giao diện quản trị
- **Vai trò & quyền**: danh sách vai trò; lưới phân hệ × [Xem, Sửa, Xóa, Chuyển giai đoạn] (tự tích Xem khi tích Sửa…); sao chép vai trò; cảnh báo số người đang dùng vai trò trước khi sửa.
- **Người dùng**: tạo (mật khẩu tạm + buộc đổi lần đầu), sửa, khóa/mở, đặt lại mật khẩu (quản trị tự đặt, không cần email), cờ hệ thống, danh sách gán vai trò (gói cụ thể / Tất cả gói).
- **Tab "Thành viên" trong trang gói**: danh sách người + vai trò ở gói; thêm/bỏ theo §6.6.
- **Ma trận hiệu lực**: chọn người dùng → bảng gói × phân hệ (chỉ đọc) để kiểm chứng trước khi bàn giao.
- **Nhật ký hệ thống**: đăng nhập, đổi mật khẩu, gán/bỏ vai trò, sửa vai trò, xuất dữ liệu, khôi phục/xóa vĩnh viễn gói.

### 6.8 Thực thi và đồng bộ UI/API
- `AccessService.actorFor(user)` mỗi request: 2 truy vấn có chỉ mục (gán vai trò + quyền vai trò) → bảng quyền hiệu lực; không cache chung giữa các bản api.
- **Bảng quyền theo route** `ROUTE_RULES` (một nơi duy nhất): route → (phân hệ | hệ thống, thao tác, phạm vi gói/toàn cục); route sổ suy phân hệ từ `REGISTER_MODULE[type]`. Bảng này điều khiển guard, được dùng để sinh test cho phép/từ chối theo từng vai trò mẫu.
- `users.perm_version` tăng khi gán/bỏ vai trò hoặc khi vai trò người đó đang giữ bị sửa; mọi phản hồi có header `x-perm-version`; giao diện thấy khác → tải lại phần `permissions` (như `refreshPermissionsSoon` của ACTES).
- Bootstrap trả `permissions = {projectId: {module: {view, edit, delete, advance}}, '*': {...}}` + cờ hệ thống; web dùng cùng `can()` từ shared.

### 6.9 Vai trò mẫu (seed, quản trị sửa được)

| Phân hệ | Quản lý gói | Nhập liệu | Tài chính – Kế toán | Ban lãnh đạo | Chỉ xem |
|---|---|---|---|---|---|
| `project` | Xem, Sửa, Xóa | Xem | Xem | Xem | Xem |
| `gates` | Xem, Sửa, Chuyển giai đoạn | Xem, Sửa | Xem | Xem | Xem |
| `docs`, `raci`, `organization`, `resources`, `tasks`, `coord`, `catalogs`, `quality`, `close` | Xem, Sửa, Xóa | Xem, Sửa | Xem | Xem | Xem |
| `finance` | Xem, Sửa, Xóa | — | Xem, Sửa, Xóa | Xem | — |
| `history` | Xem | Xem | Xem | Xem | Xem |
| `members` | Xem, Sửa | — | — | Xem | — |

"Ban lãnh đạo" thường được gán "Tất cả gói thầu"; "Tài chính – Kế toán" có thể gán "Tất cả gói" hoặc từng gói.

---

## 7. Backend (NestJS)

### 7.1 Thành phần copy từ ACTES (đổi tên, giữ quy ước)
`common/errors.ts` (AppError, AllExceptionsFilter `{success:false, message, code?}`, zodMessage, throwRowErrors) · `common/core.ts` (SessionService, AuthGuard + CSRF, `@Public`, `@CurrentActor`, AuditService có SAVEPOINT, `advisoryLock`) · `common/password.ts` (argon2id) · `common/prisma.service.ts` · `main.ts` (prefix `/api`, helmet, cookie-parser, body 10 MB, patch `Decimal.toJSON`) · `health.controller.ts` · `extras.module.ts` → `files.module.ts` · `jobs.module.ts` (JobRunner, lease) · `worker.ts` · mô hình purge → thùng rác gói · `test/db-guard.ts`, `test/global-setup.ts`, `test/helpers.ts`.
Bỏ: các module nghiệp vụ ACTES (work, kpi, telesale, solar, discussion…), `executive.ts`, `CodeService`/`code_sequences`, Redis.

### 7.2 Module

| Module | Trách nhiệm | Port từ v8 |
|---|---|---|
| `auth.module.ts` | Đăng nhập, đăng xuất, `me`, đổi mật khẩu, khóa tạm khi sai nhiều lần, hết hạn phiên | Mới |
| `admin.module.ts` | Người dùng, vai trò & quyền, gán vai trò, ma trận hiệu lực, nhật ký hệ thống, thùng rác, cài đặt | Mới |
| `bootstrap.module.ts` | `GET /bootstrap`, `GET /versions` | thay `readLocal` |
| `projects.module.ts` | Tạo/sửa/xóa mềm/khôi phục gói, chuyển giai đoạn, bundle, digest, khung bộ phận, khung RACI, sơ đồ mẫu/từ dữ liệu, thành viên, xuất workbook gói | `projectEditor`, `advance`, `removeEntry`, `setGates`, `seedDepartments`, seed-raci, `diagramTemplate`, `diagramFromExisting` |
| `registers.module.ts` | Bộ máy sổ dùng chung 30 loại, di chuyển khối sơ đồ, nhập danh mục | `recordEditor`, `checks`, `recordRules`, `assertDeletable`, `catalogImporter`, kéo thả |
| `reports.module.ts` | Tổng quan, P&L, sổ toàn danh mục, nhật ký gói | `dashboard`, `financePage`, `registerPage`, `historyPage`, các bảng tình trạng của module |
| `files.module.ts` | Tải lên, danh sách, xem trước, tải về, xóa tệp đính kèm | Mới (ACTES) |
| `jobs.module.ts` + `worker.ts` | Dọn phiên hết hạn; làm mới digest qua nửa đêm; đợt 2: email | Mới |

### 7.3 Bộ máy sổ dùng chung
- `REGISTER_TABLES[type] = {delegate, module, table, refs, parentRef, lookupFields}` sinh từ registry. Truy cập Prisma qua giao diện hẹp `GenericDelegate` (`findManyByProject`, `findById`, `create`, `update`, `delete`); bộ lọc chỉ cho `{projectId, id, parentId}` — **không** nhận `where` từ client.
- Route: `POST /api/projects/:projectId/records/:type`, `PUT …/:id`, `DELETE …/:id`.
- Mỗi loại có thể khai báo hook trong `overrides.ts`: bản đồ phụ thuộc (loại cần nạp để kiểm tra), bất biến riêng, tác dụng phụ — mặc định suy từ trường tham chiếu.
- Nạp phụ thuộc theo lô (`project_id = $1`, `type = ANY(...)`); dung lượng một gói nhỏ (v8 giới hạn cả cơ sở dữ liệu 15.000 bản ghi) nên chi phí chấp nhận được.

### 7.4 Luồng ghi chuẩn (pipeline)
1. **Guard**: phiên + CSRF; `ROUTE_RULES` → `access.assert(actor, projectId, module, action)`.
2. **Parse**: zod sinh từ registry chỉ kiểm **hình dạng** (đối tượng, khóa hợp lệ, kiểu nguyên thủy, kích thước tối đa) để chặn dữ liệu rác; thông báo nghiệp vụ do `validatedFields` (bước 4.5) sinh theo đúng thứ tự trường như v8.
3. **Chuẩn hóa** về "dạng bản ghi v8" (§7.5).
4. **Transaction** (READ COMMITTED, timeout 15 s; nhập danh mục 60 s):
   1. `advisoryLock('project:<id>')` (khóa trước mọi lần đọc — dưới REPEATABLE READ ảnh chụp có trước khi chờ khóa nên sẽ đọc dữ liệu cũ);
   2. đọc lại bản ghi cũ, so `version` → 409 "Dữ liệu vừa được người khác cập nhật. Mở lại biểu mẫu để thao tác trên dữ liệu mới.";
   3. nạp dữ liệu phụ thuộc (dạng v8);
   4. quyền mức trường: ghép giá trị cũ cho trường người dùng không được sửa (§6.4);
   5. kiểm tra và tác dụng phụ **đúng thứ tự v8** (thứ tự quyết định thông báo lỗi nào hiện trước): `validatedFields` (theo `wfFields`) → bỏ trường đấu thầu nếu không phải hồ sơ thầu, giữ trường cũ không có trên biểu mẫu → `checks` (gồm mặc định `bidDate`, `unit`, chuẩn hóa số đợt) → `recordRules` → quy tắc mã công việc trước → `linkedTitle`, `stage` của điều kiện → bất biến toàn gói như `parseBackup` (gồm `validatedFields` lại trên bản ghi cuối, `validateLinks`, `validateDiagramLinks`, `stage` điều kiện, mã gói duy nhất);
   6. ghi (`version + 1`), `bid_packages.data_version + 1`;
   7. nhật ký (`module`, thao tác v8, chi tiết "<tiêu đề> · <trạng thái>", trước/sau);
   8. tính lại digest của gói (lưu `project_digests`).
5. **Phản hồi**: `{success:true, recordPatch:{rows:{[type]:{upsert:[…], removeIds:[…]}}, projects?, digests:{[projectId]:…}, dataVersions:{[projectId]:n}}}`; tạo mới kèm `requestId` (idempotency).

### 7.5 Chuẩn hóa dữ liệu CSDL ↔ hàm shared ↔ API ("dạng bản ghi v8")
Hàm shared viết cho bản ghi kiểu v8; Prisma trả `Decimal` và `Date` nên **phải** qua một bộ ánh xạ duy nhất (`row-mapper.ts`, sinh từ registry) trước mọi lần gọi hàm shared và trước khi trả về client — nếu không: `num(Decimal)` = 0, `quantity + 1e-8` thành nối chuỗi, so sánh `Date` với chuỗi sai.
- Khóa = khóa v8; có `id`, `type`, `project` (id gói), `stage` (gates); thêm `version`, `updatedAt`, `updatedBy`.
- `Decimal` → number; `@db.Date` → `'YYYY-MM-DD'`; `double precision` → number.
- Text/date/select/ref/url/suggest rỗng (NULL) → **không có khóa** (như v8 bỏ khóa khi rỗng); số thường mặc định 0; `moneyOptional` → number hoặc `null`.
- `bidStep`, `phases.number` giữ **chuỗi** (v8 so `String(step.n) === doc.bidStep`).
- Test: bản ghi qua ánh xạ phải được `parseBackup` của v8 chấp nhận và cho cùng kết quả tính toán.

### 7.6 Tải dữ liệu
- `GET /api/bootstrap`: phiên, `serverToday`, quyền + `permVersion`, danh bạ người dùng tối thiểu (id, họ tên), hằng số (FIXED_OPTIONS, `bidTimeline`, `gateTemplates`, menu), các gói được phép (đã lọc trường tài chính) + digest từng gói.
- `GET /api/projects/:id/bundle`: đọc trong một ảnh chụp nhất quán (transaction REPEATABLE READ chỉ đọc); toàn bộ bản ghi của các phân hệ được Xem + `lookups` (§6.3) + `dataVersion`. Trang gói tính mọi thứ ở trình duyệt bằng hàm shared = đúng ngữ nghĩa v8.
- `GET /api/versions`: `{serverToday, permVersion, projects:{id: dataVersion}}` — giao diện gọi khi quay lại cửa sổ và mỗi 60 giây; gói đổi → tải lại bundle/digest, hiện dải "Dữ liệu vừa được cập nhật".
- **Trang phân hệ "Tất cả gói thầu"**: `GET /api/registers/:type?scope=all` trả bản ghi của loại đó + các loại cần cho cột suy ra (resources → resourceLog; tasks → phases + reports; docs → gói) của các gói được phép; lọc/tìm/sắp xếp ở trình duyệt bằng `matches()` và cách sắp xếp v8. Chỉ phân trang máy chủ cho nhật ký (mặc định 1.000 dòng mới nhất = tương đương v8) và cho báo cáo ngày nếu vượt ngân sách (> 5.000 dòng).
- `GET /api/dashboard`, `GET /api/finance`: tổng hợp từ digest + bản ghi tài chính các gói được phép.

### 7.7 Gói thầu
- Tạo (cần `can_create_project`): kiểm tra như `projectEditor`, `stage = 0`, sinh điều kiện GĐ0, gán vai trò mặc định cho người tạo, nhật ký "Tạo gói thầu".
- Sửa: "Sửa gói thầu"; giữ `stage`; quyền mức trường §6.4.
- Chuyển giai đoạn (`gates` + Chuyển giai đoạn): điều kiện §1.4.1, kiểm `version` của gói, sinh điều kiện GĐ mới trong cùng transaction.
- Xóa mềm (`project` Xóa): đánh dấu `deleted_at`, ẩn khỏi mọi truy vấn; nhật ký "Xóa gói thầu" (chi tiết tên gói + số bản ghi). Thùng rác (quản trị): khôi phục (chặn nếu mã đã bị dùng: "Mã gói thầu đã tồn tại.") hoặc xóa vĩnh viễn (cascade, nhật ký).
- Khung bộ phận, khung RACI, sơ đồ mẫu/từ dữ liệu: như v8 (Phụ lục G.4, G.5, G.7); nhật ký "Bổ sung bộ phận mẫu", "Bổ sung khung RACI", "Thiết kế sơ đồ".
- Di chuyển khối sơ đồ: `PATCH …/diagram-nodes/:nodeId/position {x, y, version}`; nhật ký "Di chuyển khối sơ đồ" (gộp các lần kéo cùng khối trong 1 phút — §13 #10).

### 7.8 Nhập danh mục
- Trình duyệt đọc tệp (exceljs cho XLSX; `csvRows` của shared cho CSV) → gửi `{headers, rows, lines}`.
- Máy chủ chạy `stageCatalog` (shared) trong transaction có khóa gói: khớp tiêu đề, chuẩn hóa select, bỏ trùng mã, phân giải mã cha, `checks` theo lô; **toàn bộ hoặc không**; lỗi "Dòng N · …"; `?dryRun=1` trả kết quả xem trước giống hệt kết quả nhập thật.
- Giới hạn: 2.000 dòng, 8 MB (kiểm ở trình duyệt và máy chủ); nhật ký "Nhập <nhãn danh mục>" chi tiết "N dòng mới".

### 7.9 Tệp đính kèm (nâng cấp đợt 1)
- `POST /api/files` (multipart: `file`, `projectId`, `recordType`, `recordId`); cần quyền Sửa phân hệ của bản ghi; ≤ 20 MB (`UPLOAD_MAX_MB`); tên tệp giải mã latin1→utf8 và làm sạch; sha256; kiểm tra magic bytes với đuôi tệp.
- Khóa lưu `files/<projectId>/<recordType>/<recordId>/<uuid>-<tên>`; MinIO (bucket `goithau-files`) ở production, ổ đĩa ở dev.
- Tải về: luôn `Content-Disposition: attachment` + CSP sandbox; xem trước chỉ ảnh (png/jpeg/gif/webp), PDF, văn bản (trả `text/plain`), ≤ 10 MB; SVG/HTML không xem trước.
- Xóa mềm (`status = 'Đã xóa'`) cần quyền Xóa; nhật ký "Tải tệp lên" / "Xóa tệp".
- Giao diện: mục "Tệp đính kèm" trong mọi biểu mẫu bản ghi đã lưu; cột biểu tượng số tệp trong bảng; trường liên kết http/https của v8 giữ nguyên.

### 7.10 Xuất Excel / PDF (nâng cấp đợt 1)
- **Excel từng bảng** (trình duyệt, exceljs): nút "Xuất Excel" trên mọi bảng sổ, bảng P&L, bảng tình trạng; cột và nhãn như đang hiển thị, theo bộ lọc hiện tại; ô số là số thật, ô ngày là ngày; **chặn công thức** (giá trị bắt đầu bằng `= + - @` thêm `'`); tên tệp `<Nhãn>_<yyyy-mm-dd>.xlsx`.
- **Workbook toàn gói** (máy chủ, exceljs): `GET /api/projects/:id/export.xlsx` — mỗi sổ được Xem một sheet + sheet "Thông tin gói" + "P&L" (nếu có quyền); nhật ký "Xuất dữ liệu gói".
- **Cách trình bày** (khối tiêu đề, tiêu đề cột dòng 5 cố định + bộ lọc, định dạng số theo từng ô, màu trạng thái như trên màn hình) áp dụng cho cả hai loại trên: xem quyết định **T22** trong `docs/TRIEN_KHAI.md`.
- **Mẫu nhập danh mục**: XLSX có dòng tiêu đề, ghi chú "Bắt buộc", danh sách chọn trỏ tới sheet ẩn `_DanhMuc` (như `downloadTemplate` ACTES) + CSV có BOM (như v8).
- **PDF** (html2canvas + jspdf, A4): "Báo cáo tổng quan gói thầu" (thông tin gói, KPI, điều kiện giai đoạn, tình trạng pháp lý & thực hiện, tiến độ theo công việc, tóm tắt P&L nếu có quyền, vướng mắc đang mở, ngày lập + người lập) và "Báo cáo P&L danh mục".
- **Sơ đồ**: SVG (như v8, bỏ ô kéo) + PNG (canvas) + PDF.

### 7.11 Đăng nhập, phiên, bảo mật
- Đăng nhập email + mật khẩu; sai 5 lần/15 phút theo email hoặc IP → khóa tạm 15 phút (`auth_throttle`, dùng chung các bản api); thông điệp không lộ email có tồn tại hay không.
- Mật khẩu ≥ 8 ký tự; mật khẩu tạm do quản trị đặt → buộc đổi lần đầu; đổi mật khẩu thu hồi các phiên khác.
- Phiên hết hạn sau `SESSION_MAX_AGE_HOURS` không hoạt động (đề xuất 720 giờ — §13 #15); dọn phiên hằng đêm.
- Không bao giờ trả `password_hash`; `TRUST_PROXY` đúng số tầng proxy; header bảo mật Nginx như ACTES; không dùng CDN; source map ẩn.
- Mọi đầu vào URL chỉ http/https; mọi đầu ra React tự thoát ký tự (sơ đồ không dùng `dangerouslySetInnerHTML`).

### 7.12 Nhật ký thay đổi
- Mọi thao tác ghi tạo một dòng `audit_logs` trong cùng transaction (SAVEPOINT như ACTES để lỗi ghi nhật ký không hủy nghiệp vụ).
- Tên thao tác giữ nguyên v8: "Tạo gói thầu", "Sửa gói thầu", "Xóa gói thầu", "Thêm <nhãn sổ>", "Cập nhật <nhãn sổ>", "Xóa <nhãn sổ>", "Chuyển giai đoạn", "Nhập <nhãn danh mục>", "Thiết kế sơ đồ", "Di chuyển khối sơ đồ", "Bổ sung khung RACI", "Bổ sung bộ phận mẫu". Thêm mới: "Khôi phục gói thầu", "Xóa vĩnh viễn gói thầu", "Tải tệp lên", "Xóa tệp", "Xuất dữ liệu gói", "Gán vai trò", "Bỏ vai trò", "Sửa vai trò", "Đăng nhập", "Đổi mật khẩu".
- Trang Nhật ký: lọc gói, tìm (bỏ dấu, trên `search_norm`), cột Thời điểm (giờ Việt Nam) · Gói thầu · Thao tác · Chi tiết · **Người thực hiện**; mở dòng xem trước/sau.
- Không giới hạn số dòng; phân vùng theo tháng khi vượt 5 triệu dòng.

### 7.13 Worker và job
- `worker.ts` = cùng module graph, `WORKER_ENABLED=true`, 1 bản; mọi `@Cron` có `timeZone: 'Asia/Ho_Chi_Minh'` và chạy qua `JobRunner.run` (lease `job_locks`, ghi `job_runs`).
- Đợt 1: `session-cleanup` (03:00), `digest-refresh` (00:05 — tính lại digest vì quá hạn/kế hoạch phụ thuộc ngày).
- Đợt 2: `deadline-reminder` (email outbox, gửi khi `MAIL_ENABLED=true`).

### 7.14 "Hôm nay" và múi giờ
- `todayVn()` (shared) = `Intl.DateTimeFormat('sv-SE', {timeZone:'Asia/Ho_Chi_Minh'})`.
- Máy chủ là nguồn chuẩn: `serverToday` trả trong bootstrap/versions; giao diện dùng ngày máy chủ (bù lệch đồng hồ) và tự tính lại qua nửa đêm.
- Biến `APP_TODAY` (chỉ test/staging/đào tạo) cố định ngày hôm nay để số liệu bộ dữ liệu đào tạo ổn định.

---

## 8. Frontend (React)

### 8.1 Chiến lược giao diện
> **Cập nhật 01/12/2026 — quyết định T14 (`docs/TRIEN_KHAI.md`)**: khách hàng duyệt dùng giao diện Ant Design chuẩn, không giữ bố cục/màu v8; `styles/legacy.css` đã bỏ. §8.1–8.2 dưới đây là kế hoạch ban đầu, giữ để tham chiếu; các yêu cầu chức năng ở §8.3–8.8 vẫn áp dụng.

- Như ACTES: Ant Design 6 qua `ui.tsx`, **giữ bố cục, nhãn, luồng và màu của v8**: sidebar xanh đậm 3 nhóm, topbar breadcrumb "ACT Group / <trang>" + logo, hero ở Tổng quan, thẻ KPI có ô biểu tượng, panel có tiêu đề + mô tả + hành động, thanh tab trang gói, pill trạng thái màu.
- `style.css` v8 → `styles/legacy.css` bọc `@layer legacy`; antd ở `@layer antd`; lớp mới tiền tố `ui-` trong `app.css`/`pages.css`. Không thêm quy tắc mới vào `legacy.css`.
- Logo `act-group-logo.jpg` dùng lại; biểu tượng SVG của v8 (`paths`) chuyển thành component `Icon`.
- Bỏ: nút Sao lưu, Nhập bản sao, dải "Dữ liệu riêng trên thiết bị này", chân sidebar "Dữ liệu cục bộ", hộp "Dữ liệu & chia sẻ", dải dữ liệu minh họa. Thêm: đăng nhập, menu người dùng (đổi mật khẩu, đăng xuất), tìm nhanh Ctrl+K, "Làm mới dữ liệu", số phiên bản ở chân trang, mục Quản trị (chỉ người có quyền).

### 8.2 Design tokens (lấy từ `style.css` v8)

| Token | Giá trị | Token | Giá trị |
|---|---|---|---|
| `--nav` | #101c32 | `--blue` (chính) | #205bea |
| `--nav-2` | #152442 | `--blue-dark` | #1848c0 |
| `--bg` | #f3f6fb | `--amber` | #a25b09 |
| `--white` | #fff | `--red` | #a92e42 |
| `--ink` | #17243a | `--green` | #0b7154 |
| `--muted` | #52617a | `--radius` | 14px |
| `--line` | #e1e8f1 | Font | Inter, "Segoe UI", system-ui |

Sidebar 244px; topbar 65px; nút cao 38px, bo 8px; điểm ngắt 1080 / 860 / 700 / 615 / 450 / 410px; hero nền gradient `#132440 → #193468 → #20447e` có lưới mờ. Theme antd: `colorPrimary #205bea`, `borderRadius 8/14`, `colorText #17243a`, `colorBorder #e1e8f1`. Màu pill theo Phụ lục G.6.

### 8.3 Khung ứng dụng và điều hướng
- Trang: `/login`, `/` (Tổng quan), `/projects` (Danh mục), `/projects/:id/:tab?` (Trang gói), `/m/:module` (trang phân hệ toàn danh mục), `/finance`, `/history`, `/admin/*`, `/account`.
- Lazy load theo nhóm trang (như ACTES `PAGES`); menu lọc theo quyền; chuyển trang đóng mọi hộp thoại.
- Điện thoại (≤ 1080px): sidebar thành ngăn kéo (nút ☰ như v8); bảng thành thẻ ở ≤ 720px.

### 8.4 Store và dữ liệu
- Một store zustand: `boot` (bootstrap), `bundles[projectId]`, `digests`, `versions`, `view` (bộ lọc theo trang, giữ khi điều hướng).
- `act(fn)` = gọi API → gộp `recordPatch` → toast; 409 → hộp thoại "Dữ liệu vừa được người khác cập nhật…" + nút tải lại.
- Từ bundle dựng lại mảng `items` kiểu v8 cho từng gói để các hàm hiển thị port từ v8 (`projectRows`, `lookup`, `refsFor`…) chạy không đổi.
- Theo dõi `x-perm-version` để tải lại quyền; gọi `/versions` khi quay lại cửa sổ và mỗi 60 giây.

### 8.5 Component dùng chung (port từ v8)
- `RegisterTable` — port `registerTable`, `valueCell`, `extendedCell`, `columnLabels`, `featureLabels`, nhãn ghi đè theo loại; ô tham chiếu bấm mở bản ghi; ô quá hạn tô đỏ; nút sửa/xem; nút "Xuất Excel".
- `RecordDialog` — port `recordEditor` + `displayFields` + `formNote` + `relatedEditor` + `bindBidEditor`: lưới trường; `FieldInput` cho 12 kiểu (select có "Chọn" khi không bắt buộc; `ref` lọc bằng `refsFor` và giữ giá trị cũ không còn trong danh sách; `suggest` = AutoComplete; số dùng InputNumber định dạng vi-VN, tiền bước 1, % tối đa 100; dấu `*` cho bắt buộc); ẩn/hiện trường hồ sơ thầu + dòng dự báo phê duyệt; sổ con (lộ trình / đợt / báo cáo) có nút thêm; tệp đính kèm; xóa có xác nhận; lỗi hiện trong hộp thoại như v8.
- `ProjectEditor` — biểu mẫu gói (28 trường, trừ trường cũ), ghi chú về VAT và tình trạng tự động.
- `Filters` (lọc gói, ô tìm bỏ dấu giữ con trỏ, trạng thái + "Quá hạn"/"Thiếu nguồn lực", nhóm), `Pill` (`tone`), `KpiCard`, `Panel`, `Track` (role meter), `StageChart`, `AlertList`, `TimelineGantt`, `OrgTree` (giới hạn đệ quy 35 cấp như v8).
- `Diagram` — SVG khối/đường nối (foreignObject cho nội dung), kéo bằng Pointer Events → PATCH toạ độ, nút thu nhỏ/phóng to/vừa màn hình/100% + nhãn tỷ lệ, `ResizeObserver`, xuất SVG/PNG/PDF; trên điện thoại sửa X/Y trong biểu mẫu.
- `CatalogImport`, `AttachmentPanel`, `ExportButton`, `ConfirmDialog` (không dùng `window.confirm/alert/prompt`), `CommandPalette` (tìm gói và trang trong dữ liệu đã được phép).

### 8.6 Đặc tả trang

| Trang | Nội dung phải giữ (theo v8) |
|---|---|
| Tổng quan | Hero "ĐIỀU HÀNH DỰ ÁN XÂY LẮP / Tổng quan gói thầu" + nút "Thêm gói thầu"; 4 KPI; panel "Phân bổ theo giai đoạn" (thanh theo 7 giai đoạn); "Cảnh báo điều hành" (5 mục, bấm mở bản ghi); bảng "Danh mục gói thầu" + lọc gói |
| Danh mục gói thầu | Nút "Thêm gói thầu"; tìm + lọc giai đoạn; bảng: Gói thầu / Chủ đầu tư · Giai đoạn · Phụ trách · Tiến độ (thanh %) · Hạn bàn giao (quá hạn đỏ) · HĐ điều chỉnh (tỷ) · nút sửa |
| Trang gói | Tiêu đề tên gói + "mã · CĐT" + "Sửa thông tin"; 11 tab + **Thành viên**. Tab Tổng quan gói: 3 KPI (Tiến độ thực tế/kế hoạch, Giá trị HĐ điều chỉnh, Công nợ phải thu); "Thông tin gói thầu" 17 dòng (`projectFacts`, tình trạng pháp lý/thực hiện + "Xem nguồn"); ghi chú; "Điều kiện chuyển giai đoạn" + "Thêm điều kiện" + "Chuyển giai đoạn"; nút xuất PDF/Excel |
| Pháp lý & hồ sơ | "Thông tin tiến độ pháp lý gói thầu" (Gói · Tình trạng pháp lý · Hình thức · Bước hiện tại · Phê duyệt KQLCNT thực tế/dự báo) + sổ hồ sơ có lọc |
| Phân công RACI | Nguyên tắc phối hợp; ma trận RACI + "Bổ sung khung nghiệp vụ" + "Thêm nhiệm vụ"; luồng hồ sơ & chứng từ; vai trò pháp lý & ghi nhận kết quả; kiểm tra phân bổ chỉ tiêu; liên kết hồ sơ và kết quả |
| Sơ đồ tổ chức | 2 sơ đồ (Mối quan hệ các đơn vị tham gia / Tổ chức quản lý dự án của ACT) với công cụ; mục mở rộng "Thiết kế tùy chỉnh · Khối và đường nối"; "Dữ liệu nguồn · Đơn vị, bộ phận và nhân sự" (các bên, khung bộ phận + "Bổ sung bộ phận mẫu", bộ phận, nhân sự) |
| Nguồn lực | Sổ nguồn lực (cần/đã đảm bảo/thiếu/trạng thái); "Lộ trình và lần đảm bảo"; "Nhân lực thi công" (Đội trưởng, Giám sát) + "Quản lý nhân sự" |
| Kế hoạch và tiến độ thi công | "Thông tin tiến độ triển khai" (Gói · Tình trạng thực hiện HĐ · Kế hoạch đến hôm nay · Thực tế); công việc; đợt; báo cáo ngày; định mức; điều kiện thi công; "Lịch thi công" |
| Phối hợp & vướng mắc | Sổ phối hợp + "Vướng mắc đồng bộ từ các phân hệ" (Phân loại · Nguồn/Gói · Ngày phát sinh · Vướng mắc · Phương án · Tiến độ giải quyết) |
| Danh mục & điều khoản | Lọc danh mục; 6 panel, mỗi panel "Nhập CSV / Excel" + "Thêm …" |
| Chất lượng & an toàn; Hoàn công & quyết toán | Sổ chuẩn có lọc trạng thái + nhóm |
| P&L & công nợ | 4 KPI (Doanh thu ghi nhận, P&L đã ghi nhận, Đã xuất hóa đơn, Còn phải thu); "P&L theo gói thầu" 12 cột + ghi chú dự báo; 4 sổ tài chính (lọc sổ) |
| Nhật ký thay đổi | Lọc gói, tìm; thêm cột Người thực hiện; phân trang |
| Quản trị (mới) | Người dùng · Vai trò & quyền · Ma trận hiệu lực · Nhật ký hệ thống · Thùng rác · Cài đặt |
| Tài khoản (mới) | Thông tin, đổi mật khẩu, đăng xuất các phiên khác |

### 8.7 Nhập số, ngày, định dạng tiếng Việt
- Hiển thị số `vi-VN` (dấu chấm phân cách nghìn); ô nhập số chấp nhận "1.000.000" và "1000000"; tiền là số nguyên; khối lượng nhiều số lẻ (dấu phẩy thập phân khi hiển thị).
- Ngày hiển thị `dd/mm/yyyy` (như `dateText`), ô chọn ngày antd locale `vi_VN`, giá trị gửi API `YYYY-MM-DD`.
- Sắp xếp chuỗi tiếng Việt bằng `Intl.Collator('vi')`.

### 8.8 Di động
- Kiểm thử ở 1440, 1080, 390 và 360px (v8 kiểm thử sơ đồ ở 320/390/844/1366/1920).
- Sơ đồ "Vừa màn hình" theo công thức `fitDiagramScale` của v8; bảng thành thẻ; hộp thoại toàn màn hình ở ≤ 615px.

---

## 9. Dữ liệu ban đầu và bộ dữ liệu kiểm thử

### 9.1 Seed production (`prisma/seed.ts`)
- 1 tài khoản quản trị (email lấy từ biến môi trường, mật khẩu tạm in ra một lần, buộc đổi lần đầu).
- 5 vai trò mẫu (§6.9), `system_settings` (vai trò mặc định của người tạo gói, chính sách phiên).
- **Không** có dữ liệu minh họa ở production.

### 9.2 Bộ dữ liệu đào tạo `docs/fixtures/dao-tao-v8.json`
- Định dạng v8 (`{version:1, items, history:[], showDemo:false}`), dùng mô hình mới (không dùng trường cũ): khoảng 5 gói ở các giai đoạn khác nhau (dựa trên 5 gói minh họa của v8: hạ tầng viễn thông KCN, tuyến cáp quang, IBS tòa nhà, mạng ngoại vi, hạ tầng tòa nhà), đủ hạng mục, nhân sự (có Đội trưởng/Giám sát), công việc → đợt → báo cáo ngày, nguồn lực + lộ trình, hồ sơ thầu nhiều hình thức, RACI, 2 sơ đồ, danh mục, phối hợp, chất lượng, hoàn công, tài chính (phát sinh, doanh thu, chi phí, hóa đơn quá hạn/có giữ lại).
- Ngày trong tệp tính tương đối theo `APP_TODAY` cố định của môi trường đào tạo.
- Phải qua được `parseBackup` của v8 (chứng minh hợp lệ theo v8).
- Dùng cho: seed staging/đào tạo (`pnpm fixtures:load docs/fixtures/dao-tao-v8.json`), nạp vào v8 để so sánh song song (§10.5), dữ liệu cho e2e.

### 9.3 Dữ liệu sinh ngẫu nhiên cho golden test và kiểm thử dựa trên mô hình
Bộ sinh có seed (LCG) tạo tập dữ liệu hợp lệ theo v8 (đi qua chính các hàm thêm/sửa của oracle) với phân bố chủ ý chạm biên: ngày quanh hôm nay ±1, khối lượng sát tổng (±1e-8), hóa đơn đúng bằng tổng, bước 17/18/19, mốc "Bắt đầu bước", điều chỉnh số ngày, tỷ trọng RACI 0/100/101.

### 9.4 Phương án dự phòng nếu phát sinh dữ liệu thật trên v8
v8 vẫn đang chạy trên ChatGPT Sites. Nếu trong thời gian chuyển đổi có người nhập dữ liệu thật: thu tệp "Sao lưu" từ mọi trình duyệt → nâng `tools/v8-fixtures` thành công cụ nhập chính thức (≈ 1 ngày): kiểm tra bằng `parseBackup` đã port, gộp nhiều tệp, báo cáo trùng/xung đột theo mã gói, chạy thử, nạp, báo cáo đối soát. Khuyến nghị gửi khách hàng: **không nhập dữ liệu thật vào v8 kể từ nay**.

---

## 10. Kiểm thử và nghiệm thu

### 10.1 Các loại kiểm thử

| Loại | Nội dung | Chạy ở |
|---|---|---|
| Golden (shared) | So hàm TS với hàm v8 chạy thật trong `node:vm` trên lưới biên + 2.000 tập ngẫu nhiên có seed (§10.2–10.3) | CI, bắt buộc |
| Snapshot schema | `tools/schema-extract` chạy lại ra đúng `schema-v8.json`; codegen không đổi; `information_schema` == registry | CI |
| Unit | `can()` và chuẩn hóa quyền, bộ ánh xạ dạng v8, xuất Excel (chặn công thức), đọc tệp nhập, store (gộp patch, quyền) | CI |
| API tích hợp (vitest + supertest, CSDL cục bộ có guard) | CRUD 30 sổ; quy tắc liên bản ghi; chuyển giai đoạn; xóa mềm/khôi phục; 409; idempotency; **ghi đồng thời** (2 request song song làm vượt tổng khối lượng → đúng 1 bị chặn); bất biến sơ đồ khi sửa khối; tệp (XSS xem trước, quyền); nhập danh mục toàn bộ-hoặc-không; quyền mức trường | CI |
| Ma trận quyền (sinh tự động) | Mỗi vai trò mẫu × mỗi route trong `ROUTE_RULES` × gói được gán/không gán → kỳ vọng tính bằng `can()` → gọi API kiểm mã trạng thái; nhật ký/tệp/xuất không lộ phân hệ không được Xem; chống leo thang khi gán thành viên | CI |
| Dựa trên mô hình | Chuỗi thao tác ngẫu nhiên áp vào oracle v8 và vào API thật (Postgres) → so tập dữ liệu cuối và nguyên văn thông báo lỗi từng bước (§10.4) | CI (rút gọn) + hằng đêm (đầy đủ) |
| So khớp giao diện | Văn bản ô bảng, KPI, nhãn, thông báo của từng trang: HTML do hàm render v8 sinh ra ↔ DOM React (vitest + jsdom) trên cùng dữ liệu (§10.5) | CI |
| E2E Playwright | Luồng chính (§10.6), 4 hồ sơ quyền, 1440/390/360px, không lỗi console, `pageErrors` rỗng | Trước mỗi lần phát hành |
| So sánh song song | v8 cục bộ + bản mới trên cùng dữ liệu và cùng ngày → ảnh chụp và kiểm kê cho người duyệt → `SO_SANH_BAN_THAT.md` | GĐ5 |
| Bảo mật | Phiên, CSRF, IDOR theo gói, leo thang quyền, link chỉ http/https, tệp, chặn công thức, header Nginx | GĐ5 |
| Hiệu năng | 100 gói, tổng 30.000 báo cáo ngày: bootstrap < 1,5 s, bundle một gói < 1 s, ghi p95 < 300 ms, versions < 100 ms | GĐ5 |
| UAT | Phụ lục A, người dùng nghiệp vụ ký từng dòng trên staging | GĐ6 |

### 10.2 Bộ khung golden (oracle v8)
- Nạp 8 tệp theo thứ tự `index.html` vào **một** context `vm` (như `tests/raci.cjs`), cắt `app.js` tại `document.addEventListener('click'`; stub `document`, `window`, `localStorage` tối thiểu.
- Cố định thời gian: truyền vào sandbox lớp `Date` con trả thời điểm cố định khi gọi `new Date()` không tham số; `crypto.randomUUID` tất định.
- Đưa dữ liệu vào: `vm.runInContext('db = __ds; sample = []; view = {...}', ctx)` (biến `let` cấp cao nhất dùng chung giữa các script trong cùng context).
- Oracle cho thao tác ghi: hàm submit của `recordEditor`/`projectEditor` là closure → dựng lại đúng trình tự từ hàm v8 (`wfFields` → `validatedFields` → xóa trường đấu thầu → giữ trường cũ → `checks` → `recordRules` → `linkedTitle` → `parseBackup` toàn tập) trong `golden/oracle.ts`, rà soát một lần với mã v8.
- **Thiếu thư mục `docs/ACT-…-v8` thì test thất bại** (không bỏ qua như ACTES).

### 10.3 Danh sách hàm golden
`normalized`, `dateValid`, `validLink`, `dateText`, `vnd`, `tvnd` · `validatedFields` (mọi kiểu trường, biên độ dài/số) · `recordRules`, `raciRules`, `diagramRules` · `checks` (kể cả giá trị bị sửa và nguyên văn lỗi) · `validateLinks`, `validateDiagramLinks`, bất biến `parseBackup` · `assertDeletable` · `prepareWrite` (so với trình tự oracle) · `overdue` · `progress`, `taskStats`, `phaseStats`, `executionStatus`, `taskLabel`, `weightShare`, `taskTimelineRows` (biên ngày, dung sai 0,01 và 1e-8, `Math.round`) · `resourceData` · `financial` · `bidDayColumn`, `stepOverrides`, `approval` (21 bước × 10 cột × 2 mốc × có/không điều chỉnh), `bidRecord`, `legalStatus` · `matches` + sắp xếp sổ · cảnh báo Tổng quan (top 5) · `csvRows`, `headerToken`, `stageCatalog` · `diagramTemplate`, `diagramFromExisting`, `diagramPort`/đường nối, `fitDiagramScale` · `seedDepartments` · kiểm tra tỷ trọng RACI · `wfFields`, `formDefaults`, `refsFor`, `shortRow`, `linkedTitle` · toàn bộ khẳng định của `tests/raci.cjs`.

### 10.4 Kiểm thử dựa trên mô hình
- Sinh chuỗi 50–200 thao tác (tạo gói, thêm/sửa/xóa bản ghi các loại, chuyển giai đoạn, nhập danh mục, khung mẫu, tạo sơ đồ) có cả thao tác sai cố ý.
- Áp lần lượt vào oracle v8 và API thật; sau mỗi bước so: thành công/thất bại, nguyên văn thông báo lỗi; cuối chuỗi so toàn bộ tập dữ liệu (bỏ qua id và thời điểm) và kết quả `progress`/`financial`/`overdue`/`legalStatus` mọi gói.
- Lỗi phát hiện được thu gọn thành test hồi quy cố định.

### 10.5 So khớp giao diện với v8
- **Tự động (vitest + jsdom)**: với cùng tập dữ liệu và cùng ngày, gọi hàm render của v8 (`dashboard()`, `catalog()`, `projectPage()`, `registerTable()`, `financePage()`, `docsModule()`, `tasksModule()`, `raciModule()`, `issuesModule()`…) lấy chuỗi HTML, trích văn bản theo ô/thẻ KPI/nhãn; render component React tương ứng; so văn bản (chuẩn hóa khoảng trắng). Khác biệt đã duyệt (§13) ghi vào danh sách ngoại lệ.
- **Cho người duyệt (Playwright)**: chạy v8 bằng `python -m http.server 8765 --bind 127.0.0.1 --directory dist`; nạp tập dữ liệu bằng `addInitScript` ghi khóa `act-construction-store-v1`; cố định giờ bằng `page.clock`; chụp từng trang/tab ở 1440 và 390px song song với bản mới → `SO_SANH_BAN_THAT.md`.

### 10.6 Luồng E2E chính
1. Đăng nhập (đổi mật khẩu lần đầu) → tạo gói → kiểm 3 điều kiện GĐ0 → cập nhật Đạt/Không áp dụng (thiếu lý do bị chặn) → chuyển giai đoạn.
2. Hồ sơ thầu: chọn nhóm → trường hiện/ẩn → dự báo phê duyệt thay đổi theo bước/hình thức/điều chỉnh → lưu → bảng tiến độ pháp lý.
3. Tổ chức: bổ sung bộ phận mẫu → nhân sự Đội trưởng/Giám sát "Đã phân công" → hạng mục → công việc → đợt → báo cáo ngày → tiến độ, tình trạng thực hiện, lịch thi công.
4. Nguồn lực + lộ trình → trạng thái đảm bảo, lọc "Thiếu nguồn lực".
5. Nhập danh mục XLSX/CSV (có dòng lỗi, dòng trùng, mã cha) → xem trước → nhập.
6. RACI: khung 12 nhóm → xác nhận thiếu căn cứ bị chặn → đủ thì được → kiểm tra tỷ trọng.
7. Sơ đồ: mẫu theo ảnh → kéo khối → zoom/vừa màn hình → tải SVG/PNG/PDF.
8. Tài chính: phát sinh, doanh thu, chi phí, hóa đơn (quy tắc thu/giữ lại) → P&L, công nợ, quá hạn.
9. Tệp đính kèm: tải lên, xem trước, tải về, xóa; người chỉ xem không tải lên được.
10. Xuất Excel bảng/P&L/toàn gói (đọc lại bằng exceljs), PDF báo cáo gói.
11. Phân quyền: Nhập liệu không thấy P&L và trường giá trị; Quản lý gói gán thành viên trong phạm vi quyền; người ngoài gói không thấy gói (API 403/404).
12. Hai người cùng sửa một bản ghi → người sau nhận 409.

### 10.7 Lệnh và cổng CI
- `pnpm typecheck` · `pnpm test` (shared + golden + api + web unit) · `pnpm codegen && git diff --exit-code` · `pnpm --filter @goithau/web build`.
- CI (GitHub Actions): Postgres 16 service (UTF8, `TZ=Asia/Ho_Chi_Minh`) → install → `prisma generate` → typecheck → codegen diff → `migrate deploy` → nạp bộ dữ liệu đào tạo → test → build web. Luôn đọc số test bị bỏ qua (phải = 0).
- Playwright chạy trước mỗi lần phát hành lên production (và trong CI khi có thể).

### 10.8 Rà soát tương đương — mẫu ghi nhận (`docs/RA_SOAT_TUONG_DUONG.md`)
Theo từng phân hệ, liệt kê đủ các lớp của v8: `workflowPages` ghi đè, `extendedCell` trước `valueCell`, `featureLabels`, nhãn ghi đè theo loại trong `registerTable`, `formNote`, `relatedEditor`, `bindBidEditor`, ghi chú `notes`/`help`, văn bản panel.

| Mục | Mức | Nội dung | Trạng thái |
|---|---|---|---|
| P-1 | A | (thiếu chức năng người dùng thấy) | Đã sửa / Chờ quyết / Chưa làm (lý do) |
| P-2 | B | (hành vi hoặc số liệu khác) | … |
| P-3 | C | (nhãn, chi tiết nhỏ) | … |

Mức: **A** = thiếu chức năng; **B** = hành vi/số liệu khác (ghi rõ nếu mất dữ liệu hoặc bảo mật); **C** = nhãn/chi tiết. Cuối tài liệu: số test, phần chưa kiểm bằng mắt, việc còn lại.

---

## 11. Lộ trình triển khai
Ước tính cho **1 lập trình viên + trợ lý AI** (nhịp như ACTES). Tổng công ≈ **30–38 ngày**; lịch đến go-live ≈ **7–8 tuần** (gồm thời gian UAT, đào tạo, cấu hình quyền cùng người dùng). Đường găng: registry → codegen → bộ máy sổ / pipeline → bundle / digest → UI dùng chung → các trang phân hệ → UAT. Rà soát tương đương là một phần của tiêu chí xong của **từng** phân hệ, không dồn cuối.

| GĐ | Thời lượng | Việc chính | Tiêu chí xong |
|---|---|---|---|
| 0. Khởi động & chốt quyết định | 2–3 ngày | Repo + khung từ ACTES, CI, docker dev, schema-extract, tài liệu quy tắc, gửi §13 | Khung rỗng xanh, §13 được trả lời |
| 1. Lõi dùng chung & sinh mã | 4–5 ngày | registry, codegen, hàm shared, bộ khung golden | Golden xanh, 0 bỏ qua |
| 2. Nền tảng BE + quyền + lát cắt dọc | 5–6 ngày | Schema, auth, quyền, audit, bộ máy sổ, gói/điều kiện, bundle/digest; lát cắt dọc gói → hồ sơ thầu có UI tối thiểu + e2e | Test auth/quyền/lát cắt xanh |
| 3. API nghiệp vụ đầy đủ | 4–5 ngày | 30 sổ, khung mẫu, sơ đồ, nhập danh mục, tổng hợp, tệp, workbook | API + quyền + mô hình xanh |
| 4. Frontend | 8–10 ngày (bắt đầu từ lát cắt GĐ2) | Shell, UI dùng chung, mọi trang, sơ đồ, nhập/xuất, đính kèm, quản trị | E2E luồng chính xanh |
| 5. Tương đương & ổn định | 4–5 ngày | So khớp giao diện, so sánh song song, rà soát, bảo mật, hiệu năng, di động, staging, tài liệu | Không còn mục A/B "Chưa làm" |
| 6. UAT, đào tạo, go-live | 3–4 ngày công (1–2 tuần lịch) + 2 tuần hỗ trợ | Production, sao lưu + diễn tập, UAT, đào tạo, cấu hình quyền thật, go-live | UAT ký Phụ lục A |
| Đợt 2 | ≈ 1 tuần | Email nhắc hạn / quá hạn / công nợ | — |

### GĐ 0 — Khởi động và chốt quyết định (2–3 ngày)
- [ ] `git init` (repo riêng tư), nhánh `main` + `release`; copy cấu hình gốc từ ACTES (`package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `.editorconfig`, `.prettierrc`, `.gitattributes` (`*.sh eol=lf`), `.gitignore`, `.dockerignore` (loại `docs`)).
- [ ] Khung `apps/api`: `main.ts`, `app.module.ts`, `common/*`, `health.controller.ts`, `test/db-guard.ts`, `test/global-setup.ts`; bỏ module ACTES; đổi `@actes/*` → `@goithau/*`, cookie `goithau_session`, header `x-goithau-csrf`.
- [ ] Khung `apps/web`: `main.tsx`, `App.tsx`, `ui.tsx`, `theme.ts` (token v8), `lib/api.ts`, `store.tsx`, `feedback.ts`, `prompt.tsx`, `useMediaQuery.ts`, `styles/legacy.css` (từ `style.css` v8).
- [ ] `infra/docker-compose.yml` (postgres 16, minio), `.env.example` có chú thích tiếng Việt.
- [ ] `tools/schema-extract` → `packages/shared/src/registry/schema-v8.json` + test snapshot.
- [ ] `AGENTS.md`, `docs/QUY_TAC_PHAT_TRIEN.md` (mở rộng từ Phụ lục D), `docs/TRIEN_KHAI.md` (bảng trạng thái GĐ + nhật ký quyết định = §13), `docs/RA_SOAT_TUONG_DUONG.md` (khung theo Phụ lục A), `README.md`.
- [ ] CI GitHub Actions chạy được.
- [ ] Gửi §13 cho khách hàng; ghi câu trả lời vào `TRIEN_KHAI.md`.
- **Xong khi**: `pnpm install && pnpm typecheck && pnpm test` xanh; `/api/health` OK; các mục §13 "cần quyết định" đã có câu trả lời (hoặc giữ mặc định có ghi nhận).

### GĐ 1 — Lõi dùng chung, sinh mã, golden (4–5 ngày)
- [ ] `registry/overrides.ts`: tên bảng/model, `REGISTER_MODULE`, trường cũ không tạo cột, `LOOKUP_FIELDS`, CHECK liên trường, chỉ mục duy nhất, quan hệ cha–con, bản đồ phụ thuộc.
- [ ] `tools/codegen`: khối Prisma domain, `checks.sql`, `triggers.sql`, `generated/{types,zod,mappers,options}.ts`; lệnh `pnpm codegen`.
- [ ] Port hàm thuần (giữ tên v8): `text`, `datetime`, `format`, `calc`, `progress`, `bid`, `validation`, `rules`, `prepareWrite`, `forms`, `refs`, `catalogImport`, `diagram`, `raci`, `dashboard` (cảnh báo, `matches`, sắp xếp), `access` (`can`, chuẩn hóa quyền).
- [ ] `golden/`: loader v8, đồng hồ cố định, oracle ghi, bộ sinh dữ liệu LCG; test theo §10.3.
- **Xong khi**: golden xanh, 0 bỏ qua; `pnpm codegen` ổn định.

### GĐ 2 — CSDL, nền tảng BE, quyền, lát cắt dọc (5–6 ngày)
- [ ] `schema.prisma` (13 bảng hệ thống + 31 bảng sinh), migration `init` + CHECK + trigger + chỉ mục; `seed.ts`.
- [ ] `auth.module` (đăng nhập, `auth_throttle`, hết hạn phiên, buộc đổi mật khẩu, đổi mật khẩu thu hồi phiên).
- [ ] `AccessService`, `ROUTE_RULES`, `perm_version`; `admin.module` (người dùng, vai trò, gán, ma trận hiệu lực).
- [ ] `AuditService` (module, trước/sau, `search_norm`).
- [ ] Bộ máy sổ: `GenericDelegate`, pipeline §7.4, `row-mapper` §7.5, `recordPatch`, `data_version`, digest.
- [ ] Gói: tạo/sửa/xóa mềm/khôi phục, điều kiện, chuyển giai đoạn, bundle, versions.
- [ ] **Lát cắt dọc**: sổ `docs` (hồ sơ thầu + dự báo) chạy đầu–cuối với UI tối thiểu (shell, đăng nhập, Danh mục, Trang gói tab Tổng quan + Pháp lý) + Playwright đầu tiên (tạo gói → điều kiện → hồ sơ thầu → chuyển giai đoạn; 2 vai trò; nhật ký).
- **Xong khi**: test API auth + ma trận quyền + lát cắt xanh; e2e lát cắt xanh.

### GĐ 3 — API nghiệp vụ đầy đủ (4–5 ngày)
- [ ] 29 sổ còn lại qua bộ máy sổ (hook phụ thuộc, bất biến sơ đồ, quy tắc đợt/báo cáo, hóa đơn).
- [ ] Khung bộ phận, khung RACI, sơ đồ mẫu/từ dữ liệu, di chuyển khối (gộp nhật ký), nhập danh mục (`dryRun`).
- [ ] Digest, Tổng quan, P&L, sổ toàn danh mục, API nhật ký.
- [ ] `files.module` (MinIO/ổ đĩa, xem trước an toàn), workbook gói.
- [ ] Test: tích hợp mọi sổ, đồng thời, quyền sinh tự động, kiểm thử dựa trên mô hình.
- **Xong khi**: toàn bộ test API xanh; kiểm thử mô hình 0 sai khác.

### GĐ 4 — Frontend (8–10 ngày, gối từ GĐ2)
- [ ] Shell hoàn chỉnh (sidebar v8, breadcrumb, Ctrl+K, làm mới, phiên bản), đăng nhập, tài khoản.
- [ ] Store đầy đủ (bundle, digest, versions, quyền, 409).
- [ ] UI dùng chung §8.5 (`RegisterTable`, `RecordDialog`, `FieldInput`, `RelatedEditor`, `Filters`, `Pill`, `KpiCard`, `Panel`, `Track`, `StageChart`, `AlertList`, `TimelineGantt`, `OrgTree`, `ExportButton`).
- [ ] Trang §8.6: Tổng quan, Danh mục, Trang gói (11 tab + Thành viên), 10 trang phân hệ, P&L, Nhật ký.
- [ ] Sơ đồ (2–3 ngày): SVG, kéo, zoom/vừa màn hình, xuất SVG/PNG/PDF, sửa X/Y trên điện thoại.
- [ ] Nhập danh mục (exceljs, xem trước, mẫu XLSX/CSV); đính kèm; xuất Excel từng bảng; PDF báo cáo gói / P&L.
- [ ] Quản trị: người dùng, vai trò (lưới), gán, ma trận hiệu lực, nhật ký hệ thống, thùng rác, cài đặt.
- [ ] Playwright §10.6 ở 1440/390/360px.
- **Xong khi**: e2e xanh, không lỗi console; kiểm tra tay 1440 và 390px.

### GĐ 5 — Tương đương và ổn định (4–5 ngày)
- [ ] So khớp giao diện tự động cho mọi trang/bảng (§10.5).
- [ ] So sánh song song + `SO_SANH_BAN_THAT.md`; rà soát từng lớp + `RA_SOAT_TUONG_DUONG.md`; sửa lệch.
- [ ] Bảo mật, hiệu năng (dữ liệu giả lập), di động.
- [ ] `docs/fixtures/dao-tao-v8.json` + staging chạy (`APP_TODAY`).
- [ ] `VAN_HANH.md`, `HUONG_DAN_SU_DUNG.md` (+ trang "Hướng dẫn sử dụng"), `HUONG_DAN_PHAN_QUYEN.md`, `CHANGELOG.md`.
- **Xong khi**: không còn mục mức A/B "Chưa làm"; hiệu năng đạt; staging sẵn sàng UAT.

### GĐ 6 — UAT, đào tạo, go-live (3–4 ngày công; 1–2 tuần lịch) + 2 tuần hỗ trợ
- [ ] Stack production trên Portainer (theo nhánh `release`), TLS, biến môi trường, MinIO, sao lưu + **diễn tập khôi phục** (RPO 24 giờ, RTO 4 giờ).
- [ ] UAT trên staging theo Phụ lục A với người dùng nghiệp vụ; sửa lỗi; ký từng dòng.
- [ ] Đào tạo theo vai trò (quản trị, quản lý gói, nhập liệu, tài chính, lãnh đạo) trên staging.
- [ ] Tạo tài khoản thật, vai trò và gán quyền thực tế cùng khách hàng; kiểm bằng ma trận hiệu lực.
- [ ] Go-live: thông báo ngừng dùng bản ChatGPT Sites; theo dõi 2 tuần (lỗi 5xx, thời gian phản hồi, phản hồi người dùng, `job_runs`).
- **Xong khi**: UAT ký Phụ lục A; diễn tập khôi phục đạt; bàn giao tài liệu vận hành.

### Đợt 2 — Email nhắc hạn (≈ 1 tuần, sau go-live)
`email_outbox` + job theo quy tắc `overdue` của v8 (sắp đến hạn/quá hạn theo phân hệ, công nợ quá hạn ngoài giữ lại); người nhận theo thành viên gói và vai trò; SMTP, SPF/DKIM, `MAIL_ENABLED`, `MAIL_DAILY_LIMIT`, `MAIL_SEND_FROM` như ACTES.

---

## 12. Hạ tầng, triển khai và vận hành

### 12.1 Topology
- Copy `infra/` của ACTES, đổi tên dự án Compose thành `act-goithau`.
- `docker-compose.yml` (dev): postgres 16 (TZ Asia/Ho_Chi_Minh, healthcheck), minio (ảnh đã ghim). Bỏ redis.
- `docker-compose.prod.yml`: `api` ×2 (healthcheck `/api/health`, chạy `prisma migrate deploy && tsx src/main.ts`), `worker` ×1 (chờ api healthy), `web` (Nginx: SPA + proxy `/api`, chọn TLS/HTTP theo chứng chỉ có sẵn, header bảo mật), `backup` (pg_dump hằng ngày, giữ 30 ngày), `backup-files` (mc mirror hằng ngày, chỉ thêm không xóa).
- Nếu chung máy chủ với ACTES: cổng `HTTP_PORT/HTTPS_PORT` riêng, volume/CSDL/bucket/thư mục backup riêng.

### 12.2 Biến môi trường (`.env.example`, mỗi biến có chú thích tiếng Việt)
`TZ`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL`, `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_BUCKET`, `FILES_DIR`, `PUBLIC_APP_URL`, `COOKIE_SECURE`, `SESSION_MAX_AGE_HOURS`, `TRUST_PROXY`, `LOGIN_MAX_FAILURES`, `LOGIN_LOCK_MINUTES`, `UPLOAD_MAX_MB`, `ADMIN_EMAIL` (seed), `APP_VERSION`, `APP_TODAY` (chỉ test/staging/đào tạo), `TLS_CERT_DIR`, `HTTP_PORT`, `HTTPS_PORT`, `POSTGRES_BIND`, `POSTGRES_HOST_PORT`, `BACKUP_DIR`, `MINIO_IMAGE`, `MC_IMAGE`; đợt 2: `MAIL_ENABLED`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `MAIL_DAILY_LIMIT`, `MAIL_SEND_FROM`. Biến mới phải cập nhật đồng thời `.env.example`, khối env của compose prod, `VAN_HANH.md` và env Playwright.

### 12.3 Môi trường và quy trình phát hành
- **dev**: máy lập trình (Postgres Docker, api `tsx`, Vite HMR).
- **staging/đào tạo**: stack Portainer theo nhánh `main` (tự triển khai khi push), `APP_TODAY` cố định, nạp bộ dữ liệu đào tạo; dùng cho UAT và đào tạo.
- **production**: stack Portainer theo nhánh `release` (khác ACTES — §13 #22): chỉ cập nhật `release` khi staging đã kiểm và Playwright xanh; migration theo expand/contract; quay lui bằng `git revert` trên `release`.
- CI GitHub Actions chạy ở mọi push/PR (§10.7).

### 12.4 Sao lưu, khôi phục, giám sát
- `pg_dump -Fc` hằng ngày giữ 30 ngày + `mc mirror` tệp hằng ngày; sao chép thư mục backup ra ngoài máy chủ mỗi ngày; RPO ≈ 24 giờ, RTO ≤ 4 giờ.
- Khôi phục: dừng api/worker → `pg_restore --clean --if-exists` → `mc mirror --overwrite` tệp → khởi động; **diễn tập hằng tháng** trên máy thử.
- Giám sát: `/api/health`, healthcheck container, `job_runs`, nhật ký ứng dụng dạng JSON có `requestId`; endpoint ghi lỗi phía trình duyệt (`POST /api/client-errors`, chỉ ghi log).
- Tài liệu `VAN_HANH.md` (theo mẫu ACTES): khởi động/dừng, TLS, triển khai qua Portainer, sao lưu/khôi phục, sự cố thường gặp, quản trị người dùng & ma trận quyền, checklist UAT.

### 12.5 Dữ liệu dài hạn
- Nhật ký không giới hạn; phân vùng theo tháng khi lớn.
- Gói "Đã đóng" giữ hiển thị như v8 (lọc theo giai đoạn); tệp đính kèm của gói xóa vĩnh viễn được xóa khỏi MinIO bởi job dọn dẹp sau 30 ngày.

---

## 13. Quyết định cần khách hàng duyệt và rủi ro
Mặc định **giữ nguyên hành vi v8**. Các mục "Chờ duyệt" cần trả lời trước GĐ 3; câu trả lời ghi vào `docs/TRIEN_KHAI.md` (nhật ký quyết định).

| # | Hiện trạng v8 | Đề xuất | Trạng thái |
|---|---|---|---|
| 1 | Lưu localStorage; Sao lưu/Nhập bản sao JSON; dải "Dữ liệu cục bộ"; hộp "Dữ liệu & chia sẻ" | Bỏ — thay bằng CSDL máy chủ, sao lưu máy chủ, xuất Excel/workbook | Đã chốt 01/12/2026 |
| 2 | Nút Hiện/Ẩn dữ liệu minh họa (5 gói mẫu, bật mặc định) | Bỏ ở production; bộ dữ liệu đào tạo ở staging | Chờ duyệt |
| 3 | Xóa gói = xóa vĩnh viễn kèm toàn bộ bản ghi | Xóa mềm → Thùng rác (quản trị khôi phục/xóa vĩnh viễn); khôi phục bị chặn nếu mã đã có gói khác dùng | Chờ duyệt |
| 4 | Nhật ký 1.000 dòng, không có người sửa | Không giới hạn; ghi người thực hiện, IP, trước/sau; lọc theo quyền phân hệ | Chờ duyệt |
| 5 | Chỉ phát hiện xung đột giữa các thẻ trình duyệt | Khóa lạc quan `version` (409) + thông báo tải lại; làm mới ngầm 60 giây | Chờ duyệt |
| 6 | Trường cũ đã ẩn khỏi biểu mẫu (`project.unit`, `resources.ready/work/owner`, `docs.owner`, `tasks.owner/weight/plan/actual/status/start/due/done`) | Không tạo cột (không có dữ liệu cũ); hàm tính giữ nhánh xử lý giá trị trống | Chờ duyệt |
| 7 | Tiến độ chung = bình quân đơn giản các công việc dù màn hình có "Tỷ trọng hạng mục" | Giữ nguyên; đề xuất đợt sau tính theo tỷ trọng khối lượng | **Cần quyết định** |
| 8 | Tỷ trọng RACI dùng kiểu tiền → chỉ nhận số nguyên % | Giữ nguyên hoặc cho số lẻ | **Cần quyết định** |
| 9 | Báo cáo ngày cho phép ngày tương lai | Giữ nguyên hoặc chặn ngày > hôm nay | **Cần quyết định** |
| 10 | Mỗi lần kéo khối sơ đồ ghi 1 dòng nhật ký | Giữ; gộp các lần kéo liên tiếp cùng khối trong 1 phút | Chờ duyệt |
| 11 | Trường giá trị của gói và KPI tiền không phân quyền | Xem/sửa theo quyền `finance`; không có quyền thấy "—" và không ghi đè được (§6.4) | **Cần quyết định** |
| 12 | Hồ sơ chỉ là link http/https | Giữ link + thêm tệp đính kèm | Đã chốt 01/12/2026 |
| 13 | Nhập danh mục bằng bộ giải nén ZIP tự viết | exceljs; giữ quy tắc khớp tiêu đề, bỏ trùng mã, 2.000 dòng / 8 MB; thêm mẫu XLSX có danh sách chọn | Chờ duyệt |
| 14 | Mã gói không bắt buộc (duy nhất khi có); "Hình thức đấu thầu" bắt buộc nhưng không ảnh hưởng dự báo | Giữ nguyên | Giữ nguyên |
| 15 | Không có chính sách phiên/mật khẩu (ACTES để phiên vô hạn cho giống bản cũ) | Phiên hết hạn sau 30 ngày không dùng; mật khẩu ≥ 8 ký tự; buộc đổi lần đầu; khóa tạm 15 phút sau 5 lần sai | **Cần quyết định** |
| 16 | Không có phân quyền nên mọi giá trị tổng hợp đều hiện | Quy tắc hiển thị giá trị tổng hợp liên phân hệ theo bảng §6.5 | **Cần quyết định** |
| 17 | — | Chỉnh từng ô quyền cho từng người × gói ngoài vai trò? Mặc định **không** (tạo vai trò riêng); nếu cần thêm bảng ngoại lệ chỉ cấp thêm (+1–2 ngày) | **Cần quyết định** |
| 18 | — | Ma trận không có quy tắc "cấm" (chỉ cộng quyền) | Chấp nhận |
| 19 | Tiêu đề sinh của đợt/báo cáo/lộ trình/định mức lưu cố định lúc ghi, không cập nhật khi đổi tên nguồn | Giữ nguyên | Giữ nguyên |
| 20 | Số trong JS | Khối lượng lưu `double precision` (giống số JS), tiền `numeric(18,0)` | Kỹ thuật — đã chọn |
| 21 | Ngày so sánh dạng chuỗi | Giữ; không áp quy tắc 08:00/17:30 của ACTES | Kỹ thuật — đã chọn |
| 22 | — | Production triển khai theo nhánh `release` (staging theo `main`), khác ACTES (mọi commit `main` đều triển khai) | Chờ duyệt |
| 23 | — | Tách quyền "Điều kiện & chuyển giai đoạn" khỏi "Thông tin gói" | Chờ duyệt |

**Rủi ro khác**
- (a) Cấu hình v8 sửa đè nhiều lớp → luôn dùng schema hiệu lực trích bằng `vm`; test snapshot bảo vệ.
- (b) Yêu cầu phân quyền phát sinh → chốt danh mục phân hệ ở GĐ0; mọi thay đổi qua bảng quyết định.
- (c) Báo cáo ngày tăng nhanh → theo dõi kích thước bundle; tải báo cáo theo đợt khi vượt ngân sách.
- (d) Người dùng tiếp tục nhập dữ liệu thật vào v8 → thông báo ngay; phương án §9.4.
- (e) Đường dẫn ChatGPT Sites cũ vẫn mở sau go-live → thông báo chuyển hệ thống; nếu được, cập nhật v8 hiển thị dải "Đã chuyển sang hệ thống mới tại <địa chỉ>".
- (f) Một người duyệt mã → giới hạn mức song song; lát cắt dọc sớm để phát hiện sai kiến trúc.
- (g) Mất điện/hỏng đĩa máy chủ → UPS, RAID, bản sao lưu ngoài máy chủ, diễn tập khôi phục.

---

## 14. Xác minh kế hoạch
Khi triển khai xong, kiểm tra theo thứ tự:
1. `docker compose -f infra/docker-compose.yml -f infra/docker-compose.prod.yml up -d` → `/api/health` OK; đăng nhập quản trị, buộc đổi mật khẩu.
2. `pnpm typecheck && pnpm test` xanh (golden, snapshot schema, API, quyền, mô hình, web unit) — số test bị bỏ qua = 0; `pnpm codegen && git diff --exit-code` sạch.
3. `pnpm --filter @goithau/web test:ui` (Playwright) xanh ở 1440/390/360px, không lỗi console.
4. Ma trận hiệu lực của 5 hồ sơ quyền khớp mong đợi; thử tay các trường hợp leo thang quyền.
5. So khớp giao diện và so sánh song song với v8: không còn mục mức A/B.
6. Hiệu năng đạt ngưỡng §10.1; diễn tập sao lưu/khôi phục thành công.
7. UAT ký đủ Phụ lục A.

---

## Phụ lục A — Checklist chức năng (nghiệm thu UAT)
Mỗi dòng được người dùng nghiệp vụ kiểm và ký trên staging.

**A.1 Hệ thống (mới)**
- [ ] Đăng nhập/đăng xuất; sai 5 lần bị khóa tạm; buộc đổi mật khẩu lần đầu; đổi mật khẩu thu hồi phiên khác; phiên hết hạn đúng cấu hình.
- [ ] Quản trị: tạo/sửa/khóa người dùng, đặt lại mật khẩu, cờ "Quản trị hệ thống" và "Được tạo gói thầu".
- [ ] Vai trò: tạo, sửa lưới quyền, sao chép; 5 vai trò mẫu đúng §6.9.
- [ ] Gán vai trò theo gói / "Tất cả gói"; tab Thành viên; chống leo thang (§6.6); ma trận hiệu lực đúng.
- [ ] Người không có quyền không thấy gói/phân hệ/trường giá trị; API từ chối khi gọi thẳng.
- [ ] Nhật ký hệ thống; thùng rác (khôi phục, xóa vĩnh viễn); làm mới dữ liệu; 409 khi hai người cùng sửa.

**A.2 Tổng quan và Danh mục**
- [ ] 4 KPI đúng công thức; phân bổ 7 giai đoạn; 5 cảnh báo (quá hạn trước, theo hạn), bấm mở bản ghi.
- [ ] Danh mục: tìm bỏ dấu trên 9 trường, lọc giai đoạn, tiến độ, hạn bàn giao quá hạn tô đỏ, HĐ điều chỉnh (tỷ).

**A.3 Gói thầu**
- [ ] Tạo gói sinh 3 điều kiện GĐ0; mã trùng (bỏ dấu) bị chặn; cặp trạng thái giá ↔ số tiền; VAT → giá HĐ trước VAT; mã để trống được.
- [ ] 17 dòng thông tin; tình trạng pháp lý và thực hiện + "Xem nguồn".
- [ ] Điều kiện: cập nhật, "Không áp dụng" cần lý do, không xóa được, thêm điều kiện; chuyển giai đoạn chỉ khi đủ, sinh điều kiện GĐ sau; GĐ6 khóa.
- [ ] Xóa gói (xóa mềm) và khôi phục; xuất PDF báo cáo gói, workbook gói.

**A.4 Pháp lý & hồ sơ**
- [ ] 28 trường; nhóm "Hồ sơ thầu" hiện 9 trường, "Quy trình chỉ định" chỉ khi Chỉ định; bắt buộc 3 trường; ngày ghi nhận trống → hôm nay.
- [ ] Dự báo phê duyệt hiện trực tiếp trong biểu mẫu, đúng theo bước/hình thức/kịch bản/mốc/điều chỉnh; ngày phê duyệt thực tế.
- [ ] Điều chỉnh "số bước=số ngày" sai định dạng bị chặn; hết hiệu lực < có hiệu lực bị chặn; quá hạn theo hết hiệu lực.
- [ ] Bảng "Thông tin tiến độ pháp lý gói thầu"; tình trạng pháp lý 3 mức.

**A.5 Phân công RACI**
- [ ] 3 sổ; xác nhận thiếu trường/căn cứ/vai trò pháp lý bị chặn với đúng thông điệp.
- [ ] "Bổ sung khung nghiệp vụ" thêm nhóm còn thiếu; ma trận hiển thị R/A/C/I.
- [ ] Kiểm tra tỷ trọng theo (nhóm, kỳ, chỉ tiêu) đủ 4 trạng thái.

**A.6 Sơ đồ tổ chức**
- [ ] Các bên tham gia, bộ phận, nhân sự (cây, chống vòng lặp); "Bổ sung bộ phận mẫu" (7 bộ phận, không trùng).
- [ ] Sơ đồ mẫu theo ảnh và tạo từ dữ liệu (không ghi đè sơ đồ đã có); khối/đường nối với mọi tuỳ chọn; giới hạn toạ độ/kích thước; đường nối không nối Phân khu, cùng sơ đồ.
- [ ] Kéo khối lưu toạ độ; thu/phóng/vừa màn hình/100%; tải SVG/PNG/PDF; sửa X/Y trên điện thoại.

**A.7 Nguồn lực**
- [ ] Cần/đã đảm bảo/thiếu/trạng thái tính từ lộ trình; lọc "Thiếu nguồn lực"; nhân lực thi công.

**A.8 Kế hoạch và tiến độ thi công**
- [ ] Công việc: hạng mục, Đội trưởng/Giám sát đúng vai trò đã phân công, mã duy nhất, mã trước ≠ mã, tổng giao ≤ khối lượng hạng mục, ĐVT tự lấy.
- [ ] Đợt: số đợt duy nhất, tổng ≤ giao, ≥ lũy kế, quy tắc "Hoàn thành" ⇔ ngày hoàn thành + đủ lũy kế.
- [ ] Báo cáo ngày: 1 báo cáo/ngày/đợt, lũy kế ≤ đợt, ≤ ngày hoàn thành; xóa báo cáo của đợt đã hoàn thành bị chặn.
- [ ] Định mức, điều kiện thi công; tình trạng thực hiện HĐ; % kế hoạch đến hôm nay và thực tế; lịch thi công.

**A.9 Phối hợp, Chất lượng, Hoàn công**
- [ ] Sổ chuẩn (lọc trạng thái, nhóm, quá hạn); vướng mắc đồng bộ từ 4 nguồn, sắp đúng.

**A.10 Danh mục & điều khoản**
- [ ] 6 danh mục; nhập CSV/XLSX: khớp tiêu đề, thiếu cột báo lỗi, bỏ dòng trùng, mã hạng mục cha, lỗi "Dòng N · …", xem trước; tải mẫu XLSX/CSV.

**A.11 P&L & công nợ**
- [ ] Công thức `financial`; bảng P&L 12 cột (tô đỏ đúng); 4 KPI; 4 sổ tài chính; quy tắc hóa đơn.

**A.12 Nhật ký**
- [ ] Mọi thao tác ghi đúng tên thao tác v8 + người thực hiện; lọc gói; tìm bỏ dấu; lọc theo quyền phân hệ.

**A.13 Nâng cấp đợt 1**
- [ ] Tệp đính kèm mọi sổ (quyền, giới hạn, xem trước an toàn); Excel từng bảng/P&L/toàn gói (số là số, chặn công thức); PDF báo cáo gói/P&L.

---

## Phụ lục B — Ánh xạ hàm v8 → nơi port

| Hàm / hằng v8 (tệp) | Đích |
|---|---|
| `stages`, `gateTemplates`, `lifecycle`, `issueStates`, `groups`, `projectTabs`, `noInfo`, `priceStates`, `actUnits`, `provinces`, `bidMethods`, `partnerRoles`, `departmentNames`, `personRoles`, `phaseStates`, `countryNames`, `termMilestones`, `termKinds`, `raciGroups`, `diagramKinds`, `diagramColors`, `resourceStates`, `issueTypes` | `shared/constants.ts` (+ `registry/schema-v8.json`) |
| `f`, `title`, `person`, `due`, `state`, `choice`, `desc`, `link`, `amount`, `fields`, `define`, `optionalChoice`, `requiredText`, `qty`, `day`, `areaNote`, `refField`, `priceFields`, `issueFields`, `bidExtras`, `specification`, `registers`, `projectFields`, `catalogTypes`, `editRequired`, `bidKeys`, `featureLabels`, `columnLabels` | `tools/schema-extract` → `shared/registry/*` (không port tay) |
| `bidTimeline` | `shared/bid.ts` (dữ liệu) |
| `esc`, `normalized`, `num`, `vnd`, `tvnd`, `dateText`, `today`, `dateValid`, `validLink`, `shiftDay`, `elapsed`, `sum`, `tranche` | `shared/text.ts`, `shared/format.ts`, `shared/datetime.ts` |
| `overdue`, `progress`, `financial`, `gross`, `balance`, `passed`, `finished`, `gap`, `tone` | `shared/calc.ts` |
| `resourceData`, `latestReports`, `phaseStats`, `taskStats`, `executionStatus`, `weightShare`, `taskLabel`, `taskTimelineRows` | `shared/progress.ts` |
| `stepOverrides`, `bidDayColumn`, `approval`, `bidRecord`, `legalStatus`, `stepLabel` | `shared/bid.ts` |
| `validatedFields`, `monetary`, `numeric` | `shared/validation.ts` (+ zod sinh) |
| `recordRules`, `raciRules`, `diagramRules`, `checks`, `validateLinks`, `validateDiagramLinks`, `assertDeletable`, bất biến của `parseBackup` | `shared/rules.ts` (API chạy trong transaction; web chạy để báo lỗi tức thì) |
| Phần submit của `recordEditor`/`projectEditor` (xóa trường đấu thầu, giữ trường cũ, `linkedTitle`, `stage`, VAT) | `shared/prepareWrite.ts` |
| `wfFields`, `formDefaults`, `formNote` (văn bản) | `shared/forms.ts` |
| `shortRow`, `refsFor`, `linkedTitle`, `lookup`, `projectRows`, `activeItems` | `shared/refs.ts` (web dựng `items` từ bundle) |
| `matches`, sắp xếp sổ, bộ lọc cảnh báo của `dashboard` | `shared/dashboard.ts` |
| `csvRows`, `headerToken`, `catalogHeaders`, `stageCatalog`, `importParents` | `shared/catalogImport.ts`; `excelRows`/`spreadsheetZip` → exceljs ở `web/lib/import-xlsx.ts`; `downloadCatalogTemplate` → `web/lib/export-xlsx.ts` |
| `diagramTemplate`, `diagramNodes`, `diagramFromExisting`, `diagramPort`, `diagramInfo`, `diagramSource`, `fitDiagramScale` | `shared/diagram.ts` |
| `diagramSvg`, `diagramPanel`, `applyDiagramZoom`, `syncDiagramZoom`, `diagramZoomState`, kéo thả, xuất SVG | `web/components/Diagram.tsx` |
| `raciModule` (bảng tỷ trọng) | `shared/raci.ts` + `web/pages/modules/raci.tsx` |
| `setGates`, `projectEditor`, `advance`, `removeEntry`, `seedDepartments`, seed-raci (raci.js) , `diagram-template`/`diagram-existing` | `api/modules/projects.module.ts` |
| `recordEditor`, `catalogImporter`, kéo khối (`pointerup`) | `api/modules/registers.module.ts` + `web/components/RecordDialog.tsx`, `CatalogImport.tsx`, `Diagram.tsx` |
| `change` (nhật ký) | `api/common/core.ts › AuditService` |
| `dashboard`, `catalog`, `projectTable`, `projectPage`, `projectFacts`, `registerPage`, `registerTable`, `valueCell`, `extendedCell`, `timeline`, `financePage`, `historyPage`, `docsModule`, `resourceModule`, `tasksModule`, `organizationModule`, `catalogModule`, `issuesModule`, `orgTree`, `relatedEditor`, `bindBidEditor`, `displayFields`, `modal` | `web/pages/*`, `web/components/*` (+ `api/modules/reports.module.ts` cho dữ liệu tổng hợp) |
| `icon`/`paths`, `pill`, `kpi`, `heading`, `panel`, `track`, `table`, `select`, `searchBox`, `scopeSelect`, `stagePill`, `empty`, `toast` | `web/ui.tsx` + component (`Icon`, `Pill`, `KpiCard`, `PageHead`, `Panel`, `Track`, `Filters`, `feedback.ts`) |
| `seed` | Thay bằng `docs/fixtures/dao-tao-v8.json` + `tools/v8-fixtures` |
| `parseBackup`, `validateLinks` (toàn tập) | `tools/v8-fixtures` (kiểm tra tệp trước khi nạp) + bất biến trong `shared/rules.ts` |
| `blank`, `storage`, `readLocal`, `save`, `mirrorLocal`, `preserveUnreadable`, `restoreAfterReadError`, `mergeBackup`, `importFile`, `exportData`, `downloadLocalFile`, `storageHelp`, `demoBanner`, `demoControls`, `dataBanner`, `missingData`, `isDemo`, `splitLegacyDepartments`, listener `storage` | **Bỏ** (§13 #1, #2, #6) |

---

## Phụ lục C — API
Mọi phản hồi `{success:true, …}`; lỗi `{success:false, message, code?}` với 400 (nghiệp vụ, thông điệp v8) · 401 · 403 · 404 · 409 `CONFLICT` · 413 · 429 `RATE_LIMIT`. Mọi request ghi gửi header `x-goithau-csrf: 1`; tạo mới gửi `requestId`; sửa/xóa gửi `version`.

| Phương thức & đường dẫn | Quyền | Mô tả |
|---|---|---|
| `POST /api/auth/login` | công khai | `{email, password}` → cookie phiên; `mustChangePassword` |
| `POST /api/auth/logout` · `GET /api/auth/me` · `POST /api/auth/change-password` | đã đăng nhập | |
| `GET /api/bootstrap` | đã đăng nhập | Phiên, `serverToday`, quyền, `permVersion`, danh bạ, hằng số, gói + digest |
| `GET /api/versions` | đã đăng nhập | `{serverToday, permVersion, projects:{id: dataVersion}}` |
| `GET /api/projects` | Xem `project` | Danh sách gói được phép (đã có trong bootstrap) |
| `POST /api/projects` | `can_create_project` | Tạo gói (+ điều kiện GĐ0, gán vai trò người tạo) |
| `PUT /api/projects/:id` | Sửa `project` (+ `finance` cho trường giá trị) | Sửa gói |
| `DELETE /api/projects/:id` | Xóa `project` | Xóa mềm |
| `POST /api/projects/:id/advance` | Chuyển giai đoạn (`gates`) | Chuyển giai đoạn |
| `GET /api/projects/:id/bundle` · `GET /api/projects/:id/digest` | Xem `project` | Dữ liệu gói theo phân hệ được Xem + tra cứu |
| `POST /api/projects/:id/seed/departments` | Sửa `organization` | Bổ sung bộ phận mẫu |
| `POST /api/projects/:id/seed/raci` | Sửa `raci` | Bổ sung khung RACI |
| `POST /api/projects/:id/diagrams/:kind/template` · `…/from-existing` | Sửa `organization` | Tạo sơ đồ |
| `PATCH /api/projects/:id/diagram-nodes/:nodeId/position` | Sửa `organization` | Di chuyển khối `{x, y, version}` |
| `GET/POST /api/projects/:id/members` · `DELETE /api/projects/:id/members/:assignmentId` | Xem/Sửa `members` | Thành viên gói (§6.6) |
| `GET /api/projects/:id/export.xlsx` | Xem `project` | Workbook các phân hệ được Xem |
| `POST /api/projects/:id/records/:type` | Sửa phân hệ của `type` | Thêm bản ghi `{fields, requestId}` |
| `PUT /api/projects/:id/records/:type/:recordId` | Sửa phân hệ của `type` | Sửa `{fields, version}` |
| `DELETE /api/projects/:id/records/:type/:recordId` | Xóa phân hệ của `type` | Xóa `{version}` |
| `POST /api/projects/:id/import/:type[?dryRun=1]` | Sửa `catalogs` | Nhập danh mục `{headers, rows, lines}` |
| `GET /api/registers/:type?scope=<id\|all>` | Xem phân hệ của `type` | Bản ghi + phụ thuộc, các gói được phép |
| `GET /api/dashboard?scope=` · `GET /api/finance?scope=` | Xem tương ứng | Tổng hợp |
| `GET /api/audit?projectId&q&page&pageSize` | Xem `history` | Nhật ký gói (lọc phân hệ) |
| `POST /api/files` · `GET /api/files?projectId&recordType&recordId` | Sửa / Xem phân hệ của bản ghi | Tải lên, danh sách |
| `GET /api/files/:id/download` · `GET /api/files/:id/preview` · `DELETE /api/files/:id` | Xem / Xem / Xóa | Tải về, xem trước, xóa mềm |
| `GET/POST/PUT /api/admin/users`, `POST /api/admin/users/:id/reset-password\|lock\|unlock` | Quản trị | Người dùng |
| `GET/POST/PUT/DELETE /api/admin/roles` | Quản trị | Vai trò + lưới quyền |
| `GET/POST/DELETE /api/admin/assignments` · `GET /api/admin/effective/:userId` | Quản trị | Gán vai trò, ma trận hiệu lực |
| `GET /api/admin/audit` · `GET /api/admin/trash` · `POST /api/admin/trash/:id/restore` · `DELETE /api/admin/trash/:id` · `GET/PUT /api/admin/settings` | Quản trị | Nhật ký hệ thống, thùng rác, cài đặt |
| `POST /api/client-errors` | đã đăng nhập | Ghi lỗi phía trình duyệt |
| `GET /api/health` | công khai | Kiểm tra sống |

**`recordPatch`**: `{rows:{[type]:{upsert:Row[], removeIds:string[]}}, projects?:{upsert:Project[], removeIds?:string[]}, digests?:{[projectId]:Digest}, dataVersions?:{[projectId]:number}}`.

---

## Phụ lục D — Quy tắc phát triển rút gọn (cho người tiếp quản và AI)
Mở rộng thành `docs/QUY_TAC_PHAT_TRIEN.md` ở GĐ0; `AGENTS.md` trỏ tới tài liệu đó. Khi yêu cầu mâu thuẫn với quy tắc: nêu mâu thuẫn và hỏi, không tự chọn.
1. Tương đương v8 trước; mọi khác biệt cần khách hàng duyệt và ghi vào nhật ký quyết định.
2. Không bỏ chức năng, không mất dữ liệu; gói chỉ xóa vĩnh viễn qua thùng rác.
3. Chuỗi tiếng Việt giữ nguyên văn (nhãn, tuỳ chọn, thông báo, tên thao tác nhật ký).
4. Registry là nguồn duy nhất: sửa schema → sửa `overrides.ts`/registry → `pnpm codegen` → migration mới; không sửa tay khối sinh.
5. Hàm shared thuần (không Node/DOM/DB), port nguyên văn, có golden test; golden thất bại nếu thiếu mã v8; không di chuyển/xóa `docs/ACT-…-v8`.
6. Quyền kiểm ở API bằng `can()`; giao diện dùng cùng hàm; mọi route khai báo trong `ROUTE_RULES`; mọi thay đổi quyền có test.
7. Mọi thao tác ghi: transaction READ COMMITTED + `advisoryLock('project:<id>')` + kiểm `version` sau khóa + bất biến + nhật ký + `recordPatch` + `data_version`.
8. Hàm shared chỉ nhận dữ liệu đã qua `row-mapper` (không truyền `Decimal`/`Date` của Prisma).
9. `@Inject(Class)` cho mọi tham số constructor (tsx không phát metadata).
10. Không sửa migration đã áp dụng; migration chạy được trên dữ liệu có sẵn; thay đổi phá vỡ dùng expand/contract.
11. Không chạy test API/Playwright vào CSDL không phải máy cục bộ; không commit bí mật, chứng chỉ, dữ liệu thật.
12. Giao diện qua `ui.tsx`; không dùng `window.alert/confirm/prompt`; CSS bổ sung chỉ ở `styles/app.css` (T14 — `legacy.css` đã bỏ); kiểm 1440/390px.
13. Tệp chỉ qua `StorageProvider`; xem trước chỉ loại an toàn với CSP sandbox; xuất Excel chặn công thức.
14. Biến môi trường mới: cập nhật `.env.example`, compose prod, `VAN_HANH.md`, env Playwright.
15. Cập nhật tài liệu cùng code; báo cáo trung thực phần chưa làm/chưa kiểm/bị bỏ qua.
16. Commit `<phạm vi>: <mô tả tiếng Việt>` (vd. `api: thêm bộ máy sổ dùng chung`), `git add` từng tệp; production chỉ cập nhật qua nhánh `release`.


---

## Phụ lục E — Từ điển dữ liệu 31 bảng nghiệp vụ (sinh tự động từ schema hiệu lực v8)

> Sinh bằng script chạy 8 tệp `dist/*.js` của v8 trong `node:vm` (cùng cách `tests/raci.cjs`), nên khớp đúng cấu hình **sau khi** các tệp sửa đè nhau. Khi triển khai, `tools/schema-extract` tạo lại dữ liệu này dưới dạng JSON (`packages/shared/src/registry/schema-v8.json`) để sinh mã; bảng dưới là bản đọc cho người.
>
> **Cột chung mọi bảng nghiệp vụ** (không lặp lại trong từng bảng): `id uuid PK`, `project_id uuid NOT NULL FK → bid_packages(id) ON DELETE CASCADE` (trừ `bid_packages`), `created_at timestamptz`, `created_by uuid FK → users`, `updated_at timestamptz`, `updated_by uuid FK → users`, `version integer NOT NULL DEFAULT 1`. Bảng có mã duy nhất trong gói thêm `code_norm varchar(1000)` (giá trị `normalized(code)` của shared). `stage_gates` thêm `stage smallint` (0–5). `bid_packages` thêm `stage smallint` (0–6), `code_norm`, `data_version bigint`, `deleted_at`, `deleted_by`.
>
> **Quy ước tên**: tên trường Prisma = khóa v8 (giữ nguyên để bộ ánh xạ là đồng nhất), cột CSDL = snake_case của khóa; trường tham chiếu không kết thúc bằng `Id` thêm hậu tố `_id` (vd. `rUnit` → `r_unit_id`). Cột "Bắt buộc": **Có** = bắt buộc mọi lúc; **Có (khi lưu)** = bắt buộc trên biểu mẫu sửa (`editRequired` của v8) — vẫn là bắt buộc với mọi đường ghi của hệ thống mới. Dòng gạch ngang = trường dữ liệu cũ **không tạo cột** (§13 #6).

### E.1 `project` — Gói thầu → bảng `bid_packages` (model `BidPackage`, phân hệ `project`)

Gói thầu không có `columns` riêng; danh sách gói hiển thị: Gói thầu / Chủ đầu tư · Giai đoạn · Phụ trách · Tiến độ · Hạn bàn giao · HĐ điều chỉnh.

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `title` | `title` | text | varchar(1000) | Có | Tên gói thầu |  |
| 2 | `code` | `code` | text | varchar(1000) |  | Mã gói thầu | Không bắt buộc; duy nhất toàn hệ thống theo `code_norm` (bỏ dấu), bỏ qua gói đã xóa mềm |
| 3 | `client` | `client` | text | varchar(1000) | Có | Tên doanh nghiệp CĐT theo Giấy phép ĐKKD |  |
| 4 | `taxId` | `tax_id` | text | varchar(1000) |  | Mã số ĐKKD / MST |  |
| 5 | `investment` | `investment` | text | varchar(1000) |  | Tên dự án theo giấy phép đầu tư |  |
| 6 | `mainWork` | `main_work` | textarea | varchar(8000) | Có (khi lưu) | Nội dung công việc chính của gói thầu |  |
| 7 | `leadUnit` | `lead_unit` | select | varchar(200), CHECK danh sách | Có (khi lưu) | Đơn vị chủ trì | danh sách `project.leadUnit` (11 giá trị, Phụ lục F) |
| 8 | `province` | `province` | select | varchar(200), CHECK danh sách | Có (khi lưu) | Tỉnh / Thành phố | danh sách `project.province` (34 giá trị, Phụ lục F) |
| 9 | `site` | `site` | text | varchar(1000) |  | Địa điểm công trường |  |
| 10 | `contractRef` | `contract_ref` | text | varchar(1000) |  | Số hợp đồng |  |
| 11 | `signedDate` | `signed_date` | date | date |  | Ngày ký hợp đồng |  |
| 12 | `owner` | `owner` | text | varchar(1000) |  | Chỉ huy trưởng / QLDA |  |
| 13 | `estimateStatus` | `estimate_status` | select | varchar(200), CHECK danh sách |  | Giá dự toán gói thầu gồm VAT · trạng thái | "Chưa có thông tin" / "Dự kiến" / "Chính thức"; Khác "Chưa có thông tin" ⇔ có số tiền gồm VAT |
| 14 | `estimateGross` | `estimate_gross` | moneyOptional | numeric(18,0) NULL |  | Giá dự toán gói thầu gồm VAT (đồng) |  |
| 15 | `bidStatus` | `bid_status` | select | varchar(200), CHECK danh sách |  | Giá dự thầu gồm VAT · trạng thái | "Chưa có thông tin" / "Dự kiến" / "Chính thức"; Khác "Chưa có thông tin" ⇔ có số tiền gồm VAT |
| 16 | `bidGross` | `bid_gross` | moneyOptional | numeric(18,0) NULL |  | Giá dự thầu gồm VAT (đồng) |  |
| 17 | `contractStatus` | `contract_status` | select | varchar(200), CHECK danh sách | Có (khi lưu) | Giá hợp đồng gồm VAT · trạng thái | "Chưa có thông tin" / "Dự kiến" / "Chính thức"; Khác "Chưa có thông tin" ⇔ có số tiền gồm VAT; bắt buộc khi sửa |
| 18 | `contractGross` | `contract_gross` | moneyOptional | numeric(18,0) NULL |  | Giá hợp đồng gồm VAT (đồng) |  |
| 19 | `contractVat` | `contract_vat` | moneyOptional | numeric(18,0) NULL |  | Tiền VAT của giá hợp đồng (đồng) | Cần Giá HĐ gồm VAT và ≤ giá đó |
| 20 | `contract` | `contract` | money | numeric(18,0) NOT NULL DEFAULT 0 |  | Giá hợp đồng trước VAT dùng cho P&L (đồng) | Có VAT → tự tính = Giá HĐ gồm VAT − VAT; dùng cho P&L |
| 21 | `startStatus` | `start_status` | select | varchar(200), CHECK danh sách | Có (khi lưu) | Ngày bắt đầu · trạng thái | "Chưa có thông tin" / "Kế hoạch" |
| 22 | `start` | `start` | date | date |  | Ngày bắt đầu | Hạn hoàn thành ≥ ngày bắt đầu |
| 23 | `dueStatus` | `due_status` | select | varchar(200), CHECK danh sách | Có (khi lưu) | Ngày hoàn thành · trạng thái | "Chưa có thông tin" / "Kế hoạch" / "Yêu cầu của CĐT" |
| 24 | `due` | `due` | date | date |  | Ngày hoàn thành |  |
| 25 | `budget` | `budget` | money | numeric(18,0) NOT NULL DEFAULT 0 |  | Ngân sách chi phí trước VAT (đồng) |  |
| 26 | `remaining` | `remaining` | moneyOptional | numeric(18,0) NULL |  | Chi phí ước tính còn lại trước VAT (đồng) | Trống = null → không dự báo P&L |
| 27 | ~~`unit`~~ | — | text | — | | ~~Đơn vị thực hiện (dữ liệu cũ)~~ | **Không tạo cột** — trường cũ đã ẩn khỏi biểu mẫu v8 |
| 28 | `notes` | `notes` | textarea | varchar(8000) |  | Phạm vi / Ghi chú |  |

### E.2 `gates` — Điều kiện chuyển giai đoạn → bảng `stage_gates` (model `StageGate`, phân hệ `gates`)

Nút thêm: "Thêm điều kiện"

Cột hiển thị trong bảng: Nội dung (`title`) · Phụ trách (`owner`) · Hạn xử lý (`due`) · Trạng thái (`status`) · Hồ sơ (`link`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `title` | `title` | text | varchar(1000) | Có | Điều kiện |  |
| 2 | `owner` | `owner` | text | varchar(1000) |  | Người phụ trách |  |
| 3 | `due` | `due` | date | date |  | Hạn xử lý |  |
| 4 | `status` | `status` | select | varchar(200), CHECK danh sách | Có | Trạng thái | "Chưa đạt" / "Đạt" / "Không áp dụng" |
| 5 | `link` | `link` | url | varchar(1000), CHECK http(s) |  | Liên kết minh chứng (http/https) |  |
| 6 | `notes` | `notes` | textarea | varchar(8000) |  | Căn cứ xác nhận / Lý do không áp dụng | Bắt buộc khi trạng thái = "Không áp dụng" |

### E.3 `docs` — Pháp lý & hồ sơ → bảng `legal_documents` (model `LegalDocument`, phân hệ `docs`)

Nút thêm: "Thêm hồ sơ" · Mô tả: "Theo dõi phiên bản, thời hạn và tình trạng phê duyệt hồ sơ của từng gói thầu."

Cột hiển thị trong bảng: Nội dung (`title`) · Nhóm (`kind`) · Phụ trách (`owner`) · Ngày nộp (`submitted`) · Có hiệu lực (`effective`) · Hết hiệu lực (`expiry`) · Hạn xử lý (`due`) · Trạng thái (`status`) · Hồ sơ (`link`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `title` | `title` | text | varchar(1000) | Có | Tên hồ sơ |  |
| 2 | `kind` | `kind` | select | varchar(200), CHECK danh sách | Có | Nhóm hồ sơ | danh sách `docs.kind` (8 giá trị, Phụ lục F); "Hồ sơ thầu" mở 9 trường đấu thầu |
| 3 | `ref` | `ref` | text | varchar(1000) |  | Số hiệu / Phiên bản |  |
| 4 | ~~`owner`~~ | — | text | — | | ~~Người phụ trách~~ | **Không tạo cột** — trường cũ đã ẩn khỏi biểu mẫu v8 |
| 5 | `due` | `due` | date | date |  | Hạn nộp / Ngày hết hiệu lực |  |
| 6 | `status` | `status` | select | varchar(200), CHECK danh sách | Có | Trạng thái | danh sách `docs.status` (6 giá trị, Phụ lục F) |
| 7 | `link` | `link` | url | varchar(1000), CHECK http(s) |  | Liên kết hồ sơ (http/https) |  |
| 8 | `notes` | `notes` | textarea | varchar(8000) |  | Ghi chú |  |
| 9 | `ownerId` | `owner_id` | ref | uuid, FK |  | Người phụ trách | → `project_people`; Nhân sự của gói (`project_people`) |
| 10 | `partner` | `partner` | text | varchar(1000) |  | Đối tác |  |
| 11 | `unit` | `unit` | text | varchar(1000) |  | Đơn vị |  |
| 12 | `duty` | `duty` | text | varchar(1000) |  | Nhiệm vụ |  |
| 13 | `submitted` | `submitted` | date | date |  | Ngày nộp |  |
| 14 | `effective` | `effective` | date | date |  | Ngày có hiệu lực |  |
| 15 | `expiry` | `expiry` | date | date |  | Ngày hết hiệu lực | ≥ Ngày có hiệu lực; < hôm nay → quá hạn (trừ gói đã đóng) |
| 16 | `issueDate` | `issue_date` | date | date |  | Ngày phát sinh |  |
| 17 | `issue` | `issue` | textarea | varchar(8000) |  | Vướng mắc |  |
| 18 | `solution` | `solution` | textarea | varchar(8000) |  | Đề xuất / Phương án xử lý |  |
| 19 | `resolution` | `resolution` | textarea | varchar(8000) |  | Tiến độ giải quyết |  |
| 20 | `bidMethod` | `bid_method` | select | varchar(200), CHECK danh sách |  | Hình thức lựa chọn nhà thầu | danh sách `docs.bidMethod` (4 giá trị, Phụ lục F); Bắt buộc khi nhóm = "Hồ sơ thầu"; nhóm khác → xóa trường |
| 21 | `bidChannel` | `bid_channel` | select | varchar(200), CHECK danh sách |  | Hình thức đấu thầu | "Qua mạng" / "Trực tiếp"; Bắt buộc khi nhóm = "Hồ sơ thầu"; không ảnh hưởng dự báo |
| 22 | `directMode` | `direct_mode` | select | varchar(200), CHECK danh sách |  | Quy trình chỉ định | "Thông thường" / "Rút gọn"; Chỉ hiện khi hình thức = "Chỉ định" |
| 23 | `bidScenario` | `bid_scenario` | select | varchar(200), CHECK danh sách |  | Kịch bản số ngày | "Thông thường" / "Nhanh" |
| 24 | `bidStep` | `bid_step` | select | varchar(200), CHECK danh sách |  | Tiến độ pháp lý đấu thầu hiện tại | danh sách `docs.bidStep` (21 giá trị, Phụ lục F); Bắt buộc khi nhóm = "Hồ sơ thầu"; lưu dạng chuỗi "1"…"21" |
| 25 | `bidDate` | `bid_date` | date | date |  | Ngày trên hồ sơ / ngày ghi nhận bước | Hồ sơ thầu để trống → hôm nay |
| 26 | `bidDateBasis` | `bid_date_basis` | select | varchar(200), CHECK danh sách |  | Mốc ngày ghi nhận | "Đã hoàn thành bước" / "Bắt đầu bước" |
| 27 | `approvalDate` | `approval_date` | date | date |  | Ngày phê duyệt kết quả thực tế |  |
| 28 | `bidOverrides` | `bid_overrides` | textarea | varchar(8000) |  | Điều chỉnh số ngày lịch theo bước (mỗi dòng: số bước=số ngày) | Mỗi dòng "số bước=số ngày" (bước 1–21, ≤ 3650 ngày, mỗi bước 1 lần) |

### E.4 `raci` — Phân công nhiệm vụ RACI → bảng `raci_tasks` (model `RaciTask`, phân hệ `raci`)

Nút thêm: "Thêm nhóm nhiệm vụ"

Cột hiển thị trong bảng: Nội dung (`title`) · Nhóm (`kind`) · R · Thực hiện (`rUnit`) · A · Chịu trách nhiệm (`aUnit`) · Trạng thái (`status`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `title` | `title` | text | varchar(1000) | Có | Nhiệm vụ / Phạm vi đầu ra |  |
| 2 | `kind` | `kind` | select | varchar(200), CHECK danh sách |  | Nhóm nghiệp vụ | danh sách `raci.kind` (12 giá trị, Phụ lục F) |
| 3 | `rUnit` | `r_unit_id` | ref | uuid, FK |  | R — Đơn vị chủ trì thực hiện | → `project_parties` |
| 4 | `rOthers` | `r_others` | textarea | varchar(8000) |  | R — Các đơn vị cùng thực hiện (ghi rõ phần việc) |  |
| 5 | `aUnit` | `a_unit_id` | ref | uuid, FK |  | A — Một đơn vị chịu trách nhiệm cuối cùng | → `project_parties` |
| 6 | `cUnits` | `c_units` | textarea | varchar(8000) |  | C — Đơn vị cần tham vấn |  |
| 7 | `iUnits` | `i_units` | textarea | varchar(8000) |  | I — Đơn vị cần được thông báo |  |
| 8 | `ownerId` | `owner_id` | ref | uuid, FK |  | Đầu mối phối hợp | → `project_people` |
| 9 | `output` | `output` | textarea | varchar(8000) |  | Đầu ra / Tiêu chí hoàn thành |  |
| 10 | `handoff` | `handoff` | textarea | varchar(8000) |  | Cơ chế phối hợp / Điểm bàn giao |  |
| 11 | `escalation` | `escalation` | textarea | varchar(8000) |  | Thẩm quyền xử lý / Cấp giải quyết khi vướng mắc |  |
| 12 | `due` | `due` | date | date |  | Hạn đầu ra |  |
| 13 | `docId` | `doc_id` | ref | uuid, FK |  | Căn cứ hồ sơ / phân công | → `legal_documents` |
| 14 | `link` | `link` | url | varchar(1000), CHECK http(s) |  | Liên kết căn cứ bổ sung |  |
| 15 | `status` | `status` | select | varchar(200), CHECK danh sách | Có | Trạng thái | "Dự thảo" / "Chờ xác nhận" / "Đã xác nhận"; "Đã xác nhận" cần R, A, Đầu ra, Người xác nhận, Ngày xác nhận + căn cứ (hồ sơ hoặc link) |
| 16 | `owner` | `owner` | text | varchar(1000) |  | Người xác nhận |  |
| 17 | `confirmed` | `confirmed` | date | date |  | Ngày xác nhận |  |
| 18 | `notes` | `notes` | textarea | varchar(8000) |  | Ghi chú |  |

### E.5 `raciFlow` — Luồng hồ sơ & chứng từ → bảng `raci_flows` (model `RaciFlow`, phân hệ `raci`)

Nút thêm: "Thêm luồng hồ sơ"

Cột hiển thị trong bảng: Nội dung (`title`) · Nhiệm vụ RACI (`raciId`) · Lập / Gửi (`fromUnit`) · Kiểm tra (`checkUnit`) · Ký / Phát hành (`signUnit`) · Nhận / Lưu (`toUnit`) · Trạng thái (`status`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `title` | `title` | text | varchar(1000) | Có | Tên luồng / Bộ hồ sơ |  |
| 2 | `raciId` | `raci_id` | ref | uuid, FK |  | Nhiệm vụ RACI liên quan | → `raci_tasks` |
| 3 | `kind` | `kind` | select | varchar(200), CHECK danh sách |  | Nhóm chứng từ | danh sách `raciFlow.kind` (8 giá trị, Phụ lục F) |
| 4 | `fromUnit` | `from_unit_id` | ref | uuid, FK |  | Đơn vị lập / gửi | → `project_parties` |
| 5 | `checkUnit` | `check_unit_id` | ref | uuid, FK |  | Đơn vị kiểm tra | → `project_parties` |
| 6 | `signUnit` | `sign_unit_id` | ref | uuid, FK |  | Đơn vị ký / phát hành | → `project_parties` |
| 7 | `toUnit` | `to_unit_id` | ref | uuid, FK |  | Đơn vị nhận / lưu | → `project_parties` |
| 8 | `externalParty` | `external_party` | textarea | varchar(8000) |  | Bên nhận ngoài ACT / CĐT (nếu có) |  |
| 9 | `signer` | `signer` | textarea | varchar(8000) |  | Người ký / Căn cứ ủy quyền |  |
| 10 | `documents` | `documents` | textarea | varchar(8000) |  | Thành phần hồ sơ & điều kiện chuyển bước |  |
| 11 | `sla` | `sla` | text | varchar(1000) |  | Thời hạn xử lý / phản hồi |  |
| 12 | `returnRule` | `return_rule` | textarea | varchar(8000) |  | Xử lý hồ sơ thiếu / trả lại / leo thang |  |
| 13 | `docId` | `doc_id` | ref | uuid, FK |  | Hồ sơ pháp lý liên quan | → `legal_documents` |
| 14 | `link` | `link` | url | varchar(1000), CHECK http(s) |  | Liên kết hồ sơ (http/https) |  |
| 15 | `status` | `status` | select | varchar(200), CHECK danh sách | Có | Trạng thái | "Dự thảo" / "Chờ xác nhận" / "Đã xác nhận"; "Đã xác nhận" cần Nhiệm vụ RACI, 4 đơn vị, Thành phần hồ sơ + căn cứ |
| 16 | `notes` | `notes` | textarea | varchar(8000) |  | Ghi chú |  |

### E.6 `raciResult` — Vai trò pháp lý & ghi nhận kết quả → bảng `raci_results` (model `RaciResult`, phân hệ `raci`)

Nút thêm: "Thêm cơ chế theo đơn vị"

Cột hiển thị trong bảng: Nội dung (`title`) · Đơn vị (`unitId`) · Vai trò pháp lý (`legalRole`) · Doanh thu kế toán (`revenueUnit`) · Chi phí (`costUnit`) · Cơ chế chỉ tiêu (`basis`) · Trạng thái (`status`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `title` | `title` | text | varchar(1000) | Có | Tên cơ chế / Phạm vi phân giao |  |
| 2 | `unitId` | `unit_id` | ref | uuid, FK | Có | Đơn vị được phân giao | → `project_parties` |
| 3 | `raciId` | `raci_id` | ref | uuid, FK |  | Nhiệm vụ RACI liên quan | → `raci_tasks` |
| 4 | `legalRole` | `legal_role` | select | varchar(200), CHECK danh sách |  | Vai trò theo hồ sơ thầu / hợp đồng | danh sách `raciResult.legalRole` (6 giá trị, Phụ lục F) |
| 5 | `contractUnit` | `contract_unit_id` | ref | uuid, FK |  | Pháp nhân ký hợp đồng với CĐT | → `project_parties` |
| 6 | `invoiceUnit` | `invoice_unit_id` | ref | uuid, FK |  | Pháp nhân xuất hóa đơn cho CĐT | → `project_parties` |
| 7 | `revenueUnit` | `revenue_unit_id` | ref | uuid, FK |  | Đơn vị ghi nhận doanh thu kế toán | → `project_parties` |
| 8 | `costUnit` | `cost_unit_id` | ref | uuid, FK |  | Đơn vị tập hợp / ghi nhận chi phí | → `project_parties` |
| 9 | `scope` | `scope` | textarea | varchar(8000) |  | Phạm vi công việc & trách nhiệm chi phí |  |
| 10 | `internalContract` | `internal_contract` | textarea | varchar(8000) |  | Cơ chế giao dịch nội bộ / Bên mua, bên bán / Chứng từ |  |
| 11 | `recognition` | `recognition` | textarea | varchar(8000) |  | Điều kiện và kỳ ghi nhận doanh thu, chi phí đã được xác nhận |  |
| 12 | `pool` | `pool` | text | varchar(1000) |  | Mã nhóm chỉ tiêu quản trị (cùng mã để kiểm tra tỷ trọng) |  |
| 13 | `period` | `period` | text | varchar(1000) |  | Kỳ đánh giá |  |
| 14 | `metric` | `metric` | text | varchar(1000) |  | Tên chỉ tiêu kết quả |  |
| 15 | `basis` | `basis` | textarea | varchar(8000) |  | Cơ sở tính, công thức và nguồn số liệu |  |
| 16 | `share` | `share` | moneyOptional | numeric(18,0) NULL |  | Tỷ trọng phân bổ chỉ tiêu quản trị (%) | Số nguyên 0–100; có giá trị thì cần Mã nhóm, Kỳ, Chỉ tiêu |
| 17 | `elimination` | `elimination` | textarea | varchar(8000) |  | Nguyên tắc loại trừ trùng / Đối soát nội bộ |  |
| 18 | `docId` | `doc_id` | ref | uuid, FK |  | Căn cứ hợp đồng / quyết định phân giao | → `legal_documents` |
| 19 | `link` | `link` | url | varchar(1000), CHECK http(s) |  | Liên kết căn cứ bổ sung |  |
| 20 | `status` | `status` | select | varchar(200), CHECK danh sách | Có | Trạng thái | "Dự thảo" / "Chờ xác nhận" / "Đã xác nhận"; "Đã xác nhận" cần Đơn vị, Phạm vi, Cơ sở tính, Người xác nhận, Ngày xác nhận + căn cứ + vai trò pháp lý đã xác minh |
| 21 | `owner` | `owner` | text | varchar(1000) |  | Người xác nhận |  |
| 22 | `confirmed` | `confirmed` | date | date |  | Ngày xác nhận |  |
| 23 | `notes` | `notes` | textarea | varchar(8000) |  | Ghi chú |  |

### E.7 `partners` — Các bên tham gia → bảng `project_parties` (model `ProjectParty`, phân hệ `organization`)

Nút thêm: "Thêm đơn vị tham gia"

Cột hiển thị trong bảng: Nội dung (`title`) · Nhóm (`kind`) · Liên kết / Cấp trên (`parentId`) · Phụ trách (`owner`) · Nhiệm vụ (`duty`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `title` | `title` | text | varchar(1000) | Có | Tên pháp nhân |  |
| 2 | `kind` | `kind` | select | varchar(200), CHECK danh sách | Có | Vai trò | danh sách `partners.kind` (9 giá trị, Phụ lục F) |
| 3 | `parentId` | `parent_id` | ref | uuid, FK |  | Đơn vị phối hợp / cấp trên | → `project_parties`; Không tạo vòng lặp |
| 4 | `owner` | `owner` | text | varchar(1000) |  | Đầu mối |  |
| 5 | `taxId` | `tax_id` | text | varchar(1000) |  | Mã số ĐKKD / MST |  |
| 6 | `contact` | `contact` | text | varchar(1000) |  | Liên hệ |  |
| 7 | `duty` | `duty` | textarea | varchar(8000) |  | Nhiệm vụ / Quan hệ phối hợp |  |
| 8 | `notes` | `notes` | textarea | varchar(8000) |  | Ghi chú |  |

### E.8 `departments` — Bộ phận và tổ đội → bảng `project_departments` (model `ProjectDepartment`, phân hệ `organization`)

Nút thêm: "Thêm bộ phận / tổ đội"

Cột hiển thị trong bảng: Nội dung (`title`) · Nhóm (`kind`) · Liên kết / Cấp trên (`parentId`) · Nhiệm vụ (`duty`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `title` | `title` | suggest | varchar(1000) | Có | Tên bộ phận / tổ đội | gợi ý: Ban Giám đốc, Ban Điều hành Dự án, Bộ phận Đảm bảo, Bộ phận Điều hành thi công, Bộ phận Giám sát thi công, Bộ phận ATLĐ–VSMT–PCCN, Bộ phận Hoàn công quyết toán |
| 2 | `kind` | `kind` | select | varchar(200), CHECK danh sách | Có | Cấp tổ chức | danh sách `departments.kind` (4 giá trị, Phụ lục F) |
| 3 | `parentId` | `parent_id` | ref | uuid, FK |  | Bộ phận cấp trên | → `project_departments`; Không tạo vòng lặp |
| 4 | `duty` | `duty` | textarea | varchar(8000) |  | Chức năng / Nhiệm vụ chính |  |

### E.9 `people` — Danh sách nhân sự dự án → bảng `project_people` (model `ProjectPerson`, phân hệ `organization`)

Nút thêm: "Thêm vị trí / nhân sự"

Cột hiển thị trong bảng: Nội dung (`title`) · Nhóm (`kind`) · Liên kết / Cấp trên (`parentId`) · Đơn vị / ĐVT (`unit`) · Trạng thái (`status`) · Liên hệ (`contact`) · Nhiệm vụ (`duty`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `title` | `title` | text | varchar(1000) | Có | Tên vị trí / Nhu cầu |  |
| 2 | `fullName` | `full_name` | text | varchar(1000) |  | Họ tên nhân sự | Bắt buộc khi bố trí = "Đã phân công" |
| 3 | `kind` | `kind` | select | varchar(200), CHECK danh sách | Có | Vai trò | danh sách `people.kind` (8 giá trị, Phụ lục F) |
| 4 | `parentId` | `parent_id` | ref | uuid, FK |  | Bộ phận / Tổ đội | → `project_departments` |
| 5 | `unit` | `unit` | text | varchar(1000) |  | Đơn vị |  |
| 6 | `contact` | `contact` | text | varchar(1000) |  | Thông tin liên hệ |  |
| 7 | `status` | `status` | select | varchar(200), CHECK danh sách | Có | Bố trí nhân sự | "Nhu cầu" / "Đã phân công" |
| 8 | `duty` | `duty` | textarea | varchar(8000) |  | Nhiệm vụ cụ thể |  |

### E.10 `diagramNode` — Các khối trên sơ đồ → bảng `diagram_nodes` (model `DiagramNode`, phân hệ `organization`)

Nút thêm: "Thêm khối / phân khu"

Cột hiển thị trong bảng: Nội dung (`title`) · Sơ đồ (`diagram`) · Nhóm (`kind`) · Màu (`color`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `title` | `title` | text | varchar(1000) | Có | Tên khối / Tiêu đề thay thế |  |
| 2 | `diagram` | `diagram` | select | varchar(200), CHECK danh sách | Có | Sơ đồ | "Mối quan hệ" / "Tổ chức quản lý" |
| 3 | `kind` | `kind` | select | varchar(200), CHECK danh sách | Có | Loại khối | "Đơn vị / Bộ phận" / "Phân khu" |
| 4 | `color` | `color` | select | varchar(200), CHECK danh sách | Có | Màu sắc | danh sách `diagramNode.color` (6 giá trị, Phụ lục F) |
| 5 | `body` | `body` | textarea | varchar(8000) |  | Nội dung / Chức năng (để trống để lấy từ liên kết) |  |
| 6 | `partnerId` | `partner_id` | ref | uuid, FK |  | Liên kết đơn vị tham gia | → `project_parties`; Tối đa 1 trong 3 liên kết |
| 7 | `departmentId` | `department_id` | ref | uuid, FK |  | Liên kết bộ phận | → `project_departments`; Tối đa 1 trong 3 liên kết |
| 8 | `personId` | `person_id` | ref | uuid, FK |  | Liên kết nhân sự | → `project_people`; Tối đa 1 trong 3 liên kết |
| 9 | `useSource` | `use_source` | select | varchar(200), CHECK danh sách | Có | Tiêu đề hiển thị | "Tên khối đã nhập" / "Tên từ dữ liệu liên kết" |
| 10 | `x` | `x` | quantity | double precision NOT NULL DEFAULT 0 | Có | Vị trí ngang X (0–2400) | 0–2400 |
| 11 | `y` | `y` | quantity | double precision NOT NULL DEFAULT 0 | Có | Vị trí dọc Y (0–2400) | 0–2400 |
| 12 | `width` | `width` | quantity | double precision NOT NULL DEFAULT 0 | Có | Chiều rộng (180–1500) | 180–1500 |
| 13 | `height` | `height` | quantity | double precision NOT NULL DEFAULT 0 | Có | Chiều cao (80–1800) | 80–1800 |
| 14 | `notes` | `notes` | textarea | varchar(8000) |  | Ghi chú nguồn / tình trạng xác minh |  |

### E.11 `diagramEdge` — Các đường nối trên sơ đồ → bảng `diagram_edges` (model `DiagramEdge`, phân hệ `organization`)

Nút thêm: "Thêm đường nối"

Cột hiển thị trong bảng: Nội dung (`title`) · Sơ đồ (`diagram`) · Từ khối (`fromNode`) · Đến khối (`toNode`) · Quan hệ (`relation`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `title` | `title` | text | varchar(1000) | Có | Nhãn quan hệ |  |
| 2 | `diagram` | `diagram` | select | varchar(200), CHECK danh sách | Có | Sơ đồ | "Mối quan hệ" / "Tổ chức quản lý" |
| 3 | `fromNode` | `from_node_id` | ref | uuid, FK | Có | Từ khối | → `diagram_nodes`; Khối thông tin (không phải "Phân khu") cùng sơ đồ; khác "Đến khối" |
| 4 | `toNode` | `to_node_id` | ref | uuid, FK | Có | Đến khối | → `diagram_nodes`; Khối thông tin (không phải "Phân khu") cùng sơ đồ |
| 5 | `relation` | `relation` | select | varchar(200), CHECK danh sách | Có | Loại quan hệ | danh sách `diagramEdge.relation` (5 giá trị, Phụ lục F) |
| 6 | `lineStyle` | `line_style` | select | varchar(200), CHECK danh sách | Có | Kiểu nét | "Liền" / "Đứt" |
| 7 | `direction` | `direction` | select | varchar(200), CHECK danh sách | Có | Hướng mũi tên | "Một chiều" / "Hai chiều" / "Không mũi tên" |
| 8 | `route` | `route` | select | varchar(200), CHECK danh sách | Có | Dạng đường | "Thẳng" / "Gấp khúc" |
| 9 | `fromPort` | `from_port` | select | varchar(200), CHECK danh sách | Có | Điểm nối đầu | danh sách `diagramEdge.fromPort` (4 giá trị, Phụ lục F) |
| 10 | `toPort` | `to_port` | select | varchar(200), CHECK danh sách | Có | Điểm nối cuối | danh sách `diagramEdge.fromPort` (4 giá trị, Phụ lục F) |
| 11 | `labelDx` | `label_dx` | signed | integer NOT NULL DEFAULT 0 |  | Dịch nhãn ngang |  |
| 12 | `labelDy` | `label_dy` | signed | integer NOT NULL DEFAULT 0 |  | Dịch nhãn dọc |  |
| 13 | `notes` | `notes` | textarea | varchar(8000) |  | Ghi chú |  |

### E.12 `resources` — Nguồn lực → bảng `resources` (model `Resource`, phân hệ `resources`)

Nút thêm: "Thêm nguồn lực" · Mô tả: "Đối chiếu số lượng cần và số lượng đã sẵn sàng theo từng hạng mục và mốc huy động."

Cột hiển thị trong bảng: Nội dung (`title`) · Hạng mục (`work`) · Nhóm (`kind`) · Theo thiết kế (`design`) · Cần (`needed`) · Sẵn sàng (`ready`) · Còn thiếu (`gap`) · Trạng thái (`status`) · Phụ trách (`owner`) · Ngày cần (`due`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `title` | `title` | text | varchar(1000) | Có | Tên nguồn lực |  |
| 2 | `kind` | `kind` | select | varchar(200), CHECK danh sách | Có | Nhóm nguồn lực | danh sách `resources.kind` (9 giá trị, Phụ lục F) |
| 3 | ~~`work`~~ | — | text | — | | ~~Hạng mục sử dụng~~ | **Không tạo cột** — trường cũ đã ẩn khỏi biểu mẫu v8 |
| 4 | `unit` | `unit` | text | varchar(1000) | Có (khi lưu) | Đơn vị tính | Bắt buộc khi sửa |
| 5 | `needed` | `needed` | quantity | double precision NOT NULL DEFAULT 0 | Có (khi lưu) | Số lượng cần dự kiến | > 0; bắt buộc khi sửa |
| 6 | ~~`ready`~~ | — | quantity | — | | ~~Số lượng đã đảm bảo (dữ liệu cũ)~~ | **Không tạo cột** — trường cũ đã ẩn khỏi biểu mẫu v8 |
| 7 | `due` | `due` | date | date |  | Ngày cần |  |
| 8 | ~~`owner`~~ | — | text | — | | ~~Người phụ trách~~ | **Không tạo cột** — trường cũ đã ẩn khỏi biểu mẫu v8 |
| 9 | `source` | `source` | text | varchar(1000) |  | Nhà cung cấp |  |
| 10 | `notes` | `notes` | textarea | varchar(8000) |  | Ghi chú |  |
| 11 | `workId` | `work_id` | ref | uuid, FK |  | Hạng mục công việc | → `work_items` |
| 12 | `design` | `design` | quantity | double precision NOT NULL DEFAULT 0 |  | Số lượng theo thiết kế |  |
| 13 | `ownerId` | `owner_id` | ref | uuid, FK | Có (khi lưu) | Người phụ trách | → `project_people`; Nhân sự của gói; bắt buộc khi sửa |
| 14 | `unitOrg` | `unit_org` | text | varchar(1000) |  | Đơn vị phụ trách |  |
| 15 | `issueDate` | `issue_date` | date | date |  | Ngày phát sinh |  |
| 16 | `issue` | `issue` | textarea | varchar(8000) |  | Vướng mắc |  |
| 17 | `solution` | `solution` | textarea | varchar(8000) |  | Đề xuất / Phương án xử lý |  |
| 18 | `resolution` | `resolution` | textarea | varchar(8000) |  | Tiến độ giải quyết |  |

### E.13 `resourceLog` — Lộ trình và lần đảm bảo → bảng `resource_commitments` (model `ResourceCommitment`, phân hệ `resources`)

Nút thêm: "Thêm mốc đảm bảo"

Cột hiển thị trong bảng: Liên kết / Cấp trên (`parentId`) · Nhóm (`kind`) · Ngày đảm bảo (`date`) · Khối lượng / Số lượng (`quantity`) · Nội dung (`notes`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `parentId` | `parent_id` | ref | uuid, FK | Có | Nguồn lực | → `resources` |
| 2 | `kind` | `kind` | select | varchar(200), CHECK danh sách | Có | Loại mốc | "Dự kiến" / "Đã đảm bảo" |
| 3 | `date` | `date` | date | date | Có | Ngày đảm bảo |  |
| 4 | `quantity` | `quantity` | quantity | double precision NOT NULL DEFAULT 0 | Có | Số lượng bổ sung | > 0 |
| 5 | `notes` | `notes` | textarea | varchar(8000) |  | Ghi chú |  |

### E.14 `tasks` — Kế hoạch và tiến độ thi công → bảng `construction_tasks` (model `ConstructionTask`, phân hệ `tasks`)

Nút thêm: "Thêm công việc" · Mô tả: "Theo dõi kế hoạch theo đợt, khối lượng giao và lũy kế báo cáo ngày."

Cột hiển thị trong bảng: Nội dung (`title`) · Hạng mục (`work`) · Đội trưởng (`team`) · Giám sát (`supervisor`) · Khối lượng giao (`assigned`) · Tỷ trọng hạng mục (`weightShare`) · Hạn hoàn thành (`due`) · Kế hoạch (`plan`) · Thực tế (`actual`) · Trạng thái (`status`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `title` | `title` | text | varchar(1000) | Có | Tên công việc |  |
| 2 | `code` | `code` | text | varchar(1000) | Có (khi lưu) | Mã công việc | Duy nhất trong gói (bỏ dấu); bắt buộc khi sửa |
| 3 | `area` | `area` | text | varchar(1000) |  | Khu vực / Mũi thi công |  |
| 4 | `predecessor` | `predecessor` | text | varchar(1000) |  | Mã công việc trước | Khác mã công việc hiện tại |
| 5 | ~~`owner`~~ | — | text | — | | ~~Đội thi công / Phụ trách~~ | **Không tạo cột** — trường cũ đã ẩn khỏi biểu mẫu v8 |
| 6 | ~~`start`~~ | — | date | — | | ~~Ngày bắt đầu~~ | **Không tạo cột** — trường cũ đã ẩn khỏi biểu mẫu v8 |
| 7 | ~~`due`~~ | — | date | — | | ~~Hạn hoàn thành~~ | **Không tạo cột** — trường cũ đã ẩn khỏi biểu mẫu v8 |
| 8 | ~~`weight`~~ | — | quantity | — | | ~~Tỷ trọng~~ | **Không tạo cột** — trường cũ đã ẩn khỏi biểu mẫu v8 |
| 9 | ~~`plan`~~ | — | percent | — | | ~~Kế hoạch kỳ này (%)~~ | **Không tạo cột** — trường cũ đã ẩn khỏi biểu mẫu v8 |
| 10 | ~~`actual`~~ | — | percent | — | | ~~Hoàn thành thực tế (%)~~ | **Không tạo cột** — trường cũ đã ẩn khỏi biểu mẫu v8 |
| 11 | ~~`done`~~ | — | date | — | | ~~Ngày hoàn thành thực tế~~ | **Không tạo cột** — trường cũ đã ẩn khỏi biểu mẫu v8 |
| 12 | ~~`status`~~ | — | select | — | | ~~Trạng thái~~ | **Không tạo cột** — trường cũ đã ẩn khỏi biểu mẫu v8 |
| 13 | `notes` | `notes` | textarea | varchar(8000) |  | Vướng mắc / Nhật ký thi công |  |
| 14 | `workId` | `work_id` | ref | uuid, FK | Có (khi lưu) | Mã và tên hạng mục | → `work_items`; Bắt buộc khi sửa |
| 15 | `unit` | `unit` | text | varchar(1000) |  | Đơn vị tính | Trống → lấy ĐVT của hạng mục |
| 16 | `teamId` | `team_id` | ref | uuid, FK | Có (khi lưu) | Đội trưởng thi công | → `project_people` (lọc vai trò "Đội trưởng thi công"); Nhân sự "Đã phân công", vai trò "Đội trưởng thi công", có họ tên; bắt buộc khi sửa |
| 17 | `supervisorId` | `supervisor_id` | ref | uuid, FK | Có (khi lưu) | Giám sát thi công | → `project_people` (lọc vai trò "Giám sát thi công"); Nhân sự "Đã phân công", vai trò "Giám sát thi công", có họ tên; bắt buộc khi sửa |
| 18 | `assigned` | `assigned` | quantity | double precision NOT NULL DEFAULT 0 | Có (khi lưu) | Tổng khối lượng giao | > 0; Σ các công việc cùng hạng mục ≤ KL hạng mục; ≥ Σ các đợt; bắt buộc khi sửa |
| 19 | `issueDate` | `issue_date` | date | date |  | Ngày phát sinh |  |
| 20 | `issue` | `issue` | textarea | varchar(8000) |  | Vướng mắc |  |
| 21 | `solution` | `solution` | textarea | varchar(8000) |  | Đề xuất / Phương án xử lý |  |
| 22 | `resolution` | `resolution` | textarea | varchar(8000) |  | Tiến độ giải quyết |  |

### E.15 `phases` — Kế hoạch và tiến độ từng đợt → bảng `task_phases` (model `TaskPhase`, phân hệ `tasks`)

Nút thêm: "Thêm đợt thi công"

Cột hiển thị trong bảng: Liên kết / Cấp trên (`parentId`) · Đợt (`number`) · Đảm bảo vật tư (`materialDate`) · Bắt đầu (`start`) · Hạn hoàn thành (`due`) · Khối lượng / Số lượng (`quantity`) · Trạng thái (`status`) · Ngày báo cáo (`latestReport`) · Kết quả lũy kế (`cumulative`) · Thực tế (`actual`) · Hoàn thành thực tế (`done`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `parentId` | `parent_id` | ref | uuid, FK | Có | Công việc | → `construction_tasks` |
| 2 | `number` | `number` | suggest | varchar(4), CHECK số | Có | Đợt | gợi ý: 1, 2, 3, 4… (20 gợi ý, Phụ lục G); Chuẩn hóa String(Number()); số nguyên 1–9999; duy nhất trong công việc |
| 3 | `materialDate` | `material_date` | date | date | Có | Ngày đảm bảo vật tư |  |
| 4 | `siteDate` | `site_date` | date | date |  | Ngày đảm bảo mặt bằng |  |
| 5 | `quantity` | `quantity` | quantity | double precision NOT NULL DEFAULT 0 | Có | Khối lượng giao đợt | > 0; Σ các đợt ≤ KL giao của công việc; ≥ lũy kế báo cáo |
| 6 | `start` | `start` | date | date | Có | Ngày bắt đầu |  |
| 7 | `due` | `due` | date | date | Có | Hạn hoàn thành |  |
| 8 | `status` | `status` | select | varchar(200), CHECK danh sách | Có | Trạng thái | danh sách `phases.status` (4 giá trị, Phụ lục F); "Hoàn thành" ⇔ có ngày hoàn thành và lũy kế ≥ KL đợt |
| 9 | `done` | `done` | date | date |  | Ngày hoàn thành thực tế | ≥ ngày bắt đầu, ≥ ngày báo cáo cuối |
| 10 | `notes` | `notes` | textarea | varchar(8000) |  | Điều kiện đảm bảo / Ghi chú |  |
| 11 | `issueDate` | `issue_date` | date | date |  | Ngày phát sinh |  |
| 12 | `issue` | `issue` | textarea | varchar(8000) |  | Vướng mắc |  |
| 13 | `solution` | `solution` | textarea | varchar(8000) |  | Đề xuất / Phương án xử lý |  |
| 14 | `resolution` | `resolution` | textarea | varchar(8000) |  | Tiến độ giải quyết |  |

### E.16 `reports` — Báo cáo ngày → bảng `daily_reports` (model `DailyReport`, phân hệ `tasks`)

Nút thêm: "Thêm báo cáo ngày"

Cột hiển thị trong bảng: Liên kết / Cấp trên (`parentId`) · Ngày báo cáo (`date`) · Khối lượng / Số lượng (`quantity`) · Kết quả lũy kế (`cumulative`) · Thực tế (`actual`) · Nội dung (`notes`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `parentId` | `parent_id` | ref | uuid, FK | Có | Đợt thi công | → `task_phases` |
| 2 | `date` | `date` | date | date | Có | Ngày báo cáo | Duy nhất trong đợt; ≤ ngày hoàn thành đợt |
| 3 | `quantity` | `quantity` | quantity | double precision NOT NULL DEFAULT 0 | Có | Kết quả ngày | Lũy kế ≤ KL đợt; đợt đã hoàn thành không được giảm lũy kế |
| 4 | `notes` | `notes` | textarea | varchar(8000) |  | Ghi chú |  |

### E.17 `norms` — Định mức thi công bình quân ngày (08 tiếng) → bảng `productivity_norms` (model `ProductivityNorm`, phân hệ `tasks`)

Nút thêm: "Thêm định mức"

Cột hiển thị trong bảng: Hạng mục (`workId`) · Nhóm (`kind`) · Ca thi công (`shift`) · Đơn vị / ĐVT (`unit`) · Năng suất / ngày / đội (`productivity`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `workId` | `work_id` | ref | uuid, FK | Có | Mã và tên hạng mục | → `work_items` |
| 2 | `kind` | `kind` | select | varchar(200), CHECK danh sách | Có | Điều kiện thi công | "Bình thường" / "Khó khăn" / "Đặc biệt" |
| 3 | `shift` | `shift` | select | varchar(200), CHECK danh sách | Có | Thời gian thi công | "Ban ngày" / "Ban đêm" |
| 4 | `unit` | `unit` | text | varchar(1000) |  | Đơn vị tính |  |
| 5 | `productivity` | `productivity` | quantity | double precision NOT NULL DEFAULT 0 | Có | Năng suất bình quân / ngày / đội | > 0 |

### E.18 `conditions` — Điều kiện thi công → bảng `site_conditions` (model `SiteCondition`, phân hệ `tasks`)

Nút thêm: "Thêm điều kiện thi công"

Cột hiển thị trong bảng: Nội dung (`title`) · Hạng mục (`workId`) · Trạng thái (`status`) · Nội dung (`notes`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `title` | `title` | text | varchar(1000) | Có | Điều kiện cần đảm bảo |  |
| 2 | `workId` | `work_id` | ref | uuid, FK |  | Hạng mục áp dụng | → `work_items` |
| 3 | `status` | `status` | select | varchar(200), CHECK danh sách | Có | Tình trạng | "Đảm bảo hoàn toàn" / "Đảm bảo một phần" / "Chưa đảm bảo" |
| 4 | `notes` | `notes` | textarea | varchar(8000) |  | Mô tả |  |

### E.19 `coord` — Phối hợp & vướng mắc → bảng `coordination_items` (model `CoordinationItem`, phân hệ `coord`)

Nút thêm: "Thêm đầu việc phối hợp" · Mô tả: "Ghi nhận yêu cầu, quyết định và cam kết xử lý giữa CĐT, tư vấn, ACT và các đơn vị liên quan."

Cột hiển thị trong bảng: Nội dung (`title`) · Đơn vị phối hợp (`partner`) · Ngày phát sinh (`issueDate`) · Ưu tiên (`priority`) · Phụ trách (`owner`) · Hạn xử lý (`due`) · Trạng thái (`status`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `title` | `title` | text | varchar(1000) | Có | Nội dung cần phối hợp |  |
| 2 | `kind` | `kind` | select | varchar(200), CHECK danh sách | Có | Loại | danh sách `coord.kind` (10 giá trị, Phụ lục F) |
| 3 | `partner` | `partner` | text | varchar(1000) |  | Đơn vị / Đầu mối phối hợp |  |
| 4 | `owner` | `owner` | text | varchar(1000) |  | Người đầu mối ACT |  |
| 5 | `priority` | `priority` | select | varchar(200), CHECK danh sách | Có | Ưu tiên | "Bình thường" / "Cao" / "Khẩn" |
| 6 | `due` | `due` | date | date |  | Hạn xử lý |  |
| 7 | `status` | `status` | select | varchar(200), CHECK danh sách | Có | Trạng thái | danh sách `coord.status` (4 giá trị, Phụ lục F) |
| 8 | `notes` | `notes` | textarea | varchar(8000) |  | Tiến độ giải quyết / Quyết định & Hành động tiếp theo |  |
| 9 | `link` | `link` | url | varchar(1000), CHECK http(s) |  | Liên kết biên bản (http/https) |  |
| 10 | `issueDate` | `issue_date` | date | date |  | Ngày phát sinh |  |

### E.20 `materials` — Danh mục vật tư → bảng `materials` (model `Material`, phân hệ `catalogs`)

Nút thêm: "Thêm vật tư"

Cột hiển thị trong bảng: Mã (`code`) · Nội dung (`title`) · Đơn vị / ĐVT (`unit`) · Đơn vị đảm bảo (`provider`) · Nhóm (`kind`) · Hãng (`brand`) · Xuất xứ (`origin`) · Hồ sơ (`link`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `code` | `code` | text | varchar(1000) | Có | Mã vật tư | Duy nhất trong gói (bỏ dấu) |
| 2 | `title` | `title` | text | varchar(1000) | Có | Tên vật tư |  |
| 3 | `unit` | `unit` | text | varchar(1000) | Có | Đơn vị tính |  |
| 4 | `provider` | `provider` | select | varchar(200), CHECK danh sách | Có | Đơn vị đảm bảo | "CĐT" / "ACT" |
| 5 | `kind` | `kind` | select | varchar(200), CHECK danh sách | Có | Loại | "Vật tư chính" / "Vật tư phụ" |
| 6 | `criteria` | `criteria` | textarea | varchar(8000) |  | Tiêu chuẩn kỹ thuật |  |
| 7 | `link` | `link` | url | varchar(1000), CHECK http(s) |  | Liên kết tài liệu kỹ thuật |  |
| 8 | `brand` | `brand` | text | varchar(1000) |  | Hãng khuyến nghị hoặc tương đương |  |
| 9 | `origin` | `origin` | suggest | varchar(1000) |  | Xuất xứ | gợi ý: Việt Nam, Trung Quốc, Nhật Bản, Hàn Quốc… (18 gợi ý, Phụ lục G) |
| 10 | `notes` | `notes` | textarea | varchar(8000) |  | Ghi chú |  |

### E.21 `equipment` — Phương tiện và thiết bị thi công → bảng `equipment` (model `Equipment`, phân hệ `catalogs`)

Nút thêm: "Thêm phương tiện / thiết bị"

Cột hiển thị trong bảng: Mã (`code`) · Nội dung (`title`) · Nhóm (`kind`) · Đơn vị / ĐVT (`unit`) · Hãng (`brand`) · Xuất xứ (`origin`) · Hồ sơ (`link`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `code` | `code` | text | varchar(1000) | Có | Mã phương tiện / thiết bị | Duy nhất trong gói (bỏ dấu) |
| 2 | `title` | `title` | text | varchar(1000) | Có | Tên phương tiện / thiết bị |  |
| 3 | `kind` | `kind` | select | varchar(200), CHECK danh sách | Có | Loại | "Phương tiện" / "Thiết bị thi công" |
| 4 | `unit` | `unit` | text | varchar(1000) | Có | Đơn vị tính |  |
| 5 | `criteria` | `criteria` | textarea | varchar(8000) |  | Tiêu chuẩn kỹ thuật |  |
| 6 | `link` | `link` | url | varchar(1000), CHECK http(s) |  | Liên kết tài liệu kỹ thuật |  |
| 7 | `brand` | `brand` | text | varchar(1000) |  | Hãng khuyến nghị hoặc tương đương |  |
| 8 | `origin` | `origin` | suggest | varchar(1000) |  | Xuất xứ | gợi ý: Việt Nam, Trung Quốc, Nhật Bản, Hàn Quốc… (18 gợi ý, Phụ lục G) |
| 9 | `notes` | `notes` | textarea | varchar(8000) |  | Ghi chú |  |

### E.22 `protective` — Danh mục bảo hộ lao động → bảng `protective_gear` (model `ProtectiveGear`, phân hệ `catalogs`)

Nút thêm: "Thêm bảo hộ"

Cột hiển thị trong bảng: Mã (`code`) · Nội dung (`title`) · Đơn vị / ĐVT (`unit`) · Hãng (`brand`) · Xuất xứ (`origin`) · Hồ sơ (`link`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `code` | `code` | text | varchar(1000) | Có | Mã bảo hộ | Duy nhất trong gói (bỏ dấu) |
| 2 | `title` | `title` | text | varchar(1000) | Có | Tên bảo hộ |  |
| 3 | `unit` | `unit` | text | varchar(1000) | Có | Đơn vị tính |  |
| 4 | `criteria` | `criteria` | textarea | varchar(8000) |  | Tiêu chuẩn kỹ thuật |  |
| 5 | `link` | `link` | url | varchar(1000), CHECK http(s) |  | Liên kết tài liệu kỹ thuật |  |
| 6 | `brand` | `brand` | text | varchar(1000) |  | Hãng khuyến nghị hoặc tương đương |  |
| 7 | `origin` | `origin` | suggest | varchar(1000) |  | Xuất xứ | gợi ý: Việt Nam, Trung Quốc, Nhật Bản, Hàn Quốc… (18 gợi ý, Phụ lục G) |
| 8 | `notes` | `notes` | textarea | varchar(8000) |  | Ghi chú |  |

### E.23 `vendors` — Nhà thầu phụ và nhà cung cấp → bảng `vendors` (model `Vendor`, phân hệ `catalogs`)

Nút thêm: "Thêm nhà thầu / nhà cung cấp"

Cột hiển thị trong bảng: Mã (`code`) · Nội dung (`title`) · Nhóm (`kind`) · ĐKKD / MST (`taxId`) · Liên hệ (`contact`) · Nhiệm vụ (`duty`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `code` | `code` | text | varchar(1000) | Có | Mã đối tác | Duy nhất trong gói (bỏ dấu) |
| 2 | `title` | `title` | text | varchar(1000) | Có | Tên doanh nghiệp |  |
| 3 | `kind` | `kind` | select | varchar(200), CHECK danh sách | Có | Nhóm | "Nhà thầu phụ" / "Nhà cung cấp" / "Cả hai" |
| 4 | `taxId` | `tax_id` | text | varchar(1000) |  | Mã số ĐKKD / MST |  |
| 5 | `owner` | `owner` | text | varchar(1000) |  | Đầu mối |  |
| 6 | `contact` | `contact` | text | varchar(1000) |  | Thông tin liên hệ |  |
| 7 | `duty` | `duty` | textarea | varchar(8000) |  | Phạm vi cung cấp / Thi công |  |
| 8 | `notes` | `notes` | textarea | varchar(8000) |  | Ghi chú |  |

### E.24 `workitems` — Hạng mục công việc → bảng `work_items` (model `WorkItem`, phân hệ `catalogs`)

Nút thêm: "Thêm hạng mục"

Cột hiển thị trong bảng: Mã (`code`) · Nội dung (`title`) · Liên kết / Cấp trên (`parentId`) · Đơn vị / ĐVT (`unit`) · Khối lượng / Số lượng (`quantity`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `code` | `code` | text | varchar(1000) | Có | Mã hạng mục | Duy nhất trong gói (bỏ dấu) |
| 2 | `title` | `title` | text | varchar(1000) | Có | Tên hạng mục công việc |  |
| 3 | `parentId` | `parent_id` | ref | uuid, FK |  | Hạng mục cha | → `work_items`; Không tạo vòng lặp; nhập Excel theo "Mã hạng mục cha" |
| 4 | `unit` | `unit` | text | varchar(1000) | Có | Đơn vị tính |  |
| 5 | `quantity` | `quantity` | quantity | double precision NOT NULL DEFAULT 0 |  | Tổng khối lượng của hạng mục | ≥ Σ KL đã giao cho các công việc |
| 6 | `notes` | `notes` | textarea | varchar(8000) |  | Ghi chú |  |

### E.25 `terms` — Điều khoản chính → bảng `contract_terms` (model `ContractTerm`, phân hệ `catalogs`)

Nút thêm: "Thêm điều khoản"

Cột hiển thị trong bảng: Nội dung (`title`) · Nhóm (`kind`) · Mốc thực hiện (`milestone`) · Chứng từ (`ref`) · Nội dung (`notes`) · Hồ sơ (`link`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `title` | `title` | text | varchar(1000) | Có | Tên điều khoản |  |
| 2 | `kind` | `kind` | select | varchar(200), CHECK danh sách | Có | Nhóm điều khoản | danh sách `terms.kind` (6 giá trị, Phụ lục F) |
| 3 | `milestone` | `milestone` | select | varchar(200), CHECK danh sách |  | Mốc thời gian thực hiện | danh sách `terms.milestone` (8 giá trị, Phụ lục F) |
| 4 | `ref` | `ref` | text | varchar(1000) |  | Điều / Khoản |  |
| 5 | `notes` | `notes` | textarea | varchar(8000) |  | Tóm tắt điều khoản |  |
| 6 | `link` | `link` | url | varchar(1000), CHECK http(s) |  | Liên kết hợp đồng / Phụ lục |  |

### E.26 `quality` — Chất lượng & an toàn → bảng `quality_checks` (model `QualityCheck`, phân hệ `quality`)

Nút thêm: "Thêm mục kiểm soát" · Mô tả: "Quản lý kiểm tra, yêu cầu nghiệm thu, sai lỗi và hành động khắc phục tại công trường."

Cột hiển thị trong bảng: Nội dung (`title`) · Nhóm (`kind`) · Kết quả (`result`) · Phụ trách (`owner`) · Hạn xử lý (`due`) · Trạng thái (`status`) · Hồ sơ (`link`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `title` | `title` | text | varchar(1000) | Có | Hạng mục / Nội dung kiểm soát |  |
| 2 | `kind` | `kind` | select | varchar(200), CHECK danh sách | Có | Loại kiểm soát | danh sách `quality.kind` (7 giá trị, Phụ lục F) |
| 3 | `criteria` | `criteria` | text | varchar(1000) |  | Tiêu chí / Tài liệu đối chiếu |  |
| 4 | `owner` | `owner` | text | varchar(1000) |  | Người phụ trách |  |
| 5 | `due` | `due` | date | date |  | Hạn kiểm tra / Khắc phục |  |
| 6 | `result` | `result` | select | varchar(200), CHECK danh sách | Có | Kết quả | danh sách `quality.result` (4 giá trị, Phụ lục F) |
| 7 | `status` | `status` | select | varchar(200), CHECK danh sách | Có | Trạng thái | danh sách `coord.status` (4 giá trị, Phụ lục F) |
| 8 | `link` | `link` | url | varchar(1000), CHECK http(s) |  | Liên kết minh chứng (http/https) |  |
| 9 | `notes` | `notes` | textarea | varchar(8000) |  | Sai lỗi / Hành động khắc phục |  |

### E.27 `close` — Hoàn công & quyết toán → bảng `closeout_items` (model `CloseoutItem`, phân hệ `close`)

Nút thêm: "Thêm mốc hồ sơ" · Mô tả: "Quản lý hồ sơ nghiệm thu, hoàn công, bàn giao, quyết toán và nghĩa vụ bảo hành."

Cột hiển thị trong bảng: Nội dung (`title`) · Nhóm (`kind`) · Phụ trách (`owner`) · Trước VAT (`amount`) · Hạn xác nhận / phê duyệt (`due`) · Trạng thái (`status`) · Hồ sơ (`link`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `title` | `title` | text | varchar(1000) | Có | Tên hồ sơ |  |
| 2 | `kind` | `kind` | select | varchar(200), CHECK danh sách | Có | Loại | danh sách `close.kind` (7 giá trị, Phụ lục F) |
| 3 | `ref` | `ref` | text | varchar(1000) |  | Số hồ sơ |  |
| 4 | `owner` | `owner` | text | varchar(1000) |  | Người phụ trách |  |
| 5 | `due` | `due` | date | date |  | Hạn xác nhận / phê duyệt |  |
| 6 | `status` | `status` | select | varchar(200), CHECK danh sách | Có | Trạng thái | danh sách `close.status` (5 giá trị, Phụ lục F) |
| 7 | `amount` | `amount` | money | numeric(18,0) NOT NULL DEFAULT 0 |  | Giá trị đối chiếu trước VAT (đồng) |  |
| 8 | `link` | `link` | url | varchar(1000), CHECK http(s) |  | Liên kết hồ sơ (http/https) |  |
| 9 | `notes` | `notes` | textarea | varchar(8000) |  | Ghi chú |  |

### E.28 `changes` — Phát sinh hợp đồng → bảng `contract_changes` (model `ContractChange`, phân hệ `finance`)

Nút thêm: "Thêm phát sinh"

Cột hiển thị trong bảng: Nội dung (`title`) · Phụ trách (`owner`) · Trước VAT (`amount`) · Hạn xử lý (`due`) · Trạng thái (`status`) · Hồ sơ (`link`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `title` | `title` | text | varchar(1000) | Có | Nội dung phát sinh |  |
| 2 | `ref` | `ref` | text | varchar(1000) |  | Số phụ lục / Phiếu đề nghị |  |
| 3 | `owner` | `owner` | text | varchar(1000) |  | Người phụ trách |  |
| 4 | `amount` | `amount` | signed | numeric(18,0) NOT NULL DEFAULT 0 (cho phép âm) |  | Điều chỉnh trước VAT (đồng) | Số nguyên, cho phép âm; chỉ "Đã duyệt" được cộng vào HĐ điều chỉnh |
| 5 | `due` | `due` | date | date |  | Hạn phê duyệt |  |
| 6 | `status` | `status` | select | varchar(200), CHECK danh sách | Có | Trạng thái | danh sách `changes.status` (4 giá trị, Phụ lục F) |
| 7 | `link` | `link` | url | varchar(1000), CHECK http(s) |  | Liên kết hồ sơ (http/https) |  |
| 8 | `notes` | `notes` | textarea | varchar(8000) |  | Ghi chú |  |

### E.29 `revenue` — Doanh thu ghi nhận → bảng `revenue_entries` (model `RevenueEntry`, phân hệ `finance`)

Nút thêm: "Ghi nhận doanh thu"

Cột hiển thị trong bảng: Nội dung (`title`) · Chứng từ (`ref`) · Ngày ghi nhận (`due`) · Trước VAT (`amount`) · Trạng thái (`status`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `title` | `title` | text | varchar(1000) | Có | Đợt ghi nhận |  |
| 2 | `ref` | `ref` | text | varchar(1000) |  | Biên bản nghiệm thu / Chứng từ |  |
| 3 | `due` | `due` | date | date |  | Ngày ghi nhận |  |
| 4 | `amount` | `amount` | signed | numeric(18,0) NOT NULL DEFAULT 0 (cho phép âm) |  | Giá trị trước VAT (đồng) | Số nguyên, cho phép âm; chỉ "Đã ghi nhận" được cộng |
| 5 | `status` | `status` | select | varchar(200), CHECK danh sách | Có | Trạng thái | "Dự kiến" / "Đã ghi nhận" |
| 6 | `notes` | `notes` | textarea | varchar(8000) |  | Ghi chú |  |

### E.30 `cost` — Chi phí → bảng `cost_entries` (model `CostEntry`, phân hệ `finance`)

Nút thêm: "Thêm chi phí"

Cột hiển thị trong bảng: Nội dung (`title`) · Nhóm (`kind`) · Cam kết (`committed`) · Đã phát sinh (`amount`) · Ngày chứng từ (`due`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `title` | `title` | text | varchar(1000) | Có | Khoản chi phí |  |
| 2 | `kind` | `kind` | select | varchar(200), CHECK danh sách | Có | Nhóm chi phí | danh sách `cost.kind` (7 giá trị, Phụ lục F) |
| 3 | `ref` | `ref` | text | varchar(1000) |  | Mã PO / Chứng từ |  |
| 4 | `committed` | `committed` | money | numeric(18,0) NOT NULL DEFAULT 0 |  | Tổng cam kết trước VAT (đồng) |  |
| 5 | `amount` | `amount` | money | numeric(18,0) NOT NULL DEFAULT 0 |  | Đã phát sinh trước VAT (đồng) |  |
| 6 | `due` | `due` | date | date |  | Ngày chứng từ |  |
| 7 | `notes` | `notes` | textarea | varchar(8000) |  | Ghi chú |  |

### E.31 `invoice` — Hóa đơn & công nợ → bảng `invoices` (model `Invoice`, phân hệ `finance`)

Nút thêm: "Thêm hóa đơn"

Cột hiển thị trong bảng: Nội dung (`title`) · Ngày xuất (`date`) · Hạn thanh toán (`due`) · Gồm VAT (`gross`) · Thu / Bù trừ (`paid`) · Phải thu (`balance`) · Trạng thái (`status`) · Hồ sơ (`link`)

| # | Khóa v8 | Cột CSDL | Kiểu v8 | Kiểu CSDL | Bắt buộc | Nhãn (giữ nguyên) | Danh sách / tham chiếu / quy tắc |
|---|---|---|---|---|---|---|---|
| 1 | `title` | `title` | text | varchar(1000) | Có | Số hóa đơn / Đợt lập hóa đơn |  |
| 2 | `ref` | `ref` | text | varchar(1000) |  | Đợt nghiệm thu / Quyết toán |  |
| 3 | `date` | `date` | date | date |  | Ngày xuất hóa đơn | Bắt buộc khi "Đã xuất" |
| 4 | `due` | `due` | date | date |  | Hạn thanh toán |  |
| 5 | `status` | `status` | select | varchar(200), CHECK danh sách | Có | Trạng thái | "Dự kiến" / "Đã xuất" / "Đã hủy" |
| 6 | `amount` | `amount` | money | numeric(18,0) NOT NULL DEFAULT 0 |  | Tiền trước VAT (đồng) | "Đã xuất" cần tiền trước VAT + VAT > 0 |
| 7 | `vat` | `vat` | money | numeric(18,0) NOT NULL DEFAULT 0 |  | Tiền VAT (đồng) |  |
| 8 | `paid` | `paid` | money | numeric(18,0) NOT NULL DEFAULT 0 |  | Đã thu / Đã bù trừ gồm VAT (đồng) | ≤ tổng gồm VAT; chỉ ghi khi "Đã xuất" |
| 9 | `retained` | `retained` | money | numeric(18,0) NOT NULL DEFAULT 0 |  | Khoản giữ lại trong số chưa thu (đồng) | ≤ tổng − đã thu; chỉ ghi khi "Đã xuất" |
| 10 | `received` | `received` | date | date |  | Ngày thu / Bù trừ gần nhất |  |
| 11 | `link` | `link` | url | varchar(1000), CHECK http(s) |  | Liên kết hóa đơn (http/https) |  |
| 12 | `notes` | `notes` | textarea | varchar(8000) |  | Tham chiếu thu tiền / Bù trừ tạm ứng / Hạn thu khoản giữ lại |  |

**Tổng**: 31 bảng, 346 trường v8, 333 cột nghiệp vụ được tạo (13 trường cũ không tạo cột).

## Phụ lục F — Danh sách tuỳ chọn (`FIXED_OPTIONS`, sinh tự động)

> Giá trị lưu nguyên văn tiếng Việt (kể cả dấu, khoảng trắng, ký tự "–", "/"), dùng cho: kiểm tra zod, CHECK constraint trong CSDL, ô chọn trên giao diện, danh sách chọn trong mẫu Excel. Mã danh sách = trường đầu tiên dùng danh sách đó.

| # | Mã danh sách | Số giá trị | Dùng ở trường | Giá trị (theo thứ tự hiển thị) |
|---|---|---|---|---|
| 1 | `project.leadUnit` | 11 | `project.leadUnit` | ACT Holding · ACT Telecom · ACT Service · ACT IDS · ACT NET · ACT Energy · ACT Solution · ACT Hightech · SDT · ACT Group · ACT Miền Nam |
| 2 | `project.province` | 34 | `project.province` | An Giang · Bắc Ninh · Cà Mau · Cần Thơ · Cao Bằng · Đà Nẵng · Đắk Lắk · Điện Biên · Đồng Nai · Đồng Tháp · Gia Lai · Hà Nội · Hà Tĩnh · Hải Phòng · Hưng Yên · Huế · Khánh Hòa · Lai Châu · Lâm Đồng · Lạng Sơn · Lào Cai · Nghệ An · Ninh Bình · Phú Thọ · Quảng Ngãi · Quảng Ninh · Quảng Trị · Sơn La · Tây Ninh · Thái Nguyên · Thanh Hóa · TP.HCM · Tuyên Quang · Vĩnh Long |
| 3 | `project.estimateStatus` | 3 | `project.estimateStatus`, `project.bidStatus`, `project.contractStatus` | Chưa có thông tin · Dự kiến · Chính thức |
| 4 | `project.startStatus` | 2 | `project.startStatus` | Chưa có thông tin · Kế hoạch |
| 5 | `project.dueStatus` | 3 | `project.dueStatus` | Chưa có thông tin · Kế hoạch · Yêu cầu của CĐT |
| 6 | `gates.status` | 3 | `gates.status` | Chưa đạt · Đạt · Không áp dụng |
| 7 | `docs.kind` | 8 | `docs.kind` | Pháp lý · Hợp đồng / Phụ lục · Bảo lãnh / Bảo hiểm · Thiết kế / Bản vẽ · Biện pháp thi công · Bàn giao mặt bằng · Hồ sơ khác · Hồ sơ thầu |
| 8 | `docs.status` | 6 | `docs.status` | Chưa nộp · Đã nộp · Cần bổ sung · Đã duyệt / Có hiệu lực · Chưa ký - dự kiến · Đã ký |
| 9 | `docs.bidMethod` | 4 | `docs.bidMethod` | Chỉ định · Chào hàng cạnh tranh · Đấu thầu hạn chế · Đấu thầu rộng rãi |
| 10 | `docs.bidChannel` | 2 | `docs.bidChannel` | Qua mạng · Trực tiếp |
| 11 | `docs.directMode` | 2 | `docs.directMode` | Thông thường · Rút gọn |
| 12 | `docs.bidScenario` | 2 | `docs.bidScenario` | Thông thường · Nhanh |
| 13 | `docs.bidStep` | 21 | `docs.bidStep` | 1 · 2 · 3 · 4 · 5 · 6 · 7 · 8 · 9 · 10 · 11 · 12 · 13 · 14 · 15 · 16 · 17 · 18 · 19 · 20 · 21 |
| 14 | `docs.bidDateBasis` | 2 | `docs.bidDateBasis` | Đã hoàn thành bước · Bắt đầu bước |
| 15 | `raci.kind` | 12 | `raci.kind` | Xúc tiến & phát triển khách hàng · Dự thầu & tư cách pháp lý · Hợp đồng với CĐT & phân giao nội bộ · Thiết kế & giải pháp kỹ thuật · Kế hoạch, ngân sách & nguồn vốn · Mua sắm, vật tư & nhà thầu phụ · Nhân lực & tổ chức thi công · Chất lượng, an toàn & nghiệm thu · Hoàn công, bàn giao & bảo hành · Hóa đơn, thanh toán & công nợ · Doanh thu, chi phí & đối soát nội bộ · Báo cáo kết quả & phân bổ chỉ tiêu |
| 16 | `raci.status` | 3 | `raci.status`, `raciFlow.status`, `raciResult.status` | Dự thảo · Chờ xác nhận · Đã xác nhận |
| 17 | `raciFlow.kind` | 8 | `raciFlow.kind` | Hồ sơ thầu · Hợp đồng CĐT · Thỏa thuận / Hợp đồng nội bộ · Mua sắm / Chi phí · Nghiệm thu / Bàn giao · Hóa đơn / Thanh toán · Đối soát / Ghi nhận kết quả · Khác |
| 18 | `raciResult.legalRole` | 6 | `raciResult.legalRole` | Nhà thầu ký với CĐT · Thành viên liên danh · Nhà thầu phụ · Đơn vị cung cấp nội bộ · Đơn vị điều phối / hỗ trợ · Chưa xác minh |
| 19 | `partners.kind` | 9 | `partners.kind` | Chủ đầu tư · Nhà thầu thi công hạ tầng viễn thông · Tư vấn thiết kế · Tư vấn giám sát · PMU / Nhà thầu chính · Cơ quan quản lý · Nhà cung cấp · Nhà thầu phụ · Khác |
| 20 | `departments.kind` | 4 | `departments.kind` | Ban Giám đốc · Ban Điều hành Dự án · Bộ phận · Tổ / Đội |
| 21 | `people.kind` | 8 | `people.kind` | Chỉ huy trưởng / QLDA · Phụ trách đảm bảo · Điều hành thi công · Đội trưởng thi công · Giám sát thi công · Phụ trách ATLĐ–VSMT–PCCN · Phụ trách hoàn công quyết toán · Vị trí khác |
| 22 | `people.status` | 2 | `people.status` | Nhu cầu · Đã phân công |
| 23 | `diagramNode.diagram` | 2 | `diagramNode.diagram`, `diagramEdge.diagram` | Mối quan hệ · Tổ chức quản lý |
| 24 | `diagramNode.kind` | 2 | `diagramNode.kind` | Đơn vị / Bộ phận · Phân khu |
| 25 | `diagramNode.color` | 6 | `diagramNode.color` | Xanh · Cam · Lục · Vàng · Đỏ · Xám |
| 26 | `diagramNode.useSource` | 2 | `diagramNode.useSource` | Tên khối đã nhập · Tên từ dữ liệu liên kết |
| 27 | `diagramEdge.relation` | 5 | `diagramEdge.relation` | Chỉ đạo / Báo cáo · Hợp đồng · Phối hợp · Hỗ trợ / Giám sát · Khác |
| 28 | `diagramEdge.lineStyle` | 2 | `diagramEdge.lineStyle` | Liền · Đứt |
| 29 | `diagramEdge.direction` | 3 | `diagramEdge.direction` | Một chiều · Hai chiều · Không mũi tên |
| 30 | `diagramEdge.route` | 2 | `diagramEdge.route` | Thẳng · Gấp khúc |
| 31 | `diagramEdge.fromPort` | 4 | `diagramEdge.fromPort`, `diagramEdge.toPort` | Trên · Dưới · Trái · Phải |
| 32 | `resources.kind` | 9 | `resources.kind` | Vật tư ACT cấp · Nhân lực · Phương tiện · Thiết bị · Kho bãi · Nhà thầu phụ · Nguồn lực khác · Vật tư chính CĐT cấp · Bảo hộ lao động |
| 33 | `resourceLog.kind` | 2 | `resourceLog.kind` | Dự kiến · Đã đảm bảo |
| 34 | `tasks.status` | 4 | `tasks.status` | Chưa bắt đầu · Đang thực hiện · Tạm dừng · Hoàn tất |
| 35 | `phases.status` | 4 | `phases.status` | Chưa bắt đầu · Đang thi công · Tạm dừng · Hoàn thành |
| 36 | `norms.kind` | 3 | `norms.kind` | Bình thường · Khó khăn · Đặc biệt |
| 37 | `norms.shift` | 2 | `norms.shift` | Ban ngày · Ban đêm |
| 38 | `conditions.status` | 3 | `conditions.status` | Đảm bảo hoàn toàn · Đảm bảo một phần · Chưa đảm bảo |
| 39 | `coord.kind` | 10 | `coord.kind` | Yêu cầu thông tin (RFI) · Họp / Quyết định · Mặt bằng · Vướng mắc kỹ thuật · Thay đổi / Phát sinh · Rủi ro · Phối hợp khác · Pháp lý và Hồ sơ · Nguồn lực · Thi công |
| 40 | `coord.priority` | 3 | `coord.priority` | Bình thường · Cao · Khẩn |
| 41 | `coord.status` | 4 | `coord.status`, `quality.status` | Mở · Đang xử lý · Chờ xác nhận · Đã đóng |
| 42 | `materials.provider` | 2 | `materials.provider` | CĐT · ACT |
| 43 | `materials.kind` | 2 | `materials.kind` | Vật tư chính · Vật tư phụ |
| 44 | `equipment.kind` | 2 | `equipment.kind` | Phương tiện · Thiết bị thi công |
| 45 | `vendors.kind` | 3 | `vendors.kind` | Nhà thầu phụ · Nhà cung cấp · Cả hai |
| 46 | `terms.kind` | 6 | `terms.kind` | Tạm ứng và thanh quyết toán · Bảo lãnh và bảo hành · Thời gian thực hiện · Hiệu lực, chấm dứt và thanh lý trước hạn · KPI & SLA · Khác |
| 47 | `terms.milestone` | 8 | `terms.milestone` | Đảm bảo vật tư · Đảm bảo mặt bằng · Bắt đầu thi công · Hoàn thành · Nghiệm thu sơ bộ · Nghiệm thu chính thức · Bàn giao tài sản · Hoàn công quyết toán |
| 48 | `quality.kind` | 7 | `quality.kind` | Kiểm tra vật tư đầu vào · Kiểm tra thi công · Thí nghiệm / Kiểm định · Yêu cầu nghiệm thu (IR) · Sai lỗi chất lượng (NCR) · An toàn lao động (HSE) · Môi trường |
| 49 | `quality.result` | 4 | `quality.result` | Chưa đánh giá · Đạt · Không đạt · Cần kiểm tra lại |
| 50 | `close.kind` | 7 | `close.kind` | Xác nhận khối lượng · Nghiệm thu giai đoạn · Nghiệm thu bàn giao · Bản vẽ hoàn công · Hồ sơ bàn giao / Vận hành · Quyết toán · Bảo hành / Khoản giữ lại |
| 51 | `close.status` | 5 | `close.status` | Chưa lập · Đang lập · Đã nộp · Cần bổ sung · Đã xác nhận |
| 52 | `changes.status` | 4 | `changes.status` | Đề xuất · Đang thẩm định · Đã duyệt · Từ chối |
| 53 | `revenue.status` | 2 | `revenue.status` | Dự kiến · Đã ghi nhận |
| 54 | `cost.kind` | 7 | `cost.kind` | Vật tư · Nhân công · Nhà thầu phụ · Phương tiện / Thiết bị · Kho bãi · Chi phí chung · Khác |
| 55 | `invoice.status` | 3 | `invoice.status` | Dự kiến · Đã xuất · Đã hủy |

**Tổng**: 55 danh sách, dùng ở 62 trường chọn.

## Phụ lục G — Hằng số nghiệp vụ (sinh tự động)

### G.1 Giai đoạn kiểm soát (`stages`)

| Mã | Giai đoạn | Màu nhãn |
|---|---|---|
| 0 | Pháp lý & hợp đồng | gray |
| 1 | Chuẩn bị thi công | purple |
| 2 | Thi công | (mặc định) |
| 3 | Nghiệm thu | green |
| 4 | Hoàn công & quyết toán | amber |
| 5 | Hóa đơn & thu tiền | green |
| 6 | Đã đóng | gray |

### G.2 Điều kiện chuyển giai đoạn mẫu (`gateTemplates`) — tự sinh trạng thái "Chưa đạt" khi tạo gói / chuyển sang giai đoạn

| Giai đoạn | # | Điều kiện mẫu |
|---|---|---|
| 0 · Pháp lý & hợp đồng | 1 | Hợp đồng và phụ lục được xác nhận |
| 0 · Pháp lý & hợp đồng | 2 | Thiết kế, phạm vi và hồ sơ pháp lý áp dụng được rà soát |
| 0 · Pháp lý & hợp đồng | 3 | Bảo lãnh, bảo hiểm và điều kiện khởi công theo hồ sơ gói thầu |
| 1 · Chuẩn bị thi công | 1 | Mặt bằng và đầu mối phối hợp được bàn giao |
| 1 · Chuẩn bị thi công | 2 | Biện pháp thi công, kế hoạch chất lượng và an toàn được duyệt |
| 1 · Chuẩn bị thi công | 3 | Vật tư, nhân lực, phương tiện, thiết bị và kho bãi sẵn sàng |
| 2 · Thi công | 1 | Các hạng mục thi công đạt mốc bàn giao |
| 2 · Thi công | 2 | Các vấn đề tiến độ, chất lượng và an toàn trọng yếu được xử lý |
| 3 · Nghiệm thu | 1 | Biên bản nghiệm thu và bảng xác nhận khối lượng đầy đủ |
| 3 · Nghiệm thu | 2 | Danh sách tồn tại được xử lý hoặc có thỏa thuận bàn giao |
| 4 · Hoàn công & quyết toán | 1 | Bản vẽ hoàn công và hồ sơ bàn giao đã nộp |
| 4 · Hoàn công & quyết toán | 2 | Quyết toán và phát sinh được xác nhận |
| 4 · Hoàn công & quyết toán | 3 | Trách nhiệm bảo hành và khoản giữ lại được ghi nhận |
| 5 · Hóa đơn & thu tiền | 1 | Hóa đơn theo hồ sơ đã được đối chiếu |
| 5 · Hóa đơn & thu tiền | 2 | Công nợ, tạm ứng và khoản giữ lại đã đối chiếu hoặc có kế hoạch theo dõi |
| 6 · Đã đóng | — | (không có điều kiện; khóa thêm điều kiện và chuyển giai đoạn) |

### G.3 Timeline pháp lý đấu thầu (`bidTimeline`) — số ngày lịch theo bước

Cột = `bidDayColumn(doc)` = 2 × chỉ số hình thức + (kịch bản "Nhanh" ? 0 : 1). Chỉ số hình thức: Đấu thầu rộng rãi 0 · Đấu thầu hạn chế 1 · Chào hàng cạnh tranh 2 · Chỉ định – Thông thường 3 · Chỉ định – Rút gọn 4. Dự báo phê duyệt kết quả lựa chọn nhà thầu cộng số ngày từ bước kế tiếp (hoặc chính bước đó nếu mốc "Bắt đầu bước") đến **bước 18**.

| Bước | Nội dung | RR-Nhanh | RR-Thường | HC-Nhanh | HC-Thường | CHCT-Nhanh | CHCT-Thường | CĐ-Nhanh | CĐ-Thường | CĐRG-Nhanh | CĐRG-Thường |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Xây dựng và trình phê duyệt Tờ trình chủ trương: phạm vi công việc, loại gói thầu, nguồn vốn | 2 | 4 | 2 | 4 | 2 | 4 | 2 | 4 | 2 | 4 |
| 2 | Xem xét, phê duyệt chủ trương nội bộ | 1 | 3 | 1 | 3 | 1 | 3 | 1 | 3 | 1 | 3 |
| 3 | Khảo sát, lập thiết kế, khối lượng và dự toán; hoàn thiện hồ sơ dự án liên quan | 7 | 15 | 7 | 15 | 7 | 15 | 7 | 15 | 7 | 15 |
| 4 | Thẩm tra/thẩm định, phê duyệt thiết kế và dự toán theo yêu cầu | 3 | 7 | 3 | 7 | 3 | 7 | 3 | 7 | 3 | 7 |
| 5 | Lập kế hoạch lựa chọn nhà thầu, xác định hình thức và phương thức | 1 | 2 | 1 | 2 | 1 | 2 | 1 | 2 | 1 | 2 |
| 6 | Thẩm định theo yêu cầu và phê duyệt kế hoạch lựa chọn nhà thầu | 2 | 4 | 2 | 4 | 2 | 4 | 2 | 4 | 2 | 4 |
| 7 | Công khai kế hoạch lựa chọn nhà thầu | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 8 | Lập danh sách nhà thầu được mời / xây dựng, phê duyệt quy trình đặc biệt | 0 | 0 | 2 | 4 | 0 | 0 | 0 | 0 | 0 | 0 |
| 9 | Lập HSMT / HSYC / dự thảo hợp đồng / phương án tự thực hiện | 3 | 5 | 3 | 5 | 2 | 3 | 2 | 4 | 1 | 2 |
| 10 | Thẩm định HSMT/HSYC nếu chủ đầu tư yêu cầu | 0 | 2 | 0 | 2 | 0 | 0 | 0 | 2 | 0 | 0 |
| 11 | Phê duyệt HSMT/HSYC; xử lý hồ sơ chuẩn bị tương ứng | 1 | 2 | 1 | 2 | 1 | 1 | 1 | 2 | 0 | 0 |
| 12 | Đăng thông báo, phát hành hồ sơ / gửi dự thảo hợp đồng | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 13 | Nhà thầu chuẩn bị và nộp HSDT/HSĐX | 9 | 14 | 9 | 14 | 11 | 14 | 3 | 5 | 0 | 0 |
| 14 | Đóng thầu, mở thầu / tiếp nhận hồ sơ theo quy trình | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 15 | Đánh giá HSDT/HSĐX; làm rõ, sửa lỗi và lập báo cáo | 3 | 7 | 3 | 7 | 2 | 5 | 2 | 4 | 0 | 0 |
| 16 | Đối chiếu tài liệu / thương thảo, hoàn thiện hợp đồng hoặc phương án giao việc | 1 | 2 | 1 | 3 | 1 | 2 | 1 | 2 | 1 | 3 |
| 17 | Thẩm định kết quả lựa chọn nhà thầu theo quy trình | 1 | 3 | 1 | 3 | 0 | 0 | 0 | 0 | 0 | 0 |
| 18 | Phê duyệt kết quả lựa chọn nhà thầu / phương án, kết quả tự thực hiện | 1 | 2 | 1 | 2 | 1 | 2 | 1 | 2 | 1 | 2 |
| 19 | Công khai, thông báo kết quả lựa chọn nhà thầu | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 20 | Hoàn thiện hồ sơ, bảo đảm thực hiện hợp đồng và ký hợp đồng / ký, ban hành giao việc | 2 | 4 | 2 | 4 | 2 | 3 | 1 | 3 | 1 | 2 |
| 21 | Thời gian dự phòng | 0 | 10 | 0 | 12 | 0 | 7 | 0 | 5 | 0 | 3 |
| Σ 1–18 | (tổng từ bước 1 đến phê duyệt KQLCNT) | 35 | 72 | 37 | 77 | 34 | 62 | 26 | 56 | 19 | 42 |

### G.4 Khung bộ phận mẫu ("Bổ sung bộ phận mẫu" — `seedDepartments`)

| # | Tên | Cấp tổ chức | Cấp trên | Chức năng / nhiệm vụ mặc định |
|---|---|---|---|---|
| 1 | Ban Giám đốc | Ban Giám đốc | — | Chỉ đạo tổng thể, phê duyệt theo thẩm quyền và xử lý vấn đề vượt thẩm quyền Ban Điều hành Dự án. |
| 2 | Ban Điều hành Dự án | Ban Điều hành Dự án | Ban Giám đốc | Điều phối thực hiện dự án, quản lý tiến độ và phối hợp các bộ phận; báo cáo Ban Giám đốc. |
| 3 | Bộ phận Đảm bảo | Bộ phận | Ban Điều hành Dự án | Đảm bảo vật tư, nhân lực, thiết bị, phương tiện và kho bãi theo kế hoạch. |
| 4 | Bộ phận Điều hành thi công | Bộ phận | Ban Điều hành Dự án | Tổ chức đội thi công, phân bổ khối lượng và cập nhật tiến độ. |
| 5 | Bộ phận Giám sát thi công | Bộ phận | Ban Điều hành Dự án | Giám sát hiện trường, tiến độ, chất lượng và nghiệm thu công việc. |
| 6 | Bộ phận ATLĐ–VSMT–PCCN | Bộ phận | Ban Điều hành Dự án | Theo dõi an toàn lao động, vệ sinh môi trường và phòng chống cháy nổ. |
| 7 | Bộ phận Hoàn công quyết toán | Bộ phận | Ban Điều hành Dự án | Tập hợp hồ sơ nghiệm thu, hoàn công, bàn giao và quyết toán. |

Chỉ thêm các bộ phận chưa có (so theo tên); đã đủ → thông báo "Các bộ phận mẫu đã có trong gói thầu."; nhật ký "Bổ sung bộ phận mẫu".

### G.5 Khung nghiệp vụ RACI ("Bổ sung khung nghiệp vụ")

Thêm mỗi nhóm còn thiếu một nhiệm vụ trạng thái "Dự thảo", tiêu đề = tên nhóm; nhật ký "Bổ sung khung RACI" chi tiết "Thêm N nhóm chưa phân công"; đã đủ → "Đã có đủ nhóm nghiệp vụ trong khung."

1. Xúc tiến & phát triển khách hàng
2. Dự thầu & tư cách pháp lý
3. Hợp đồng với CĐT & phân giao nội bộ
4. Thiết kế & giải pháp kỹ thuật
5. Kế hoạch, ngân sách & nguồn vốn
6. Mua sắm, vật tư & nhà thầu phụ
7. Nhân lực & tổ chức thi công
8. Chất lượng, an toàn & nghiệm thu
9. Hoàn công, bàn giao & bảo hành
10. Hóa đơn, thanh toán & công nợ
11. Doanh thu, chi phí & đối soát nội bộ
12. Báo cáo kết quả & phân bổ chỉ tiêu

### G.6 Màu nhãn trạng thái (`tone`) — dùng làm `STATUS_COLORS`

| Màu | Giá trị |
|---|---|
| green | Đạt · Đã duyệt / Có hiệu lực · Đã xác nhận · Hoàn tất · Đã đóng · Đã duyệt · Đã ghi nhận · Đã xuất |
| red | Cần bổ sung · Tạm dừng · Cao · Khẩn · Không đạt · Từ chối |
| amber | Chưa đạt · Chờ xác nhận · Đang xử lý · Cần kiểm tra lại · Đang lập · Đang thẩm định |
| gray | Dự kiến · Không áp dụng · Chưa nộp · Chưa bắt đầu · Đã hủy · Chưa thực hiện |

Ngoại lệ tô màu riêng (không qua `tone`): tình trạng pháp lý (Đã ký Hợp đồng = green, Đang đấu thầu = amber, Chưa đấu thầu = gray); tình trạng thực hiện (Đã hoàn thành = green, Chậm tiến độ = red, Vượt tiến độ = green, Chưa thực hiện = gray, Đúng tiến độ = mặc định); trạng thái nguồn lực (toàn bộ = green, một phần = amber, chưa = gray); "Gói minh họa" = amber; dự báo phê duyệt (Thực tế = green, Dự báo = amber); kiểm tra tỷ trọng RACI (vượt 100% = red, còn lại = amber); phân loại vướng mắc = mặc định.

### G.7 Mẫu sơ đồ ("Thêm mẫu theo ảnh" — `diagramTemplate`)

#### Sơ đồ "Mối quan hệ" — 9 khối, 10 đường nối

| # | Khối | Loại | Màu | X | Y | Rộng | Cao | Nội dung mẫu |
|---|---|---|---|---|---|---|---|---|
| 1 | Quản lý chung dự án | Phân khu | Xanh (#17618e) | 30 | 25 | 1440 | 250 | — |
| 2 | Phạm vi gói thầu | Phân khu | Lục (#44886b) | 30 | 310 | 1440 | 760 | — |
| 3 | PMU / Ban quản lý dự án | Đơn vị / Bộ phận | Xanh (#17618e) | 70 | 110 | 480 | 120 | Đại diện quản lý chung — cập nhật tên và đầu mối |
| 4 | Tổng thầu dự án | Đơn vị / Bộ phận | Vàng (#b98c1d) | 970 | 110 | 450 | 120 | — |
| 5 | Chủ đầu tư gói thầu | Đơn vị / Bộ phận | Đỏ (#c73343) | 70 | 420 | 480 | 160 | Tên pháp nhân / Đại diện / Thông tin liên hệ |
| 6 | Nhà thầu chính · ACT | Đơn vị / Bộ phận | Cam (#e77218) | 970 | 420 | 450 | 160 | Xác nhận pháp nhân ký hợp đồng theo hồ sơ thầu |
| 7 | Tư vấn thiết kế | Đơn vị / Bộ phận | Xanh (#17618e) | 60 | 830 | 390 | 170 | — |
| 8 | Tư vấn giám sát | Đơn vị / Bộ phận | Lục (#44886b) | 560 | 830 | 390 | 170 | — |
| 9 | Nhà thầu phụ | Đơn vị / Bộ phận | Xám (#58677a) | 1060 | 830 | 360 | 170 | — |

| Từ khối | Đến khối | Nhãn | Điểm đầu → cuối | Hướng | Nét | Dạng | Quan hệ | Dịch nhãn |
|---|---|---|---|---|---|---|---|---|
| 3 | 4 | Quản lý / Giám sát chung | Phải → Trái | Hai chiều | Liền | Thẳng | Phối hợp | 0, -8 |
| 3 | 5 | Chấp thuận / Phối hợp | Dưới → Trên | Hai chiều | Đứt | Thẳng | Phối hợp | 0, -8 |
| 4 | 6 | Bàn giao mặt bằng | Dưới → Trên | Một chiều | Liền | Thẳng | Phối hợp | 0, -8 |
| 5 | 6 | Hợp đồng thi công | Phải → Trái | Một chiều | Liền | Thẳng | Hợp đồng | 0, -8 |
| 5 | 7 | Hợp đồng thiết kế | Dưới → Trên | Một chiều | Liền | Thẳng | Hợp đồng | 0, -8 |
| 5 | 8 | Hợp đồng giám sát | Dưới → Trên | Một chiều | Liền | Thẳng | Hợp đồng | 0, -8 |
| 7 | 6 | Phối hợp kỹ thuật | Phải → Trái | Một chiều | Liền | Thẳng | Phối hợp | 0, -8 |
| 8 | 6 | Giám sát chất lượng | Trên → Dưới | Một chiều | Liền | Thẳng | Phối hợp | 0, -8 |
| 6 | 9 | Giao thầu phụ | Dưới → Trên | Một chiều | Liền | Thẳng | Phối hợp | 0, -8 |
| 8 | 9 | Giám sát chất lượng | Phải → Trái | Một chiều | Liền | Thẳng | Phối hợp | 0, -8 |

#### Sơ đồ "Tổ chức quản lý" — 13 khối, 11 đường nối

| # | Khối | Loại | Màu | X | Y | Rộng | Cao | Nội dung mẫu |
|---|---|---|---|---|---|---|---|---|
| 1 | Các bộ phận chức năng | Phân khu | Xanh (#17618e) | 25 | 390 | 680 | 960 | — |
| 2 | Điều hành thi công trực tiếp | Phân khu | Cam (#e77218) | 805 | 390 | 670 | 960 | — |
| 3 | Ban Giám đốc dự án · ACT | Đơn vị / Bộ phận | Xám (#58677a) | 500 | 25 | 500 | 115 | Chỉ đạo tổng thể / Phê duyệt theo thẩm quyền |
| 4 | Ban Điều hành Dự án | Đơn vị / Bộ phận | Xanh (#17618e) | 500 | 220 | 500 | 115 | Điều phối nguồn lực, tiến độ và phối hợp các bộ phận |
| 5 | Quản lý dự án · PM, QA/QC, Admin | Đơn vị / Bộ phận | Xanh (#17618e) | 55 | 470 | 620 | 300 | • Lập kế hoạch và quản lý nguồn lực • Quản lý chất lượng, đánh giá nhà cung cấp • Hỗ trợ thủ tục hành chính • Kiểm tra vật tư, thi công và nghiệm thu • Báo cáo và đảm bảo tiến độ |
| 6 | Pháp lý & hoàn công quyết toán | Đơn vị / Bộ phận | Lục (#44886b) | 55 | 825 | 620 | 190 | • Đấu thầu, hợp đồng và phụ lục • Hoàn công, bàn giao và quyết toán |
| 7 | Quản lý chi phí | Đơn vị / Bộ phận | Vàng (#b98c1d) | 55 | 1070 | 620 | 230 | • Lập dự toán và quản lý ngân sách • Hợp đồng thầu phụ, mua sắm, nhân công • Theo dõi chi phí và báo cáo sai lệch |
| 8 | Chỉ huy trưởng công trình | Đơn vị / Bộ phận | Cam (#e77218) | 850 | 470 | 570 | 130 | Trực tiếp điều hành thi công tại công trường |
| 9 | Giám sát thi công | Đơn vị / Bộ phận | Cam (#e77218) | 920 | 690 | 500 | 100 | — |
| 10 | Giám sát ATLĐ & PCCN | Đơn vị / Bộ phận | Cam (#e77218) | 920 | 860 | 500 | 100 | — |
| 11 | Các tổ / đội thi công | Đơn vị / Bộ phận | Cam (#e77218) | 920 | 1030 | 500 | 100 | Truyền dẫn / Kết nối / Cơ điện / Thiết bị |
| 12 | Nhà thầu phụ | Đơn vị / Bộ phận | Xám (#58677a) | 920 | 1200 | 500 | 100 | — |
| 13 | Các bên phối hợp tại công trường | Đơn vị / Bộ phận | Lục (#44886b) | 1530 | 470 | 400 | 220 | CĐT / PMU / Tổng thầu / Tư vấn thiết kế / Tư vấn giám sát Cập nhật đơn vị và đầu mối theo dự án |

| Từ khối | Đến khối | Nhãn | Điểm đầu → cuối | Hướng | Nét | Dạng | Quan hệ | Dịch nhãn |
|---|---|---|---|---|---|---|---|---|
| 3 | 4 | Chỉ đạo / Báo cáo | Dưới → Trên | Một chiều | Liền | Thẳng | Phối hợp | 0, -8 |
| 4 | 5 | Điều phối | Dưới → Trên | Một chiều | Liền | Thẳng | Phối hợp | 0, -8 |
| 4 | 8 | Điều hành | Dưới → Trên | Một chiều | Liền | Thẳng | Phối hợp | 0, -8 |
| 5 | 8 | Hỗ trợ / Phối hợp | Phải → Trái | Hai chiều | Đứt | Thẳng | Phối hợp | 0, -8 |
| 5 | 6 | Phối hợp hồ sơ | Dưới → Trên | Một chiều | Liền | Thẳng | Phối hợp | 0, -8 |
| 6 | 7 | Đối soát chi phí | Dưới → Trên | Một chiều | Liền | Thẳng | Phối hợp | 0, -8 |
| 8 | 13 | Phối hợp tại công trường | Phải → Trái | Hai chiều | Liền | Thẳng | Phối hợp | 0, -8 |
| 8 | 9 | Chỉ đạo | Trái → Trái | Một chiều | Liền | Gấp khúc | Phối hợp | -90, -8 |
| 8 | 10 | Chỉ đạo | Trái → Trái | Một chiều | Liền | Gấp khúc | Phối hợp | -90, -8 |
| 8 | 11 | Chỉ đạo | Trái → Trái | Một chiều | Liền | Gấp khúc | Phối hợp | -90, -8 |
| 8 | 12 | Chỉ đạo | Trái → Trái | Một chiều | Liền | Gấp khúc | Phối hợp | -90, -8 |

Mọi khối mẫu: `useSource` = "Tên khối đã nhập", ghi chú "Khung tham khảo theo ảnh; cần cập nhật theo dự án.". "Tạo từ dữ liệu hiện có": mỗi đơn vị (sơ đồ Mối quan hệ) hoặc bộ phận (sơ đồ Tổ chức quản lý) thành 1 khối 380×220 tại (40 + cột × 430, 40 + cấp × 300), cấp 0 màu Xanh, cấp khác màu Cam, `useSource` = "Tên từ dữ liệu liên kết"; mỗi quan hệ cấp trên thành 1 đường nối "Quan hệ đã khai báo" Dưới → Trên, gấp khúc, một chiều. Chỉ tạo khi sơ đồ chưa có khối nào ("Sơ đồ đã có thiết kế…").

### G.8 Gợi ý nhập (trường `suggest`, không ràng buộc giá trị)

- `departments.title` (Tên bộ phận / tổ đội): Ban Giám đốc · Ban Điều hành Dự án · Bộ phận Đảm bảo · Bộ phận Điều hành thi công · Bộ phận Giám sát thi công · Bộ phận ATLĐ–VSMT–PCCN · Bộ phận Hoàn công quyết toán
- `phases.number` (Đợt): 1 … 20 (nhập số khác vẫn hợp lệ nếu là số nguyên dương ≤ 4 chữ số)
- `materials.origin`, `equipment.origin`, `protective.origin` (Xuất xứ): Việt Nam · Trung Quốc · Nhật Bản · Hàn Quốc · Đài Loan · Hoa Kỳ · Đức · Pháp · Anh · Ý · Phần Lan · Thụy Điển · Singapore · Malaysia · Thái Lan · Indonesia · Ấn Độ · Mexico

### G.9 Hằng số khác

- Trạng thái vòng đời mặc định (`lifecycle`): Chưa thực hiện · Đang xử lý · Chờ xác nhận · Hoàn tất — trạng thái vấn đề (`issueStates`): Mở · Đang xử lý · Chờ xác nhận · Đã đóng.
- Trạng thái đảm bảo nguồn lực (suy ra): Chưa đảm bảo · Đã đảm bảo một phần · Đã đảm bảo toàn bộ.
- Phân loại vướng mắc đồng bộ (`issueTypes`): docs → "Pháp lý và Hồ sơ" · resources → "Nguồn lực" · tasks → "Thi công" · phases → "Thi công".
- Trạng thái "đã kết thúc" (`finished`): Hoàn tất · Đã đóng · Đã xác nhận · Đã duyệt · Từ chối · Đã duyệt / Có hiệu lực · Đã ghi nhận · Đã hủy · Đã ký · Hoàn thành.
- Giới hạn: text ≤ 1.000 ký tự · textarea ≤ 8.000 · số |n| ≤ 1e15 · tiền là số nguyên · nhập danh mục ≤ 2.000 dòng và ≤ 8 MB · điều chỉnh số ngày ≤ 3.650/bước · nhật ký chi tiết ≤ 10.000 ký tự.
- Menu v8 (`groups`): Điều hành: Tổng quan, Danh mục gói thầu | Nghiệp vụ: Pháp lý & hồ sơ, Phân công nhiệm vụ RACI, Sơ đồ tổ chức dự án, Nguồn lực, Kế hoạch và tiến độ thi công, Phối hợp & vướng mắc, Danh mục & điều khoản, Chất lượng & an toàn, Hoàn công & quyết toán, P&L & công nợ | Hệ thống: Nhật ký thay đổi.
- Tab trang gói (`projectTabs`): summary · docs · raci · organization · resources · tasks · coord · catalogs · quality · close · finance.
