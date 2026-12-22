# KẾ HOẠCH XÂY DỰNG LẠI APP QUẢN LÝ TBYT SẢN NHI

> Nền tảng mới: **Next.js 16 (App Router) + PostgreSQL 17 + Docker**
> Thay thế: Google Sheets + Google Apps Script + SPA tĩnh (repo `TBYT-SN`)
> Ngày lập: 18/12/2026

---

## 1. Mục tiêu

1. Giữ nguyên **toàn bộ nghiệp vụ** của app cũ: thiết bị, đề nghị sửa chữa, hồ sơ kiểm định, tài khoản, nhật ký, dashboard cảnh báo.
2. Giữ **giao diện quen thuộc**: menu navy bên trái, màu xanh ngọc, thẻ số liệu, bảng có bộ lọc, form dạng modal, chế độ sáng/tối.
3. Khắc phục các điểm yếu của bản cũ:
   - Mật khẩu lưu văn bản thường → **mã hoá bcrypt**.
   - API công khai ẩn danh, trả mật khẩu về client → **phiên đăng nhập bằng cookie httpOnly**, không bao giờ trả mật khẩu.
   - Google Sheet chậm, khoá ghi tuần tự → **PostgreSQL** có transaction, index.
   - Bảng quá rộng trên điện thoại, bộ lọc chiếm chỗ, không có trạng thái tải → **giao diện responsive dạng thẻ**, bộ lọc thu gọn, loading.
4. Chạy được hoàn toàn bằng **Docker Compose** trên máy nội bộ hoặc VPS.

## 2. Công nghệ

| Tầng | Lựa chọn | Lý do |
|---|---|---|
| Framework | Next.js 16, App Router, TypeScript | Server Components + Server Actions, một codebase cho cả UI và API |
| Giao diện | Tailwind CSS v4 + CSS variables (giữ token màu cũ) | Nhanh, dễ giữ đúng màu của bản cũ, có dark mode |
| CSDL | PostgreSQL 17 (Docker) | Ổn định, miễn phí, transaction |
| ORM | Drizzle ORM + drizzle-kit (migration) | Nhẹ, type-safe, SQL rõ ràng |
| Xác thực | Tự viết: bcryptjs + JWT (jose) trong cookie httpOnly | Ít phụ thuộc, đủ cho 2 vai trò |
| Validation | Zod | Dùng chung cho form và server |
| Excel | exceljs | Nhập dữ liệu cũ, xuất báo cáo |
| Đóng gói | Dockerfile multi-stage (output standalone) + docker-compose | Triển khai một lệnh |

## 3. Kiến trúc thư mục

```text
tbyt-nextjs/
├── CLAUDE.md               Ghi chú ngắn cho AI (tiết kiệm token)
├── kehoach.md              Kế hoạch (file này)
├── tiendo.md               Tiến độ thực hiện
├── docker-compose.yml      db + app (+ adminer, backup)
├── Dockerfile
├── .env.example
├── drizzle/                File migration SQL sinh tự động
├── scripts/
│   ├── import-excel.ts     Nhập dữ liệu từ APP_SAN_NHI.xlsx
│   └── seed.ts             Tạo admin + khoa mẫu khi DB trống
└── src/
    ├── proxy.ts            Chặn truy cập khi chưa đăng nhập (Next 16 thay middleware)
    ├── app/
    │   ├── login/          Trang đăng nhập
    │   ├── (app)/          Khu vực đã đăng nhập (layout có sidebar)
    │   │   ├── page.tsx            Tổng quan
    │   │   ├── thiet-bi/           Thiết bị
    │   │   ├── sua-chua/           Đề nghị sửa chữa
    │   │   ├── kiem-dinh/          Hồ sơ kiểm định (admin)
    │   │   ├── nguoi-dung/         Người dùng (admin)
    │   │   └── nhat-ky/            Nhật ký (admin) — BỔ SUNG
    │   └── api/
    │       ├── health/             Kiểm tra sống cho Docker
    │       └── export/[module]/    Xuất Excel — BỔ SUNG
    ├── db/                 schema.ts, client.ts
    ├── lib/                auth, session, validation, constants, utils
    ├── actions/            Server Actions theo module
    └── components/         UI dùng chung (Sidebar, DataTable, Modal, Badge, ...)
```

