# Quản lý Trang thiết bị Y tế — Sản Nhi

Next.js 16 + PostgreSQL 17 + Docker. Viết lại từ bản Google Sheets/Apps Script.
Kế hoạch: `kehoach.md` · Tiến độ: `tiendo.md`.

## Chạy bằng Docker (khuyên dùng)

```powershell
copy .env.example .env      # sửa mật khẩu DB, AUTH_SECRET
docker compose up -d --build
```

Mở http://localhost:3000 . Lần đầu DB trống, tạo dữ liệu bằng một trong hai cách:

```powershell
# Nhập từ file Excel tải từ Google Sheet cũ
npm install
npm run import:excel -- "C:\duong-dan\APP_SAN_NHI.xlsx"
# hoặc chỉ tạo tài khoản admin
npm run db:seed
```

Tuỳ chọn:
- Xem DB qua web: `docker compose --profile tools up -d adminer` → http://localhost:8081 (server `db`)
- Sao lưu hằng ngày vào `./backups`: `docker compose --profile backup up -d backup`

## Phát triển

```powershell
docker compose up -d db
npm install
npm run db:migrate
npm run dev
```

Sửa `src/db/schema.ts` → `npm run db:generate` → `npm run db:migrate`.

## Tài liệu
- [Hướng dẫn sử dụng (PDF)](docs/HUONG_DAN_SU_DUNG.pdf)

## Triển khai trên Render
1. Tạo PostgreSQL trên Render, copy **Internal Database URL**.
2. Web Service (Docker) → Environment: `DATABASE_URL` (URL trên), `AUTH_SECRET` (chuỗi ngẫu nhiên >= 32 ký tự), `COOKIE_SECURE=true`, `ADMIN_PASSWORD` (mật khẩu admin lần đầu).
3. Lần khởi động đầu tự chạy migration và tạo tài khoản `admin`. Hoặc dùng `render.yaml` (New → Blueprint).
