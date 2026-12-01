'use strict';
const bidTimeline = [
  {
    "n": 1,
    "label": "Xây dựng và trình phê duyệt Tờ trình chủ trương: phạm vi công việc, loại gói thầu, nguồn vốn",
    "days": [
      2,
      4,
      2,
      4,
      2,
      4,
      2,
      4,
      2,
      4
    ]
  },
  {
    "n": 2,
    "label": "Xem xét, phê duyệt chủ trương nội bộ",
    "days": [
      1,
      3,
      1,
      3,
      1,
      3,
      1,
      3,
      1,
      3
    ]
  },
  {
    "n": 3,
    "label": "Khảo sát, lập thiết kế, khối lượng và dự toán; hoàn thiện hồ sơ dự án liên quan",
    "days": [
      7,
      15,
      7,
      15,
      7,
      15,
      7,
      15,
      7,
      15
    ]
  },
  {
    "n": 4,
    "label": "Thẩm tra/thẩm định, phê duyệt thiết kế và dự toán theo yêu cầu",
    "days": [
      3,
      7,
      3,
      7,
      3,
      7,
      3,
      7,
      3,
      7
    ]
  },
  {
    "n": 5,
    "label": "Lập kế hoạch lựa chọn nhà thầu, xác định hình thức và phương thức",
    "days": [
      1,
      2,
      1,
      2,
      1,
      2,
      1,
      2,
      1,
      2
    ]
  },
  {
    "n": 6,
    "label": "Thẩm định theo yêu cầu và phê duyệt kế hoạch lựa chọn nhà thầu",
    "days": [
      2,
      4,
      2,
      4,
      2,
      4,
      2,
      4,
      2,
      4
    ]
  },
  {
    "n": 7,
    "label": "Công khai kế hoạch lựa chọn nhà thầu",
    "days": [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ]
  },
  {
    "n": 8,
    "label": "Lập danh sách nhà thầu được mời / xây dựng, phê duyệt quy trình đặc biệt",
    "days": [
      0,
      0,
      2,
      4,
      0,
      0,
      0,
      0,
      0,
      0
    ]
  },
  {
    "n": 9,
    "label": "Lập HSMT / HSYC / dự thảo hợp đồng / phương án tự thực hiện",
    "days": [
      3,
      5,
      3,
      5,
      2,
      3,
      2,
      4,
      1,
      2
    ]
  },
  {
    "n": 10,
    "label": "Thẩm định HSMT/HSYC nếu chủ đầu tư yêu cầu",
    "days": [
      0,
      2,
      0,
      2,
      0,
      0,
      0,
      2,
      0,
      0
    ]
  },
  {
    "n": 11,
    "label": "Phê duyệt HSMT/HSYC; xử lý hồ sơ chuẩn bị tương ứng",
    "days": [
      1,
      2,
      1,
      2,
      1,
      1,
      1,
      2,
      0,
      0
    ]
  },
  {
    "n": 12,
    "label": "Đăng thông báo, phát hành hồ sơ / gửi dự thảo hợp đồng",
    "days": [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ]
  },
  {
    "n": 13,
    "label": "Nhà thầu chuẩn bị và nộp HSDT/HSĐX",
    "days": [
      9,
      14,
      9,
      14,
      11,
      14,
      3,
      5,
      0,
      0
    ]
  },
  {
    "n": 14,
    "label": "Đóng thầu, mở thầu / tiếp nhận hồ sơ theo quy trình",
    "days": [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ]
  },
  {
    "n": 15,
    "label": "Đánh giá HSDT/HSĐX; làm rõ, sửa lỗi và lập báo cáo",
    "days": [
      3,
      7,
      3,
      7,
      2,
      5,
      2,
      4,
      0,
      0
    ]
  },
  {
    "n": 16,
    "label": "Đối chiếu tài liệu / thương thảo, hoàn thiện hợp đồng hoặc phương án giao việc",
    "days": [
      1,
      2,
      1,
      3,
      1,
      2,
      1,
      2,
      1,
      3
    ]
  },
  {
    "n": 17,
    "label": "Thẩm định kết quả lựa chọn nhà thầu theo quy trình",
    "days": [
      1,
      3,
      1,
      3,
      0,
      0,
      0,
      0,
      0,
      0
    ]
  },
  {
    "n": 18,
    "label": "Phê duyệt kết quả lựa chọn nhà thầu / phương án, kết quả tự thực hiện",
    "days": [
      1,
      2,
      1,
      2,
      1,
      2,
      1,
      2,
      1,
      2
    ]
  },
  {
    "n": 19,
    "label": "Công khai, thông báo kết quả lựa chọn nhà thầu",
    "days": [
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0,
      0
    ]
  },
  {
    "n": 20,
    "label": "Hoàn thiện hồ sơ, bảo đảm thực hiện hợp đồng và ký hợp đồng / ký, ban hành giao việc",
    "days": [
      2,
      4,
      2,
      4,
      2,
      3,
      1,
      3,
      1,
      2
    ]
  },
  {
    "n": 21,
    "label": "Thời gian dự phòng",
    "days": [
      0,
      10,
      0,
      12,
      0,
      7,
      0,
      5,
      0,
      3
    ]
  }
];