## 4. Thiết kế CSDL

Giữ tên cột giống Google Sheet (không dấu, snake_case) để dễ nhập dữ liệu và quen thuộc với người dùng.

### 4.1 `khoa` (BỔ SUNG — chuẩn hoá danh mục khoa)
| Cột | Kiểu | Ghi chú |
|---|---|---|
| id | serial PK | |
| ma_khoa | text unique | KHSTC, KNTH, ... |
| ten_khoa | text unique | Khoa Hồi Sức Tích Cực, ... |
| trang_thai | text | Hoạt động / Ngừng |

### 4.2 `users`
| Cột | Kiểu | Ghi chú |
|---|---|---|
| id | serial PK | |
| username | text unique (lower) | |
| password_hash | text | **bcrypt**, không còn cột password thường |
| ho_ten | text | BỔ SUNG |
| khoa_id | FK → khoa | null với admin Phòng vật tư |
| ten_khoa | text | tên hiển thị (Phòng vật tư / tên khoa) |
| vai_tro | text | `admin` / `don_vi_su_dung` |
| trang_thai | text | Hoạt động / Khoá |
| phai_doi_mk | boolean | BỔ SUNG: bắt đổi mật khẩu khi đang dùng mặc định |
| last_login, created_at, updated_at | timestamptz | |

### 4.3 `thiet_bi`
Các cột giống sheet `ThietBi`: ma_tb (unique), ten_tb, khoa_id (FK), nhom, model, serial, hang_sx, nuoc_sx, nam_sx, ngay_su_dung, tinh_trang, tinh_trang_bh, ngay_bh, ngay_het_bh, don_vi_bh, loai_kd, ngay_kd_cuoi, ket_qua_kd, ngay_kd_tiep, nguon_goc_tb, ghi_chu, created_at, updated_at.
Bổ sung: `gia_tri` (nguyên giá), `nguon_von` — tuỳ chọn, phục vụ báo cáo tài sản.

### 4.4 `de_nghi_sua`
Các cột giống sheet `DenghiSua`: thiet_bi_id (FK), ma_tb, khoa_id (khoa báo hỏng), tinh_trang_hong, muc_do_uu_tien, nguoi_yeu_cau, sdt_nguoi_yeu_cau, ngay_de_nghi, tinh_trang_khao_sat, phuong_an, don_vi_sua_chua, ngay_bat_dau_sua, ngay_hoan_thanh, tien_do, tinh_trang_cuoi, bao_hanh_sau_sua, ngay_bh_sau_sua, ngay_het_bh_sau_sua, noi_dung_sua, ghi_chu, nguoi_tao_id, nguoi_cap_nhat_id, created_at, updated_at.
Bổ sung: `chi_phi` (chi phí sửa chữa), `so_phieu` (mã phiếu dạng SC-2026-0001).
Bỏ các cột chép lại thông tin thiết bị (ten_tb, model, serial, ...) vì lấy qua khoá ngoại.

### 4.5 `ho_so_kiem_dinh`
thiet_bi_id (FK), tan_suat, lan_kd, ngay_kd, ket_qua, link_giay_kd, nam_kd, ngay_kd_tiep, don_vi_kd, ghi_chu, nguoi_cap_nhat_id, created_at, updated_at.

### 4.6 `nhat_ky`
id, thoi_gian, user_id, username, vai_tro, hanh_dong, doi_tuong, doi_tuong_id, noi_dung, **du_lieu_cu / du_lieu_moi (jsonb)** — BỔ SUNG để biết sửa gì.

