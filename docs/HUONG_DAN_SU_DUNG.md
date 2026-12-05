# Hướng dẫn sử dụng — ACT Group · Quản trị gói thầu

> Dành cho người dùng nghiệp vụ. Giao diện Ant Design: thanh điều hướng bên trái 3 nhóm **Điều hành · Nghiệp vụ · Hệ thống**
> (+ **Quản trị** cho quản trị hệ thống), thanh trên cùng "ACT Group / <trang>". Nhãn, luồng thao tác và chức năng giữ như bản cũ (v8). Khác bản cũ: dữ liệu lưu trên máy chủ dùng chung,
> cần đăng nhập, mỗi người chỉ thấy gói và phân hệ được phân quyền (xem `HUONG_DAN_PHAN_QUYEN.md`).

## 1. Đăng nhập và tài khoản
- Mở địa chỉ hệ thống → trang **Đăng nhập** (`/login`).
- **Đăng nhập bằng tài khoản AMS (SSO)** (khi máy chủ bật SSO — T23): bấm nút này → trang đăng nhập AMS (đã đăng nhập AMS thì vào thẳng)
  → quay lại đúng trang đang mở. Gặp "Bạn không có quyền truy cập phần mềm Quản trị gói thầu." nghĩa là tài khoản AMS chưa được thêm vào
  phần mềm hoặc chưa được phân quyền → liên hệ quản trị hệ thống; muốn dùng tài khoản AMS khác thì bấm **Đăng nhập bằng tài khoản AMS khác**.
  Tài khoản SSO không có mật khẩu trong phần mềm (đổi mật khẩu tại AMS). **Đăng xuất** đăng xuất luôn khỏi AMS.
- **Đăng nhập bằng mật khẩu** (tài khoản nội bộ; khi SSO bật thì bấm "Đăng nhập bằng mật khẩu" dưới nút SSO để mở biểu mẫu): nhập email hoặc
  tên đăng nhập (vd. `admin`) và mật khẩu.
- Lần đầu (hoặc sau khi quản trị đặt lại mật khẩu) phải **đổi mật khẩu tạm**: mật khẩu mới tối thiểu 8 ký tự.
- Sai mật khẩu 5 lần trong 15 phút → tài khoản tạm khóa 15 phút ("Đăng nhập sai quá nhiều lần…").
- Phiên tự hết hạn sau 30 ngày không sử dụng.
- Menu người dùng (góc trên phải) → **Tài khoản** (`/account`): xem thông tin, đổi mật khẩu (các phiên đăng nhập khác bị đăng xuất; tài khoản SSO không có mục này), đăng xuất các thiết bị khác, **Đăng xuất**.

