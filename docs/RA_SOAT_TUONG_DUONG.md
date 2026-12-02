# Rà soát tương đương với v8

> Mẫu theo `docs/PLAN_CHUYEN_DOI.md` §10.8. Theo từng phân hệ, rà đủ các lớp của v8: `workflowPages` ghi đè, `extendedCell` trước
> `valueCell`, `featureLabels`, nhãn ghi đè theo loại trong `registerTable`, `formNote`, `relatedEditor`, `bindBidEditor`, ghi chú
> `notes`/`help`, văn bản panel.
>
> **Mức**: **A** = thiếu chức năng người dùng thấy; **B** = hành vi/số liệu khác (ghi rõ nếu mất dữ liệu hoặc bảo mật); **C** = nhãn/chi tiết.
> **Trạng thái**: Đã sửa / Đã khớp (kiểm tự động) / Chờ quyết / Chưa làm (lý do) / Chưa kiểm.

## 0. Bằng chứng tự động (tại thời điểm hoàn tất backend — 01/12/2026)

| Bộ kiểm | Kết quả |
|---|---|
| Golden thao tác ghi + công thức (`packages/shared/src/golden/ops.golden.test.ts`) | 2.000 tập ngẫu nhiên × 60 thao tác: **0 sai khác** (thành công/thất bại, nguyên văn thông báo lỗi, toàn bộ tập dữ liệu sau từng bước; overdue, progress, financial, executionStatus, legalStatus, bidRecord, approval, resourceData, phaseStats, taskStats, taskLabel, weightShare, taskTimelineRows, formNote, assertDeletable, lọc/sắp xếp sổ, 5 cảnh báo + 4 KPI Tổng quan, vướng mắc đồng bộ, kiểm tra tỷ trọng RACI) ở 4 "hôm nay" |
| Golden lưới biên (`units.golden.test.ts`) | **16/16**: chuỗi/ngày/số, `validatedFields` mọi trường × 29 giá trị biên, `wfFields`/`formDefaults`/`catalogHeaders`, ≥ 5.000 tổ hợp dự báo phê duyệt, `stepOverrides`, quy tắc RACI/sơ đồ/hóa đơn, CSV, sơ đồ mẫu (cùng ID, cùng path SVG), `fitDiagramScale`, khẳng định `tests/raci.cjs` |
| Mutation test | Cài lỗi cố ý vào `overdue` và quy tắc báo cáo ngày → golden đỏ ngay |
| Kiểm thử mô hình oracle v8 ↔ API thật (`apps/api/test/model.test.ts`) | 4 seed × 80 thao tác: **0 sai khác** (sau khi sửa T1 — lỗi làm tròn số thực của Prisma do chính bộ kiểm này phát hiện) |
| API tích hợp (`api.test.ts`) | **17/17** (thêm test tên đăng nhập — T17) |
| Ma trận quyền (`permissions.test.ts`) | **12/12** (5 vai trò mẫu × mọi route trong `ROUTE_RULES` × gói gán/không gán; quyền mức trường; chống leo thang; tệp) |
| Số test bị bỏ qua | 0 |

## 1. Hệ thống (A.1 — mới)

| Mục | Mức | Nội dung | Trạng thái |
|---|---|---|---|
| S-1 | — | Đăng nhập, khóa tạm, buộc đổi mật khẩu, thu hồi phiên khi đổi mật khẩu | API: Đã khớp (test). Giao diện: Đã khớp (Playwright: đăng nhập, đổi mật khẩu tạm lần đầu, đăng nhập 2 người) |
| S-2 | — | Người dùng, vai trò, gán vai trò, ma trận hiệu lực, nhật ký hệ thống, thùng rác, cài đặt | API: Đã khớp (test). Giao diện: Đã dựng đủ 7 mục, chạy không lỗi (duyệt tự động 27 trang); chưa có Playwright riêng cho từng thao tác quản trị |
| S-3 | — | 409 khi hai người cùng sửa; idempotency tạo mới | Đã khớp (test) |

## 2. Tổng quan và Danh mục gói (A.2)