### 4.7 Index
- thiet_bi(khoa_id), thiet_bi(tinh_trang), thiet_bi(ngay_kd_tiep), thiet_bi(ngay_het_bh)
- de_nghi_sua(thiet_bi_id), de_nghi_sua(tien_do), ho_so_kiem_dinh(thiet_bi_id, ngay_kd desc)

## 5. Nghiệp vụ (giữ nguyên từ Apps Script)

### 5.1 Đăng nhập
- Đăng nhập bằng username **hoặc** mã khoa, không phân biệt hoa thường.
- Tài khoản "Khoá" không đăng nhập được.
- Phiên 8 giờ, gia hạn khi đang dùng. Đăng xuất xoá cookie.
- Đổi mật khẩu: tối thiểu 6 ký tự (nâng từ 5).
- **Mới**: giới hạn 5 lần sai / 15 phút cho mỗi username + IP; bắt buộc đổi mật khẩu nếu đang dùng mật khẩu mặc định.
- Mỗi request đọc lại trạng thái user từ DB → khoá tài khoản có hiệu lực ngay.

### 5.2 Phân quyền
| Chức năng | admin | don_vi_su_dung |
|---|---|---|
| Tổng quan | Toàn viện, có cảnh báo kiểm định | Chỉ khoa mình, không có kiểm định |
| Thiết bị | Xem, thêm, sửa, xoá | Chỉ xem của khoa mình |
| Sửa chữa | Xem tất cả, cập nhật xử lý, xoá | Tạo phiếu cho thiết bị khoa mình, xem phiếu của khoa |
| Kiểm định | Toàn quyền | Không truy cập (**mới**: có thể cho xem chỉ đọc — tuỳ chọn) |
| Người dùng, Nhật ký | Toàn quyền | Không |

Mọi kiểm tra quyền làm ở **server** (Server Action / query), giao diện chỉ ẩn nút.

### 5.3 Thiết bị
- Bắt buộc: mã, tên, khoa, yêu cầu kiểm định, nguồn gốc. Mã không trùng.
- "Không cần kiểm định" → ngày KĐ = rỗng, kết quả = "Không áp dụng".
- "Cần kiểm định" và chưa có hồ sơ: có thể nhập KĐ ban đầu (ngày + kết quả Đạt/Không đạt bắt buộc đi cùng), tự tính ngày KĐ tiếp theo theo tần suất, tự tạo hồ sơ kiểm định lần 1.
- Đã có hồ sơ → thông tin KĐ chỉ đọc, đồng bộ từ hồ sơ mới nhất.
- Không xoá thiết bị đã có phiếu sửa chữa.

### 5.4 Sửa chữa
- Khoa chọn thiết bị khoa mình, nhập: tình trạng hỏng, ưu tiên (Thấp/Trung bình/Khẩn cấp), người yêu cầu, SĐT, ngày đề nghị, ghi chú. Khoa không sửa phiếu đã gửi.
- Tạo phiếu → thiết bị chuyển "Báo hỏng" (trong cùng transaction).
- Admin cập nhật vùng 2: khảo sát, phương án (Tự sửa/Sửa ngoài/Bảo hành), đơn vị sửa, ngày bắt đầu/hoàn thành, tiến độ (Mới tạo → Đang khảo sát → Đã có phương án → Đang sửa chữa → Hoàn thành → Đã đóng), kết quả cuối, bảo hành sau sửa, nội dung sửa.
- Tiến độ "Hoàn thành" + có kết quả cuối → cập nhật tình trạng thiết bị.

### 5.5 Kiểm định
- Chỉ cho thiết bị "Cần kiểm định". Bắt buộc ngày KĐ + kết quả.
- Lần KĐ tự tăng; ngày KĐ tiếp = ngày KĐ + tần suất (6/12/24 tháng) nếu bỏ trống.
- Thêm/sửa/xoá hồ sơ → đồng bộ lại thông tin KĐ trên thiết bị từ hồ sơ mới nhất.

