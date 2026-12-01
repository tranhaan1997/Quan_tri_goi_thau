#!/bin/sh
# Sao lưu tệp tài liệu (MinIO) hằng ngày: `mc mirror` bucket → /backups/files/<bucket> (container backup-files).
# - Chỉ thêm/cập nhật, KHÔNG xóa bản sao khi tệp bị xóa khỏi bucket → khôi phục được tệp lỡ xóa, và bản dump CSDL
#   cũ hơn (giữ KEEP_DAYS ngày) vẫn tìm thấy tệp của nó. Khóa tệp là duy nhất (files/<module>/<bản ghi>/<mã TL>-<tên>)
#   nên --overwrite chỉ sửa bản sao dở dang/hỏng, không đè tệp khác.
# - Thư mục này lớn dần; dọn tay nếu cần (đối chiếu bảng files trước khi xóa).
# Khôi phục: docs/VAN_HANH.md §4.
set -eu
: "${S3_ACCESS_KEY:?}" "${S3_SECRET_KEY:?}"
BUCKET="${S3_BUCKET:-goithau-files}"
export MC_CONFIG_DIR="${MC_CONFIG_DIR:-/tmp/.mc}"
mc alias set goithau "${S3_ENDPOINT:-http://minio:9000}" "$S3_ACCESS_KEY" "$S3_SECRET_KEY" >/dev/null
if ! mc stat "goithau/$BUCKET" >/dev/null 2>&1; then
  echo "Bucket $BUCKET chưa có (chưa tải tệp nào lên) — bỏ qua lượt này"
  exit 0
fi
mkdir -p "/backups/files/$BUCKET"
mc mirror --overwrite --quiet "goithau/$BUCKET" "/backups/files/$BUCKET"
echo "OK files $BUCKET $(date +%Y%m%d-%H%M) — $(du -sh "/backups/files/$BUCKET" | cut -f1)"
