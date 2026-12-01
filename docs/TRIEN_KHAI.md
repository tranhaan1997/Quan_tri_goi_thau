# Triển khai — trạng thái và nhật ký quyết định

> Theo dõi tiến độ theo lộ trình `docs/PLAN_CHUYEN_DOI.md` §11 và nhật ký quyết định §13. Cập nhật cùng lúc với mã.
> Cập nhật lần cuối: 01/12/2026 (sau khi hoàn tất lõi dùng chung, CSDL và API; giao diện đang hoàn thiện).

## 1. Trạng thái theo giai đoạn

| GĐ | Nội dung | Trạng thái | Ghi chú / bằng chứng |
|---|---|---|---|
| 0 | Khởi động: monorepo, khung API/web, docker dev, schema-extract, tài liệu quy tắc, gửi §13 | **Xong phần kỹ thuật** | Monorepo pnpm, `infra/docker-compose.yml` (Postgres 16 + MinIO), `.env.example` chú thích tiếng Việt, `AGENTS.md`, tài liệu. §13 chưa có trả lời của khách hàng → **áp dụng mặc định đề xuất của kế hoạch** (mục 2). CI GitHub Actions: xem mục 4. |
| 1 | Lõi dùng chung, sinh mã, golden | **Xong** | `schema-v8.json` (31 loại, 346 trường, 62 trường chọn, 37 tham chiếu) + test snapshot; `tools/codegen` idempotent; hàm shared port nguyên văn; golden: **2.000 tập ngẫu nhiên × 60 thao tác, 0 sai khác** (≈ 93 giây), lưới biên 16/16, mutation test xác nhận golden bắt được lỗi cố ý. |
| 2 | CSDL, nền tảng BE, quyền, lát cắt dọc | **Xong phần API** | 14 bảng hệ thống + 31 bảng nghiệp vụ, migration `init` (134 CHECK, trigger cùng gói 17 bảng, chỉ mục partial/trigram), seed 5 vai trò mẫu; auth (argon2id, khóa tạm, buộc đổi mật khẩu, thu hồi phiên), `AccessService` + `ROUTE_RULES` + `perm_version`, `AuditService`, luồng ghi chuẩn, bundle/versions/digest. |
| 3 | API nghiệp vụ đầy đủ | **Xong** | 30 sổ qua bộ máy sổ, khung bộ phận/RACI, sơ đồ mẫu/từ dữ liệu, di chuyển khối (gộp nhật ký), nhập danh mục (`dryRun`), Tổng quan/P&L/sổ toàn danh mục/nhật ký, tệp đính kèm, workbook gói, job. Test: API 16/16, ma trận quyền 12/12, **kiểm thử mô hình oracle v8 ↔ API thật 4 seed × 80 thao tác, 0 sai khác**. |
| 4 | Frontend | **Xong** | React 18 + Vite 6 + zustand: shell v8 (sidebar 3 nhóm + Quản trị, breadcrumb, Ctrl+K, Làm mới dữ liệu, phiên bản), đăng nhập/đổi mật khẩu/tài khoản; Tổng quan, Danh mục, Trang gói 11 tab + Thành viên, 10 trang phân hệ (gói/toàn danh mục), P&L, Nhật ký, Quản trị (người dùng, vai trò & lưới quyền, gán vai trò, ma trận hiệu lực, nhật ký hệ thống, thùng rác, cài đặt); sơ đồ SVG kéo thả/zoom/vừa màn hình, xuất SVG/PNG/PDF; nhập CSV/XLSX có xem trước + mẫu XLSX/CSV; xuất Excel mọi bảng/P&L/workbook gói; PDF báo cáo gói; tệp đính kèm. **Playwright 6/6** (1440/390/360px, không lỗi console). |
| 5 | Tương đương và ổn định | **Xong phần tự động** | So khớp giao diện tự động: văn bản mọi ô + tiêu đề cột của 30 sổ × 5 gói đào tạo (`RegisterTable` ↔ `registerTable` v8) trùng khớp; bộ dữ liệu đào tạo 5 gói qua `parseBackup` v8 và nạp CSDL; **hiệu năng đạt** (100 gói/30.000 báo cáo: bootstrap 15 ms khi đã có digest — lần đầu trong ngày 3,2 s, job 00:05 tính sẵn; bundle p95 37 ms; ghi p95 47 ms; versions p95 7 ms — `apps/api/test/perf.ts`); bảo mật kiểm qua test (CSRF, IDOR theo gói → 404, leo thang quyền, magic bytes/CSP tệp, chặn công thức Excel). **Còn cần người**: so sánh song song có ảnh chụp cho người duyệt (`SO_SANH_BAN_THAT.md`), dựng staging. |
| 6 | UAT, đào tạo, go-live | **Chưa làm — cần con người** | Dựng stack production trên Portainer, TLS, diễn tập sao lưu/khôi phục, UAT ký Phụ lục A với người dùng nghiệp vụ, đào tạo theo vai trò, tạo tài khoản và gán quyền thật cùng khách hàng, thông báo ngừng dùng bản ChatGPT Sites. Không thể hoàn tất bằng mã. |
| Đợt 2 | Email nhắc hạn | **Khung sẵn, chưa bật** | Bảng `email_outbox`, job `deadline-reminder` chỉ chạy khi `MAIL_ENABLED=true` (chưa gửi). |

