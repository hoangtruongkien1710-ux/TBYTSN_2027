import {
  boolean, date, index, integer, jsonb, numeric, pgTable, serial, text, timestamp, uniqueIndex,
} from 'drizzle-orm/pg-core';

const timestamps = {
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updated_at: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
};

export const khoa = pgTable('khoa', {
  id: serial('id').primaryKey(),
  ma_khoa: text('ma_khoa').notNull().unique(),
  ten_khoa: text('ten_khoa').notNull().unique(),
  trang_thai: text('trang_thai').notNull().default('Hoạt động'),
  ...timestamps,
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  username: text('username').notNull(),
  password_hash: text('password_hash').notNull(),
  ho_ten: text('ho_ten'),
  khoa_id: integer('khoa_id').references(() => khoa.id),
  ten_khoa: text('ten_khoa').notNull(),
  vai_tro: text('vai_tro').notNull().default('don_vi_su_dung'),
  trang_thai: text('trang_thai').notNull().default('Hoạt động'),
  phai_doi_mk: boolean('phai_doi_mk').notNull().default(false),
  // Mật khẩu do admin cấp, hiện cho admin xem tới khi người dùng tự đổi (khi đó xoá đi)
  mat_khau_cap: text('mat_khau_cap'),
  last_login: timestamp('last_login', { withTimezone: true }),
  ...timestamps,
}, (t) => [uniqueIndex('users_username_uq').on(t.username)]);

export const thietBi = pgTable('thiet_bi', {
  id: serial('id').primaryKey(),
  ma_tb: text('ma_tb').notNull().unique(),
  ten_tb: text('ten_tb').notNull(),
  khoa_id: integer('khoa_id').notNull().references(() => khoa.id),
  nhom: text('nhom'),
  model: text('model'),
  serial: text('serial'),
  hang_sx: text('hang_sx'),
  nuoc_sx: text('nuoc_sx'),
  nam_sx: integer('nam_sx'),
  ngay_su_dung: date('ngay_su_dung'),
  tinh_trang: text('tinh_trang').notNull().default('Hoạt động bình thường'),
  tinh_trang_bh: text('tinh_trang_bh'),
  ngay_bh: date('ngay_bh'),
  ngay_het_bh: date('ngay_het_bh'),
  don_vi_bh: text('don_vi_bh'),
  loai_kd: text('loai_kd').notNull().default('Không cần kiểm định'),
  ngay_kd_cuoi: date('ngay_kd_cuoi'),
  ket_qua_kd: text('ket_qua_kd'),
  ngay_kd_tiep: date('ngay_kd_tiep'),
  nguon_goc_tb: text('nguon_goc_tb').notNull().default('Chưa xác định'),
  gia_tri: numeric('gia_tri', { precision: 15, scale: 0 }),
  nguon_von: text('nguon_von'),
  ghi_chu: text('ghi_chu'),
  // Giá trị các trường tuỳ chỉnh do admin tạo ở mục Cài đặt: { [truong_tuy_chinh.ma]: giá trị }
  thong_tin_them: jsonb('thong_tin_them').$type<Record<string, string | number | boolean | null>>().notNull().default({}),
  ...timestamps,
}, (t) => [
  index('thiet_bi_khoa_idx').on(t.khoa_id),
  index('thiet_bi_tinh_trang_idx').on(t.tinh_trang),
  index('thiet_bi_kd_tiep_idx').on(t.ngay_kd_tiep),
  index('thiet_bi_het_bh_idx').on(t.ngay_het_bh),
]);

export const deNghiSua = pgTable('de_nghi_sua', {
  id: serial('id').primaryKey(),
  so_phieu: text('so_phieu').unique(),
  thiet_bi_id: integer('thiet_bi_id').notNull().references(() => thietBi.id),
  khoa_id: integer('khoa_id').notNull().references(() => khoa.id),
  tinh_trang_hong: text('tinh_trang_hong'),
  muc_do_uu_tien: text('muc_do_uu_tien'),
  nguoi_yeu_cau: text('nguoi_yeu_cau'),
  sdt_nguoi_yeu_cau: text('sdt_nguoi_yeu_cau'),
  ngay_de_nghi: date('ngay_de_nghi').notNull(),
  tinh_trang_khao_sat: text('tinh_trang_khao_sat'),
  phuong_an: text('phuong_an'),
  don_vi_sua_chua: text('don_vi_sua_chua'),
  ngay_bat_dau_sua: date('ngay_bat_dau_sua'),
  ngay_hoan_thanh: date('ngay_hoan_thanh'),
  tien_do: text('tien_do').notNull().default('Mới tạo'),
  tinh_trang_cuoi: text('tinh_trang_cuoi'),
  bao_hanh_sau_sua: text('bao_hanh_sau_sua'),
  ngay_bh_sau_sua: date('ngay_bh_sau_sua'),
  ngay_het_bh_sau_sua: date('ngay_het_bh_sau_sua'),
  noi_dung_sua: text('noi_dung_sua'),
  chi_phi: numeric('chi_phi', { precision: 15, scale: 0 }),
  ghi_chu: text('ghi_chu'),
  thong_tin_them: jsonb('thong_tin_them').$type<Record<string, string | number | boolean | null>>().notNull().default({}),
  nguoi_tao_id: integer('nguoi_tao_id').references(() => users.id),
  nguoi_cap_nhat_id: integer('nguoi_cap_nhat_id').references(() => users.id),
  ...timestamps,
}, (t) => [
  index('dns_thiet_bi_idx').on(t.thiet_bi_id),
  index('dns_khoa_idx').on(t.khoa_id),
  index('dns_tien_do_idx').on(t.tien_do),
]);

