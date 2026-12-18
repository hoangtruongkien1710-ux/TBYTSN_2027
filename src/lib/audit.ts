import 'server-only';
import { db, type Tx } from '@/db/client';
import { nhatKy } from '@/db/schema';
import type { SessionUser } from './session';

export async function logAction(
  user: Pick<SessionUser, 'id' | 'username' | 'vai_tro'> | null,
  hanh_dong: string,
  doi_tuong: string,
  doi_tuong_id: string | number | null,
  noi_dung?: string,
  before?: unknown,
  after?: unknown,
  tx?: Tx,
) {
  try {
    await (tx ?? db).insert(nhatKy).values({
      user_id: user?.id ?? null,
      username: user?.username ?? null,
      vai_tro: user?.vai_tro ?? null,
      hanh_dong,
      doi_tuong,
      doi_tuong_id: doi_tuong_id === null ? null : String(doi_tuong_id),
      noi_dung: noi_dung ?? null,
      du_lieu_cu: (before ?? null) as object | null,
      du_lieu_moi: (after ?? null) as object | null,
    });
  } catch (e) {
    console.warn('Không ghi được nhật ký', e);
  }
}
