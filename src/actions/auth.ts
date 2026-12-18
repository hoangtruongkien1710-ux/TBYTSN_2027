'use server';

import bcrypt from 'bcryptjs';
import { and, eq, gte, or, sql } from 'drizzle-orm';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from '@/db/client';
import { dangNhapSai, khoa, users } from '@/db/schema';
import { logAction } from '@/lib/audit';
import { COOKIE_NAME } from '@/lib/constants';
import { cookieOptions, signToken } from '@/lib/jwt';
import { requireUser } from '@/lib/session';
import type { ActionResult } from '@/lib/types';

const MAX_FAIL = 5;
const WINDOW_MIN = 15;

export async function loginAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const username = String(form.get('username') ?? '').replace(/ /g, ' ').trim().toLowerCase();
  const password = String(form.get('password') ?? '');
  const next = String(form.get('next') ?? '/');
  if (!username || !password) return { ok: false, error: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.' };

  const ip = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  const rateKey = `${username}|${ip}`;
  const since = new Date(Date.now() - WINDOW_MIN * 60000);
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(dangNhapSai)
    .where(and(eq(dangNhapSai.khoa_dang_nhap, rateKey), gte(dangNhapSai.thoi_gian, since)));
  if (n >= MAX_FAIL) return { ok: false, error: `Sai quá ${MAX_FAIL} lần. Vui lòng thử lại sau ${WINDOW_MIN} phút.` };

  // Đăng nhập bằng username hoặc mã khoa, không phân biệt hoa thường
  const rows = await db
    .select({ u: users })
    .from(users)
    .leftJoin(khoa, eq(users.khoa_id, khoa.id))
    .where(or(sql`lower(${users.username}) = ${username}`, sql`lower(${khoa.ma_khoa}) = ${username}`))
    .limit(1);
  const user = rows[0]?.u;

  const valid = user ? await bcrypt.compare(password.trim(), user.password_hash) : false;
  if (!user || !valid) {
    await db.insert(dangNhapSai).values({ khoa_dang_nhap: rateKey });
    return { ok: false, error: 'Tên đăng nhập hoặc mật khẩu không đúng.' };
  }
  if (user.trang_thai === 'Khoá') return { ok: false, error: 'Tài khoản đang bị khoá.' };

  await db.delete(dangNhapSai).where(eq(dangNhapSai.khoa_dang_nhap, rateKey));
  await db.update(users).set({ last_login: new Date() }).where(eq(users.id, user.id));
  (await cookies()).set(COOKIE_NAME, await signToken(user.id), cookieOptions);
  await logAction(user, 'Đăng nhập', 'users', user.id, 'Đăng nhập hệ thống');

  // Chỉ cho chuyển hướng tới đường dẫn nội bộ ("/x"), chặn "//x" và "/\x" (trình duyệt coi là địa chỉ ngoài)
  redirect(/^\/(?![/\\])/.test(next) ? next : '/');
}

export async function logoutAction() {
  (await cookies()).delete(COOKIE_NAME);
  redirect('/login');
}

export async function changePasswordAction(_: ActionResult | null, form: FormData): Promise<ActionResult> {
  const me = await requireUser();
  const oldPw = String(form.get('old') ?? '').trim();
  const newPw = String(form.get('new') ?? '').trim();
  const confirm = String(form.get('confirm') ?? '').trim();
  if (newPw.length < 6) return { ok: false, error: 'Mật khẩu mới tối thiểu 6 ký tự.' };
  if (newPw !== confirm) return { ok: false, error: 'Nhập lại mật khẩu mới không khớp.' };
  const [u] = await db.select().from(users).where(eq(users.id, me.id));
  if (!u || !(await bcrypt.compare(oldPw, u.password_hash))) return { ok: false, error: 'Mật khẩu hiện tại không đúng.' };
  await db
    .update(users)
    .set({ password_hash: await bcrypt.hash(newPw, 10), phai_doi_mk: false, mat_khau_cap: null, updated_at: new Date() })
    .where(eq(users.id, me.id));
  await logAction(me, 'Đổi mật khẩu', 'users', me.id, 'Người dùng tự đổi mật khẩu');
  return { ok: true, message: 'Đã đổi mật khẩu.' };
}
