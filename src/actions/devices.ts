'use server';

import { and, count, eq, ne } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db/client';
import { deNghiSua, hoSoKiemDinh, khoa, thietBi } from '@/db/schema';
import { logAction } from '@/lib/audit';
import { KET_QUA_KD, LOAI_KD } from '@/lib/constants';
import { dateStr, int, money, oneOf, str } from '@/lib/form';
import { recordKhoaHistory } from '@/lib/history';
import { syncDeviceInspection } from '@/lib/inspection';
import { requireAdmin } from '@/lib/session';
import { getAllOptions, listCustomFields, parseCustomValues } from '@/lib/settings';
import type { ActionResult } from '@/lib/types';
import { addMonths, monthsFromTanSuat } from '@/lib/utils';

export async function saveDeviceAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const me = await requireAdmin();
    const id = int(form, 'id');
    const ma_tb = str(form, 'ma_tb');
    const ten_tb = str(form, 'ten_tb');
    const khoa_id = int(form, 'khoa_id');
    const loai_kd = oneOf(form, 'loai_kd', LOAI_KD);
    const opts = await getAllOptions();
    const nguon_goc_tb = oneOf(form, 'nguon_goc_tb', opts.nguon_goc_tb);
    if (!ma_tb || !ten_tb || !khoa_id) return { ok: false, error: 'Mã, tên thiết bị và khoa là bắt buộc.' };
    const nam_sx = int(form, 'nam_sx');
    if (nam_sx !== null && (nam_sx < 1900 || nam_sx > 2100)) return { ok: false, error: 'Năm sản xuất không hợp lệ (từ 1900 đến 2100).' };
    if (str(form, 'gia_tri') && money(form, 'gia_tri') === null) return { ok: false, error: 'Nguyên giá không hợp lệ hoặc quá lớn.' };
    if (!loai_kd) return { ok: false, error: 'Vui lòng chọn thiết bị có cần kiểm định hay không.' };
    if (!nguon_goc_tb) return { ok: false, error: 'Vui lòng chọn nguồn gốc thiết bị.' };

    const [k] = await db.select().from(khoa).where(eq(khoa.id, khoa_id));
    if (!k) return { ok: false, error: 'Khoa không tồn tại.' };

    const dup = await db
      .select({ id: thietBi.id })
      .from(thietBi)
      .where(id ? and(eq(thietBi.ma_tb, ma_tb), ne(thietBi.id, id)) : eq(thietBi.ma_tb, ma_tb));
    if (dup.length) return { ok: false, error: 'Mã thiết bị đã tồn tại.' };

    const data = {
      ma_tb, ten_tb, khoa_id, loai_kd, nguon_goc_tb,
      nhom: str(form, 'nhom'),
      model: str(form, 'model'),
      serial: str(form, 'serial'),
      hang_sx: str(form, 'hang_sx'),
      nuoc_sx: str(form, 'nuoc_sx'),
      nam_sx,
      ngay_su_dung: dateStr(form, 'ngay_su_dung'),
      tinh_trang: oneOf(form, 'tinh_trang', opts.tinh_trang) ?? 'Hoạt động bình thường',
      tinh_trang_bh: oneOf(form, 'tinh_trang_bh', opts.tinh_trang_bh),
      ngay_bh: dateStr(form, 'ngay_bh'),
      ngay_het_bh: dateStr(form, 'ngay_het_bh'),
      don_vi_bh: str(form, 'don_vi_bh'),
      gia_tri: money(form, 'gia_tri'),
      nguon_von: str(form, 'nguon_von'),
      ghi_chu: str(form, 'ghi_chu'),
      updated_at: new Date(),
    };

    // Trường tuỳ chỉnh (cf_*)
    const custom = parseCustomValues(form, await listCustomFields());
    if (typeof custom === 'string') return { ok: false, error: custom };

    // Kiểm định ban đầu (chỉ khi chưa có hồ sơ)
    const init = {
      tan_suat: oneOf(form, 'tan_suat_kd_ban_dau', opts.tan_suat) ?? 'Tần suất 12 tháng',
      ngay_kd: dateStr(form, 'ngay_kd_cuoi'),
      ket_qua: oneOf(form, 'ket_qua_kd', KET_QUA_KD),
      ngay_kd_tiep: dateStr(form, 'ngay_kd_tiep'),
      don_vi_kd: str(form, 'don_vi_kd_ban_dau'),
    };
    const hasInit = Boolean(init.ngay_kd || init.ket_qua || init.ngay_kd_tiep || init.don_vi_kd);

    const saved = await db.transaction(async (tx) => {
      const before = id ? (await tx.select().from(thietBi).where(eq(thietBi.id, id)))[0] : undefined;
      if (id && !before) throw new Error('Không tìm thấy thiết bị.');
      const [{ n: historyCount }] = id
        ? await tx.select({ n: count() }).from(hoSoKiemDinh).where(eq(hoSoKiemDinh.thiet_bi_id, id))
        : [{ n: 0 }];

      const merged = { ...(before?.thong_tin_them ?? {}), ...custom };
      let row = id
        ? (await tx.update(thietBi).set({ ...data, thong_tin_them: merged }).where(eq(thietBi.id, id)).returning())[0]
        : (await tx.insert(thietBi).values({ ...data, thong_tin_them: merged }).returning())[0];

      if (loai_kd === 'Cần kiểm định' && historyCount === 0 && hasInit) {
        if (!init.ngay_kd || !init.ket_qua) {
          throw new Error('Khi nhập kiểm định ban đầu, cần có đủ ngày kiểm định và kết quả Đạt hoặc Không đạt.');
        }
        await tx.insert(hoSoKiemDinh).values({
          thiet_bi_id: row.id,
          tan_suat: init.tan_suat,
          lan_kd: 1,
          ngay_kd: init.ngay_kd,
          ket_qua: init.ket_qua,
          ngay_kd_tiep: init.ngay_kd_tiep ?? addMonths(init.ngay_kd, monthsFromTanSuat(init.tan_suat)),
          don_vi_kd: init.don_vi_kd,
          nam_kd: Number(init.ngay_kd.slice(0, 4)),
          ghi_chu: 'Hồ sơ kiểm định ban đầu được tạo khi thêm thiết bị',
          nguoi_cap_nhat_id: me.id,
        });
      }
      row = (await syncDeviceInspection(tx, row.id)) ?? row;
      if (!before) await recordKhoaHistory(tx, me, row.id, null, row.khoa_id, { ngay: dateStr(form, 'ngay_dieu_chuyen') ?? row.ngay_su_dung, lyDo: str(form, 'ly_do_dieu_chuyen') });
      else if (before.khoa_id !== row.khoa_id) await recordKhoaHistory(tx, me, row.id, before.khoa_id, row.khoa_id, { ngay: dateStr(form, 'ngay_dieu_chuyen'), lyDo: str(form, 'ly_do_dieu_chuyen') });
      await logAction(me, id ? 'Cập nhật' : 'Thêm mới', 'thiet_bi', row.id, `${row.ma_tb} · ${row.ten_tb}`, before, row, tx);
      return row;
    });

    revalidatePath('/', 'layout');
    return { ok: true, message: id ? 'Đã cập nhật thiết bị.' : 'Đã thêm thiết bị.', data: { id: saved.id } };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function deleteDeviceAction(id: number): Promise<ActionResult> {
  try {
    const me = await requireAdmin();
    const [device] = await db.select().from(thietBi).where(eq(thietBi.id, id));
    if (!device) return { ok: false, error: 'Không tìm thấy thiết bị.' };
    const [{ n }] = await db.select({ n: count() }).from(deNghiSua).where(eq(deNghiSua.thiet_bi_id, id));
    if (n > 0) return { ok: false, error: 'Thiết bị đã có lịch sử sửa chữa, không thể xoá.' };
    await db.delete(thietBi).where(eq(thietBi.id, id));
    await logAction(me, 'Xoá', 'thiet_bi', id, `${device.ma_tb} · ${device.ten_tb}`, device, null);
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Đã xoá thiết bị.' };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** Xoá nhiều thiết bị; bỏ qua thiết bị đã có lịch sử sửa chữa */
export async function deleteDevicesAction(ids: number[]): Promise<ActionResult> {
  try {
    const me = await requireAdmin();
    let done = 0;
    let skipped = 0;
    for (const id of ids.slice(0, 500)) {
      const [device] = await db.select().from(thietBi).where(eq(thietBi.id, id));
      if (!device) continue;
      const [{ n }] = await db.select({ n: count() }).from(deNghiSua).where(eq(deNghiSua.thiet_bi_id, id));
      if (n > 0) { skipped++; continue; }
      await db.delete(thietBi).where(eq(thietBi.id, id));
      await logAction(me, 'Xoá', 'thiet_bi', id, `${device.ma_tb} · ${device.ten_tb}`, device, null);
      done++;
    }
    revalidatePath('/', 'layout');
    if (done === 0) return { ok: false, error: skipped ? 'Các thiết bị đã chọn đều có lịch sử sửa chữa, không thể xoá.' : 'Không có thiết bị nào được xoá.' };
    return { ok: true, message: `Đã xoá ${done} thiết bị.` + (skipped ? ` Bỏ qua ${skipped} thiết bị đã có lịch sử sửa chữa.` : '') };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** Trường thiết bị cho phép sửa hàng loạt (key → cách kiểm tra giá trị) */
const BULK_TEXT = ['nhom', 'hang_sx', 'nuoc_sx', 'nguon_von', 'don_vi_bh', 'ghi_chu'] as const;
const BULK_DATE = ['ngay_su_dung', 'ngay_bh', 'ngay_het_bh'] as const;

/** Sửa 1 trường cho nhiều thiết bị cùng lúc. value rỗng = xoá giá trị (nếu trường cho phép trống). */
export async function bulkUpdateDevicesAction(ids: number[], field: string, rawValue: string): Promise<ActionResult> {
  try {
    const me = await requireAdmin();
    const value = String(rawValue ?? '').trim();
    const list = Array.from(new Set(ids)).filter((n) => Number.isInteger(n)).slice(0, 500);
    if (!list.length) return { ok: false, error: 'Chưa chọn thiết bị nào.' };

    const opts = await getAllOptions();
    const patch: Record<string, unknown> = {};
    let customKey: string | null = null;
    let customVal: string | number | boolean | null = null;

    if (field === 'khoa_id') {
      const [k] = await db.select().from(khoa).where(eq(khoa.id, Number(value) || -1));
      if (!k) return { ok: false, error: 'Khoa không tồn tại.' };
      patch.khoa_id = k.id;
    } else if (field === 'tinh_trang' || field === 'nguon_goc_tb') {
      if (!opts[field].includes(value)) return { ok: false, error: 'Giá trị không hợp lệ.' };
      patch[field] = value;
    } else if (field === 'tinh_trang_bh') {
      if (value && !opts.tinh_trang_bh.includes(value)) return { ok: false, error: 'Giá trị không hợp lệ.' };
      patch[field] = value || null;
    } else if (field === 'loai_kd') {
      if (!LOAI_KD.includes(value)) return { ok: false, error: 'Giá trị không hợp lệ.' };
      patch.loai_kd = value;
    } else if ((BULK_TEXT as readonly string[]).includes(field)) {
      patch[field] = value || null;
    } else if ((BULK_DATE as readonly string[]).includes(field)) {
      if (value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) return { ok: false, error: 'Ngày không hợp lệ.' };
      patch[field] = value || null;
    } else if (field.startsWith('cf_')) {
      const f = (await listCustomFields()).find((x) => x.ma === field);
      if (!f) return { ok: false, error: 'Trường không tồn tại.' };
      customKey = f.ma;
      if (f.kieu === 'checkbox') customVal = value === 'true';
      else if (!value) {
        if (f.bat_buoc) return { ok: false, error: `"${f.nhan}" là trường bắt buộc.` };
        customVal = null;
      } else if (f.kieu === 'number') {
        const n = Number(value.replace(',', '.'));
        if (!Number.isFinite(n)) return { ok: false, error: `"${f.nhan}" phải là số.` };
        customVal = n;
      } else if (f.kieu === 'date') {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return { ok: false, error: 'Ngày không hợp lệ.' };
        customVal = value;
      } else if (f.kieu === 'select') {
        if (!f.lua_chon.includes(value)) return { ok: false, error: `Giá trị "${value}" không có trong danh sách.` };
        customVal = value;
      } else customVal = value;
    } else return { ok: false, error: 'Trường này không hỗ trợ sửa hàng loạt.' };

    let done = 0;
    await db.transaction(async (tx) => {
      for (const id of list) {
        const [before] = await tx.select().from(thietBi).where(eq(thietBi.id, id));
        if (!before) continue;
        const set: Record<string, unknown> = { ...patch, updated_at: new Date() };
        if (customKey) set.thong_tin_them = { ...before.thong_tin_them, [customKey]: customVal };
        let [row] = await tx.update(thietBi).set(set).where(eq(thietBi.id, id)).returning();
        if (field === 'khoa_id' && before.khoa_id !== row.khoa_id) await recordKhoaHistory(tx, me, id, before.khoa_id, row.khoa_id, { lyDo: 'Điều chuyển hàng loạt' });
        if (field === 'loai_kd') row = (await syncDeviceInspection(tx, id)) ?? row;
        await logAction(me, 'Cập nhật hàng loạt', 'thiet_bi', id, `${row.ma_tb} · ${row.ten_tb}`, before, row, tx);
        done++;
      }
    });
    revalidatePath('/', 'layout');
    return { ok: true, message: `Đã cập nhật ${done} thiết bị.` };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
