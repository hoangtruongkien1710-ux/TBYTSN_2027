# TIẾN ĐỘ — TBYT Sản Nhi (Next.js)

Ký hiệu: ✅ xong · 🔄 đang làm · ⬜ chưa làm

| GĐ | Nội dung | Trạng thái | Ghi chú |
|---|---|---|---|
| 0 | kehoach.md, CLAUDE.md, tiendo.md | ✅ | 18/12/2026 |
| 1 | Khởi tạo Next.js 16, Docker Compose, schema, migration | ✅ | migration tự chạy khi container app khởi động |
| 2 | Nhập Excel + seed admin | ✅ | `scripts/import-excel.ts`, `scripts/seed.ts` |
| 3 | Đăng nhập, phiên, layout, đổi mật khẩu, nhật ký | ✅ | bcrypt, cookie httpOnly, khoá 15 phút sau 5 lần sai |
| 4 | Tổng quan + Thiết bị | ✅ | lọc/tìm không dấu trên server, phân trang |
| 5 | Sửa chữa | ✅ | số phiếu SC-YYYY-NNNN, 2 vùng khoa/phòng vật tư |
| 6 | Kiểm định | ✅ | đồng bộ về thiết bị theo hồ sơ mới nhất |
| 7 | Người dùng, Nhật ký | ✅ | danh mục khoa, mật khẩu ngẫu nhiên, nhật ký có dữ liệu trước/sau |
| 8 | Kiểm thử, build Docker production | ✅ | xem mục Kiểm thử bên dưới |
| 9 | Bổ sung: chi tiết thiết bị (dòng thời gian), xuất Excel, in phiếu, backup | ✅ | backup: `docker compose --profile backup up -d` |
| 10 | Bổ sung: QR ✅ (nhãn 3 cỡ, in theo bộ lọc, trang /quet quét camera/ảnh), báo cáo ✅, Cài đặt cho sửa chữa + kiểm định ✅, tải giấy KĐ ⬜, bảo dưỡng định kỳ ⬜, thông báo ⬜, vai trò KTV ⬜ | 🔄 | làm dần theo yêu cầu |

## Kiểm thử đã làm (18/12/2026)
- `tsc --noEmit` và `eslint` sạch; `docker compose build` thành công; container app healthy.
- Đăng nhập admin và tài khoản khoa (gõ chữ hoa vẫn vào được).
- Tìm "bom tiem" (không dấu) ra 5 bơm tiêm điện.
- Tạo phiếu báo hỏng → thiết bị chuyển "Báo hỏng"; admin cập nhật Hoàn thành + kết quả cuối → thiết bị về "Hoạt động bình thường".
- Tài khoản khoa: chỉ thấy 5 thiết bị của khoa, /kiem-dinh chuyển về Tổng quan, mở thiết bị khoa khác → 404, xuất Excel kiểm định → 403.
- Xuất Excel thiết bị: file .xlsx hợp lệ.
- Giao diện điện thoại 375px: bảng hiện dạng thẻ, bộ lọc thu gọn.
- Sau kiểm thử đã nhập lại dữ liệu sạch từ Excel (`--reset`), xoá tài khoản kiểm thử.

## Việc còn lại / ghi chú
- Dữ liệu hiện tại trong DB là dữ liệu MẪU nhập từ Excel. Trước khi dùng thật: `npm run db:reset -- --yes`.
- Chưa kiểm thử tay: form thêm/sửa thiết bị có KĐ ban đầu, thêm/sửa/xoá hồ sơ KĐ qua giao diện, quản lý người dùng, in phiếu (logic đã có, cần bấm thử).
- Mật khẩu cũ từ Google Sheet đã được mã hoá; mọi tài khoản sẽ được nhắc đổi mật khẩu.
- Khi chạy trên VPS sau HTTPS: đặt `COOKIE_SECURE=true`, đổi `POSTGRES_PASSWORD`, `AUTH_SECRET`.

