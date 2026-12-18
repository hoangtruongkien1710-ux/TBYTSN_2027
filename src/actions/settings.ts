'use server';

import { and, asc, count, eq, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db/client';
import { deNghiSua, giaTriDanhMuc, hoSoKiemDinh, thietBi, truongTuyChinh } from '@/db/schema';
import { logAction } from '@/lib/audit';
import { str } from '@/lib/form';
import { requireAdmin } from '@/lib/session';
import { DANH_MUC, isDanhMuc, isDoiTuong, KIEU_TRUONG, TONES, type DoiTuong } from '@/lib/settings';

const TABLE = { thiet_bi: thietBi, sua_chua: deNghiSua, kiem_dinh: hoSoKiemDinh } as const;
import type { ActionResult } from '@/lib/types';

const slug = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'truong';

const done = (message: string): ActionResult => {
  revalidatePath('/', 'layout');
  return { ok: true, message };
};
const fail = (e: unknown): ActionResult => ({ ok: false, error: (e as Error).message });

// ───────────── Trường tuỳ chỉnh ─────────────
export async function saveFieldAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const me = await requireAdmin();
    const id = Number(str(form, 'id')) || null;
    const nhan = str(form, 'nhan');
    if (!nhan) return { ok: false, error: 'Vui lòng nhập tên trường.' };
    const lua_chon = Array.from(new Set((str(form, 'lua_chon') ?? '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean)));
    const giai_doan_raw = str(form, 'giai_doan');
    const flags = {
      giai_doan: giai_doan_raw === 'bao_hong' || giai_doan_raw === 'xu_ly' ? giai_doan_raw : null,
      bat_buoc: form.get('bat_buoc') === 'on',
      hien_mac_dinh: form.get('hien_mac_dinh') === 'on',
      hoat_dong: form.get('hoat_dong') === 'on',
    };

    if (id) {
      const [before] = await db.select().from(truongTuyChinh).where(eq(truongTuyChinh.id, id));
      if (!before) return { ok: false, error: 'Không tìm thấy trường.' };
      if (before.kieu === 'select' && lua_chon.length === 0) return { ok: false, error: 'Trường dạng danh sách cần ít nhất 1 lựa chọn.' };
      const [row] = await db
        .update(truongTuyChinh)
        .set({ nhan, lua_chon: before.kieu === 'select' ? lua_chon : [], ...flags, updated_at: new Date() })
        .where(eq(truongTuyChinh.id, id))
        .returning();
      await logAction(me, 'Cập nhật', 'truong_tuy_chinh', id, nhan, before, row);
      return done('Đã cập nhật trường.');
    }

    const doi_tuong = str(form, 'doi_tuong') ?? 'thiet_bi';
    if (!isDoiTuong(doi_tuong)) return { ok: false, error: 'Đối tượng không hợp lệ.' };
    if (doi_tuong === 'sua_chua' && !flags.giai_doan) flags.giai_doan = 'xu_ly';
    const kieu = str(form, 'kieu');
    if (!kieu || !KIEU_TRUONG.some((k) => k.value === kieu)) return { ok: false, error: 'Vui lòng chọn kiểu dữ liệu.' };
    if (kieu === 'select' && lua_chon.length === 0) return { ok: false, error: 'Trường dạng danh sách cần ít nhất 1 lựa chọn (mỗi dòng một giá trị).' };

    const existing = new Set((await db.select({ ma: truongTuyChinh.ma }).from(truongTuyChinh)).map((r) => r.ma));
    let ma = 'cf_' + slug(nhan);
    for (let i = 2; existing.has(ma); i++) ma = `cf_${slug(nhan)}_${i}`;
    const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${truongTuyChinh.thu_tu}), 0)` }).from(truongTuyChinh);
    const [row] = await db
      .insert(truongTuyChinh)
      .values({ ma, nhan, kieu, doi_tuong, lua_chon: kieu === 'select' ? lua_chon : [], ...flags, thu_tu: Number(max) + 1 })
      .returning();
    await logAction(me, 'Thêm mới', 'truong_tuy_chinh', row.id, nhan, null, row);
    return done('Đã thêm trường thông tin.');
  } catch (e) {
    return fail(e);
  }
}

export async function deleteFieldAction(id: number): Promise<ActionResult> {
  try {
    const me = await requireAdmin();
    const [before] = await db.select().from(truongTuyChinh).where(eq(truongTuyChinh.id, id));
    if (!before) return { ok: false, error: 'Không tìm thấy trường.' };
    await db.transaction(async (tx) => {
      const t = TABLE[(isDoiTuong(before.doi_tuong) ? before.doi_tuong : 'thiet_bi') as DoiTuong];
      await tx.update(t).set({ thong_tin_them: sql`${t.thong_tin_them} - ${before.ma}::text` });
      await tx.delete(truongTuyChinh).where(eq(truongTuyChinh.id, id));
    });
    await logAction(me, 'Xoá', 'truong_tuy_chinh', id, before.nhan, before, null);
    return done(`Đã xoá trường "${before.nhan}" và dữ liệu của trường này.`);
  } catch (e) {
    return fail(e);
  }
}

export async function moveFieldAction(id: number, dir: -1 | 1): Promise<ActionResult> {
  try {
    await requireAdmin();
    const [me] = await db.select().from(truongTuyChinh).where(eq(truongTuyChinh.id, id));
    if (!me) return { ok: true };
    const rows = await db.select().from(truongTuyChinh).where(eq(truongTuyChinh.doi_tuong, me.doi_tuong)).orderBy(asc(truongTuyChinh.thu_tu), asc(truongTuyChinh.id));
    const i = rows.findIndex((r) => r.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= rows.length) return { ok: true };
    const order = rows.map((r) => r.id);
    [order[i], order[j]] = [order[j], order[i]];
    await db.transaction(async (tx) => {
      for (let n = 0; n < order.length; n++) await tx.update(truongTuyChinh).set({ thu_tu: n + 1 }).where(eq(truongTuyChinh.id, order[n]));
    });
    return done('Đã đổi thứ tự.');
  } catch (e) {
    return fail(e);
  }
}

// ───────────── Giá trị cho các danh sách lựa chọn ─────────────
export async function addOptionAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const me = await requireAdmin();
    const key = str(form, 'danh_muc') ?? '';
    if (!isDanhMuc(key)) return { ok: false, error: 'Danh sách không hợp lệ.' };
    const gia_tri = str(form, 'gia_tri');
    if (!gia_tri) return { ok: false, error: 'Vui lòng nhập giá trị.' };
    if ((DANH_MUC[key].base as readonly string[]).includes(gia_tri)) return { ok: false, error: 'Giá trị này đã có sẵn trong danh sách.' };
    if (key === 'tan_suat' && !/\d+\s*tháng/i.test(gia_tri)) return { ok: false, error: 'Tần suất cần có số tháng, ví dụ "Tần suất 36 tháng".' };
    const mau = str(form, 'mau');
    if (mau && !TONES.some((t) => t.value === mau)) return { ok: false, error: 'Màu không hợp lệ.' };
    const [dup] = await db.select({ id: giaTriDanhMuc.id }).from(giaTriDanhMuc).where(and(eq(giaTriDanhMuc.danh_muc, key), eq(giaTriDanhMuc.gia_tri, gia_tri)));
    if (dup) return { ok: false, error: 'Giá trị này đã tồn tại.' };
    const [{ max }] = await db.select({ max: sql<number>`coalesce(max(${giaTriDanhMuc.thu_tu}), 0)` }).from(giaTriDanhMuc);
    const [row] = await db.insert(giaTriDanhMuc).values({ danh_muc: key, gia_tri, mau, thu_tu: Number(max) + 1 }).returning();
    await logAction(me, 'Thêm mới', 'gia_tri_danh_muc', row.id, `${DANH_MUC[key].label}: ${gia_tri}`, null, row);
    return done(`Đã thêm "${gia_tri}".`);
  } catch (e) {
    return fail(e);
  }
}

/** Cột dữ liệu đang dùng từng danh sách (để chặn xoá giá trị đang được dùng) */
const USAGE = {
  tinh_trang: { table: thietBi, col: thietBi.tinh_trang, noun: 'thiết bị' },
  nguon_goc_tb: { table: thietBi, col: thietBi.nguon_goc_tb, noun: 'thiết bị' },
  tinh_trang_bh: { table: thietBi, col: thietBi.tinh_trang_bh, noun: 'thiết bị' },
  muc_do_uu_tien: { table: deNghiSua, col: deNghiSua.muc_do_uu_tien, noun: 'phiếu sửa chữa' },
  phuong_an: { table: deNghiSua, col: deNghiSua.phuong_an, noun: 'phiếu sửa chữa' },
  tan_suat: { table: hoSoKiemDinh, col: hoSoKiemDinh.tan_suat, noun: 'hồ sơ kiểm định' },
} as const;

export async function deleteOptionAction(id: number): Promise<ActionResult> {
  try {
    const me = await requireAdmin();
    const [row] = await db.select().from(giaTriDanhMuc).where(eq(giaTriDanhMuc.id, id));
    if (!row) return { ok: false, error: 'Không tìm thấy giá trị.' };
    if (isDanhMuc(row.danh_muc)) {
      const u = USAGE[row.danh_muc];
      const [{ n }] = await db.select({ n: count() }).from(u.table).where(eq(u.col, row.gia_tri));
      if (n > 0) return { ok: false, error: `Có ${n} ${u.noun} đang dùng giá trị "${row.gia_tri}". Hãy đổi các ${u.noun} đó trước khi xoá.` };
    }
    await db.delete(giaTriDanhMuc).where(eq(giaTriDanhMuc.id, id));
    await logAction(me, 'Xoá', 'gia_tri_danh_muc', id, row.gia_tri, row, null);
    return done(`Đã xoá "${row.gia_tri}".`);
  } catch (e) {
    return fail(e);
  }
}
