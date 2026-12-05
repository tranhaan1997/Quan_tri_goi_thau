# Hướng dẫn phân quyền

> Mô hình theo `docs/PLAN_CHUYEN_DOI.md` §6. Dành cho quản trị hệ thống và quản lý gói. Quyền luôn được kiểm ở máy chủ;
> giao diện chỉ ẩn những gì người dùng không có quyền.

## 1. Mô hình
- **Vai trò** = mẫu quyền có tên, gồm lưới **phân hệ × {Xem, Sửa, Xóa, Chuyển giai đoạn}**. Quản trị tạo, sửa, sao chép vai trò.
- **Gán vai trò** = người dùng × (một gói cụ thể **hoặc** "Tất cả gói thầu") × vai trò. Một người có thể có nhiều vai trò ở nhiều gói.
- Quyền hiệu lực = **hợp** mọi vai trò gán tại gói đó và tại "Tất cả gói thầu". Không có quy tắc "cấm".
- **Cờ hệ thống** của người dùng: *Quản trị hệ thống* (toàn quyền + trang Quản trị), *Được tạo gói thầu*.
- Chuẩn hóa tự động: **Xóa ⇒ Sửa ⇒ Xem**; *Chuyển giai đoạn* ⇒ Xem và chỉ có ở phân hệ "Điều kiện & chuyển giai đoạn".
- **Sửa** bao gồm thêm, sửa, nhập Excel, tải tệp lên; **Xóa** bao gồm xóa bản ghi và xóa tệp; **Xuất Excel/PDF** đi theo quyền Xem (chỉ xuất phần được Xem).
- RACI trong phân hệ "Phân công RACI" là **phân công nghiệp vụ**, không phải quyền truy cập phần mềm.

## 2. 14 phân hệ

| Mã | Phân hệ | Gồm | Thao tác |
|---|---|---|---|
| `project` | Thông tin gói | Thông tin gói, xuất báo cáo gói | Xem, Sửa, Xóa (xóa mềm) |
| `gates` | Điều kiện & chuyển giai đoạn | Điều kiện chuyển giai đoạn, nút "Chuyển giai đoạn" | Xem, Sửa, Chuyển giai đoạn |
| `docs` | Pháp lý & hồ sơ | Pháp lý & hồ sơ (gồm hồ sơ thầu) | Xem, Sửa, Xóa |
| `raci` | Phân công RACI | Nhiệm vụ RACI, luồng hồ sơ, vai trò pháp lý & ghi nhận kết quả, khung RACI | Xem, Sửa, Xóa |
| `organization` | Sơ đồ tổ chức dự án | Các bên tham gia, bộ phận, nhân sự, khối/đường nối sơ đồ, khung bộ phận | Xem, Sửa, Xóa |
| `resources` | Nguồn lực | Nguồn lực, lộ trình đảm bảo | Xem, Sửa, Xóa |
| `tasks` | Kế hoạch & tiến độ thi công | Công việc, đợt, báo cáo ngày, định mức, điều kiện thi công | Xem, Sửa, Xóa |
| `coord` | Phối hợp & vướng mắc | Phối hợp & vướng mắc | Xem, Sửa, Xóa |
| `catalogs` | Danh mục & điều khoản | Vật tư, phương tiện/thiết bị, bảo hộ, nhà thầu/nhà cung cấp, hạng mục, điều khoản, nhập Excel | Xem, Sửa, Xóa |
| `quality` | Chất lượng & an toàn | Chất lượng & an toàn | Xem, Sửa, Xóa |
| `close` | Hoàn công & quyết toán | Hoàn công & quyết toán | Xem, Sửa, Xóa |
| `finance` | P&L & công nợ | Phát sinh, doanh thu, chi phí, hóa đơn + **trường giá trị của gói** | Xem, Sửa, Xóa |
| `history` | Nhật ký thay đổi | Nhật ký của gói (lọc theo phân hệ được Xem) | Xem |
| `members` | Thành viên & phân quyền gói | Gán/bỏ người dùng vào gói | Xem, Sửa |

## 3. 5 vai trò mẫu (quản trị sửa được)

| Phân hệ | Quản lý gói | Nhập liệu | Tài chính – Kế toán | Ban lãnh đạo | Chỉ xem |
|---|---|---|---|---|---|
| Thông tin gói | Xem, Sửa, Xóa | Xem | Xem | Xem | Xem |
| Điều kiện & chuyển giai đoạn | Xem, Sửa, Chuyển giai đoạn | Xem, Sửa | Xem | Xem | Xem |
| 9 phân hệ nghiệp vụ (Pháp lý … Hoàn công) | Xem, Sửa, Xóa | Xem, Sửa | Xem | Xem | Xem |
| P&L & công nợ | Xem, Sửa, Xóa | — | Xem, Sửa, Xóa | Xem | — |
| Nhật ký thay đổi | Xem | Xem | Xem | Xem | Xem |
| Thành viên & phân quyền gói | Xem, Sửa | — | — | Xem | — |

"Ban lãnh đạo" thường gán "Tất cả gói thầu"; "Tài chính – Kế toán" gán "Tất cả gói" hoặc từng gói. Người tạo gói tự được gán
**vai trò mặc định của người tạo gói** (Quản trị › Cài đặt; mặc định "Quản lý gói").

