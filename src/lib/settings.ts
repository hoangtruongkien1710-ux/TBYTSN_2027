import 'server-only';
import { asc } from 'drizzle-orm';
import { cache } from 'react';
import { db } from '@/db/client';
import { giaTriDanhMuc, truongTuyChinh } from '@/db/schema';
import { NGUON_GOC, PHUONG_AN, TAN_SUAT, TINH_TRANG, TINH_TRANG_BH, UU_TIEN } from './constants';

export type Tone = 'ok' | 'warn' | 'danger' | 'muted';
export const TONES: { value: Tone; label: string }[] = [
  { value: 'ok', label: 'Xanh (bình thường)' },
  { value: 'warn', label: 'Vàng (cần chú ý)' },
  { value: 'danger', label: 'Đỏ (nghiêm trọng)' },
  { value: 'muted', label: 'Xám (trung tính)' },
];

/** Các danh sách lựa chọn có thể thêm giá trị. Giá trị gốc (base) do code dùng nên không xoá được. */
export const DANH_MUC = {
  tinh_trang: { label: 'Tình trạng thiết bị', base: TINH_TRANG, nhom: 'thiet_bi' },
  nguon_goc_tb: { label: 'Nguồn gốc thiết bị', base: NGUON_GOC, nhom: 'thiet_bi' },
  tinh_trang_bh: { label: 'Tình trạng bảo hành', base: TINH_TRANG_BH, nhom: 'thiet_bi' },
  muc_do_uu_tien: { label: 'Mức độ ưu tiên', base: UU_TIEN, nhom: 'sua_chua' },
  phuong_an: { label: 'Phương án sửa chữa', base: PHUONG_AN, nhom: 'sua_chua' },
  tan_suat: { label: 'Tần suất kiểm định', base: TAN_SUAT, nhom: 'kiem_dinh' },
} as const;

/** Đối tượng có thể cài đặt (trường tuỳ chỉnh, danh sách lựa chọn) */
export const DOI_TUONG = {
  thiet_bi: 'Thiết bị',
  sua_chua: 'Phiếu sửa chữa',
  kiem_dinh: 'Hồ sơ kiểm định',
} as const;
export type DoiTuong = keyof typeof DOI_TUONG;
export const isDoiTuong = (k: string): k is DoiTuong => k in DOI_TUONG;
export type DanhMucKey = keyof typeof DANH_MUC;
export const isDanhMuc = (k: string): k is DanhMucKey => k in DANH_MUC;

export const KIEU_TRUONG = [
  { value: 'text', label: 'Văn bản ngắn' },
  { value: 'textarea', label: 'Văn bản dài' },
  { value: 'number', label: 'Số' },
  { value: 'date', label: 'Ngày' },
  { value: 'select', label: 'Danh sách lựa chọn' },
  { value: 'checkbox', label: 'Có / Không' },
] as const;

export const listExtraValues = cache(async () =>
  db.select().from(giaTriDanhMuc).orderBy(asc(giaTriDanhMuc.thu_tu), asc(giaTriDanhMuc.id)),
);

/** Danh sách lựa chọn đầy đủ: giá trị gốc + giá trị admin thêm */
export const getOptions = cache(async (key: DanhMucKey): Promise<string[]> => {
  const extra = (await listExtraValues()).filter((e) => e.danh_muc === key).map((e) => e.gia_tri);
  return [...DANH_MUC[key].base, ...extra.filter((v) => !(DANH_MUC[key].base as readonly string[]).includes(v))];
});

export const getAllOptions = cache(async () => ({
  tinh_trang: await getOptions('tinh_trang'),
  nguon_goc_tb: await getOptions('nguon_goc_tb'),
  tinh_trang_bh: await getOptions('tinh_trang_bh'),
  muc_do_uu_tien: await getOptions('muc_do_uu_tien'),
  phuong_an: await getOptions('phuong_an'),
  tan_suat: await getOptions('tan_suat'),
}));
export type AllOptions = Awaited<ReturnType<typeof getAllOptions>>;

/** Màu huy hiệu của giá trị do admin thêm */
export const getToneMap = cache(async () => {
  const m = new Map<string, Tone>();
  for (const e of await listExtraValues()) if (e.mau) m.set(e.gia_tri, e.mau as Tone);
  return m;
});

const allFields = cache(async () => db.select().from(truongTuyChinh).orderBy(asc(truongTuyChinh.thu_tu), asc(truongTuyChinh.id)));

/** Trường tuỳ chỉnh của một đối tượng (mặc định: thiết bị) */
export async function listCustomFields(onlyActive = true, doiTuong: DoiTuong = 'thiet_bi') {
  return (await allFields()).filter((f) => f.doi_tuong === doiTuong && (!onlyActive || f.hoat_dong));
}

export type CustomField = Awaited<ReturnType<typeof listCustomFields>>[number];

/** Định dạng giá trị trường tuỳ chỉnh để hiển thị */
export function fmtCustom(f: Pick<CustomField, 'kieu'>, v: unknown): string {
  if (v === null || v === undefined || v === '') return '';
  if (f.kieu === 'checkbox') return v === true || v === 'true' ? 'Có' : 'Không';
  if (f.kieu === 'date') {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v));
    return m ? `${m[3]}/${m[2]}/${m[1]}` : String(v);
  }
  if (f.kieu === 'number') return Number(v).toLocaleString('vi-VN');
  return String(v);
}

export type CustomValue = string | number | boolean | null;

/** Đọc và kiểm tra giá trị các trường tuỳ chỉnh từ form. Trả về lỗi (chuỗi) nếu không hợp lệ. */
export function parseCustomValues(form: FormData, fields: CustomField[]): Record<string, CustomValue> | string {
  const out: Record<string, CustomValue> = {};
  for (const f of fields) {
    const raw = form.get(f.ma);
    const s = raw === null ? '' : String(raw).trim();
    let v: CustomValue = null;
    if (f.kieu === 'checkbox') v = raw !== null;
    else if (s) {
      if (f.kieu === 'number') {
        const n = Number(s.replace(',', '.'));
        if (!Number.isFinite(n)) return `"${f.nhan}" phải là số.`;
        v = n;
      } else if (f.kieu === 'date') {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return `"${f.nhan}" không phải ngày hợp lệ.`;
        v = s;
      } else if (f.kieu === 'select') {
        if (!f.lua_chon.includes(s)) return `Giá trị "${s}" không có trong danh sách của "${f.nhan}".`;
        v = s;
      } else v = s;
    }
    if (f.bat_buoc && f.kieu !== 'checkbox' && v === null) return `Vui lòng nhập "${f.nhan}".`;
    out[f.ma] = v;
  }
  return out;
}

/** Cấu hình form dùng ở client (lựa chọn + trường tuỳ chỉnh của phiếu sửa chữa, hồ sơ kiểm định) */
export async function getFormConfig() {
  const [options, sua_chua, kiem_dinh] = await Promise.all([getAllOptions(), listCustomFields(true, 'sua_chua'), listCustomFields(true, 'kiem_dinh')]);
  return { options, fields: { sua_chua, kiem_dinh } };
}
export type FormConfig = Awaited<ReturnType<typeof getFormConfig>>;
