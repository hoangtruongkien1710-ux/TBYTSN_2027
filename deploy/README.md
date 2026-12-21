# Triển khai lên VPS (ít RAM, không build tại chỗ)

VPS hiện tại: AlmaLinux 8, 770MB RAM, có sẵn aaPanel dùng cổng 80/443 nên app chạy ở cổng **8088**.

1. Trên máy dev: `docker compose build app`
2. Gửi ảnh sang VPS: `docker save tbyt-sannhi-app:latest | gzip -1 | ssh root@IP "gunzip | docker load"`
3. Chép `deploy/docker-compose.vps.yml` thành `/opt/tbyt/docker-compose.yml`, tạo `/opt/tbyt/.env` (chmod 600) gồm
   `POSTGRES_PASSWORD`, `AUTH_SECRET`, `ADMIN_PASSWORD`, `COOKIE_SECURE=false`, `APP_PORT=8088`.
4. `cd /opt/tbyt && docker compose up -d`. Mở cổng: `firewall-cmd --permanent --add-port=8088/tcp && firewall-cmd --reload`.
5. Cập nhật phiên bản mới: lặp lại bước 1, 2 rồi `docker compose up -d` (migration tự chạy khi khởi động).

Khi có tên miền: tạo site reverse proxy trong aaPanel tới `http://127.0.0.1:8088`, bật SSL, rồi đặt `COOKIE_SECURE=true` và `APP_URL=https://ten-mien`.
