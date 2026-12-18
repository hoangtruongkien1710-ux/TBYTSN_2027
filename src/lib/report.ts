import 'server-only';
import { and, eq, gte, lte } from 'drizzle-orm';
import { db } from '@/db/client';
import { deNghiSua, hoSoKiemDinh, khoa, thietBi } from '@/db/schema';
import type { SessionUser } from './session';
import { today } from './utils';

export type Count = { k: string; n: number };
const tally = (items: (string | null | undefined)[], blank = '(Chưa nhập)'): Count[] => {
  const m = new Map<string, number>();
  for (const i of items) m.set(i || blank, (m.get(i || blank) ?? 0) + 1);
  return [...m].map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n);
};
const days = (a: string, b: string) => Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / 86400000);

export const KD_STATE = ['Quá hạn', 'Sắp đến hạn (90 ngày)', 'Còn hạn', 'Chưa kiểm định', 'Không đạt'] as const;

export async function buildReport(user: SessionUser, nam: number, khoaParam: number | null) {
  const khoaId = user.isAdmin ? khoaParam : user.khoa_id ?? -1;
  const now = today();

  const devs = await db
    .select({
      id: thietBi.id, khoa_id: thietBi.khoa_id, ten_khoa: khoa.ten_khoa, tinh_trang: thietBi.tinh_trang, tinh_trang_bh: thietBi.tinh_trang_bh,
      loai_kd: thietBi.loai_kd, ket_qua_kd: thietBi.ket_qua_kd, ngay_kd_tiep: thietBi.ngay_kd_tiep, nguon_goc_tb: thietBi.nguon_goc_tb,
    })
    .from(thietBi)
    .innerJoin(khoa, eq(thietBi.khoa_id, khoa.id))
    .where(khoaId ? eq(thietBi.khoa_id, khoaId) : undefined);

  const repairs = await db
    .select({
      id: deNghiSua.id, thiet_bi_id: deNghiSua.thiet_bi_id, ten_khoa: khoa.ten_khoa, ma_tb: thietBi.ma_tb, ten_tb: thietBi.ten_tb,
      ngay: deNghiSua.ngay_de_nghi, xong: deNghiSua.ngay_hoan_thanh, tien_do: deNghiSua.tien_do, chi_phi: deNghiSua.chi_phi,
      uu_tien: deNghiSua.muc_do_uu_tien, phuong_an: deNghiSua.phuong_an,
    })
    .from(deNghiSua)
    .innerJoin(thietBi, eq(deNghiSua.thiet_bi_id, thietBi.id))
    .innerJoin(khoa, eq(deNghiSua.khoa_id, khoa.id))
    .where(and(khoaId ? eq(deNghiSua.khoa_id, khoaId) : undefined, gte(deNghiSua.ngay_de_nghi, `${nam}-01-01`), lte(deNghiSua.ngay_de_nghi, `${nam}-12-31`)));

  const inspections = user.isAdmin
    ? await db
        .select({ ngay: hoSoKiemDinh.ngay_kd, ket_qua: hoSoKiemDinh.ket_qua })
        .from(hoSoKiemDinh)
        .innerJoin(thietBi, eq(hoSoKiemDinh.thiet_bi_id, thietBi.id))
        .where(and(khoaId ? eq(thietBi.khoa_id, khoaId) : undefined, gte(hoSoKiemDinh.ngay_kd, `${nam}-01-01`), lte(hoSoKiemDinh.ngay_kd, `${nam}-12-31`)))
    : [];

  // Các năm có dữ liệu
  const yearSet = new Set<number>([new Date().getFullYear(), nam]);
  for (const r of await db.select({ d: deNghiSua.ngay_de_nghi }).from(deNghiSua)) yearSet.add(+r.d.slice(0, 4));
  for (const r of await db.select({ d: hoSoKiemDinh.ngay_kd }).from(hoSoKiemDinh)) yearSet.add(+r.d.slice(0, 4));
  const years = [...yearSet].sort((a, b) => b - a);

  // Thiết bị
  const needKd = devs.filter((d) => d.loai_kd === 'Cần kiểm định');
  const kdState = (d: (typeof devs)[number]): (typeof KD_STATE)[number] => {
    if (d.ket_qua_kd === 'Chưa kiểm định' || !d.ngay_kd_tiep) return 'Chưa kiểm định';
    if (d.ket_qua_kd === 'Không đạt') return 'Không đạt';
    const left = days(now, d.ngay_kd_tiep);
    return left < 0 ? 'Quá hạn' : left <= 90 ? 'Sắp đến hạn (90 ngày)' : 'Còn hạn';
  };
  const kdCounts = KD_STATE.map((k) => ({ k, n: needKd.filter((d) => kdState(d) === k).length }));

  const byKhoa = new Map<string, Map<string, number>>();
  for (const d of devs) {
    const m = byKhoa.get(d.ten_khoa) ?? new Map<string, number>();
    m.set(d.tinh_trang, (m.get(d.tinh_trang) ?? 0) + 1);
    byKhoa.set(d.ten_khoa, m);
  }
  const khoaRows = [...byKhoa].map(([ten, m]) => ({ ten, total: [...m.values()].reduce((a, b) => a + b, 0), parts: Object.fromEntries(m) as Record<string, number> })).sort((a, b) => b.total - a.total);

  // Sửa chữa theo tháng
  const month = Array.from({ length: 12 }, (_, i) => ({ m: i + 1, n: 0, cost: 0, done: 0 }));
  let cost = 0;
  const durations: number[] = [];
  for (const r of repairs) {
    const i = +r.ngay.slice(5, 7) - 1;
    month[i].n++;
    const c = r.chi_phi ? Number(r.chi_phi) : 0;
    month[i].cost += c;
    cost += c;
    if (r.tien_do === 'Hoàn thành' || r.tien_do === 'Đã đóng') month[i].done++;
    if (r.xong) durations.push(Math.max(0, days(r.ngay, r.xong)));
  }
  const open = repairs.filter((r) => r.tien_do !== 'Hoàn thành' && r.tien_do !== 'Đã đóng').length;

  const topMap = new Map<number, { ma: string; ten: string; khoa: string; n: number; cost: number }>();
  for (const r of repairs) {
    const t = topMap.get(r.thiet_bi_id) ?? { ma: r.ma_tb, ten: r.ten_tb, khoa: r.ten_khoa, n: 0, cost: 0 };
    t.n++;
    t.cost += r.chi_phi ? Number(r.chi_phi) : 0;
    topMap.set(r.thiet_bi_id, t);
  }
  const costByKhoaMap = new Map<string, number>();
  for (const r of repairs) costByKhoaMap.set(r.ten_khoa, (costByKhoaMap.get(r.ten_khoa) ?? 0) + (r.chi_phi ? Number(r.chi_phi) : 0));

  const inspMonth = Array.from({ length: 12 }, (_, i) => ({ m: i + 1, dat: 0, khong: 0 }));
  for (const h of inspections) inspMonth[+h.ngay.slice(5, 7) - 1][h.ket_qua === 'Đạt' ? 'dat' : 'khong']++;

  const normal = devs.filter((d) => d.tinh_trang === 'Hoạt động bình thường').length;
  return {
    nam, years, khoaRows, scopeCount: devs.length,
    kpi: {
      total: devs.length,
      normalPct: devs.length ? Math.round((normal / devs.length) * 100) : 0,
      repairs: repairs.length, open, cost,
      avgDays: durations.length ? Math.round((durations.reduce((a, b) => a + b, 0) / durations.length) * 10) / 10 : null,
      needKd: needKd.length,
      kdOverdue: kdCounts[0].n,
      inspections: inspections.length,
    },
    byStatus: tally(devs.map((d) => d.tinh_trang)),
    byWarranty: tally(devs.map((d) => d.tinh_trang_bh), 'Chưa xác định'),
    byOrigin: tally(devs.map((d) => d.nguon_goc_tb)),
    kdCounts, month, inspMonth,
    byProgress: tally(repairs.map((r) => r.tien_do)),
    byPriority: tally(repairs.map((r) => r.uu_tien)),
    byMethod: tally(repairs.map((r) => r.phuong_an), 'Chưa xác định'),
    top: [...topMap.values()].sort((a, b) => b.n - a.n || b.cost - a.cost).slice(0, 8),
    costByKhoa: [...costByKhoaMap].map(([k, n]) => ({ k, n })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n),
  };
}
