// SINH TỰ ĐỘNG bởi tools/codegen từ registry (schema-v8.json + overrides.ts). KHÔNG sửa tay — chạy `pnpm codegen`.
/** Danh sách tuỳ chọn cố định của mọi trường chọn (Phụ lục F) — khóa "<loại>.<trường>". */
export const FIXED_OPTIONS: Record<string, string[]> = {
  "project.leadUnit": [
    "ACT Holding",
    "ACT Telecom",
    "ACT Service",
    "ACT IDS",
    "ACT NET",
    "ACT Energy",
    "ACT Solution",
    "ACT Hightech",
    "SDT",
    "ACT Group",
    "ACT Miền Nam"
  ],
  "project.province": [
    "An Giang",
    "Bắc Ninh",
    "Cà Mau",
    "Cần Thơ",
    "Cao Bằng",
    "Đà Nẵng",
    "Đắk Lắk",
    "Điện Biên",
    "Đồng Nai",
    "Đồng Tháp",
    "Gia Lai",
    "Hà Nội",
    "Hà Tĩnh",
    "Hải Phòng",
    "Hưng Yên",
    "Huế",
    "Khánh Hòa",
    "Lai Châu",
    "Lâm Đồng",
    "Lạng Sơn",
    "Lào Cai",
    "Nghệ An",
    "Ninh Bình",
    "Phú Thọ",
    "Quảng Ngãi",
    "Quảng Ninh",
    "Quảng Trị",
    "Sơn La",
    "Tây Ninh",
    "Thái Nguyên",
    "Thanh Hóa",
    "TP.HCM",
    "Tuyên Quang",
    "Vĩnh Long"
  ],
  "project.estimateStatus": [
    "Chưa có thông tin",
    "Dự kiến",
    "Chính thức"
  ],
  "project.bidStatus": [
    "Chưa có thông tin",
    "Dự kiến",
    "Chính thức"
  ],
  "project.contractStatus": [
    "Chưa có thông tin",
    "Dự kiến",
    "Chính thức"
  ],
  "project.startStatus": [
    "Chưa có thông tin",
    "Kế hoạch"
  ],
  "project.dueStatus": [
    "Chưa có thông tin",
    "Kế hoạch",
    "Yêu cầu của CĐT"
  ],
  "docs.kind": [
    "Pháp lý",
    "Hợp đồng / Phụ lục",
    "Bảo lãnh / Bảo hiểm",
    "Thiết kế / Bản vẽ",
    "Biện pháp thi công",
    "Bàn giao mặt bằng",
    "Hồ sơ khác",
    "Hồ sơ thầu"
  ],
  "docs.status": [
    "Chưa nộp",
    "Đã nộp",
    "Cần bổ sung",
    "Đã duyệt / Có hiệu lực",
    "Chưa ký - dự kiến",
    "Đã ký"
  ],
  "docs.bidMethod": [
    "Chỉ định",
    "Chào hàng cạnh tranh",
    "Đấu thầu hạn chế",
    "Đấu thầu rộng rãi"
  ],
  "docs.bidChannel": [
    "Qua mạng",
    "Trực tiếp"
  ],
  "docs.directMode": [
    "Thông thường",
    "Rút gọn"
  ],
  "docs.bidScenario": [
    "Thông thường",
    "Nhanh"
  ],
  "docs.bidStep": [
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "10",
    "11",
    "12",
    "13",
    "14",
    "15",
    "16",
    "17",
    "18",
    "19",
    "20",
    "21"
  ],
  "docs.bidDateBasis": [
    "Đã hoàn thành bước",
    "Bắt đầu bước"
  ],
  "resources.kind": [
    "Vật tư ACT cấp",
    "Nhân lực",
    "Phương tiện",
    "Thiết bị",
    "Kho bãi",
    "Nhà thầu phụ",
    "Nguồn lực khác",
    "Vật tư chính CĐT cấp",
    "Bảo hộ lao động"
  ],
  "tasks.status": [
    "Chưa bắt đầu",
    "Đang thực hiện",
    "Tạm dừng",
    "Hoàn tất"
  ],
  "coord.kind": [
    "Yêu cầu thông tin (RFI)",
    "Họp / Quyết định",
    "Mặt bằng",
    "Vướng mắc kỹ thuật",
    "Thay đổi / Phát sinh",
    "Rủi ro",
    "Phối hợp khác",
    "Pháp lý và Hồ sơ",
    "Nguồn lực",
    "Thi công"
  ],
  "coord.priority": [
    "Bình thường",
    "Cao",
    "Khẩn"
  ],
  "coord.status": [
    "Mở",
    "Đang xử lý",
    "Chờ xác nhận",
    "Đã đóng"
  ],
  "quality.kind": [
    "Kiểm tra vật tư đầu vào",
    "Kiểm tra thi công",
    "Thí nghiệm / Kiểm định",
    "Yêu cầu nghiệm thu (IR)",
    "Sai lỗi chất lượng (NCR)",
    "An toàn lao động (HSE)",
    "Môi trường"
  ],
  "quality.result": [
    "Chưa đánh giá",
    "Đạt",
    "Không đạt",
    "Cần kiểm tra lại"
  ],
  "quality.status": [
    "Mở",
    "Đang xử lý",
    "Chờ xác nhận",
    "Đã đóng"
  ],
  "close.kind": [
    "Xác nhận khối lượng",
    "Nghiệm thu giai đoạn",
    "Nghiệm thu bàn giao",
    "Bản vẽ hoàn công",
    "Hồ sơ bàn giao / Vận hành",
    "Quyết toán",
    "Bảo hành / Khoản giữ lại"
  ],
  "close.status": [
    "Chưa lập",
    "Đang lập",
    "Đã nộp",
    "Cần bổ sung",
    "Đã xác nhận"
  ],
  "changes.status": [
    "Đề xuất",
    "Đang thẩm định",
    "Đã duyệt",
    "Từ chối"
  ],
  "revenue.status": [
    "Dự kiến",
    "Đã ghi nhận"
  ],
  "cost.kind": [
    "Vật tư",
    "Nhân công",
    "Nhà thầu phụ",
    "Phương tiện / Thiết bị",
    "Kho bãi",
    "Chi phí chung",
    "Khác"
  ],
  "invoice.status": [
    "Dự kiến",
    "Đã xuất",
    "Đã hủy"
  ],
  "gates.status": [
    "Chưa đạt",
    "Đạt",
    "Không áp dụng"
  ],
  "partners.kind": [
    "Chủ đầu tư",
    "Nhà thầu thi công hạ tầng viễn thông",
    "Tư vấn thiết kế",
    "Tư vấn giám sát",
    "PMU / Nhà thầu chính",
    "Cơ quan quản lý",
    "Nhà cung cấp",
    "Nhà thầu phụ",
    "Khác"
  ],
  "departments.kind": [
    "Ban Giám đốc",
    "Ban Điều hành Dự án",
    "Bộ phận",
    "Tổ / Đội"
  ],
  "people.kind": [
    "Chỉ huy trưởng / QLDA",
    "Phụ trách đảm bảo",
    "Điều hành thi công",
    "Đội trưởng thi công",
    "Giám sát thi công",
    "Phụ trách ATLĐ–VSMT–PCCN",
    "Phụ trách hoàn công quyết toán",
    "Vị trí khác"
  ],
  "people.status": [
    "Nhu cầu",
    "Đã phân công"
  ],
  "resourceLog.kind": [
    "Dự kiến",
    "Đã đảm bảo"
  ],
  "norms.kind": [
    "Bình thường",
    "Khó khăn",
    "Đặc biệt"
  ],
  "norms.shift": [
    "Ban ngày",
    "Ban đêm"
  ],
  "conditions.status": [
    "Đảm bảo hoàn toàn",
    "Đảm bảo một phần",
    "Chưa đảm bảo"
  ],
  "phases.status": [
    "Chưa bắt đầu",
    "Đang thi công",
    "Tạm dừng",
    "Hoàn thành"
  ],
  "materials.provider": [
    "CĐT",
    "ACT"
  ],
  "materials.kind": [
    "Vật tư chính",
    "Vật tư phụ"
  ],
  "equipment.kind": [
    "Phương tiện",
    "Thiết bị thi công"
  ],
  "vendors.kind": [
    "Nhà thầu phụ",
    "Nhà cung cấp",
    "Cả hai"
  ],
  "terms.kind": [
    "Tạm ứng và thanh quyết toán",
    "Bảo lãnh và bảo hành",
    "Thời gian thực hiện",
    "Hiệu lực, chấm dứt và thanh lý trước hạn",
    "KPI & SLA",
    "Khác"
  ],
  "terms.milestone": [
    "Đảm bảo vật tư",
    "Đảm bảo mặt bằng",
    "Bắt đầu thi công",
    "Hoàn thành",
    "Nghiệm thu sơ bộ",
    "Nghiệm thu chính thức",
    "Bàn giao tài sản",
    "Hoàn công quyết toán"
  ],
  "raci.kind": [
    "Xúc tiến & phát triển khách hàng",
    "Dự thầu & tư cách pháp lý",
    "Hợp đồng với CĐT & phân giao nội bộ",
    "Thiết kế & giải pháp kỹ thuật",
    "Kế hoạch, ngân sách & nguồn vốn",
    "Mua sắm, vật tư & nhà thầu phụ",
    "Nhân lực & tổ chức thi công",
    "Chất lượng, an toàn & nghiệm thu",
    "Hoàn công, bàn giao & bảo hành",
    "Hóa đơn, thanh toán & công nợ",
    "Doanh thu, chi phí & đối soát nội bộ",
    "Báo cáo kết quả & phân bổ chỉ tiêu"
  ],
  "raci.status": [
    "Dự thảo",
    "Chờ xác nhận",
    "Đã xác nhận"
  ],
  "raciFlow.kind": [
    "Hồ sơ thầu",
    "Hợp đồng CĐT",
    "Thỏa thuận / Hợp đồng nội bộ",
    "Mua sắm / Chi phí",
    "Nghiệm thu / Bàn giao",
    "Hóa đơn / Thanh toán",
    "Đối soát / Ghi nhận kết quả",
    "Khác"
  ],
  "raciFlow.status": [
    "Dự thảo",
    "Chờ xác nhận",
    "Đã xác nhận"
  ],
  "raciResult.legalRole": [
    "Nhà thầu ký với CĐT",
    "Thành viên liên danh",
    "Nhà thầu phụ",
    "Đơn vị cung cấp nội bộ",
    "Đơn vị điều phối / hỗ trợ",
    "Chưa xác minh"
  ],
  "raciResult.status": [
    "Dự thảo",
    "Chờ xác nhận",
    "Đã xác nhận"
  ],
  "diagramNode.diagram": [
    "Mối quan hệ",
    "Tổ chức quản lý"
  ],
  "diagramNode.kind": [
    "Đơn vị / Bộ phận",
    "Phân khu"
  ],
  "diagramNode.color": [
    "Xanh",
    "Cam",
    "Lục",
    "Vàng",
    "Đỏ",
    "Xám"
  ],
  "diagramNode.useSource": [
    "Tên khối đã nhập",
    "Tên từ dữ liệu liên kết"
  ],
  "diagramEdge.diagram": [
    "Mối quan hệ",
    "Tổ chức quản lý"
  ],
  "diagramEdge.relation": [
    "Chỉ đạo / Báo cáo",
    "Hợp đồng",
    "Phối hợp",
    "Hỗ trợ / Giám sát",
    "Khác"
  ],
  "diagramEdge.lineStyle": [
    "Liền",
    "Đứt"
  ],
  "diagramEdge.direction": [
    "Một chiều",
    "Hai chiều",
    "Không mũi tên"
  ],
  "diagramEdge.route": [
    "Thẳng",
    "Gấp khúc"
  ],
  "diagramEdge.fromPort": [
    "Trên",
    "Dưới",
    "Trái",
    "Phải"
  ],
  "diagramEdge.toPort": [
    "Trên",
    "Dưới",
    "Trái",
    "Phải"
  ]
};
