'use server';

import bcrypt from 'bcryptjs';
import { and, eq, ne, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/db/client';
import { khoa, users } from '@/db/schema';
import { logAction } from '@/lib/audit';
import { ROLES, TRANG_THAI_USER } from '@/lib/constants';
import { int, oneOf, str } from '@/lib/form';
import { requireAdmin } from '@/lib/session';
import type { ActionResult } from '@/lib/types';
import { randomPassword } from '@/lib/utils';

const safe = (u: typeof users.$inferSelect) => {
  const { password_hash: _ignored, mat_khau_cap: _pw, ...rest } = u;
  void _ignored;
  void _pw;
  return rest;
};

export async function saveUserAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const me = await requireAdmin();
    const id = int(form, 'id');
    const username = str(form, 'username')?.toLowerCase();
    const vai_tro = oneOf(form, 'vai_tro', [ROLES.ADMIN, ROLES.UNIT]);
    const khoa_id = int(form, 'khoa_id');
    if (!username || !vai_tro) return { ok: false, error: 'Thiếu tên đăng nhập hoặc vai trò.' };
    if (!/^[a-z0-9._-]{3,40}$/.test(username)) return { ok: false, error: 'Tên đăng nhập chỉ gồm chữ không dấu, số, dấu . _ - (3–40 ký tự).' };
    if (vai_tro === ROLES.UNIT && !khoa_id) return { ok: false, error: 'Tài khoản đơn vị phải chọn khoa.' };
    if (id === me.id && vai_tro !== ROLES.ADMIN) return { ok: false, error: 'Không thể tự bỏ quyền admin của chính mình.' };

    const dup = await db
      .select({ id: users.id })
      .from(users)
      .where(id ? and(sql`lower(${users.username}) = ${username}`, ne(users.id, id)) : sql`lower(${users.username}) = ${username}`);
    if (dup.length) return { ok: false, error: 'Tên đăng nhập đã tồn tại.' };

    let ten_khoa = str(form, 'ten_khoa') ?? 'Phòng vật tư';
    if (khoa_id) {
      const [k] = await db.select().from(khoa).where(eq(khoa.id, khoa_id));
      if (!k) return { ok: false, error: 'Khoa không tồn tại.' };
      ten_khoa = k.ten_khoa;
    }
    const base = {
      username,
      vai_tro,
      khoa_id: khoa_id ?? null,
      ten_khoa,
      ho_ten: str(form, 'ho_ten'),
      trang_thai: oneOf(form, 'trang_thai', TRANG_THAI_USER) ?? 'Hoạt động',
      updated_at: new Date(),
    };
    const newPw = str(form, 'password');
    let generated: string | undefined;

    if (id) {
      const [before] = await db.select().from(users).where(eq(users.id, id));
      if (!before) return { ok: false, error: 'Không tìm thấy tài khoản.' };
      const patch = newPw ? { ...base, password_hash: await bcrypt.hash(newPw, 10), phai_doi_mk: true, mat_khau_cap: newPw } : base;
      const [row] = await db.update(users).set(patch).where(eq(users.id, id)).returning();
      await logAction(me, 'Cập nhật', 'users', id, username, safe(before), safe(row));
    } else {
      generated = newPw ?? randomPassword();
      const [row] = await db
        .insert(users)
        .values({ ...base, password_hash: await bcrypt.hash(generated, 10), phai_doi_mk: true, mat_khau_cap: generated })
        .returning();
      await logAction(me, 'Thêm user', 'users', row.id, username, null, safe(row));
    }
    revalidatePath('/nguoi-dung');
    return {
      ok: true,
      message: generated ? `Đã tạo tài khoản. Mật khẩu ban đầu: ${generated}` : 'Đã cập nhật tài khoản.',
    };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function resetPasswordAction(id: number): Promise<ActionResult> {
  try {
    const me = await requireAdmin();
    const [u] = await db.select().from(users).where(eq(users.id, id));
    if (!u) return { ok: false, error: 'Không tìm thấy tài khoản.' };
    const pw = randomPassword();
    await db.update(users).set({ password_hash: await bcrypt.hash(pw, 10), phai_doi_mk: true, mat_khau_cap: pw, updated_at: new Date() }).where(eq(users.id, id));
    await logAction(me, 'Đặt lại mật khẩu', 'users', id, u.username);
    return { ok: true, message: `Mật khẩu mới của ${u.username}: ${pw}` };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function toggleUserAction(id: number): Promise<ActionResult> {
  try {
    const me = await requireAdmin();
    if (id === me.id) return { ok: false, error: 'Không thể khoá chính tài khoản đang đăng nhập.' };
    const [u] = await db.select().from(users).where(eq(users.id, id));
    if (!u) return { ok: false, error: 'Không tìm thấy tài khoản.' };
    const state = u.trang_thai === 'Khoá' ? 'Hoạt động' : 'Khoá';
    await db.update(users).set({ trang_thai: state, updated_at: new Date() }).where(eq(users.id, id));
    await logAction(me, state === 'Khoá' ? 'Khoá tài khoản' : 'Mở khoá', 'users', id, u.username);
    revalidatePath('/nguoi-dung');
    return { ok: true, message: `${u.username}: ${state}` };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

export async function saveKhoaAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  try {
    const me = await requireAdmin();
    const id = int(form, 'id');
    const ma_khoa = str(form, 'ma_khoa')?.toUpperCase();
    const ten_khoa = str(form, 'ten_khoa');
    if (!ma_khoa || !ten_khoa) return { ok: false, error: 'Cần mã khoa và tên khoa.' };
    const values = { ma_khoa, ten_khoa, trang_thai: oneOf(form, 'trang_thai', ['Hoạt động', 'Ngừng']) ?? 'Hoạt động', updated_at: new Date() };
    if (id) {
      await db.update(khoa).set(values).where(eq(khoa.id, id));
      await db.update(users).set({ ten_khoa }).where(eq(users.khoa_id, id));
    } else {
      await db.insert(khoa).values(values);
    }
    await logAction(me, id ? 'Cập nhật' : 'Thêm khoa', 'khoa', id, `${ma_khoa} · ${ten_khoa}`);
    revalidatePath('/', 'layout');
    return { ok: true, message: 'Đã lưu khoa.' };
  } catch (e) {
    const msg = (e as Error).message;
    return { ok: false, error: /unique/i.test(msg) ? 'Mã khoa hoặc tên khoa đã tồn tại.' : msg };
  }
}
