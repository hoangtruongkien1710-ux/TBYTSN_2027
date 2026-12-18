'use server';

import { eq, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db/client';
import { deNghiSua, thietBi } from '@/db/schema';
import { logAction } from '@/lib/audit';
import { TIEN_DO, TINH_TRANG_CUOI } from '@/lib/constants';
import { getAllOptions, listCustomFields, parseCustomValues } from '@/lib/settings';
import { dateStr, int, money, oneOf, str } from '@/lib/form';
import { requireAdmin, requireUser } from '@/lib/session';
import type { ActionResult } from '@/lib/types';
import { today } from '@/lib/utils';

/** Khoa (hoặc admin) tạo phiếu đề nghị sửa chữa mới */
export async function createRepairAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const me = await requireUser();
    const thiet_bi_id = int(form, 'thiet_bi_id');
    if (!thiet_bi_id) return { ok: false, error: 'Vui lòng chọn thiết bị.' };
    const [device] = await db.select().from(thietBi).where(eq(thietBi.id, thiet_bi_id));
    if (!device) return { ok: false, error: 'Không tìm thấy thiết bị.' };
    if (!me.isAdmin && device.khoa_id !== me.khoa_id) return { ok: false, error: 'Thiết bị không thuộc khoa của bạn.' };
    const tinh_trang_hong = str(form, 'tinh_trang_hong');
    if (!tinh_trang_hong) return { ok: false, error: 'Vui lòng mô tả tình trạng hỏng.' };
    const opts = await getAllOptions();
    const custom = parseCustomValues(form, (await listCustomFields(true, 'sua_chua')).filter((f) => f.giai_doan === 'bao_hong'));
    if (typeof custom === 'string') return { ok: false, error: custom };

    const saved = await db.transaction(async (tx) => {
      const year = today().slice(0, 4);
      const [{ n }] = await tx
        .select({ n: sql<number>`count(*)::int` })
        .from(deNghiSua)
        .where(sql`${deNghiSua.so_phieu} like ${'SC-' + year + '-%'}`);
      const so_phieu = `SC-${year}-${String(n + 1).padStart(4, '0')}`;
      const [row] = await tx
        .insert(deNghiSua)
        .values({
          so_phieu,
          thiet_bi_id,
          khoa_id: device.khoa_id,
          tinh_trang_hong,
          muc_do_uu_tien: oneOf(form, 'muc_do_uu_tien', opts.muc_do_uu_tien) ?? 'Trung bình',
          thong_tin_them: custom,
          nguoi_yeu_cau: str(form, 'nguoi_yeu_cau'),
          sdt_nguoi_yeu_cau: str(form, 'sdt_nguoi_yeu_cau'),
          ngay_de_nghi: dateStr(form, 'ngay_de_nghi') ?? today(),
          ghi_chu: str(form, 'ghi_chu'),
          tien_do: 'Mới tạo',
          nguoi_tao_id: me.id,
          nguoi_cap_nhat_id: me.id,
        })
        .returning();
      await tx.update(thietBi).set({ tinh_trang: 'Báo hỏng', updated_at: new Date() }).where(eq(thietBi.id, thiet_bi_id));
      await logAction(me, 'Tạo phiếu', 'de_nghi_sua', row.id, `${so_phieu} · ${device.ma_tb} · ${device.ten_tb}`, null, row, tx);
      return row;
    });
    revalidatePath('/', 'layout');
    return { ok: true, message: `Đã tạo phiếu ${saved.so_phieu}.`, data: { id: saved.id } };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** Phòng vật tư cập nhật phần khảo sát và xử lý */
export async function processRepairAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const me = await requireAdmin();
    const id = int(form, 'id');
    if (!id) return { ok: false, error: 'Thiếu phiếu.' };
    const tien_do = oneOf(form, 'tien_do', TIEN_DO) ?? 'Mới tạo';
    const tinh_trang_cuoi = oneOf(form, 'tinh_trang_cuoi', TINH_TRANG_CUOI);
    if (tien_do === 'Hoàn thành' && !tinh_trang_cuoi) return { ok: false, error: 'Phiếu hoàn thành cần chọn kết quả cuối.' };
    if (str(form, 'chi_phi') && money(form, 'chi_phi') === null) return { ok: false, error: 'Chi phí không hợp lệ hoặc quá lớn.' };
    const opts = await getAllOptions();
    const custom = parseCustomValues(form, (await listCustomFields(true, 'sua_chua')).filter((f) => f.giai_doan !== 'bao_hong'));
    if (typeof custom === 'string') return { ok: false, error: custom };

    await db.transaction(async (tx) => {
      const [before] = await tx.select().from(deNghiSua).where(eq(deNghiSua.id, id));
      if (!before) throw new Error('Không tìm thấy phiếu.');
      const [row] = await tx
        .update(deNghiSua)
        .set({
          tinh_trang_khao_sat: str(form, 'tinh_trang_khao_sat'),
          phuong_an: oneOf(form, 'phuong_an', [...opts.phuong_an, ...(before.phuong_an ? [before.phuong_an] : [])]),
          thong_tin_them: { ...before.thong_tin_them, ...custom },
          don_vi_sua_chua: str(form, 'don_vi_sua_chua'),
          ngay_bat_dau_sua: dateStr(form, 'ngay_bat_dau_sua'),
          ngay_hoan_thanh: dateStr(form, 'ngay_hoan_thanh') ?? (tien_do === 'Hoàn thành' ? before.ngay_hoan_thanh ?? today() : null),
          tien_do,
          tinh_trang_cuoi,
          bao_hanh_sau_sua: str(form, 'bao_hanh_sau_sua'),
          ngay_bh_sau_sua: dateStr(form, 'ngay_bh_sau_sua'),
          ngay_het_bh_sau_sua: dateStr(form, 'ngay_het_bh_sau_sua'),
          noi_dung_sua: str(form, 'noi_dung_sua'),
          chi_phi: money(form, 'chi_phi'),
          nguoi_cap_nhat_id: me.id,
          updated_at: new Date(),
        })
        .where(eq(deNghiSua.id, id))
        .returning();
      if (tien_do === 'Hoàn thành' && tinh_trang_cuoi) {
        await tx.update(thietBi).set({ tinh_trang: tinh_trang_cuoi, updated_at: new Date() }).where(eq(thietBi.id, row.thiet_bi_id));
      }
      await logAction(me, 'Cập nhật xử lý', 'de_nghi_sua', id, `${row.so_phieu ?? id} · ${tien_do}`, before, row, tx);
    });
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Đã cập nhật phiếu.' };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function deleteRepairAction(id: number): Promise<ActionResult> {
  try {
    const me = await requireAdmin();
    const [row] = await db.select().from(deNghiSua).where(eq(deNghiSua.id, id));
    if (!row) return { ok: false, error: 'Không tìm thấy phiếu.' };
    await db.delete(deNghiSua).where(eq(deNghiSua.id, id));
    await logAction(me, 'Xoá', 'de_nghi_sua', id, row.so_phieu ?? '', row, null);
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Đã xoá phiếu.' };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