## Nhật ký làm việc
- 18/12/2026: Kiểm định có ô tích chọn nhiều dòng; thanh chọn có "Dán thông tin KĐ (n)" (thêm một lần KĐ mới cho thiết bị của từng dòng, pasteInspectionsAction) và "Xoá đã chọn" (deleteInspectionsAction). Hai thao tác đều đồng bộ lại trạng thái kiểm định của thiết bị và ghi nhật ký.
- 18/12/2026: Cài đặt mở rộng 3 thẻ (Thiết bị / Phiếu sửa chữa / Hồ sơ kiểm định): trường tuỳ chỉnh (cột thong_tin_them trên de_nghi_sua, ho_so_kiem_dinh; truong_tuy_chinh có doi_tuong + giai_doan [phiếu: khoa nhập khi báo hỏng | phòng vật tư nhập khi xử lý]) và danh sách lựa chọn (mức độ ưu tiên, phương án sửa, tần suất KĐ). Form client lấy cấu hình qua FormConfigProvider ở layout (components/form-config.tsx). Migration 0003. QR: /thiet-bi/nhan chọn cỡ nhãn (s/m/l), in theo id hoặc theo bộ lọc; /quet quét bằng camera (jsqr) hoặc chụp ảnh, nhập mã tay.
- 18/12/2026: Copy/dán thông tin kiểm định: menu Thao tác của hồ sơ KĐ có "Copy thông tin KĐ" và "Dán thông tin KĐ" (mở form thêm lần KĐ mới cho máy của dòng đó, điền sẵn tần suất, ngày, kết quả, ngày KĐ tiếp, đơn vị, link giấy, ghi chú). Thanh trên có "Dán hồ sơ đã copy" để dán cho máy chưa có hồ sơ. Bộ nhớ copy lưu localStorage (tbyt_kd_clip), dán được nhiều lần.
- 18/12/2026: Sửa hàng loạt thiết bị: tích nhiều dòng → nút "Sửa hàng loạt" → chọn 1 trường + 1 giá trị → xác nhận áp cho tất cả (action bulkUpdateDevicesAction, components/forms/bulk-edit.tsx; gồm cả trường tuỳ chỉnh). Ẩn Xuất Excel + số kết quả trên điện thoại (.hide-mobile).
- 18/12/2026: Mã QR thiết bị: trang /thiet-bi/nhan?ids=1,2,3 in nhãn 70×40mm (QR trỏ tới /thiet-bi/<id>, quét xong tự chuyển về trang sau đăng nhập). Nút ở menu dòng, trang chi tiết, và "In nhãn QR" khi tích chọn nhiều dòng. Địa chỉ trong QR lấy theo APP_URL (nếu đặt) hoặc địa chỉ đang truy cập.
- 18/12/2026: Bộ lọc cột kiểu Excel: hộp tích chọn nhiều giá trị + ô tìm lọc dần (không dấu), có "(Chọn tất cả)", "(Trống)", số lượng mỗi giá trị, lọc theo các cột khác đang bật. Lọc nhiều giá trị qua URL lặp (?ten_tb=a&ten_tb=b). Code: lib/filters.ts, api/filter-values, components/grid.tsx (ExcelList). Cột ngày vẫn lọc theo khoảng ngày.
- 18/12/2026: Thêm mục **Báo cáo** (/bao-cao, mọi tài khoản; khoa chỉ thấy khoa mình): thẻ chỉ số, vòng tròn tình trạng + kiểm định, cột phiếu sửa/chi phí/kiểm định theo tháng, thanh chồng theo khoa, top thiết bị hỏng nhiều, chi phí theo khoa, lọc năm/khoa, nút In báo cáo. Biểu đồ SVG thuần (components/charts.tsx), số liệu lib/report.ts. Màu đã chạy validator dataviz. Làm đậm tiêu đề cột và menu.
- 18/12/2026: Sửa huy hiệu méo (bị kéo cao thành khối tròn) ở khung "Phiếu sửa chữa gần nhất" trên Tổng quan: dùng `.list-badges` (flex, không stretch), thêm hiệu ứng hover cho dòng.
- 18/12/2026: Mục **Cài đặt** (/cai-dat, admin): (1) trường thông tin tuỳ chỉnh cho thiết bị (text/textarea/number/date/select/checkbox; bắt buộc, hiện sẵn ở bảng, ẩn, xoá, đổi thứ tự) lưu ở `thiet_bi.thong_tin_them` (jsonb) + bảng `truong_tuy_chinh`; (2) thêm giá trị + màu cho danh sách Tình trạng / Nguồn gốc / Tình trạng bảo hành (bảng `gia_tri_danh_muc`). Trường mới tự có ở form, bảng, bộ lọc cột, nút "Cột", chi tiết, Excel. Migration 0002. Đã thử: thêm giá trị "Đang bảo trì", trường "Công suất (W)" (số), "Vị trí đặt máy" (danh sách).
- 18/12/2026: Thêm `npm run mock:kiem-dinh` — 72 thiết bị cần kiểm định (mã MOCK.KD.001-072) + 140 hồ sơ KĐ (quá hạn / sắp hạn / còn hạn / chưa KĐ / không đạt / nhiều lần). Xoá: `npm run mock:kiem-dinh -- --rm`.
- 18/12/2026: Trang Người dùng hiện cột "Mật khẩu" (cột `users.mat_khau_cap`, migration 0001). Lưu mật khẩu do admin cấp (tạo/đặt lại/nhập Excel/seed); khi người dùng tự đổi thì xoá, hiện "Đã tự đổi". Lưu ý: mật khẩu cấp được lưu dạng chữ thường trong DB, chỉ admin xem được.
- 18/12/2026: Đổi bảng sang kiểu Excel: lọc theo biểu tượng phễu ở tiêu đề cột (chữ/chọn/khoảng ngày), nút thao tác + ô chọn đầu dòng (xoá nhiều thiết bị), nút "Cột" chọn cột hiển thị (lưu localStorage), bảng dàn ngang cuộn ngang cả trên điện thoại. Code: components/grid.tsx, popover.tsx, table.tsx.
- 18/12/2026: Lập kế hoạch, dựng toàn bộ GĐ 0–9. Môi trường: Node 22.22, Docker 29.9, Compose v5.7, Next 16.5.3.