## 2. Thao tác chung
- **Tìm nhanh `Ctrl+K`**: gõ mã/tên gói hoặc tên trang để mở nhanh (chỉ trong dữ liệu được phép).
- **Làm mới dữ liệu**: nút trên thanh trên cùng; hệ thống cũng tự kiểm tra mỗi 60 giây và khi quay lại cửa sổ — khi người khác vừa cập nhật sẽ hiện dải "Dữ liệu vừa được cập nhật".
- Thông báo **"Dữ liệu vừa được người khác cập nhật. Mở lại biểu mẫu để thao tác trên dữ liệu mới."**: có người đã lưu cùng bản ghi trước bạn. Bấm tải lại, mở lại biểu mẫu, nhập lại phần thay đổi của bạn rồi lưu.
- Bộ lọc mỗi trang: ô tìm **không phân biệt dấu** (gõ "cap quang" vẫn tìm thấy "Cáp quang"), lọc trạng thái (có "Quá hạn"; nguồn lực có "Thiếu nguồn lực"), lọc nhóm. Bộ lọc được giữ khi chuyển trang.
- Bảng sắp **quá hạn trước**, rồi theo hạn tăng dần (trống xếp cuối); ngày quá hạn tô đỏ. Bấm tên bản ghi để xem/sửa.
- Số hiển thị kiểu Việt Nam: dấu chấm phân cách hàng nghìn, dấu phẩy thập phân (1.234.567,5). Ô nhập số tự chèn dấu chấm ngay khi gõ — chỉ cần gõ chữ số (gõ thêm dấu chấm cũng được). Tiền là số nguyên. Ô khối lượng/%: gõ dấu **phẩy** cho phần lẻ (12,5), hoặc phím "." trên **bàn phím số**; phím "." hàng chữ số chính là dấu hàng nghìn. Dán số từ Excel/tài liệu ("1.234,5", "1,234.5", "1.000.000 đ") được đọc đúng. Ngày dạng dd/mm/yyyy (chọn trên lịch hoặc gõ trực tiếp).
- Ô chọn: bấm để mở danh sách hoặc gõ vài chữ để lọc (không cần gõ dấu). Trường có dấu **\*** đỏ là bắt buộc; thiếu thì hệ thống báo ngay dưới ô khi bấm lưu.
- Hộp thoại nằm giữa màn hình. Hộp thoại nhập liệu: tiêu đề và các nút **Hủy / Lưu** luôn nằm cố định, chỉ phần trường cuộn; mở biểu mẫu là gõ được ngay vào ô đầu tiên (trên máy tính). Bấm lưu còn thiếu trường → chân hộp thoại hiện **"Còn n trường cần nhập hoặc sửa lại"** (bấm vào để tới trường đầu tiên cần sửa). Dưới ô tiền có gợi ý đọc nhanh (vd. **≈ 18,85 tỷ**) để kiểm tra số chữ số 0. Đã nhập dở mà bấm Esc, × hoặc Hủy → hệ thống hỏi **"Bỏ các thay đổi chưa lưu?"**: chọn "Tiếp tục nhập" để quay lại, "Bỏ thay đổi" để đóng.
- Bảng trên 100 dòng chia trang (chọn số dòng mỗi trang ở cuối bảng); "Xuất Excel" luôn xuất toàn bộ dòng theo bộ lọc.
- Mọi bảng có nút **Xuất Excel** (theo bộ lọc hiện tại; số là số, ngày là ngày). Tệp trình bày như báo cáo: 3 dòng đầu ghi tên bảng, phạm vi/bộ lọc đang chọn, ngày giờ lập · người lập · số dòng; tiêu đề cột ở **dòng 5** (nền xanh, cố định khi cuộn, có nút lọc); trạng thái tô màu như trên màn hình, ngày quá hạn và số âm chữ đỏ.
- Trên máy tính: bấm nút ☰ ở đầu thanh trên cùng để **thu gọn** thanh điều hướng còn biểu tượng (rộng chỗ cho bảng) hoặc **mở rộng** lại; khi thu gọn, di chuột vào biểu tượng để xem tên trang. Trình duyệt nhớ lựa chọn cho lần mở sau.
- Trên điện thoại/máy tính bảng: bấm ☰ để mở điều hướng; bảng chuyển thành thẻ; hộp thoại toàn màn hình.
- Chân trang hiện tên người đăng nhập và số phiên bản.

## 3. Tổng quan (`/`)
- Khung "ĐIỀU HÀNH DỰ ÁN XÂY LẮP / Tổng quan gói thầu" và nút **Thêm gói thầu** (nếu được tạo gói).
- 4 thẻ KPI: **Gói thầu đang mở**, **Giá trị hợp đồng** (trước VAT, gồm phát sinh đã duyệt), **Vấn đề cần xử lý** (N mục quá hạn), **Công nợ phải thu** (… quá hạn ngoài giữ lại). Thẻ tiền hiện "—" nếu không có quyền P&L.
- **Phân bổ theo giai đoạn** (7 giai đoạn), **Cảnh báo điều hành** (5 mục ưu tiên quá hạn; bấm để mở bản ghi), bảng **Danh mục gói thầu** với ô "Lọc gói thầu".

## 4. Danh mục gói thầu (`/projects`)
- Tìm theo mã, tên, chủ đầu tư, phụ trách, đơn vị, đơn vị chủ trì, tỉnh, dự án, MST; lọc giai đoạn.
- Cột: Gói thầu / Chủ đầu tư · Giai đoạn · Phụ trách · Tiến độ · Hạn bàn giao · HĐ điều chỉnh (tỷ) · nút sửa.
- **Thêm gói thầu**: điền biểu mẫu 27 trường; mã gói không bắt buộc nhưng không được trùng (không phân biệt dấu, hoa/thường). Mỗi loại giá: chọn trạng thái "Dự kiến"/"Chính thức" thì phải nhập số tiền và ngược lại. Nhập VAT → hệ thống tính "Giá hợp đồng trước VAT dùng cho P&L" = giá gồm VAT − VAT. Gói mới ở giai đoạn **Pháp lý & hợp đồng** với 3 điều kiện "Chưa đạt"; người tạo tự được gán vai trò quản lý gói.

## 5. Trang gói (`/projects/<mã>/<tab>`)
Tiêu đề tên gói, dòng "mã · chủ đầu tư", nút **Sửa thông tin**; các tab:

