'use server';

import { and, count, eq, inArray, ne } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db/client';
import { hoSoKiemDinh, thietBi } from '@/db/schema';
import { logAction } from '@/lib/audit';
import { KET_QUA_KD } from '@/lib/constants';
import { getAllOptions, listCustomFields, parseCustomValues } from '@/lib/settings';
import { dateStr, int, oneOf, str } from '@/lib/form';
import { syncDeviceInspection } from '@/lib/inspection';
import { requireAdmin } from '@/lib/session';
import type { ActionResult } from '@/lib/types';
import { addMonths, monthsFromTanSuat } from '@/lib/utils';

export async function saveInspectionAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const me = await requireAdmin();
    const id = int(form, 'id');
    const thiet_bi_id = int(form, 'thiet_bi_id');
    const ngay_kd = dateStr(form, 'ngay_kd');
    const ket_qua = oneOf(form, 'ket_qua', KET_QUA_KD);
    if (!thiet_bi_id) return { ok: false, error: 'Vui lòng chọn thiết bị.' };
    if (!ngay_kd || !ket_qua) return { ok: false, error: 'Ngày kiểm định và kết quả kiểm định là bắt buộc.' };
    const link = str(form, 'link_giay_kd');
    if (link && !/^https?:\/\//i.test(link)) return { ok: false, error: 'Link giấy kiểm định phải bắt đầu bằng http(s)://' };

    const [device] = await db.select().from(thietBi).where(eq(thietBi.id, thiet_bi_id));
    if (!device) return { ok: false, error: 'Không tìm thấy thiết bị.' };
    if (device.loai_kd !== 'Cần kiểm định') {
      return { ok: false, error: 'Thiết bị này được đánh dấu Không cần kiểm định. Hãy cập nhật danh mục thiết bị trước.' };
    }

    const opts = await getAllOptions();
    const tan_suat = oneOf(form, 'tan_suat', opts.tan_suat) ?? 'Tần suất 12 tháng';
    const custom = parseCustomValues(form, await listCustomFields(true, 'kiem_dinh'));
    if (typeof custom === 'string') return { ok: false, error: custom };
    await db.transaction(async (tx) => {
      const before = id ? (await tx.select().from(hoSoKiemDinh).where(eq(hoSoKiemDinh.id, id)))[0] : undefined;
      if (id && !before) throw new Error('Không tìm thấy hồ sơ.');
      const [{ n: prior }] = await tx
        .select({ n: count() })
        .from(hoSoKiemDinh)
        .where(id ? and(eq(hoSoKiemDinh.thiet_bi_id, thiet_bi_id), ne(hoSoKiemDinh.id, id)) : eq(hoSoKiemDinh.thiet_bi_id, thiet_bi_id));
      const values = {
        thiet_bi_id,
        tan_suat,
        lan_kd: int(form, 'lan_kd') ?? prior + 1,
        ngay_kd,
        ket_qua,
        link_giay_kd: link,
        nam_kd: Number(ngay_kd.slice(0, 4)),
        ngay_kd_tiep: dateStr(form, 'ngay_kd_tiep') ?? addMonths(ngay_kd, monthsFromTanSuat(tan_suat)),
        don_vi_kd: str(form, 'don_vi_kd'),
        ghi_chu: str(form, 'ghi_chu'),
        thong_tin_them: { ...(before?.thong_tin_them ?? {}), ...custom },
        nguoi_cap_nhat_id: me.id,
        updated_at: new Date(),
      };
      const [row] = id
        ? await tx.update(hoSoKiemDinh).set(values).where(eq(hoSoKiemDinh.id, id)).returning()
        : await tx.insert(hoSoKiemDinh).values(values).returning();
      if (before && before.thiet_bi_id !== thiet_bi_id) await syncDeviceInspection(tx, before.thiet_bi_id);
      await syncDeviceInspection(tx, thiet_bi_id);
      await logAction(me, id ? 'Cập nhật' : 'Thêm kiểm định', 'ho_so_kiem_dinh', row.id, `${device.ma_tb} · ${device.ten_tb}`, before, row, tx);
    });
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Đã lưu hồ sơ kiểm định.' };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function deleteInspectionAction(id: number): Promise<ActionResult> {
  try {
    const me = await requireAdmin();
    await db.transaction(async (tx) => {
      const [row] = await tx.select().from(hoSoKiemDinh).where(eq(hoSoKiemDinh.id, id));
      if (!row) throw new Error('Không tìm thấy hồ sơ kiểm định.');
      await tx.delete(hoSoKiemDinh).where(eq(hoSoKiemDinh.id, id));
      await syncDeviceInspection(tx, row.thiet_bi_id);
      await logAction(me, 'Xoá', 'ho_so_kiem_dinh', id, '', row, null, tx);
    });
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Đã xoá hồ sơ.' };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export type InspectionClip = {
  tan_suat: string;
  ngay_kd: string;
  ket_qua: string;
  ngay_kd_tiep: string | null;
  don_vi_kd: string | null;
  link_giay_kd: string | null;
  ghi_chu: string | null;
  thong_tin_them?: Record<string, string | number | boolean | null>;
};

/** Dán thông tin kiểm định đã copy cho nhiều thiết bị (mỗi thiết bị thêm một lần kiểm định mới). recordIds là các hồ sơ đang tích chọn, lấy thiết bị từ đó. */
export async function pasteInspectionsAction(recordIds: number[], clip: InspectionClip): Promise<ActionResult> {
  try {
    const me = await requireAdmin();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(clip.ngay_kd) || !KET_QUA_KD.includes(clip.ket_qua)) return { ok: false, error: 'Thông tin đã copy không hợp lệ. Hãy copy lại.' };
    if (clip.link_giay_kd && !/^https?:\/\//i.test(clip.link_giay_kd)) return { ok: false, error: 'Link giấy kiểm định phải bắt đầu bằng http(s)://' };
    const opts = await getAllOptions();
    const tan_suat = opts.tan_suat.includes(clip.tan_suat) ? clip.tan_suat : 'Tần suất 12 tháng';
    const fields = await listCustomFields(true, 'kiem_dinh');
    const custom: Record<string, string | number | boolean | null> = {};
    for (const f of fields) custom[f.ma] = clip.thong_tin_them?.[f.ma] ?? null;

    let done = 0;
    let skipped = 0;
    await db.transaction(async (tx) => {
      const recs = await tx.select({ thiet_bi_id: hoSoKiemDinh.thiet_bi_id }).from(hoSoKiemDinh).where(inArray(hoSoKiemDinh.id, recordIds.slice(0, 500)));
      for (const deviceId of Array.from(new Set(recs.map((r) => r.thiet_bi_id)))) {
        const [device] = await tx.select().from(thietBi).where(eq(thietBi.id, deviceId));
        if (!device || device.loai_kd !== 'Cần kiểm định') { skipped++; continue; }
        const [{ n }] = await tx.select({ n: count() }).from(hoSoKiemDinh).where(eq(hoSoKiemDinh.thiet_bi_id, deviceId));
        const [row] = await tx
          .insert(hoSoKiemDinh)
          .values({
            thiet_bi_id: deviceId,
            tan_suat,
            lan_kd: n + 1,
            ngay_kd: clip.ngay_kd,
            ket_qua: clip.ket_qua,
            link_giay_kd: clip.link_giay_kd || null,
            nam_kd: Number(clip.ngay_kd.slice(0, 4)),
            ngay_kd_tiep: clip.ngay_kd_tiep || addMonths(clip.ngay_kd, monthsFromTanSuat(tan_suat)),
            don_vi_kd: clip.don_vi_kd || null,
            ghi_chu: clip.ghi_chu || null,
            thong_tin_them: custom,
            nguoi_cap_nhat_id: me.id,
          })
          .returning();
        await syncDeviceInspection(tx, deviceId);
        await logAction(me, 'Dán kiểm định hàng loạt', 'ho_so_kiem_dinh', row.id, `${device.ma_tb} · ${device.ten_tb}`, null, row, tx);
        done++;
      }
    });
    revalidatePath('/', 'layout');
    if (done === 0) return { ok: false, error: 'Không có thiết bị nào được dán.' };
    return { ok: true, message: `Đã dán thông tin kiểm định cho ${done} thiết bị.` + (skipped ? ` Bỏ qua ${skipped} thiết bị.` : '') };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function deleteInspectionsAction(ids: number[]): Promise<ActionResult> {
  try {
    const me = await requireAdmin();
    let done = 0;
    await db.transaction(async (tx) => {
      for (const id of ids.slice(0, 500)) {
        const [row] = await tx.select().from(hoSoKiemDinh).where(eq(hoSoKiemDinh.id, id));
        if (!row) continue;
        await tx.delete(hoSoKiemDinh).where(eq(hoSoKiemDinh.id, id));
        await syncDeviceInspection(tx, row.thiet_bi_id);
        await logAction(me, 'Xoá', 'ho_so_kiem_dinh', id, '', row, null, tx);
        done++;
      }
    });
    revalidatePath('/', 'layout');
    return { ok: true, message: `Đã xoá ${done} hồ sơ kiểm định.` };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