## 4. Quy tắc hiển thị
- Gói chỉ hiện trong danh mục khi có ít nhất một quyền Xem ở gói đó; người ngoài gói mở đường dẫn trực tiếp sẽ nhận "Không tìm thấy gói thầu."
- Trang tổng hợp (Tổng quan, P&L, trang phân hệ "Tất cả gói thầu") chỉ cộng dữ liệu của gói và phân hệ được Xem.
- **Trường giá trị của gói** (giá dự toán/dự thầu/hợp đồng và trạng thái, VAT, giá HĐ trước VAT, ngân sách, chi phí còn lại):
  không có Xem `finance` → hiện "—" và máy chủ không gửi; không có Sửa `finance` → khi sửa gói, máy chủ **giữ nguyên** các trường này.
- **Giá trị tổng hợp liên phân hệ** (§6.5):

| Giá trị | Điều kiện hiện |
|---|---|
| Tiến độ kế hoạch/thực tế, tình trạng thực hiện HĐ, tình trạng pháp lý | Xem "Thông tin gói" (chi tiết nguồn cần Xem phân hệ tương ứng) |
| HĐ điều chỉnh, công nợ, P&L, KPI tiền | Xem "P&L & công nợ" |
| Cảnh báo điều hành, KPI "Vấn đề cần xử lý" | Chỉ bản ghi thuộc phân hệ được Xem |
| Vướng mắc đồng bộ | Chỉ dòng thuộc phân hệ được Xem |
| Nhân lực thi công | Xem "Sơ đồ tổ chức dự án" |
| Nhãn tham chiếu (tên hạng mục, nhân sự, đơn vị) | Luôn hiện nhãn (dữ liệu tra cứu tối thiểu), không hiện chi tiết |

- Nhật ký chỉ hiện dòng thuộc phân hệ được Xem (vd. không có quyền P&L thì không thấy "Thêm Hóa đơn & công nợ …"). Tệp đính kèm theo cùng quy tắc.

## 5. Quản lý thành viên gói — chống leo thang quyền
- Người có Sửa "Thành viên & phân quyền gói" ở gói G chỉ được gán cho **người khác**, tại **chính gói G**, vai trò có quyền **nằm trọn** trong quyền hiệu lực của mình tại G.
- Không được gán "Tất cả gói thầu" (chỉ quản trị hệ thống); không tự sửa quyền của mình; không bỏ vai trò của quản trị hệ thống.
- Chỉ quản trị hệ thống sửa định nghĩa vai trò và vai trò mặc định của người tạo gói.
- Thông điệp: "Không tự sửa quyền của mình.", "Vai trò có quyền vượt quá quyền của bạn tại gói thầu này.", "Không bỏ vai trò của quản trị hệ thống."

## 5a. Người dùng đăng nhập SSO qua AMS (T23)
- AMS chỉ **xác thực** (đăng nhập một lần); việc ai được vào phần mềm và thấy gì vẫn do **vai trò và cờ hệ thống trong phần mềm** quyết định.
- Thêm người dùng: Quản trị › Người dùng › **Thêm từ AMS** → thẻ **Tìm trên AMS** (gõ tối thiểu 3 ký tự: họ tên, mã NV, email, phòng ban)
  → **Thêm**; phần mềm mở ngay **Gán vai trò** cho người vừa thêm. Không tìm được trên AMS (hoặc quản trị đăng nhập bằng mật khẩu) → thẻ
  **Thêm theo mã nhân viên**: tài khoản tự gắn với AMS ở lần đăng nhập SSO đầu tiên của nhân viên có mã đó.
- **Được vào phần mềm** khi tài khoản đang Hoạt động và có ít nhất một trong: *Quản trị hệ thống*, *Được tạo gói thầu*, một vai trò có quyền
  **Xem** (ở một gói hoặc "Tất cả gói thầu"). Vai trò không có quyền nào không tính.
- Người chưa được thêm hoặc chưa được phân quyền đăng nhập SSO sẽ thấy "Bạn không có quyền truy cập phần mềm Quản trị gói thầu." và hướng
  dẫn liên hệ quản trị. Tra cứu: Quản trị › **Nhật ký hệ thống**, thao tác **"Đăng nhập SSO bị từ chối"** — chi tiết ghi họ tên, mã NV, mã AMS
  và lý do (Chưa được thêm vào phần mềm / Chưa được phân quyền / Tài khoản đang bị khóa). Lần gắn tài khoản chờ ghi **"Gắn tài khoản AMS"**.
- Quyền chỉ kiểm khi đăng nhập: gỡ hết vai trò của người đang làm việc thì họ không còn thấy gói nào; muốn chặn ngay thì **Khóa** tài khoản
  (thu hồi mọi phiên).
- Tài khoản SSO không gắn với tài khoản mật khẩu cũ dù trùng email; gắn nhầm người → **Gỡ gắn AMS** (người đó bị đăng xuất, tài khoản tự gắn
  lại ở lần đăng nhập SSO tiếp theo của nhân viên có mã NV đang ghi). Chi tiết vận hành: `docs/VAN_HANH.md` mục 11.

## 6. Cần chỉnh riêng cho một người?
Không có bảng ngoại lệ từng ô (§13 #17). Tạo vai trò riêng (sao chép vai trò gần nhất rồi sửa lưới) và gán cho người đó ở gói cần thiết.

## 7. Kiểm chứng trước khi bàn giao
1. Quản trị › **Ma trận hiệu lực** → chọn người dùng → bảng gói × phân hệ (Xem/Sửa/Xóa/Chuyển giai đoạn), chỉ đọc.
2. Đối chiếu với yêu cầu của đơn vị; thử đăng nhập bằng tài khoản đó (môi trường staging) để xem đúng các trang được hiện.
3. Thay đổi vai trò/gán vai trò có hiệu lực ngay: giao diện của người bị đổi quyền tự tải lại quyền ở lần gọi kế tiếp.
4. Mọi thao tác gán/bỏ/sửa vai trò được ghi ở Quản trị › Nhật ký hệ thống.