## 2. Nhật ký quyết định (PLAN §13)

Quy ước trạng thái: **Đã chốt** = khách hàng đã quyết; **Giữ mặc định — chờ khách hàng xác nhận** = mục "Chờ duyệt"/"Cần quyết định" chưa có trả lời, hệ thống đang chạy theo **đề xuất mặc định** của kế hoạch và có thể đổi sau khi khách hàng trả lời; **Giữ nguyên** = giữ hành vi v8.

| # | Hiện trạng v8 | Đang áp dụng | Trạng thái |
|---|---|---|---|
| 1 | Lưu localStorage; Sao lưu/Nhập bản sao JSON; dải "Dữ liệu cục bộ"; hộp "Dữ liệu & chia sẻ" | Bỏ — CSDL máy chủ, sao lưu máy chủ, xuất Excel/workbook. Thông điệp nhắc trình duyệt đổi thành câu trung tính ("Đã lưu dữ liệu.") | Đã chốt 01/12/2026 |
| 2 | Nút Hiện/Ẩn dữ liệu minh họa (5 gói mẫu) | Bỏ ở production; bộ dữ liệu đào tạo `docs/fixtures/dao-tao-v8.json` cho staging | Giữ mặc định — chờ khách hàng xác nhận |
| 3 | Xóa gói = xóa vĩnh viễn kèm toàn bộ bản ghi | Xóa mềm → Thùng rác (quản trị khôi phục/xóa vĩnh viễn); khôi phục bị chặn nếu mã đã có gói khác dùng ("Mã gói thầu đã tồn tại.") | Giữ mặc định — chờ khách hàng xác nhận |
| 4 | Nhật ký 1.000 dòng, không có người sửa | Không giới hạn; ghi người thực hiện, IP, trước/sau; lọc theo quyền phân hệ; trang Nhật ký mặc định 1.000 dòng mới nhất/trang | Giữ mặc định — chờ khách hàng xác nhận |
| 5 | Chỉ phát hiện xung đột giữa các thẻ trình duyệt | Khóa lạc quan `version` (409) + thông báo tải lại; làm mới ngầm 60 giây (`/api/versions`) | Giữ mặc định — chờ khách hàng xác nhận |
| 6 | Trường cũ đã ẩn (`project.unit`, `resources.ready/work/owner`, `docs.owner`, `tasks.owner/weight/plan/actual/status/start/due/done`) | Không tạo cột; hàm tính giữ nhánh xử lý giá trị trống (trường số cũ đọc ra = 0 như `parseBackup`) | Giữ mặc định — chờ khách hàng xác nhận |
| 7 | Tiến độ chung = bình quân đơn giản các công việc | Giữ nguyên (bình quân đơn giản) | Giữ mặc định — chờ khách hàng xác nhận |
| 8 | Tỷ trọng RACI chỉ nhận số nguyên % | Giữ nguyên | Giữ mặc định — chờ khách hàng xác nhận |
| 9 | Báo cáo ngày cho phép ngày tương lai | Giữ nguyên (cho phép) | Giữ mặc định — chờ khách hàng xác nhận |
| 10 | Mỗi lần kéo khối sơ đồ ghi 1 dòng nhật ký | Gộp các lần kéo liên tiếp cùng khối, cùng người trong 60 giây thành 1 dòng | Giữ mặc định — chờ khách hàng xác nhận |
| 11 | Trường giá trị của gói và KPI tiền không phân quyền | Xem/sửa theo quyền `finance`: không Xem → máy chủ bỏ trường, giao diện "—"; không Sửa → máy chủ giữ nguyên giá trị cũ | Giữ mặc định — chờ khách hàng xác nhận |
| 12 | Hồ sơ chỉ là link http/https | Giữ link + thêm tệp đính kèm | Đã chốt 01/12/2026 |
| 13 | Nhập danh mục bằng bộ giải nén ZIP tự viết | exceljs; giữ quy tắc khớp tiêu đề, bỏ trùng mã, 2.000 dòng / 8 MB; thêm mẫu XLSX có danh sách chọn | Giữ mặc định — chờ khách hàng xác nhận |
| 14 | Mã gói không bắt buộc; "Hình thức đấu thầu" bắt buộc nhưng không ảnh hưởng dự báo | Giữ nguyên | Giữ nguyên |
| 15 | Không có chính sách phiên/mật khẩu | Phiên hết hạn sau 720 giờ không dùng; mật khẩu ≥ 8 ký tự; buộc đổi lần đầu; khóa tạm 15 phút sau 5 lần sai (theo email hoặc IP) | Giữ mặc định — chờ khách hàng xác nhận |
| 16 | Không có phân quyền nên mọi giá trị tổng hợp đều hiện | Quy tắc hiển thị giá trị tổng hợp theo bảng §6.5 (digest lọc theo quyền người xem) | Giữ mặc định — chờ khách hàng xác nhận |
| 17 | — | Không có bảng ngoại lệ từng ô quyền; cần chỉnh riêng → tạo vai trò riêng | Giữ mặc định — chờ khách hàng xác nhận |
| 18 | — | Ma trận không có quy tắc "cấm" (chỉ cộng quyền) | Chấp nhận |
| 19 | Tiêu đề sinh của đợt/báo cáo/lộ trình/định mức lưu cố định lúc ghi | Giữ nguyên | Giữ nguyên |
| 20 | Số trong JS | Tiền `numeric(18,0)`; khối lượng: **`numeric` ghi bằng chuỗi số JS** (thay `double precision` — xem T1) | Kỹ thuật — đã chọn (điều chỉnh T1) |
| 21 | Ngày so sánh dạng chuỗi | Giữ; không áp quy tắc 08:00/17:30 của ACTES | Kỹ thuật — đã chọn |
| 22 | — | Production triển khai theo nhánh `release`, staging theo `main` | Giữ mặc định — chờ khách hàng xác nhận |
| 23 | — | Tách quyền "Điều kiện & chuyển giai đoạn" (`gates`) khỏi "Thông tin gói" (`project`) | Giữ mặc định — chờ khách hàng xác nhận |

