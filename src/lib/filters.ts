import 'server-only';
import { and, eq, sql, type SQL } from 'drizzle-orm';
import { db } from '@/db/client';
import { deNghiSua, hoSoKiemDinh, khoa, thietBi } from '@/db/schema';
import { listCustomFields, type DoiTuong } from './settings';
import type { SessionUser } from './session';

export type SP = Record<string, string | string[] | undefined>;
export const BLANK = '__blank';

/** Tất cả giá trị của một tham số lọc (lọc nhiều giá trị kiểu Excel: ?key=a&key=b) */
export const mv = (p: SP, k: string): string[] => {
  const v = p[k];
  return (Array.isArray(v) ? v : v ? [v] : []).map((x) => x.replace(/\u0000/g, '').trim()).filter(Boolean);
};

/** Một cột có thể lọc: expr là giá trị so sánh (dạng text), label là chữ hiển thị trong danh sách chọn */
export type FilterDef = { expr: SQL; label?: SQL };
export type Defs = Record<string, FilterDef>;

const t = (c: unknown) => sql`${c}::text`;

export const DEVICE_DEFS: Defs = {
  ma_tb: { expr: t(thietBi.ma_tb) }, ten_tb: { expr: t(thietBi.ten_tb) }, model: { expr: t(thietBi.model) }, serial: { expr: t(thietBi.serial) },
  nhom: { expr: t(thietBi.nhom) }, hang_sx: { expr: t(thietBi.hang_sx) },
  khoa: { expr: t(thietBi.khoa_id), label: sql`${khoa.ten_khoa}` },
  nguon_goc_tb: { expr: t(thietBi.nguon_goc_tb) }, tinh_trang: { expr: t(thietBi.tinh_trang) }, tinh_trang_bh: { expr: t(thietBi.tinh_trang_bh) },
  loai_kd: { expr: t(thietBi.loai_kd) }, ket_qua_kd: { expr: t(thietBi.ket_qua_kd) },
};
export const REPAIR_DEFS: Defs = {
  so_phieu: { expr: t(deNghiSua.so_phieu) }, ma_tb: { expr: t(thietBi.ma_tb) }, ten_tb: { expr: t(thietBi.ten_tb) }, model: { expr: t(thietBi.model) }, serial: { expr: t(thietBi.serial) },
  khoa: { expr: t(deNghiSua.khoa_id), label: sql`${khoa.ten_khoa}` },
  uu_tien: { expr: t(deNghiSua.muc_do_uu_tien) }, tien_do: { expr: t(deNghiSua.tien_do) }, tinh_trang_cuoi: { expr: t(deNghiSua.tinh_trang_cuoi) },
};
export const INSPECTION_DEFS: Defs = {
  ma_tb: { expr: t(thietBi.ma_tb) }, ten_tb: { expr: t(thietBi.ten_tb) }, model: { expr: t(thietBi.model) }, serial: { expr: t(thietBi.serial) },
  khoa: { expr: t(thietBi.khoa_id), label: sql`${khoa.ten_khoa}` },
  ket_qua: { expr: t(hoSoKiemDinh.ket_qua) }, nam: { expr: t(hoSoKiemDinh.nam_kd) }, don_vi_kd: { expr: t(hoSoKiemDinh.don_vi_kd) },
};

/** Thêm các trường tuỳ chỉnh (cf_*) vào danh sách cột lọc */
async function withCustom(base: Defs, doiTuong: DoiTuong, json: SQL): Promise<Defs> {
  const defs: Defs = { ...base };
  for (const f of await listCustomFields(true, doiTuong)) {
    const expr = sql`(${json} ->> ${f.ma}::text)`;
    defs[f.ma] = { expr, label: f.kieu === 'checkbox' ? sql`case when ${expr} = 'true' then 'Có' when ${expr} = 'false' then 'Không' else ${expr} end` : undefined };
  }
  return defs;
}
export const deviceDefs = () => withCustom(DEVICE_DEFS, 'thiet_bi', sql`${thietBi.thong_tin_them}`);
export const repairDefs = () => withCustom(REPAIR_DEFS, 'sua_chua', sql`${deNghiSua.thong_tin_them}`);
export const inspectionDefs = () => withCustom(INSPECTION_DEFS, 'kiem_dinh', sql`${hoSoKiemDinh.thong_tin_them}`);

/** Điều kiện WHERE từ các tham số lọc (mỗi cột: giá trị nằm trong danh sách đã chọn) */
export function filterConds(defs: Defs, p: SP, skip?: string): (SQL | undefined)[] {
  return Object.entries(defs).map(([key, def]) => {
    if (key === skip) return undefined;
    const vals = mv(p, key);
    if (!vals.length) return undefined;
    const blank = vals.includes(BLANK);
    const list = vals.filter((v) => v !== BLANK);
    const parts: SQL[] = [];
    if (list.length) parts.push(sql`coalesce(${def.expr}, '') in (${sql.join(list.map((v) => sql`${v}`), sql`, `)})`);
    if (blank) parts.push(sql`coalesce(${def.expr}, '') = ''`);
    return sql`(${sql.join(parts, sql` or `)})`;
  });
}

export type FilterModule = 'thiet-bi' | 'sua-chua' | 'kiem-dinh';

/** Giá trị khác nhau của một cột (cho hộp lọc kiểu Excel), áp các bộ lọc cột khác đang bật */
export async function distinctValues(user: SessionUser, module: FilterModule, col: string, p: SP, q: string) {
  const defs = module === 'thiet-bi' ? await deviceDefs() : module === 'sua-chua' ? await repairDefs() : await inspectionDefs();
  const def = defs[col];
  if (!def) return null;
  if (module === 'kiem-dinh' && !user.isAdmin) return null;

  const text = def.label ?? def.expr;
  const scope =
    user.isAdmin ? undefined
      : module === 'sua-chua' ? eq(deNghiSua.khoa_id, user.khoa_id ?? -1)
        : eq(thietBi.khoa_id, user.khoa_id ?? -1);
  const where = and(
    scope,
    ...filterConds(defs, p, col),
    q ? sql`unaccent(coalesce(${text}, '')) ilike unaccent(${'%' + q.replace(/[\\%_]/g, (c) => '\\' + c) + '%'})` : undefined,
  );

  const sel = { v: sql<string>`coalesce(${def.expr}, '')`, l: sql<string>`coalesce(${text}, '')`, n: sql<number>`count(*)::int` };
  const base = db.select(sel);
  const rows =
    module === 'thiet-bi'
      ? await base.from(thietBi).innerJoin(khoa, eq(thietBi.khoa_id, khoa.id)).where(where).groupBy(sql`1`, sql`2`).orderBy(sql`2`).limit(300)
      : module === 'sua-chua'
        ? await base.from(deNghiSua).innerJoin(thietBi, eq(deNghiSua.thiet_bi_id, thietBi.id)).innerJoin(khoa, eq(deNghiSua.khoa_id, khoa.id)).where(where).groupBy(sql`1`, sql`2`).orderBy(sql`2`).limit(300)
        : await base.from(hoSoKiemDinh).innerJoin(thietBi, eq(hoSoKiemDinh.thiet_bi_id, thietBi.id)).innerJoin(khoa, eq(thietBi.khoa_id, khoa.id)).where(where).groupBy(sql`1`, sql`2`).orderBy(sql`2`).limit(300);
  return rows.map((r) => (r.v === '' ? { v: BLANK, l: '(Trống)', n: r.n } : { v: r.v, l: r.l, n: r.n }));
}
