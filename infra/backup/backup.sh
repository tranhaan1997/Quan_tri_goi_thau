#!/bin/sh
# Sao lưu hằng đêm: pg_dump định dạng custom (nén) + xoay vòng KEEP_DAYS ngày.
# Khôi phục:  pg_restore -h <host> -U <user> -d <db> --clean --if-exists /backups/goithau-YYYYmmdd-HHMM.dump
# (PLAN §5 khuyến nghị thêm pgBackRest + WAL; script này là lớp tối thiểu. Diễn tập khôi phục hằng tháng.)
set -eu
STAMP=$(date +%Y%m%d-%H%M)
pg_dump -Fc -Z 6 -f "/backups/goithau-$STAMP.dump" && echo "OK goithau-$STAMP.dump"
find /backups -name 'goithau-*.dump' -mtime +"${KEEP_DAYS:-30}" -delete
