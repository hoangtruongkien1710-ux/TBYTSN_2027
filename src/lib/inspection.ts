import 'server-only';
import { desc, eq } from 'drizzle-orm';
import type { Tx } from '@/db/client';
import { hoSoKiemDinh, thietBi } from '@/db/schema';

/** Đồng bộ ngày/kết quả kiểm định trên thiết bị theo hồ sơ mới nhất (giống syncDeviceInspection_ bản cũ) */
export async function syncDeviceInspection(tx: Tx, thietBiId: number) {
  const [device] = await tx.select().from(thietBi).where(eq(thietBi.id, thietBiId));
  if (!device) return null;

  if (device.loai_kd !== 'Cần kiểm định') {
    const [r] = await tx
      .update(thietBi)
      .set({ ngay_kd_cuoi: null, ket_qua_kd: 'Không áp dụng', ngay_kd_tiep: null, updated_at: new Date() })
      .where(eq(thietBi.id, thietBiId))
      .returning();
    return r;
  }

  const [latest] = await tx
    .select()
    .from(hoSoKiemDinh)
    .where(eq(hoSoKiemDinh.thiet_bi_id, thietBiId))
    .orderBy(desc(hoSoKiemDinh.ngay_kd), desc(hoSoKiemDinh.updated_at), desc(hoSoKiemDinh.id))
    .limit(1);

  const [r] = await tx
    .update(thietBi)
    .set({
      ngay_kd_cuoi: latest?.ngay_kd ?? null,
      ket_qua_kd: latest?.ket_qua ?? 'Chưa kiểm định',
      ngay_kd_tiep: latest?.ngay_kd_tiep ?? null,
      updated_at: new Date(),
    })
    .where(eq(thietBi.id, thietBiId))
    .returning();
  return r;
}
