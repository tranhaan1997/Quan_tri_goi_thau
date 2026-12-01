#!/bin/sh
# Chạy trong /docker-entrypoint.d/ trước khi nginx khởi động: chọn chế độ TLS hay HTTP (xem default.conf).
set -e
certs=/etc/nginx/certs
if [ -s "$certs/tls.crt" ] && [ -s "$certs/tls.key" ]; then
  mode=tls
  echo "select-mode: co chung chi trong $certs -> HTTPS (443), cong 80 chuyen huong sang HTTPS"
else
  mode=http
  if [ -e "$certs/tls.crt" ] || [ -e "$certs/tls.key" ]; then
    echo "select-mode: CANH BAO: $certs thieu tls.crt hoac tls.key (hoac tep rong) -> bo qua, chay HTTP"
  fi
  echo "select-mode: khong co chung chi trong $certs -> chi HTTP (80); HTTPS do reverse proxy phia truoc dam nhiem"
fi
ln -sf "/etc/nginx/servers/$mode.conf" /etc/nginx/servers/active.conf