### 5.6 Người dùng
- Thêm/sửa, mật khẩu mặc định khi tạo/đặt lại (sinh ngẫu nhiên hiển thị 1 lần — **thay cho 12345**), khoá/mở (không tự khoá mình).

### 5.7 Dashboard
- Thẻ: tổng, hoạt động tốt, hỏng/báo hỏng, phiếu đang xử lý, còn bảo hành, cần kiểm định (admin).
- Biểu đồ: thiết bị theo khoa; **mới**: theo tình trạng, phiếu theo tiến độ.
- Cảnh báo: bảo hành ≤ 60 ngày/đã hết; KĐ chưa có hồ sơ, quá hạn, ≤ 90 ngày, không đạt (admin).
- 8 phiếu sửa chữa gần nhất.

## 6. Giao diện

- Giữ token màu cũ (`--brand #168b82`, `--brand-navy #163f50`, ...) và dark mode.
- Desktop: sidebar cố định 245px, topbar, bảng có header dính.
- Điện thoại: menu ☰, bảng tự chuyển **dạng thẻ**, bộ lọc ẩn sau nút "Bộ lọc" (chỉ hiện ô tìm nhanh).
- Lọc/tìm trên **server** qua query string (`?q=&khoa=&tinh_trang=`), có **phân trang** 20/50/100 dòng → chịu được hàng nghìn thiết bị.
- Tìm kiếm **không dấu** (PostgreSQL `unaccent`).
- Form modal, nút có trạng thái "Đang lưu...", thông báo toast.
- Xác nhận trước khi xoá.

## 7. Bổ sung so với bản cũ (đề xuất)

| # | Tính năng | Ưu tiên |
|---|---|---|
| B1 | Mã hoá mật khẩu, cookie httpOnly, giới hạn đăng nhập sai | Bắt buộc (giai đoạn 1) |
| B2 | Bảng dạng thẻ trên điện thoại, bộ lọc thu gọn, loading, phân trang server | Bắt buộc |
| B3 | Trang Nhật ký có lọc, ghi dữ liệu trước/sau | Cao |
| B4 | Trang **chi tiết thiết bị**: lịch sử sửa chữa + kiểm định theo dòng thời gian | Cao |
| B5 | **Xuất Excel** danh sách thiết bị, phiếu sửa, hồ sơ KĐ | Cao |
| B6 | **In phiếu đề nghị sửa chữa** (trang in A4) | Cao |
| B7 | Danh mục khoa riêng, quản lý trong trang Người dùng | Trung bình |
| B8 | **Mã QR** trên mỗi thiết bị → quét mở trang chi tiết / tạo phiếu báo hỏng nhanh | Trung bình |
| B9 | **Tải lên giấy kiểm định** (PDF/ảnh) lưu trong volume Docker thay cho link | Trung bình |
| B10 | **Kế hoạch bảo dưỡng định kỳ** (lịch, nhắc việc) | Trung bình |
| B11 | Báo cáo: chi phí sửa chữa theo khoa/năm, thời gian xử lý trung bình | Trung bình |
| B12 | Sao lưu tự động PostgreSQL hằng ngày (container backup, giữ 14 bản) | Cao |
| B13 | Thông báo email/Zalo khi có phiếu Khẩn cấp hoặc KĐ sắp hết hạn | Thấp |
| B14 | Vai trò "Kỹ thuật viên" (chỉ xử lý phiếu sửa) | Thấp |

## 8. Docker

- `db`: `postgres:17-alpine`, cổng host **5433** (tránh trùng Postgres có sẵn), volume `pgdata`, healthcheck `pg_isready`.
- `app`: build từ Dockerfile (Node 22 alpine, `output: 'standalone'`), cổng **3000**, chạy migration khi khởi động, healthcheck `/api/health`.
- `adminer` (profile `tools`): xem DB qua web cổng 8081.
- `backup` (profile `backup`): pg_dump hằng ngày vào `./backups`.
- Chế độ phát triển: `docker compose up -d db` rồi `npm run dev` trên máy.

