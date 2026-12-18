import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db } from '@/db/client';
import { users } from '@/db/schema';
import { COOKIE_NAME, ROLES } from './constants';
import { verifyToken } from './jwt';

export type SessionUser = {
  id: number;
  username: string;
  ho_ten: string | null;
  ten_khoa: string;
  khoa_id: number | null;
  vai_tro: string;
  phai_doi_mk: boolean;
  isAdmin: boolean;
};

/** Đọc phiên + kiểm tra lại user trong DB (khoá tài khoản có hiệu lực ngay) */
export const getSession = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const payload = await verifyToken(store.get(COOKIE_NAME)?.value);
  if (!payload) return null;
  const [u] = await db.select().from(users).where(eq(users.id, payload.uid)).limit(1);
  if (!u || u.trang_thai === 'Khoá') return null;
  return {
    id: u.id,
    username: u.username,
    ho_ten: u.ho_ten,
    ten_khoa: u.ten_khoa,
    khoa_id: u.khoa_id,
    vai_tro: u.vai_tro,
    phai_doi_mk: u.phai_doi_mk,
    isAdmin: u.vai_tro === ROLES.ADMIN,
  };
});

export async function requireUser(): Promise<SessionUser> {
  const s = await getSession();
  if (!s) redirect('/login');
  return s;
}

export async function requireAdmin(): Promise<SessionUser> {
  const s = await requireUser();
  if (!s.isAdmin) throw new Error('Bạn không có quyền thực hiện thao tác này.');
  return s;
}

/** Dùng trong trang: không phải admin thì về Tổng quan */
export async function requireAdminPage(): Promise<SessionUser> {
  const s = await requireUser();
  if (!s.isAdmin) redirect('/');
  return s;
}