export const hoSoKiemDinh = pgTable('ho_so_kiem_dinh', {
  id: serial('id').primaryKey(),
  thiet_bi_id: integer('thiet_bi_id').notNull().references(() => thietBi.id, { onDelete: 'cascade' }),
  tan_suat: text('tan_suat'),
  lan_kd: integer('lan_kd'),
  ngay_kd: date('ngay_kd').notNull(),
  ket_qua: text('ket_qua').notNull(),
  link_giay_kd: text('link_giay_kd'),
  nam_kd: integer('nam_kd'),
  ngay_kd_tiep: date('ngay_kd_tiep'),
  don_vi_kd: text('don_vi_kd'),
  ghi_chu: text('ghi_chu'),
  thong_tin_them: jsonb('thong_tin_them').$type<Record<string, string | number | boolean | null>>().notNull().default({}),
  nguoi_cap_nhat_id: integer('nguoi_cap_nhat_id').references(() => users.id),
  ...timestamps,
}, (t) => [index('hskd_thiet_bi_idx').on(t.thiet_bi_id, t.ngay_kd)]);

export const nhatKy = pgTable('nhat_ky', {
  id: serial('id').primaryKey(),
  thoi_gian: timestamp('thoi_gian', { withTimezone: true }).defaultNow().notNull(),
  user_id: integer('user_id'),
  username: text('username'),
  vai_tro: text('vai_tro'),
  hanh_dong: text('hanh_dong').notNull(),
  doi_tuong: text('doi_tuong'),
  doi_tuong_id: text('doi_tuong_id'),
  noi_dung: text('noi_dung'),
  du_lieu_cu: jsonb('du_lieu_cu'),
  du_lieu_moi: jsonb('du_lieu_moi'),
}, (t) => [index('nhat_ky_thoi_gian_idx').on(t.thoi_gian)]);

export const dangNhapSai = pgTable('dang_nhap_sai', {
  id: serial('id').primaryKey(),
  khoa_dang_nhap: text('khoa_dang_nhap').notNull(),
  thoi_gian: timestamp('thoi_gian', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index('dns_sai_idx').on(t.khoa_dang_nhap, t.thoi_gian)]);

export type ThietBi = typeof thietBi.$inferSelect;
export type DeNghiSua = typeof deNghiSua.$inferSelect;
export type HoSoKiemDinh = typeof hoSoKiemDinh.$inferSelect;
export type User = typeof users.$inferSelect;
export type Khoa = typeof khoa.$inferSelect;

/** Giá trị lựa chọn do admin thêm vào các danh sách có sẵn (tình trạng, nguồn gốc, bảo hành...) */
export const giaTriDanhMuc = pgTable('gia_tri_danh_muc', {
  id: serial('id').primaryKey(),
  danh_muc: text('danh_muc').notNull(),
  gia_tri: text('gia_tri').notNull(),
  mau: text('mau'), // ok | warn | danger | muted
  thu_tu: integer('thu_tu').notNull().default(0),
  ...timestamps,
}, (t) => [uniqueIndex('gtdm_uq').on(t.danh_muc, t.gia_tri)]);

/** Trường thông tin tuỳ chỉnh (kiểu Odoo) cho thiết bị, phiếu sửa chữa, hồ sơ kiểm định */
export const truongTuyChinh = pgTable('truong_tuy_chinh', {
  id: serial('id').primaryKey(),
  ma: text('ma').notNull().unique(), // khoá lưu trong <bảng>.thong_tin_them, bắt đầu bằng cf_
  doi_tuong: text('doi_tuong').notNull().default('thiet_bi'), // thiet_bi | sua_chua | kiem_dinh
  giai_doan: text('giai_doan'), // phiếu sửa chữa: bao_hong (khoa nhập) | xu_ly (phòng vật tư nhập)
  nhan: text('nhan').notNull(),
  kieu: text('kieu').notNull(), // text | textarea | number | date | select | checkbox
  lua_chon: jsonb('lua_chon').$type<string[]>().notNull().default([]),
  bat_buoc: boolean('bat_buoc').notNull().default(false),
  hien_mac_dinh: boolean('hien_mac_dinh').notNull().default(true),
  hoat_dong: boolean('hoat_dong').notNull().default(true),
  thu_tu: integer('thu_tu').notNull().default(0),
  ...timestamps,
});

export type TruongTuyChinh = typeof truongTuyChinh.$inferSelect;
export type GiaTriDanhMuc = typeof giaTriDanhMuc.$inferSelect;

/** Lịch sử thiết bị: tiếp nhận ban đầu và các lần điều chuyển giữa các khoa */
export const lichSuThietBi = pgTable('lich_su_thiet_bi', {
  id: serial('id').primaryKey(),
  thiet_bi_id: integer('thiet_bi_id').notNull().references(() => thietBi.id, { onDelete: 'cascade' }),
  loai: text('loai').notNull(), // 'Tiếp nhận' | 'Điều chuyển'
  ngay: date('ngay', { mode: 'string' }).notNull(),
  tu_khoa_id: integer('tu_khoa_id').references(() => khoa.id),
  den_khoa_id: integer('den_khoa_id').notNull().references(() => khoa.id),
  ly_do: text('ly_do'),
  nguoi_id: integer('nguoi_id'),
  nguoi: text('nguoi'),
  created_at: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index('lich_su_tb_idx').on(t.thiet_bi_id, t.ngay)]);
