// SINH TỰ ĐỘNG bởi tools/codegen từ registry (schema-v8.json + overrides.ts). KHÔNG sửa tay — chạy `pnpm codegen`.
export interface ProjectRow {
  id: string;
  type: 'project';
  stage: number;
  /** Tên gói thầu */
  title: string;
  /** Mã gói thầu */
  code?: string;
  /** Tên doanh nghiệp CĐT theo Giấy phép ĐKKD */
  client: string;
  /** Mã số ĐKKD / MST */
  taxId?: string;
  /** Tên dự án theo giấy phép đầu tư */
  investment?: string;
  /** Nội dung công việc chính của gói thầu */
  mainWork?: string;
  /** Đơn vị chủ trì */
  leadUnit?: "ACT Holding" | "ACT Telecom" | "ACT Service" | "ACT IDS" | "ACT NET" | "ACT Energy" | "ACT Solution" | "ACT Hightech" | "SDT" | "ACT Group" | "ACT Miền Nam";
  /** Tỉnh / Thành phố */
  province?: "An Giang" | "Bắc Ninh" | "Cà Mau" | "Cần Thơ" | "Cao Bằng" | "Đà Nẵng" | "Đắk Lắk" | "Điện Biên" | "Đồng Nai" | "Đồng Tháp" | "Gia Lai" | "Hà Nội" | "Hà Tĩnh" | "Hải Phòng" | "Hưng Yên" | "Huế" | "Khánh Hòa" | "Lai Châu" | "Lâm Đồng" | "Lạng Sơn" | "Lào Cai" | "Nghệ An" | "Ninh Bình" | "Phú Thọ" | "Quảng Ngãi" | "Quảng Ninh" | "Quảng Trị" | "Sơn La" | "Tây Ninh" | "Thái Nguyên" | "Thanh Hóa" | "TP.HCM" | "Tuyên Quang" | "Vĩnh Long";
  /** Địa điểm công trường */
  site?: string;
  /** Số hợp đồng */
  contractRef?: string;
  /** Ngày ký hợp đồng */
  signedDate?: string;
  /** Chỉ huy trưởng / QLDA */
  owner?: string;
  /** Giá dự toán gói thầu gồm VAT · trạng thái */
  estimateStatus?: "Chưa có thông tin" | "Dự kiến" | "Chính thức";
  /** Giá dự toán gói thầu gồm VAT (đồng) */
  estimateGross?: number | null;
  /** Giá dự thầu gồm VAT · trạng thái */
  bidStatus?: "Chưa có thông tin" | "Dự kiến" | "Chính thức";
  /** Giá dự thầu gồm VAT (đồng) */
  bidGross?: number | null;
  /** Giá hợp đồng gồm VAT · trạng thái */
  contractStatus?: "Chưa có thông tin" | "Dự kiến" | "Chính thức";
  /** Giá hợp đồng gồm VAT (đồng) */
  contractGross?: number | null;
  /** Tiền VAT của giá hợp đồng (đồng) */
  contractVat?: number | null;
  /** Giá hợp đồng trước VAT dùng cho P&L (đồng) */
  contract?: number;
  /** Ngày bắt đầu · trạng thái */
  startStatus?: "Chưa có thông tin" | "Kế hoạch";
  /** Ngày bắt đầu */
  start?: string;
  /** Ngày hoàn thành · trạng thái */
  dueStatus?: "Chưa có thông tin" | "Kế hoạch" | "Yêu cầu của CĐT";
  /** Ngày hoàn thành */
  due?: string;
  /** Ngân sách chi phí trước VAT (đồng) */
  budget?: number;
  /** Chi phí ước tính còn lại trước VAT (đồng) */
  remaining?: number | null;
  /** Đơn vị thực hiện (dữ liệu cũ) (dữ liệu cũ, không lưu cột) */
  unit?: string;
  /** Phạm vi / Ghi chú */
  notes?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface DocsRow {
  id: string;
  type: 'docs';
  project: string;
  /** Tên hồ sơ */
  title: string;
  /** Nhóm hồ sơ */
  kind: "Pháp lý" | "Hợp đồng / Phụ lục" | "Bảo lãnh / Bảo hiểm" | "Thiết kế / Bản vẽ" | "Biện pháp thi công" | "Bàn giao mặt bằng" | "Hồ sơ khác" | "Hồ sơ thầu";
  /** Số hiệu / Phiên bản */
  ref?: string;
  /** Người phụ trách (dữ liệu cũ, không lưu cột) */
  owner?: string;
  /** Hạn nộp / Ngày hết hiệu lực */
  due?: string;
  /** Trạng thái */
  status: "Chưa nộp" | "Đã nộp" | "Cần bổ sung" | "Đã duyệt / Có hiệu lực" | "Chưa ký - dự kiến" | "Đã ký";
  /** Liên kết hồ sơ (http/https) */
  link?: string;
  /** Ghi chú */
  notes?: string;
  /** Người phụ trách */
  ownerId?: string;
  /** Đối tác */
  partner?: string;
  /** Đơn vị */
  unit?: string;
  /** Nhiệm vụ */
  duty?: string;
  /** Ngày nộp */
  submitted?: string;
  /** Ngày có hiệu lực */
  effective?: string;
  /** Ngày hết hiệu lực */
  expiry?: string;
  /** Ngày phát sinh */
  issueDate?: string;
  /** Vướng mắc */
  issue?: string;
  /** Đề xuất / Phương án xử lý */
  solution?: string;
  /** Tiến độ giải quyết */
  resolution?: string;
  /** Hình thức lựa chọn nhà thầu */
  bidMethod?: "Chỉ định" | "Chào hàng cạnh tranh" | "Đấu thầu hạn chế" | "Đấu thầu rộng rãi";
  /** Hình thức đấu thầu */
  bidChannel?: "Qua mạng" | "Trực tiếp";
  /** Quy trình chỉ định */
  directMode?: "Thông thường" | "Rút gọn";
  /** Kịch bản số ngày */
  bidScenario?: "Thông thường" | "Nhanh";
  /** Tiến độ pháp lý đấu thầu hiện tại */
  bidStep?: "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10" | "11" | "12" | "13" | "14" | "15" | "16" | "17" | "18" | "19" | "20" | "21";
  /** Ngày trên hồ sơ / ngày ghi nhận bước */
  bidDate?: string;
  /** Mốc ngày ghi nhận */
  bidDateBasis?: "Đã hoàn thành bước" | "Bắt đầu bước";
  /** Ngày phê duyệt kết quả thực tế */
  approvalDate?: string;
  /** Điều chỉnh số ngày lịch theo bước (mỗi dòng: số bước=số ngày) */
  bidOverrides?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ResourcesRow {
  id: string;
  type: 'resources';
  project: string;
  /** Tên nguồn lực */
  title: string;
  /** Nhóm nguồn lực */
  kind: "Vật tư ACT cấp" | "Nhân lực" | "Phương tiện" | "Thiết bị" | "Kho bãi" | "Nhà thầu phụ" | "Nguồn lực khác" | "Vật tư chính CĐT cấp" | "Bảo hộ lao động";
  /** Hạng mục sử dụng (dữ liệu cũ, không lưu cột) */
  work?: string;
  /** Đơn vị tính */
  unit?: string;
  /** Số lượng cần dự kiến */
  needed?: number;
  /** Số lượng đã đảm bảo (dữ liệu cũ) (dữ liệu cũ, không lưu cột) */
  ready?: number;
  /** Ngày cần */
  due?: string;
  /** Người phụ trách (dữ liệu cũ, không lưu cột) */
  owner?: string;
  /** Nhà cung cấp */
  source?: string;
  /** Ghi chú */
  notes?: string;
  /** Hạng mục công việc */
  workId?: string;
  /** Số lượng theo thiết kế */
  design?: number;
  /** Người phụ trách */
  ownerId?: string;
  /** Đơn vị phụ trách */
  unitOrg?: string;
  /** Ngày phát sinh */
  issueDate?: string;
  /** Vướng mắc */
  issue?: string;
  /** Đề xuất / Phương án xử lý */
  solution?: string;
  /** Tiến độ giải quyết */
  resolution?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface TasksRow {
  id: string;
  type: 'tasks';
  project: string;
  /** Tên công việc */
  title: string;
  /** Mã công việc */
  code?: string;
  /** Khu vực / Mũi thi công */
  area?: string;
  /** Mã công việc trước */
  predecessor?: string;
  /** Đội thi công / Phụ trách (dữ liệu cũ, không lưu cột) */
  owner?: string;
  /** Ngày bắt đầu (dữ liệu cũ, không lưu cột) */
  start?: string;
  /** Hạn hoàn thành (dữ liệu cũ, không lưu cột) */
  due?: string;
  /** Tỷ trọng (dữ liệu cũ, không lưu cột) */
  weight?: number;
  /** Kế hoạch kỳ này (%) (dữ liệu cũ, không lưu cột) */
  plan?: number;
  /** Hoàn thành thực tế (%) (dữ liệu cũ, không lưu cột) */
  actual?: number;
  /** Ngày hoàn thành thực tế (dữ liệu cũ, không lưu cột) */
  done?: string;
  /** Trạng thái (dữ liệu cũ, không lưu cột) */
  status?: "Chưa bắt đầu" | "Đang thực hiện" | "Tạm dừng" | "Hoàn tất";
  /** Vướng mắc / Nhật ký thi công */
  notes?: string;
  /** Mã và tên hạng mục */
  workId?: string;
  /** Đơn vị tính */
  unit?: string;
  /** Đội trưởng thi công */
  teamId?: string;
  /** Giám sát thi công */
  supervisorId?: string;
  /** Tổng khối lượng giao */
  assigned?: number;
  /** Ngày phát sinh */
  issueDate?: string;
  /** Vướng mắc */
  issue?: string;
  /** Đề xuất / Phương án xử lý */
  solution?: string;
  /** Tiến độ giải quyết */
  resolution?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface CoordRow {
  id: string;
  type: 'coord';
  project: string;
  /** Nội dung cần phối hợp */
  title: string;
  /** Loại */
  kind: "Yêu cầu thông tin (RFI)" | "Họp / Quyết định" | "Mặt bằng" | "Vướng mắc kỹ thuật" | "Thay đổi / Phát sinh" | "Rủi ro" | "Phối hợp khác" | "Pháp lý và Hồ sơ" | "Nguồn lực" | "Thi công";
  /** Đơn vị / Đầu mối phối hợp */
  partner?: string;
  /** Người đầu mối ACT */
  owner?: string;
  /** Ưu tiên */
  priority: "Bình thường" | "Cao" | "Khẩn";
  /** Hạn xử lý */
  due?: string;
  /** Trạng thái */
  status: "Mở" | "Đang xử lý" | "Chờ xác nhận" | "Đã đóng";
  /** Tiến độ giải quyết / Quyết định & Hành động tiếp theo */
  notes?: string;
  /** Liên kết biên bản (http/https) */
  link?: string;
  /** Ngày phát sinh */
  issueDate?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface QualityRow {
  id: string;
  type: 'quality';
  project: string;
  /** Hạng mục / Nội dung kiểm soát */
  title: string;
  /** Loại kiểm soát */
  kind: "Kiểm tra vật tư đầu vào" | "Kiểm tra thi công" | "Thí nghiệm / Kiểm định" | "Yêu cầu nghiệm thu (IR)" | "Sai lỗi chất lượng (NCR)" | "An toàn lao động (HSE)" | "Môi trường";
  /** Tiêu chí / Tài liệu đối chiếu */
  criteria?: string;
  /** Người phụ trách */
  owner?: string;
  /** Hạn kiểm tra / Khắc phục */
  due?: string;
  /** Kết quả */
  result: "Chưa đánh giá" | "Đạt" | "Không đạt" | "Cần kiểm tra lại";
  /** Trạng thái */
  status: "Mở" | "Đang xử lý" | "Chờ xác nhận" | "Đã đóng";
  /** Liên kết minh chứng (http/https) */
  link?: string;
  /** Sai lỗi / Hành động khắc phục */
  notes?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface CloseRow {
  id: string;
  type: 'close';
  project: string;
  /** Tên hồ sơ */
  title: string;
  /** Loại */
  kind: "Xác nhận khối lượng" | "Nghiệm thu giai đoạn" | "Nghiệm thu bàn giao" | "Bản vẽ hoàn công" | "Hồ sơ bàn giao / Vận hành" | "Quyết toán" | "Bảo hành / Khoản giữ lại";
  /** Số hồ sơ */
  ref?: string;
  /** Người phụ trách */
  owner?: string;
  /** Hạn xác nhận / phê duyệt */
  due?: string;
  /** Trạng thái */
  status: "Chưa lập" | "Đang lập" | "Đã nộp" | "Cần bổ sung" | "Đã xác nhận";
  /** Giá trị đối chiếu trước VAT (đồng) */
  amount?: number;
  /** Liên kết hồ sơ (http/https) */
  link?: string;
  /** Ghi chú */
  notes?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ChangesRow {
  id: string;
  type: 'changes';
  project: string;
  /** Nội dung phát sinh */
  title: string;
  /** Số phụ lục / Phiếu đề nghị */
  ref?: string;
  /** Người phụ trách */
  owner?: string;
  /** Điều chỉnh trước VAT (đồng) */
  amount?: number;
  /** Hạn phê duyệt */
  due?: string;
  /** Trạng thái */
  status: "Đề xuất" | "Đang thẩm định" | "Đã duyệt" | "Từ chối";
  /** Liên kết hồ sơ (http/https) */
  link?: string;
  /** Ghi chú */
  notes?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface RevenueRow {
  id: string;
  type: 'revenue';
  project: string;
  /** Đợt ghi nhận */
  title: string;
  /** Biên bản nghiệm thu / Chứng từ */
  ref?: string;
  /** Ngày ghi nhận */
  due?: string;
  /** Giá trị trước VAT (đồng) */
  amount?: number;
  /** Trạng thái */
  status: "Dự kiến" | "Đã ghi nhận";
  /** Ghi chú */
  notes?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface CostRow {
  id: string;
  type: 'cost';
  project: string;
  /** Khoản chi phí */
  title: string;
  /** Nhóm chi phí */
  kind: "Vật tư" | "Nhân công" | "Nhà thầu phụ" | "Phương tiện / Thiết bị" | "Kho bãi" | "Chi phí chung" | "Khác";
  /** Mã PO / Chứng từ */
  ref?: string;
  /** Tổng cam kết trước VAT (đồng) */
  committed?: number;
  /** Đã phát sinh trước VAT (đồng) */
  amount?: number;
  /** Ngày chứng từ */
  due?: string;
  /** Ghi chú */
  notes?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface InvoiceRow {
  id: string;
  type: 'invoice';
  project: string;
  /** Số hóa đơn / Đợt lập hóa đơn */
  title: string;
  /** Đợt nghiệm thu / Quyết toán */
  ref?: string;
  /** Ngày xuất hóa đơn */
  date?: string;
  /** Hạn thanh toán */
  due?: string;
  /** Trạng thái */
  status: "Dự kiến" | "Đã xuất" | "Đã hủy";
  /** Tiền trước VAT (đồng) */
  amount?: number;
  /** Tiền VAT (đồng) */
  vat?: number;
  /** Đã thu / Đã bù trừ gồm VAT (đồng) */
  paid?: number;
  /** Khoản giữ lại trong số chưa thu (đồng) */
  retained?: number;
  /** Ngày thu / Bù trừ gần nhất */
  received?: string;
  /** Liên kết hóa đơn (http/https) */
  link?: string;
  /** Tham chiếu thu tiền / Bù trừ tạm ứng / Hạn thu khoản giữ lại */
  notes?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface GatesRow {
  id: string;
  type: 'gates';
  project: string;
  stage: number;
  /** Điều kiện */
  title: string;
  /** Người phụ trách */
  owner?: string;
  /** Hạn xử lý */
  due?: string;
  /** Trạng thái */
  status: "Chưa đạt" | "Đạt" | "Không áp dụng";
  /** Liên kết minh chứng (http/https) */
  link?: string;
  /** Căn cứ xác nhận / Lý do không áp dụng */
  notes?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface PartnersRow {
  id: string;
  type: 'partners';
  project: string;
  /** Tên pháp nhân */
  title: string;
  /** Vai trò */
  kind: "Chủ đầu tư" | "Nhà thầu thi công hạ tầng viễn thông" | "Tư vấn thiết kế" | "Tư vấn giám sát" | "PMU / Nhà thầu chính" | "Cơ quan quản lý" | "Nhà cung cấp" | "Nhà thầu phụ" | "Khác";
  /** Đơn vị phối hợp / cấp trên */
  parentId?: string;
  /** Đầu mối */
  owner?: string;
  /** Mã số ĐKKD / MST */
  taxId?: string;
  /** Liên hệ */
  contact?: string;
  /** Nhiệm vụ / Quan hệ phối hợp */
  duty?: string;
  /** Ghi chú */
  notes?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface DepartmentsRow {
  id: string;
  type: 'departments';
  project: string;
  /** Tên bộ phận / tổ đội */
  title: string;
  /** Cấp tổ chức */
  kind: "Ban Giám đốc" | "Ban Điều hành Dự án" | "Bộ phận" | "Tổ / Đội";
  /** Bộ phận cấp trên */
  parentId?: string;
  /** Chức năng / Nhiệm vụ chính */
  duty?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface PeopleRow {
  id: string;
  type: 'people';
  project: string;
  /** Tên vị trí / Nhu cầu */
  title: string;
  /** Họ tên nhân sự */
  fullName?: string;
  /** Vai trò */
  kind: "Chỉ huy trưởng / QLDA" | "Phụ trách đảm bảo" | "Điều hành thi công" | "Đội trưởng thi công" | "Giám sát thi công" | "Phụ trách ATLĐ–VSMT–PCCN" | "Phụ trách hoàn công quyết toán" | "Vị trí khác";
  /** Bộ phận / Tổ đội */
  parentId?: string;
  /** Đơn vị */
  unit?: string;
  /** Thông tin liên hệ */
  contact?: string;
  /** Bố trí nhân sự */
  status: "Nhu cầu" | "Đã phân công";
  /** Nhiệm vụ cụ thể */
  duty?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ResourceLogRow {
  id: string;
  type: 'resourceLog';
  project: string;
  title?: string;
  /** Nguồn lực */
  parentId: string;
  /** Loại mốc */
  kind: "Dự kiến" | "Đã đảm bảo";
  /** Ngày đảm bảo */
  date: string;
  /** Số lượng bổ sung */
  quantity: number;
  /** Ghi chú */
  notes?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface NormsRow {
  id: string;
  type: 'norms';
  project: string;
  title?: string;
  /** Mã và tên hạng mục */
  workId: string;
  /** Điều kiện thi công */
  kind: "Bình thường" | "Khó khăn" | "Đặc biệt";
  /** Thời gian thi công */
  shift: "Ban ngày" | "Ban đêm";
  /** Đơn vị tính */
  unit?: string;
  /** Năng suất bình quân / ngày / đội */
  productivity: number;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ConditionsRow {
  id: string;
  type: 'conditions';
  project: string;
  /** Điều kiện cần đảm bảo */
  title: string;
  /** Hạng mục áp dụng */
  workId?: string;
  /** Tình trạng */
  status: "Đảm bảo hoàn toàn" | "Đảm bảo một phần" | "Chưa đảm bảo";
  /** Mô tả */
  notes?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface PhasesRow {
  id: string;
  type: 'phases';
  project: string;
  title?: string;
  /** Công việc */
  parentId: string;
  /** Đợt */
  number: string;
  /** Ngày đảm bảo vật tư */
  materialDate: string;
  /** Ngày đảm bảo mặt bằng */
  siteDate?: string;
  /** Khối lượng giao đợt */
  quantity: number;
  /** Ngày bắt đầu */
  start: string;
  /** Hạn hoàn thành */
  due: string;
  /** Trạng thái */
  status: "Chưa bắt đầu" | "Đang thi công" | "Tạm dừng" | "Hoàn thành";
  /** Ngày hoàn thành thực tế */
  done?: string;
  /** Điều kiện đảm bảo / Ghi chú */
  notes?: string;
  /** Ngày phát sinh */
  issueDate?: string;
  /** Vướng mắc */
  issue?: string;
  /** Đề xuất / Phương án xử lý */
  solution?: string;
  /** Tiến độ giải quyết */
  resolution?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ReportsRow {
  id: string;
  type: 'reports';
  project: string;
  title?: string;
  /** Đợt thi công */
  parentId: string;
  /** Ngày báo cáo */
  date: string;
  /** Kết quả ngày */
  quantity: number;
  /** Ghi chú */
  notes?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface MaterialsRow {
  id: string;
  type: 'materials';
  project: string;
  /** Mã vật tư */
  code: string;
  /** Tên vật tư */
  title: string;
  /** Đơn vị tính */
  unit: string;
  /** Đơn vị đảm bảo */
  provider: "CĐT" | "ACT";
  /** Loại */
  kind: "Vật tư chính" | "Vật tư phụ";
  /** Tiêu chuẩn kỹ thuật */
  criteria?: string;
  /** Liên kết tài liệu kỹ thuật */
  link?: string;
  /** Hãng khuyến nghị hoặc tương đương */
  brand?: string;
  /** Xuất xứ */
  origin?: string;
  /** Ghi chú */
  notes?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface EquipmentRow {
  id: string;
  type: 'equipment';
  project: string;
  /** Mã phương tiện / thiết bị */
  code: string;
  /** Tên phương tiện / thiết bị */
  title: string;
  /** Loại */
  kind: "Phương tiện" | "Thiết bị thi công";
  /** Đơn vị tính */
  unit: string;
  /** Tiêu chuẩn kỹ thuật */
  criteria?: string;
  /** Liên kết tài liệu kỹ thuật */
  link?: string;
  /** Hãng khuyến nghị hoặc tương đương */
  brand?: string;
  /** Xuất xứ */
  origin?: string;
  /** Ghi chú */
  notes?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface ProtectiveRow {
  id: string;
  type: 'protective';
  project: string;
  /** Mã bảo hộ */
  code: string;
  /** Tên bảo hộ */
  title: string;
  /** Đơn vị tính */
  unit: string;
  /** Tiêu chuẩn kỹ thuật */
  criteria?: string;
  /** Liên kết tài liệu kỹ thuật */
  link?: string;
  /** Hãng khuyến nghị hoặc tương đương */
  brand?: string;
  /** Xuất xứ */
  origin?: string;
  /** Ghi chú */
  notes?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface VendorsRow {
  id: string;
  type: 'vendors';
  project: string;
  /** Mã đối tác */
  code: string;
  /** Tên doanh nghiệp */
  title: string;
  /** Nhóm */
  kind: "Nhà thầu phụ" | "Nhà cung cấp" | "Cả hai";
  /** Mã số ĐKKD / MST */
  taxId?: string;
  /** Đầu mối */
  owner?: string;
  /** Thông tin liên hệ */
  contact?: string;
  /** Phạm vi cung cấp / Thi công */
  duty?: string;
  /** Ghi chú */
  notes?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface WorkitemsRow {
  id: string;
  type: 'workitems';
  project: string;
  /** Mã hạng mục */
  code: string;
  /** Tên hạng mục công việc */
  title: string;
  /** Hạng mục cha */
  parentId?: string;
  /** Đơn vị tính */
  unit: string;
  /** Tổng khối lượng của hạng mục */
  quantity?: number;
  /** Ghi chú */
  notes?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface TermsRow {
  id: string;
  type: 'terms';
  project: string;
  /** Tên điều khoản */
  title: string;
  /** Nhóm điều khoản */
  kind: "Tạm ứng và thanh quyết toán" | "Bảo lãnh và bảo hành" | "Thời gian thực hiện" | "Hiệu lực, chấm dứt và thanh lý trước hạn" | "KPI & SLA" | "Khác";
  /** Mốc thời gian thực hiện */
  milestone?: "Đảm bảo vật tư" | "Đảm bảo mặt bằng" | "Bắt đầu thi công" | "Hoàn thành" | "Nghiệm thu sơ bộ" | "Nghiệm thu chính thức" | "Bàn giao tài sản" | "Hoàn công quyết toán";
  /** Điều / Khoản */
  ref?: string;
  /** Tóm tắt điều khoản */
  notes?: string;
  /** Liên kết hợp đồng / Phụ lục */
  link?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface RaciRow {
  id: string;
  type: 'raci';
  project: string;
  /** Nhiệm vụ / Phạm vi đầu ra */
  title: string;
  /** Nhóm nghiệp vụ */
  kind?: "Xúc tiến & phát triển khách hàng" | "Dự thầu & tư cách pháp lý" | "Hợp đồng với CĐT & phân giao nội bộ" | "Thiết kế & giải pháp kỹ thuật" | "Kế hoạch, ngân sách & nguồn vốn" | "Mua sắm, vật tư & nhà thầu phụ" | "Nhân lực & tổ chức thi công" | "Chất lượng, an toàn & nghiệm thu" | "Hoàn công, bàn giao & bảo hành" | "Hóa đơn, thanh toán & công nợ" | "Doanh thu, chi phí & đối soát nội bộ" | "Báo cáo kết quả & phân bổ chỉ tiêu";
  /** R — Đơn vị chủ trì thực hiện */
  rUnit?: string;
  /** R — Các đơn vị cùng thực hiện (ghi rõ phần việc) */
  rOthers?: string;
  /** A — Một đơn vị chịu trách nhiệm cuối cùng */
  aUnit?: string;
  /** C — Đơn vị cần tham vấn */
  cUnits?: string;
  /** I — Đơn vị cần được thông báo */
  iUnits?: string;
  /** Đầu mối phối hợp */
  ownerId?: string;
  /** Đầu ra / Tiêu chí hoàn thành */
  output?: string;
  /** Cơ chế phối hợp / Điểm bàn giao */
  handoff?: string;
  /** Thẩm quyền xử lý / Cấp giải quyết khi vướng mắc */
  escalation?: string;
  /** Hạn đầu ra */
  due?: string;
  /** Căn cứ hồ sơ / phân công */
  docId?: string;
  /** Liên kết căn cứ bổ sung */
  link?: string;
  /** Trạng thái */
  status: "Dự thảo" | "Chờ xác nhận" | "Đã xác nhận";
  /** Người xác nhận */
  owner?: string;
  /** Ngày xác nhận */
  confirmed?: string;
  /** Ghi chú */
  notes?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface RaciFlowRow {
  id: string;
  type: 'raciFlow';
  project: string;
  /** Tên luồng / Bộ hồ sơ */
  title: string;
  /** Nhiệm vụ RACI liên quan */
  raciId?: string;
  /** Nhóm chứng từ */
  kind?: "Hồ sơ thầu" | "Hợp đồng CĐT" | "Thỏa thuận / Hợp đồng nội bộ" | "Mua sắm / Chi phí" | "Nghiệm thu / Bàn giao" | "Hóa đơn / Thanh toán" | "Đối soát / Ghi nhận kết quả" | "Khác";
  /** Đơn vị lập / gửi */
  fromUnit?: string;
  /** Đơn vị kiểm tra */
  checkUnit?: string;
  /** Đơn vị ký / phát hành */
  signUnit?: string;
  /** Đơn vị nhận / lưu */
  toUnit?: string;
  /** Bên nhận ngoài ACT / CĐT (nếu có) */
  externalParty?: string;
  /** Người ký / Căn cứ ủy quyền */
  signer?: string;
  /** Thành phần hồ sơ & điều kiện chuyển bước */
  documents?: string;
  /** Thời hạn xử lý / phản hồi */
  sla?: string;
  /** Xử lý hồ sơ thiếu / trả lại / leo thang */
  returnRule?: string;
  /** Hồ sơ pháp lý liên quan */
  docId?: string;
  /** Liên kết hồ sơ (http/https) */
  link?: string;
  /** Trạng thái */
  status: "Dự thảo" | "Chờ xác nhận" | "Đã xác nhận";
  /** Ghi chú */
  notes?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface RaciResultRow {
  id: string;
  type: 'raciResult';
  project: string;
  /** Tên cơ chế / Phạm vi phân giao */
  title: string;
  /** Đơn vị được phân giao */
  unitId: string;
  /** Nhiệm vụ RACI liên quan */
  raciId?: string;
  /** Vai trò theo hồ sơ thầu / hợp đồng */
  legalRole?: "Nhà thầu ký với CĐT" | "Thành viên liên danh" | "Nhà thầu phụ" | "Đơn vị cung cấp nội bộ" | "Đơn vị điều phối / hỗ trợ" | "Chưa xác minh";
  /** Pháp nhân ký hợp đồng với CĐT */
  contractUnit?: string;
  /** Pháp nhân xuất hóa đơn cho CĐT */
  invoiceUnit?: string;
  /** Đơn vị ghi nhận doanh thu kế toán */
  revenueUnit?: string;
  /** Đơn vị tập hợp / ghi nhận chi phí */
  costUnit?: string;
  /** Phạm vi công việc & trách nhiệm chi phí */
  scope?: string;
  /** Cơ chế giao dịch nội bộ / Bên mua, bên bán / Chứng từ */
  internalContract?: string;
  /** Điều kiện và kỳ ghi nhận doanh thu, chi phí đã được xác nhận */
  recognition?: string;
  /** Mã nhóm chỉ tiêu quản trị (cùng mã để kiểm tra tỷ trọng) */
  pool?: string;
  /** Kỳ đánh giá */
  period?: string;
  /** Tên chỉ tiêu kết quả */
  metric?: string;
  /** Cơ sở tính, công thức và nguồn số liệu */
  basis?: string;
  /** Tỷ trọng phân bổ chỉ tiêu quản trị (%) */
  share?: number | null;
  /** Nguyên tắc loại trừ trùng / Đối soát nội bộ */
  elimination?: string;
  /** Căn cứ hợp đồng / quyết định phân giao */
  docId?: string;
  /** Liên kết căn cứ bổ sung */
  link?: string;
  /** Trạng thái */
  status: "Dự thảo" | "Chờ xác nhận" | "Đã xác nhận";
  /** Người xác nhận */
  owner?: string;
  /** Ngày xác nhận */
  confirmed?: string;
  /** Ghi chú */
  notes?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface DiagramNodeRow {
  id: string;
  type: 'diagramNode';
  project: string;
  /** Tên khối / Tiêu đề thay thế */
  title: string;
  /** Sơ đồ */
  diagram: "Mối quan hệ" | "Tổ chức quản lý";
  /** Loại khối */
  kind: "Đơn vị / Bộ phận" | "Phân khu";
  /** Màu sắc */
  color: "Xanh" | "Cam" | "Lục" | "Vàng" | "Đỏ" | "Xám";
  /** Nội dung / Chức năng (để trống để lấy từ liên kết) */
  body?: string;
  /** Liên kết đơn vị tham gia */
  partnerId?: string;
  /** Liên kết bộ phận */
  departmentId?: string;
  /** Liên kết nhân sự */
  personId?: string;
  /** Tiêu đề hiển thị */
  useSource: "Tên khối đã nhập" | "Tên từ dữ liệu liên kết";
  /** Vị trí ngang X (0–2400) */
  x: number;
  /** Vị trí dọc Y (0–2400) */
  y: number;
  /** Chiều rộng (180–1500) */
  width: number;
  /** Chiều cao (80–1800) */
  height: number;
  /** Ghi chú nguồn / tình trạng xác minh */
  notes?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface DiagramEdgeRow {
  id: string;
  type: 'diagramEdge';
  project: string;
  /** Nhãn quan hệ */
  title: string;
  /** Sơ đồ */
  diagram: "Mối quan hệ" | "Tổ chức quản lý";
  /** Từ khối */
  fromNode: string;
  /** Đến khối */
  toNode: string;
  /** Loại quan hệ */
  relation: "Chỉ đạo / Báo cáo" | "Hợp đồng" | "Phối hợp" | "Hỗ trợ / Giám sát" | "Khác";
  /** Kiểu nét */
  lineStyle: "Liền" | "Đứt";
  /** Hướng mũi tên */
  direction: "Một chiều" | "Hai chiều" | "Không mũi tên";
  /** Dạng đường */
  route: "Thẳng" | "Gấp khúc";
  /** Điểm nối đầu */
  fromPort: "Trên" | "Dưới" | "Trái" | "Phải";
  /** Điểm nối cuối */
  toPort: "Trên" | "Dưới" | "Trái" | "Phải";
  /** Dịch nhãn ngang */
  labelDx?: number;
  /** Dịch nhãn dọc */
  labelDy?: number;
  /** Ghi chú */
  notes?: string;
  version?: number;
  updatedAt?: string;
  updatedBy?: string;
}

export type RecordType = 'project' | 'docs' | 'resources' | 'tasks' | 'coord' | 'quality' | 'close' | 'changes' | 'revenue' | 'cost' | 'invoice' | 'gates' | 'partners' | 'departments' | 'people' | 'resourceLog' | 'norms' | 'conditions' | 'phases' | 'reports' | 'materials' | 'equipment' | 'protective' | 'vendors' | 'workitems' | 'terms' | 'raci' | 'raciFlow' | 'raciResult' | 'diagramNode' | 'diagramEdge';
