import type { NextRequest } from 'next/server';
import { distinctValues, type FilterModule } from '@/lib/filters';
import { getSession } from '@/lib/session';

const MODULES: FilterModule[] = ['thiet-bi', 'sua-chua', 'kiem-dinh'];

/** Giá trị khác nhau của một cột, cho hộp lọc kiểu Excel. Tham số: m=module, col=cột, q=chữ tìm, kèm các bộ lọc cột khác. */
export async function GET(req: NextRequest) {
  const user = await getSession();
  if (!user) return new Response('Chưa đăng nhập', { status: 401 });
  const sp = req.nextUrl.searchParams;
  const m = sp.get('m') as FilterModule;
  const col = sp.get('col') ?? '';
  if (!MODULES.includes(m)) return new Response('Module không hợp lệ', { status: 400 });

  const p: Record<string, string[]> = {};
  for (const k of new Set(sp.keys())) if (!['m', 'col', 'q'].includes(k)) p[k] = sp.getAll(k);
  const values = await distinctValues(user, m, col, p, (sp.get('q') ?? '').replace(/\u0000/g, '').trim().slice(0, 80));
  if (!values) return new Response('Không có quyền hoặc cột không hợp lệ', { status: 403 });
  return Response.json({ values, truncated: values.length >= 300 });
}