## 9. Lộ trình

| Giai đoạn | Nội dung | Kết quả |
|---|---|---|
| **GĐ 0** | Kế hoạch, CLAUDE.md, tiendo.md | Tài liệu |
| **GĐ 1** | Khởi tạo Next.js, Tailwind, Docker Compose, Drizzle schema, migration | `docker compose up` chạy được, DB có bảng |
| **GĐ 2** | Script nhập Excel + seed admin | Dữ liệu cũ vào DB, mật khẩu đã hash |
| **GĐ 3** | Đăng nhập, phiên, proxy, layout (sidebar, topbar, theme), đổi mật khẩu, nhật ký | Đăng nhập được |
| **GĐ 4** | Tổng quan + Thiết bị (bảng, lọc, phân trang, form, xoá, KĐ ban đầu) | |
| **GĐ 5** | Sửa chữa (khoa tạo, admin xử lý 2 vùng) | |
| **GĐ 6** | Kiểm định + đồng bộ thiết bị | |
| **GĐ 7** | Người dùng, Nhật ký | Đủ chức năng bản cũ |
| **GĐ 8** | Kiểm thử (đăng nhập 2 vai trò, quyền, mobile), build Docker production | Bản chạy được |
| **GĐ 9** | Bổ sung B4, B5, B6, B12 | |
| **GĐ 10** | Bổ sung B8, B9, B10, B11, B13, B14 (theo yêu cầu) | |

## 10. Kiểm thử

- Đăng nhập admin và tài khoản khoa; thử tài khoản bị khoá, sai mật khẩu nhiều lần.
- Khoa không xem/sửa được thiết bị khoa khác (gọi thẳng Server Action với id khoa khác).
- Luồng: tạo thiết bị cần KĐ có KĐ ban đầu → hồ sơ lần 1 → thêm hồ sơ lần 2 → thiết bị cập nhật; xoá hồ sơ → quay về lần 1.
- Luồng sửa chữa: khoa tạo → thiết bị Báo hỏng → admin hoàn thành → thiết bị về kết quả cuối.
- Xem trên điện thoại 375px và desktop, sáng và tối.

## 11. Rủi ro và lưu ý

- Dữ liệu ngày trong Excel có thể lẫn kiểu (ngày / chuỗi) → script nhập chuẩn hoá và báo dòng lỗi.
- Phiếu sửa cũ có `ma_tb` không khớp thiết bị → nhập vẫn giữ, ghi cảnh báo.
- Mật khẩu cũ được hash lại khi nhập; nên bắt đổi mật khẩu lần đầu.
- Không đẩy `.env` và file Excel dữ liệu thật lên GitHub.

## Việc còn lại sau khi deploy VPS (ghi 22/12/2026, chưa làm)
- [ ] Sao lưu PostgreSQL hằng ngày trên VPS (compose có profile `backup`; bản VPS chưa bật) và tải bản sao về máy khác.
- [ ] Tên miền + HTTPS: reverse proxy (Caddy) ở cổng 80/443, rồi đặt `COOKIE_SECURE=true`, `APP_URL=https://...`. Hiện chạy HTTP ở cổng 8088.
- [ ] Tạo tài khoản cho từng khoa trên VPS (hiện chỉ có `admin`; dữ liệu mock đã nạp).
- [ ] Gỡ khoá SSH dùng cho Claude khỏi máy chủ khi không cần Claude cập nhật hộ.
- [ ] Đặt cụm mật khẩu cho khoá SSH của người dùng và sao lưu khoá ở nơi an toàn.
- [ ] Dọn các cổng tường lửa thừa của aaPanel nếu gỡ hẳn aaPanel.
