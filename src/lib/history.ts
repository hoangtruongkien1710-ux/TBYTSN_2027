import { db } from '@/db/client';
import { lichSuThietBi } from '@/db/schema';
import type { SessionUser } from '@/lib/session';

type Tx = Pick<typeof db, 'insert'>;
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });

/** Ghi 1 dòng lịch sử thiết bị: lần đầu thêm vào hệ thống (Tiếp nhận) hoặc đổi khoa (Điều chuyển). */
export async function recordKhoaHistory(
  tx: Tx, user: Pick<SessionUser, 'id' | 'username'>, deviceId: number,
  fromKhoa: number | null, toKhoa: number, opts: { ngay?: string | null; lyDo?: string | null } = {},
) {
  await tx.insert(lichSuThietBi).values({
    thiet_bi_id: deviceId,
    loai: fromKhoa === null ? 'Tiếp nhận' : 'Điều chuyển',
    ngay: opts.ngay || today(),
    tu_khoa_id: fromKhoa,
    den_khoa_id: toKhoa,
    ly_do: opts.lyDo || null,
    nguoi_id: user.id,
    nguoi: user.username,
  });
}