### 5.1 Tổng quan gói
- 3 KPI: Tiến độ thực tế (kế hoạch), Giá trị HĐ điều chỉnh, Công nợ phải thu.
- **Thông tin gói thầu** 17 dòng, gồm *Tình trạng pháp lý* và *Tình trạng thực hiện hợp đồng* (tự động) với nút **Xem nguồn**.
- **Điều kiện chuyển giai đoạn**: điều kiện của giai đoạn hiện tại, mục "Điều kiện các giai đoạn trước". Cập nhật từng điều kiện (Đạt / Chưa đạt / Không áp dụng — "Không áp dụng" phải ghi lý do). Điều kiện không xóa được; **Thêm điều kiện** nhận giai đoạn hiện tại.
- **Chuyển giai đoạn** chỉ bấm được khi mọi điều kiện đến giai đoạn hiện tại đã Đạt/Không áp dụng; có hộp xác nhận "<mã> sẽ chuyển sang <giai đoạn mới>". Giai đoạn **Đã đóng** khóa các nút này.
- Nút **Xuất PDF** (Báo cáo tổng quan gói thầu) và **Xuất Excel** (workbook toàn gói: mỗi sổ được xem một sheet, "Thông tin gói", "P&L" nếu có quyền; mỗi sheet cùng cách trình bày như nút Xuất Excel của bảng).

### 5.2 Pháp lý & hồ sơ
- Bảng **Thông tin tiến độ pháp lý gói thầu**: Tình trạng pháp lý · Hình thức lựa chọn · Bước hiện tại · Phê duyệt kết quả lựa chọn nhà thầu (Thực tế/Dự báo).
- Hồ sơ nhóm **Hồ sơ thầu** mở thêm 9 trường đấu thầu (bắt buộc: hình thức lựa chọn, hình thức đấu thầu, bước hiện tại; "Quy trình chỉ định" chỉ hiện khi hình thức là Chỉ định). Ngày ghi nhận để trống → hôm nay. Dòng dự báo hiện ngay trong biểu mẫu: "Phê duyệt kết quả lựa chọn nhà thầu · dd/mm/yyyy · Thực tế | Dự báo · N ngày lịch".
- Điều chỉnh số ngày: mỗi dòng `số bước=số ngày`, mỗi bước một lần.
- Hết hiệu lực phải từ ngày có hiệu lực; hồ sơ quá hạn theo ngày hết hiệu lực.

### 5.3 Phân công nhiệm vụ RACI
Nguyên tắc phối hợp; **Ma trận RACI** + **Bổ sung khung nghiệp vụ** (12 nhóm, chỉ thêm nhóm còn thiếu) + **Thêm nhiệm vụ**; luồng hồ sơ & chứng từ; vai trò pháp lý & ghi nhận kết quả; **Kiểm tra phân bổ chỉ tiêu** (Vượt 100% / Còn tỷ trọng chưa nhập / Chưa phân bổ đủ 100% / Đủ 100% về số học). Trạng thái "Đã xác nhận" cần đủ vai trò, đầu ra, người/ngày xác nhận và căn cứ (hồ sơ hoặc liên kết).

### 5.4 Sơ đồ tổ chức dự án
- 2 sơ đồ: *Mối quan hệ các đơn vị tham gia* và *Tổ chức quản lý dự án của ACT*. Khi sơ đồ chưa có khối: **Thêm mẫu theo ảnh** hoặc **Tạo từ dữ liệu hiện có** (không ghi đè sơ đồ đã có).
- Bấm tên khối/nhãn đường nối để sửa. **Kéo ô vuông góc dưới phải** để di chuyển khối (toạ độ tự lưu); trên điện thoại sửa X/Y trong biểu mẫu.
- Thu nhỏ / Phóng to / **Vừa màn hình** / 100%; tải **SVG / PNG / PDF**.
- Mục "Thiết kế tùy chỉnh · Khối và đường nối" và "Dữ liệu nguồn · Đơn vị, bộ phận và nhân sự" (các bên tham gia, **Bổ sung bộ phận mẫu**, bộ phận, nhân sự).

### 5.5 Nguồn lực
Sổ nguồn lực (cần dự kiến / đã đảm bảo / còn thiếu / trạng thái tự tính từ **Lộ trình và lần đảm bảo**); lưu nguồn lực trước rồi thêm mốc "Dự kiến"/"Đã đảm bảo"; bảng **Nhân lực thi công** (Đội trưởng, Giám sát) + **Quản lý nhân sự**.

