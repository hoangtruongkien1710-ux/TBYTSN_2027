# CLAUDE.md — TBYT Sản Nhi (Next.js)

App quản lý trang thiết bị y tế bệnh viện Sản Nhi. Viết lại từ Google Sheets + Apps Script (bản cũ: `../appscript`, `../frontend`).
Đọc `tiendo.md` để biết đang ở đâu; `kehoach.md` chỉ đọc mục cần thiết.

## Stack
Next.js 16 App Router + TS · Tailwind v4 · Drizzle ORM (postgres-js) · PostgreSQL 17 · bcryptjs + jose (JWT cookie `tbyt_session`) · zod · exceljs · Docker Compose.

## Lệnh
- DB dev: `docker compose up -d db` (host port **5433**)
- Dev: `npm run dev` (port 3000)
- Migration: `npm run db:generate` → `npm run db:migrate`
- Nhập Excel: `npm run import:excel -- <đường-dẫn.xlsx>`
- Seed admin: `npm run db:seed` · Xoá sạch dữ liệu mẫu + tạo admin: `npm run db:reset -- --yes`
- Dữ liệu trong APP_SAN_NHI.xlsx là dữ liệu MẪU (mock), chỉ dùng để thử, demo
- Thêm mock thiết bị cần KĐ: `npm run mock:kiem-dinh` (xoá: `-- --rm`; mã MOCK.KD.*)
- Toàn bộ bằng Docker: `docker compose up -d --build`
- Kiểm tra: `npm run lint` · `npm run typecheck` · `docker compose build app`
- Tài khoản kiểm thử cục bộ: đặt TEST_PASSWORD trong .env → `npx tsx scripts/test-users.ts` (xoá: `--rm`)
- Next 16: KHÔNG bật cacheComponents (app render động). Docs Next nằm ở node_modules/next/dist/docs

## Cấu trúc
- `src/db/schema.ts` bảng: khoa, users, thiet_bi, de_nghi_sua, ho_so_kiem_dinh, lich_su_thiet_bi (điều chuyển khoa, ghi bằng lib/history.ts), nhat_ky
- `src/lib/` session.ts (JWT, getSession/requireUser/requireAdmin), constants.ts (danh sách lựa chọn), utils.ts
- `src/actions/*.ts` Server Actions; **luôn kiểm tra quyền ở đây**, ghi nhật ký qua `logAction()`
- `src/app/(app)/` trang sau đăng nhập; `src/app/login`
- `src/proxy.ts` chặn khi chưa có cookie (Next 16: proxy thay middleware)
- `src/components/` UI dùng chung

## Cài đặt tuỳ chỉnh (kiểu Odoo)
- `src/lib/settings.ts`: DANH_MUC (danh sách có thể thêm giá trị), getOptions/getAllOptions, listCustomFields, fmtCustom. Luôn dùng getAllOptions() thay vì hằng số khi kiểm tra tình trạng/nguồn gốc/bảo hành của thiết bị.
- Trường tuỳ chỉnh: `truong_tuy_chinh` (ma = cf_*), dữ liệu ở `thiet_bi.thong_tin_them`. Cột bảng dùng key = ma.
- `Badge` là async server component (đọc màu tuỳ chỉnh); không import vào client component (dùng `components/detail.tsx` cho DeviceSummary/DetailGrid).

- Trường tuỳ chỉnh có `doi_tuong` (thiet_bi|sua_chua|kiem_dinh): `listCustomFields(onlyActive, doiTuong)`, parse form bằng `parseCustomValues()`, giá trị lưu `<bảng>.thong_tin_them`. Form client đọc `useFormConfig()` (lựa chọn + trường của phiếu/kiểm định).
- Danh sách lựa chọn thêm được: DANH_MUC trong settings.ts (có nhóm), chặn xoá giá trị đang dùng ở USAGE (actions/settings.ts). Tần suất KĐ phải chứa số tháng.

## Bộ lọc cột (kiểu Excel)
- `src/lib/filters.ts`: đăng ký cột lọc từng màn (DEVICE_DEFS/REPAIR_DEFS/INSPECTION_DEFS + cột cf_*), `filterConds()` dùng trong queries, `distinctValues()` cho API `/api/filter-values`. Thêm cột lọc mới = thêm vào defs + `filter` ở page + `module` ở DataTable.
- URL lọc nhiều giá trị: dùng `toQuery()` (lib/qs.ts), không tự ghép từ string.

## Quy ước
- Tên cột DB giữ như Google Sheet (ma_tb, ten_tb, tinh_trang...), không dấu.
- Giá trị lựa chọn tiếng Việt có dấu, định nghĩa duy nhất trong `src/lib/constants.ts`.
- Vai trò: `admin`, `don_vi_su_dung`. Khoa chỉ thấy dữ liệu `khoa_id` của mình.
- Ngày lưu kiểu `date` (chuỗi YYYY-MM-DD), múi giờ Asia/Ho_Chi_Minh.
- Không trả password_hash ra client. Không commit `.env`, file xlsx thật.
- UI tiếng Việt. Màu dùng biến CSS trong `globals.css` (giữ màu bản cũ).
- Sau mỗi phần việc: cập nhật `tiendo.md`.
