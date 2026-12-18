export const ROLES = { ADMIN: 'admin', UNIT: 'don_vi_su_dung' } as const;
export const ROLE_LABEL: Record<string, string> = { admin: 'Quản trị viên', don_vi_su_dung: 'Đơn vị sử dụng' };

export const TINH_TRANG = ['Hoạt động bình thường', 'Báo hỏng', 'Hỏng một phần', 'Ngừng sử dụng'];
export const NGUON_GOC = ['Máy mới', 'Máy đã qua sử dụng', 'Chưa xác định'];
export const TINH_TRANG_BH = ['Còn bảo hành', 'Hết bảo hành', 'Không bảo hành'];
export const LOAI_KD = ['Cần kiểm định', 'Không cần kiểm định'];
export const TAN_SUAT = ['Tần suất 6 tháng', 'Tần suất 12 tháng', 'Tần suất 24 tháng'];
export const KET_QUA_KD = ['Đạt', 'Không đạt'];
export const KET_QUA_KD_BAN_DAU = ['Chưa kiểm định', 'Đạt', 'Không đạt'];
export const UU_TIEN = ['Thấp', 'Trung bình', 'Khẩn cấp'];
export const PHUONG_AN = ['Tự sửa', 'Sửa ngoài', 'Bảo hành'];
export const TIEN_DO = ['Mới tạo', 'Đang khảo sát', 'Đã có phương án', 'Đang sửa chữa', 'Hoàn thành', 'Đã đóng'];
export const TINH_TRANG_CUOI = ['Hoạt động bình thường', 'Hỏng một phần', 'Ngừng sử dụng'];
export const TRANG_THAI_USER = ['Hoạt động', 'Khoá'];

export const PAGE_SIZES = [20, 50, 100];
export const SESSION_HOURS = 8;
export const COOKIE_NAME = 'tbyt_session';