| Mục | Mức | Nội dung | Trạng thái |
|---|---|---|---|
| D-1 | — | 4 KPI, phân bổ 7 giai đoạn, 5 cảnh báo (quá hạn trước, theo hạn) | Công thức: Đã khớp (golden). Giao diện: kiểm bằng mắt ở 1440px trên bộ dữ liệu đào tạo (KPI, phân bổ, 5 cảnh báo, bảng gói) |
| D-2 | C | Thứ tự cảnh báo khi trùng hạn giữa các gói: hệ thống mới ghép digest theo thứ tự gói | Chờ quyết (khác biệt chỉ khi trùng hạn) |
| D-3 | — | Tìm bỏ dấu 9 trường, lọc giai đoạn, HĐ điều chỉnh (tỷ) | Hàm `catalogFilter` port nguyên văn; giao diện kiểm bằng mắt + Playwright di động 390/360px (thẻ, không cuộn ngang) |

## 3. Gói thầu (A.3)

| Mục | Mức | Nội dung | Trạng thái |
|---|---|---|---|
| G-1 | — | Tạo gói sinh 3 điều kiện GĐ0; mã trùng (bỏ dấu); cặp trạng thái giá ↔ số tiền; VAT → giá HĐ trước VAT | Đã khớp (golden + test API) |
| G-2 | — | Điều kiện "Không áp dụng" cần lý do, không xóa, chuyển giai đoạn sinh điều kiện GĐ sau, GĐ6 khóa | Đã khớp (golden + test API) |
| G-3 | C | Chuyển giai đoạn đưa gói xuống cuối thứ tự (v8 giữ vị trí) — T4 | Chờ quyết |
| G-4 | B (mới) | Xóa gói = xóa mềm (§13 #3) | Chờ quyết (mặc định) |
| G-5 | — | 17 dòng thông tin gói, tình trạng pháp lý/thực hiện + "Xem nguồn", PDF/workbook | Workbook: Đã khớp (test). 17 dòng thông tin + "Xem nguồn": kiểm bằng mắt. PDF: đã dựng (html2canvas + jspdf), chưa kiểm tệp PDF bằng mắt |

## 4. Pháp lý & hồ sơ (A.4)

| Mục | Mức | Nội dung | Trạng thái |
|---|---|---|---|
| L-1 | — | Hồ sơ thầu: 9 trường, bắt buộc 3 trường, ngày ghi nhận trống → hôm nay, nhóm khác xóa trường đấu thầu | Đã khớp (golden + test API) |
| L-2 | — | Dự báo phê duyệt (21 bước × 10 cột × mốc × điều chỉnh), dòng dự báo trong biểu mẫu (`bindBidEditor`) | Đã khớp (golden lưới). Dòng dự báo trong biểu mẫu: Đã khớp (Playwright + kiểm bằng mắt "· Thực tế") |
| L-3 | — | "Quy trình chỉ định" chỉ hiện khi Chỉ định (giao diện không gửi trường ẩn) | Đã khớp (Playwright: ẩn/hiện trường đấu thầu và "Quy trình chỉ định"; trường ẩn không gửi lên như v8) |

## 5. Phân công RACI (A.5)

| Mục | Mức | Nội dung | Trạng thái |
|---|---|---|---|
| R-1 | — | 3 sổ, xác nhận thiếu căn cứ bị chặn, khung 12 nhóm, kiểm tra tỷ trọng 4 trạng thái | Đã khớp (golden + test API) |
| R-2 | — | Văn bản nguyên tắc và panel "Liên kết hồ sơ và kết quả" giữ nguyên văn | Văn bản port nguyên văn trong `pages/modules/Raci.tsx`; trang chạy không lỗi; chưa so tự động với HTML `raciModule` |

## 6. Sơ đồ tổ chức (A.6)

| Mục | Mức | Nội dung | Trạng thái |
|---|---|---|---|
| O-1 | — | Mẫu theo ảnh (9/13 khối), tạo từ dữ liệu, không ghi đè, bất biến đường nối kể cả khi sửa khối | Đã khớp (golden + test API) |
| O-2 | — | Kéo khối (làm tròn, 0–2400), gộp nhật ký 60 giây (§13 #10) | API: Đã khớp (test). Giao diện: sơ đồ hiển thị đúng (kiểm bằng mắt), zoom/vừa màn hình hoạt động; kéo thả và xuất PNG/PDF chưa có test tự động |
| O-3 | — | Khung bộ phận 7 bộ phận, không trùng | Đã khớp (golden + test API) |

## 7. Nguồn lực (A.7)

| Mục | Mức | Nội dung | Trạng thái |
|---|---|---|---|
| N-1 | — | Cần/đã đảm bảo/thiếu/trạng thái từ lộ trình, lọc "Thiếu nguồn lực" | Đã khớp (golden) |
| N-2 | — | Bảng "Nhân lực thi công" + "Quản lý nhân sự" | Đã dựng (`ResourceModule`); trang chạy không lỗi; chưa kiểm bằng mắt chi tiết |

## 8. Kế hoạch và tiến độ thi công (A.8)

| Mục | Mức | Nội dung | Trạng thái |
|---|---|---|---|
| T-1 | — | Công việc/đợt/báo cáo: vai trò Đội trưởng/Giám sát, mã duy nhất, tổng khối lượng (dung sai 1e-8), quy tắc hoàn thành, ngày báo cáo | Đã khớp (golden + mô hình + test API); ghi đồng thời vượt tổng → đúng 1 bị chặn |
| T-2 | B → Đã sửa | Khối lượng số thực bị Prisma làm tròn 1 ULP khi ghi | Đã sửa (T1) |
| T-3 | — | Tình trạng thực hiện HĐ, % kế hoạch đến hôm nay/thực tế, lịch thi công | Công thức: Đã khớp (golden). Giao diện: kiểm bằng mắt (bảng tình trạng, công việc, lịch thi công, đợt, báo cáo ngày) |

## 9. Phối hợp, Chất lượng, Hoàn công (A.9)

| Mục | Mức | Nội dung | Trạng thái |
|---|---|---|---|
| P-1 | — | Sổ chuẩn (lọc trạng thái, nhóm, quá hạn), vướng mắc đồng bộ 4 nguồn, sắp đúng | Đã khớp (golden) |

## 10. Danh mục & điều khoản (A.10)

| Mục | Mức | Nội dung | Trạng thái |
|---|---|---|---|
| C-1 | — | Khớp tiêu đề, thiếu cột, bỏ trùng, mã cha (kể cả dòng sau), "Dòng N · …", xem trước = nhập thật | Đã khớp (golden + test API) |
| C-2 | — | Đọc XLSX bằng exceljs (§13 #13), mẫu XLSX/CSV | Đọc/ghi XLSX: unit test đọc lại bằng exceljs; mẫu XLSX/CSV đã dựng; nhập thật qua giao diện chưa có Playwright |

## 11. P&L & công nợ (A.11)

| Mục | Mức | Nội dung | Trạng thái |
|---|---|---|---|
| F-1 | — | `financial`, bảng P&L 12 cột, 4 KPI, quy tắc hóa đơn | Công thức: Đã khớp (golden + mô hình). Giao diện: kiểm bằng mắt (4 KPI, 12 cột, tô đỏ) |
| F-2 | B (mới) | Trường giá trị và P&L theo quyền `finance` (§13 #11) | Đã khớp (test quyền); chờ quyết (mặc định) |

## 12. Nhật ký (A.12)

| Mục | Mức | Nội dung | Trạng thái |
|---|---|---|---|
| H-1 | — | Tên thao tác v8 + người thực hiện, lọc gói, tìm bỏ dấu, lọc theo quyền phân hệ | API: Đã khớp (test). Giao diện: chạy không lỗi, phân trang, mở dòng xem trước/sau |

## 13. Nâng cấp đợt 1 (A.13)

| Mục | Mức | Nội dung | Trạng thái |
|---|---|---|---|
| U-1 | — | Tệp đính kèm (quyền, giới hạn, magic bytes, xem trước an toàn) | API: Đã khớp (test). Giao diện: đã dựng (tải lên, xem trước, tải về, xóa) — chưa có Playwright riêng |
| U-2 | — | Excel từng bảng/P&L/toàn gói (chặn công thức), PDF báo cáo gói/P&L | Workbook gói: Đã khớp (test). Excel từng bảng: unit test chặn công thức + đọc lại. PDF: đã dựng, chưa kiểm tệp bằng mắt |

## Tổng kết
- Số test tự động: xem mục 0 (0 bị bỏ qua).
- Phần chưa kiểm bằng mắt: toàn bộ giao diện (GĐ4 đang hoàn thiện), so sánh song song (`SO_SANH_BAN_THAT.md`).
- Việc còn lại: hoàn thiện giao diện, so khớp DOM với HTML render của v8 (§10.5), chụp màn hình song song 1440/390px, UAT.


## Kết quả kiểm tự động giao diện (cập nhật 01/12/2026)
- **Sau khi chuyển giao diện sang Ant Design 6 (T14)**: so khớp từng ô 30 sổ × 5 gói với `registerTable` của v8 vẫn đạt (bảng là Table antd, chỉ lấy dòng dữ liệu `tr.ant-table-row`); Playwright 6/6 xanh với cùng luồng và điều kiện kiểm, không lỗi/cảnh báo console; kiểm bằng mắt 1440 và 390px các trang Tổng quan, Trang gói, hộp thoại bản ghi, Sơ đồ tổ chức, Quản trị. Khác biệt hiển thị đã duyệt: xem T14.
- **Thanh điều hướng (02/12/2026)**: thu gọn/mở rộng trên máy tính (T15); màu trở lại bảng màu tối của v8 (T16) — kiểm bằng mắt 1440px (mở rộng, thu gọn có tooltip) và 390px (ngăn kéo); Playwright 7/7, so khớp ô 30 sổ × 5 gói vẫn đạt.
- **Hộp thoại nhập liệu (T20, 02/12/2026)**: khung cố định, lỗi máy chủ ở chân, hỏi trước khi bỏ thay đổi, con trỏ ô đầu, tóm tắt lỗi, gợi ý tỷ/triệu — kiểm bằng mắt 1440px (thêm/sửa gói có Xóa + tệp đính kèm, hồ sơ thầu khi bật nhóm đấu thầu, danh sách chọn khi đã cuộn thân hộp thoại, hộp xác nhận) và 390px (toàn màn hình). Nhãn, thứ tự trường và thông điệp v8 không đổi.
- **Ô số định dạng khi gõ (T21, 02/12/2026)**: dấu chấm hàng nghìn, dấu phẩy thập phân ngay khi gõ; kiểm bằng Playwright gõ phím thật trên Chrome 1440px (ô tiền gói thầu: gõ liền 11 chữ số, sửa giữa chuỗi bằng Backspace sau dấu chấm; ô khối lượng hạng mục: dấu phẩy, phím "." hàng chính và bàn phím số, dán "1,234.50"). Giá trị gửi API, nhãn và thông điệp v8 không đổi.
- **So khớp giao diện (vitest + jsdom, `apps/web/src/parity.test.tsx`)**: với bộ dữ liệu đào tạo và ngày 01/12/2026, văn bản tiêu đề cột và **mọi ô** của `RegisterTable` (30 sổ × 5 gói, > 300 dòng) trùng khớp HTML do `registerTable` của v8 sinh. Ngoại lệ đã duyệt: cột thao tác cuối (bản mới thêm số tệp đính kèm), nút "Xuất Excel" (nâng cấp đợt 1).
- **Playwright** (`apps/web/e2e`): 11/11 xanh — tạo gói → điều kiện → "Không áp dụng" thiếu lý do bị chặn → chuyển giai đoạn; hồ sơ thầu ẩn/hiện trường + dự báo; phân quyền Nhập liệu (không thấy P&L, không sửa gói); 409 hai người cùng sửa; thanh điều hướng thu gọn/mở rộng (T15); hộp thoại nhập liệu khung cố định, tóm tắt lỗi, gợi ý số tiền, hỏi trước khi bỏ thay đổi (T20); ô số định dạng kiểu Việt Nam khi gõ (T21); di động 390/360px không cuộn ngang, ngăn kéo điều hướng, hộp thoại toàn màn hình với tiêu đề và nút Lưu đứng yên.
- **Duyệt tự động 27 trang/tab** (Chrome DevTools): không lỗi console.
- **Chưa kiểm bằng mắt có người duyệt**: so sánh song song ảnh chụp v8 ↔ bản mới (`SO_SANH_BAN_THAT.md`), tệp PDF/PNG xuất ra.

Số test tại thời điểm cập nhật: golden 2.000 tập + lưới 16 + registry 3 + quyền 4 (shared) · API 32 (tích hợp 16, ma trận quyền 12, mô hình 4) + schema 3 · web 10 unit/so khớp · Playwright 11. Số test bị bỏ qua: 0.