## 3. Quyết định kỹ thuật trong quá trình triển khai

| Mã | Quyết định | Lý do / ảnh hưởng | Mức |
|---|---|---|---|
| T1 | Cột khối lượng (`quantity`) lưu **`numeric` không giới hạn**, ghi bằng **chuỗi số JS ngắn nhất** (`String(n)`) và đọc lại `Number(…)`, thay cho `double precision` (§5.2, §13 #20) | Kiểm thử dựa trên mô hình phát hiện engine của Prisma làm tròn sai 1 ULP khi **ghi** số thực: `0.20833333333333334` lưu thành `0.2083333333333333` → lệch dung sai `1e-8` của v8 có thể đổi kết quả kiểm tra. Cách mới giữ đúng từng bit giá trị số JS; CHECK miền số giữ nguyên. | Kỹ thuật (không đổi hành vi) |
| T2 | Thêm cột `title varchar(1000)` cho `resource_commitments`, `productivity_norms`, `task_phases`, `daily_reports` | Các loại này không có trường `title` trong schema nhưng v8 lưu tiêu đề sinh (`linkedTitle`) cố định lúc ghi và `parseBackup` giữ lại (§1.4.8, §13 #19). | Kỹ thuật |
| T3 | `diagram_edges.label_dx/label_dy` giữ `numeric(18,0)` (không dùng `integer` như §5.2 gợi ý) | Giữ đúng miền ±1e15 mà `validatedFields` của v8 chấp nhận cho kiểu `signed`; tránh lỗi 500 khi nhập số lớn. | Kỹ thuật |
| T4 | Thứ tự bản ghi = thứ tự `updated_at` (bản ghi vừa sửa xuống cuối như v8 `recordEditor`) | v8 giữ nguyên vị trí khi chuyển giai đoạn và kéo khối sơ đồ; hệ thống mới vẫn chuyển xuống cuối ở hai thao tác này → khác biệt thứ tự hiển thị khi trùng hạn. | C (ghi trong `RA_SOAT_TUONG_DUONG.md`) |
| T5 | Thông điệp API cho thao tác v8 chỉ ẩn nút: "Chưa đủ điều kiện chuyển giai đoạn.", "Điều kiện chuyển giai đoạn không xóa được." | Gọi API thẳng cần thông điệp; giao diện vẫn ẩn/khóa nút như v8. | C |
| T6 | `created_by`/`updated_by`/`deleted_by` có khóa ngoại tới `users` (sinh tự động, kèm quan hệ ngược của `User`) | Toàn vẹn dữ liệu truy vết; người dùng không bao giờ bị xóa (chỉ khóa). | Kỹ thuật |
| T7 | Migration `init` được tạo lại trước khi phát hành lần nào | Do T1 đổi kiểu cột khi chưa có môi trường dùng chung; từ nay áp dụng quy tắc "không sửa migration đã áp dụng". | Kỹ thuật |
| T8 | Postgres môi trường dev mở cổng `5433` | Chạy song song ACTES (5432) trên cùng máy lập trình. | Kỹ thuật |
| T9 | Gộp nhật ký "Di chuyển khối sơ đồ" theo người dùng + khối trong 60 giây | Thực hiện đề xuất §13 #10. | Theo #10 |
| T10 | Phiên hết hạn sau 720 giờ không hoạt động; khóa tạm 15 phút sau 5 lần sai | Thực hiện đề xuất mặc định §13 #15 (biến `SESSION_MAX_AGE_HOURS`, `LOGIN_MAX_FAILURES`, `LOGIN_LOCK_MINUTES`). | Theo #15 |
| T11 | Giao diện dựng lại bằng React với **chính lớp CSS của v8** (`styles/legacy.css`, `@layer legacy`) và cấu trúc HTML của từng hàm render v8; **không dùng Ant Design** (§3, §8.1 dự kiến antd qua `ui.tsx`) | Mục tiêu §8.1 "giữ bố cục, nhãn, luồng và màu của v8" đạt chính xác nhất khi tái dùng nguyên CSS/markup; test so khớp giao diện so được từng ô với HTML v8. Hộp thoại dùng `<dialog>` như v8 (không `window.confirm/alert/prompt`). Có thể bổ sung antd cho màn hình quản trị sau nếu muốn đồng bộ với ACTES. | Kỹ thuật — cần khách hàng biết |
| T12 | Ô ngày dùng `input type=date` gốc như v8 (không DatePicker antd) | Hiển thị theo ngôn ngữ trình duyệt (vi-VN → dd/mm/yyyy); giá trị gửi API luôn `YYYY-MM-DD`; bảng/báo cáo hiển thị `dd/mm/yyyy` bằng `dateText`. | C |
| T13 | Bootstrap/Tổng quan đọc digest theo lô, chỉ tính lại gói đổi dữ liệu hoặc qua ngày; job `digest-refresh` 00:05 tính sẵn | Đạt ngưỡng hiệu năng §10.1. | Kỹ thuật |

## 4. Việc còn lại / cần người thực hiện
- So sánh song song có ảnh chụp v8 ↔ bản mới cho người duyệt (`SO_SANH_BAN_THAT.md`) — quy trình đã viết; cần người xem và ký.
- Đẩy repo lên GitHub (riêng tư) để CI chạy lần đầu (YAML chưa chạy thật trên GitHub Actions); tạo nhánh `release`.
- Gửi §13 cho khách hàng và ghi câu trả lời vào bảng mục 2.
- GĐ6: stack production, TLS, diễn tập khôi phục (RPO 24 giờ, RTO 4 giờ), UAT ký Phụ lục A, đào tạo, cấu hình quyền thật, go-live.