### 5.6 Kế hoạch và tiến độ thi công
- **Thông tin tiến độ triển khai**: Tình trạng thực hiện HĐ · Kế hoạch đến hôm nay · Thực tế.
- Trình tự: Hạng mục (Danh mục) → Nhân sự Đội trưởng/Giám sát "Đã phân công" (Sơ đồ tổ chức) → **Công việc** → **Đợt** → **Báo cáo ngày**. Mỗi đợt một báo cáo/ngày; lũy kế không vượt khối lượng đợt; đóng đợt "Hoàn thành" cần đủ lũy kế và ngày hoàn thành thực tế; xóa báo cáo của đợt đã hoàn thành phải mở lại đợt.
- Định mức, điều kiện thi công, **Lịch thi công** (thanh nhạt = kế hoạch, phần đậm = % thực tế, vạch "Hôm nay").

### 5.7 Phối hợp & vướng mắc · Chất lượng & an toàn · Hoàn công & quyết toán
Sổ chuẩn có lọc. Trang Phối hợp có thêm **Vướng mắc đồng bộ từ các phân hệ** (từ hồ sơ, nguồn lực, công việc, đợt) — cập nhật tại bản ghi nguồn.

### 5.8 Danh mục & điều khoản
6 danh mục (vật tư, phương tiện/thiết bị, bảo hộ, nhà thầu/nhà cung cấp, hạng mục, điều khoản). **Nhập CSV / Excel**:
1. Bấm **Tải mẫu** (XLSX có danh sách chọn, hoặc CSV có BOM) và điền theo tiêu đề cột.
2. Chọn tệp CSV UTF-8 hoặc XLSX (trang tính đầu; ≤ 8 MB, ≤ 2.000 dòng) → xem trước "N dòng mới · M dòng trùng được bỏ qua.".
3. Bấm **Nhập danh mục**. Dòng trùng mã được bỏ qua (điều khoản: trùng tên); "Mã hạng mục cha" có thể trỏ tới dòng trong cùng tệp; lỗi báo "Dòng N · …" và không nhập dòng nào.

### 5.9 P&L & công nợ (tab và trang `/finance`)
4 KPI (Doanh thu ghi nhận, P&L đã ghi nhận, Đã xuất hóa đơn, Còn phải thu); bảng **P&L theo gói thầu** 12 cột (lệch ngân sách dương, P&L âm tô đỏ); 4 sổ: phát sinh, doanh thu, chi phí, hóa đơn & công nợ. Hóa đơn "Đã xuất" cần ngày xuất và tổng > 0; đã thu và giữ lại không vượt tổng; hóa đơn chưa xuất không ghi thu/giữ lại. Xuất **PDF Báo cáo P&L danh mục**.

### 5.10 Thành viên
Danh sách người và vai trò ở gói (kể cả vai trò "Tất cả gói thầu"). Người có quyền quản lý thành viên thêm/bỏ người khác với vai trò không vượt quyền của mình.

## 6. Trang phân hệ toàn danh mục (`/m/<phân hệ>`)
Mở từ menu Nghiệp vụ: bản ghi của mọi gói được phép, có ô "Lọc gói thầu". RACI, Sơ đồ tổ chức, Danh mục yêu cầu chọn gói trước.
Bấm **Thêm …** khi chưa chọn gói → hệ thống hỏi chọn gói thầu.

## 7. Tệp đính kèm
Trong biểu mẫu bản ghi **đã lưu**: mục **Tệp đính kèm** → Tải lên (≤ 20 MB), xem trước (ảnh, PDF, văn bản), tải về, xóa (cần quyền Xóa).
Bảng hiển thị biểu tượng số tệp. Trường "Liên kết hồ sơ (http/https)" vẫn dùng như trước.

## 8. Nhật ký thay đổi (`/history`)
Lọc gói, tìm không dấu; cột Thời điểm (giờ Việt Nam) · Gói thầu · Thao tác · Chi tiết · **Người thực hiện**; mở dòng để xem trước/sau. Chỉ hiện thao tác thuộc phân hệ bạn được xem.

## 9. Quản trị (`/admin/*` — chỉ quản trị hệ thống)
Người dùng (thêm người dùng SSO bằng **Thêm từ AMS**) · Vai trò & quyền · Ma trận hiệu lực · Nhật ký hệ thống · Thùng rác · Cài đặt. Xem `HUONG_DAN_PHAN_QUYEN.md` (mục 5a — người dùng SSO) và `VAN_HANH.md` §9, §11.