## Đợt kiểm thử tổng thể (2026-12-18)
- Thử các trường hợp thường gặp: đăng nhập sai/khoá sau 5 lần, chưa đăng nhập, phân quyền khoa (không vào được Kiểm định/Cài đặt/Người dùng/Nhật ký, chỉ thấy dữ liệu khoa mình), thêm/sửa/xoá/sửa hàng loạt thiết bị, trùng mã, nhập sai năm/nguyên giá/chi phí, phiếu sửa chữa từ báo hỏng đến hoàn thành, link kiểm định `javascript:`, XSS trong mô tả, xuất Excel, tìm kiếm có ký tự đặc biệt.
- Đã sửa: lỗi 500 với id không phải số, ngày sai, ký tự NUL, `%`/`_` khi tìm, năm/khoa báo cáo quá lớn; form đăng nhập vỡ bố cục và mất tên đăng nhập khi sai mật khẩu; chặn chuyển hướng `//x`, `/\x` sau đăng nhập.
- Đã dọn tài khoản và dữ liệu thử. Đẩy mã nguồn lên GitHub (nhánh main).

## Lịch sử thiết bị (điều chuyển khoa)
- Bảng `lich_su_thiet_bi` (migration 0004, đã nạp dòng "Tiếp nhận" cho thiết bị hiện có). `lib/history.ts` → `recordKhoaHistory()`.
- Ghi tự động khi: thêm thiết bị (Tiếp nhận), đổi khoa ở form sửa (có ô Ngày + Lý do điều chuyển), sửa hàng loạt trường Khoa.
- Trang chi tiết thiết bị có panel "Lịch sử thiết bị" (khoa cũ → khoa mới, ngày, lý do, người ghi) tách khỏi dòng thời gian sửa chữa/kiểm định.

- Hướng dẫn sử dụng (PDF, có ảnh minh hoạ): `docs/HUONG_DAN_SU_DUNG.pdf`.

## Triển khai VPS (22/12/2026)
- VPS (AlmaLinux 8, 770MB RAM): chạy bằng Docker, app cổng 8088, ảnh build trên máy dev rồi gửi sang (xem `deploy/README.md`). Đã nạp dữ liệu mock (không có người dùng khoa).
- Bảo mật: đăng nhập SSH bằng khoá, tắt mật khẩu, fail2ban. Việc còn lại ở cuối `kehoach.md`.
