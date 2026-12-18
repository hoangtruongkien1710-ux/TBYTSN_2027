import 'server-only';
import { aliasedTable, and, asc, count, desc, eq, gte, lte, sql, type SQL } from 'drizzle-orm';
import { db } from '@/db/client';
import { deNghiSua, hoSoKiemDinh, khoa, lichSuThietBi, nhatKy, thietBi, users } from '@/db/schema';
import { deviceDefs, filterConds, inspectionDefs, repairDefs } from './filters';
import type { SessionUser } from './session';
import { daysFromToday } from './utils';

export type SP = Record<string, string | string[] | undefined>;
/** Bỏ ký tự NUL (PostgreSQL không nhận) */
export const clean = (s: string) => s.replace(/\u0000/g, '').trim();
export const sp = (p: SP, k: string) => {
  const v = p[k];
  return clean((Array.isArray(v) ? v[0] : v) ?? '');
};
/** Tham số ngày: chỉ nhận YYYY-MM-DD hợp lệ, sai thì coi như không lọc */
export const dateParam = (p: SP, k: string) => {
  const s = sp(p, k);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
  const d = new Date(s + 'T00:00:00Z');
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? '' : s;
};
/** Thoát ký tự đặc biệt của LIKE để tìm đúng chữ người dùng gõ (100%, a_b, \) */
export const likeEscape = (s: string) => s.replace(/[\\%_]/g, (c) => '\\' + c);

function paging(p: SP) {
  if (sp(p, '__all') === '1') return { size: 100000, page: 1, offset: 0 };
  const size = [20, 50, 100].includes(Number(sp(p, 'size'))) ? Number(sp(p, 'size')) : 20;
  const page = Math.min(100000, Math.max(1, Math.trunc(Number(sp(p, 'page'))) || 1));
  return { size, page, offset: (page - 1) * size };
}

/** Tìm không dấu trên nhiều cột */
function search(q: string, cols: SQL[]): SQL | undefined {
  if (!q) return undefined;
  const like = `%${likeEscape(q)}%`;
  return sql`(${sql.join(cols.map((c) => sql`unaccent(coalesce(${c}::text,'')) ilike unaccent(${like})`), sql` or `)})`;
}

const eqIf = <T>(col: Parameters<typeof eq>[0], v: T | '' | null | undefined) => (v === '' || v === null || v === undefined ? undefined : eq(col, v as never));

export async function listKhoa() {
  return db.select().from(khoa).orderBy(asc(khoa.ten_khoa));
}

// ───────────── Thiết bị ─────────────
export async function listDevices(user: SessionUser, p: SP) {
  const { size, page, offset } = paging(p);
  const defs = await deviceDefs();
  const where = and(
    user.isAdmin ? undefined : eq(thietBi.khoa_id, user.khoa_id ?? -1),
    ...filterConds(defs, p),
    search(sp(p, 'q'), [sql`${thietBi.ma_tb}`, sql`${thietBi.ten_tb}`, sql`${thietBi.model}`, sql`${thietBi.serial}`, sql`${thietBi.hang_sx}`, sql`${thietBi.nhom}`, sql`${thietBi.thong_tin_them}`]),
  );
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        d: thietBi,
        ten_khoa: khoa.ten_khoa,
        inspectionCount: sql<number>`(select count(*)::int from ho_so_kiem_dinh h where h.thiet_bi_id = ${thietBi.id})`,
      })
      .from(thietBi)
      .innerJoin(khoa, eq(thietBi.khoa_id, khoa.id))
      .where(where)
      .orderBy(asc(thietBi.ma_tb))
      .limit(size)
      .offset(offset),
    db.select({ total: count() }).from(thietBi).where(where),
  ]);
  return { rows: rows.map((r) => ({ ...r.d, ten_khoa: r.ten_khoa, inspectionCount: r.inspectionCount })), total, page, size };
}

export async function getDevice(user: SessionUser, id: number) {
  const [r] = await db
    .select({ d: thietBi, ten_khoa: khoa.ten_khoa })
    .from(thietBi)
    .innerJoin(khoa, eq(thietBi.khoa_id, khoa.id))
    .where(eq(thietBi.id, id));
  if (!r) return null;
  if (!user.isAdmin && r.d.khoa_id !== user.khoa_id) return null;
  const [repairs, inspections, [{ n }], moves, khoaRows] = await Promise.all([
    db.select().from(deNghiSua).where(eq(deNghiSua.thiet_bi_id, id)).orderBy(desc(deNghiSua.ngay_de_nghi), desc(deNghiSua.id)),
    user.isAdmin ? db.select().from(hoSoKiemDinh).where(eq(hoSoKiemDinh.thiet_bi_id, id)).orderBy(desc(hoSoKiemDinh.ngay_kd)) : Promise.resolve([]),
    db.select({ n: count() }).from(hoSoKiemDinh).where(eq(hoSoKiemDinh.thiet_bi_id, id)),
    db.select().from(lichSuThietBi).where(eq(lichSuThietBi.thiet_bi_id, id)).orderBy(desc(lichSuThietBi.ngay), desc(lichSuThietBi.id)),
    db.select({ id: khoa.id, ten_khoa: khoa.ten_khoa }).from(khoa),
  ]);
  const tenKhoa = new Map(khoaRows.map((k) => [k.id, k.ten_khoa]));
  const history = moves.map((m) => ({ ...m, tu_khoa: m.tu_khoa_id ? tenKhoa.get(m.tu_khoa_id) ?? '' : '', den_khoa: tenKhoa.get(m.den_khoa_id) ?? '' }));
  return { ...r.d, ten_khoa: r.ten_khoa, repairs, inspections, inspectionCount: n, history };
}

/** Danh sách rút gọn cho ô chọn thiết bị */
export async function deviceOptions(user: SessionUser, onlyInspection = false) {
  return db
    .select({ id: thietBi.id, ma_tb: thietBi.ma_tb, ten_tb: thietBi.ten_tb, model: thietBi.model, serial: thietBi.serial, ten_khoa: khoa.ten_khoa })
    .from(thietBi)
    .innerJoin(khoa, eq(thietBi.khoa_id, khoa.id))
    .where(and(user.isAdmin ? undefined : eq(thietBi.khoa_id, user.khoa_id ?? -1), onlyInspection ? eq(thietBi.loai_kd, 'Cần kiểm định') : undefined))
    .orderBy(asc(thietBi.ma_tb));
}

// ───────────── Sửa chữa ─────────────
const nguoiCapNhat = aliasedTable(users, 'nguoi_cap_nhat');

export async function listRepairs(user: SessionUser, p: SP) {
  const { size, page, offset } = paging(p);
  const where = and(
    user.isAdmin ? undefined : eq(deNghiSua.khoa_id, user.khoa_id ?? -1),
    ...filterConds(await repairDefs(), p),
    dateParam(p, 'tu') ? gte(deNghiSua.ngay_de_nghi, dateParam(p, 'tu')) : undefined,
    dateParam(p, 'den') ? lte(deNghiSua.ngay_de_nghi, dateParam(p, 'den')) : undefined,
    search(sp(p, 'q'), [sql`${deNghiSua.so_phieu}`, sql`${thietBi.ma_tb}`, sql`${thietBi.ten_tb}`, sql`${thietBi.model}`, sql`${thietBi.serial}`, sql`${deNghiSua.tinh_trang_hong}`, sql`${deNghiSua.nguoi_yeu_cau}`, sql`${deNghiSua.thong_tin_them}`]),
  );
  const base = db
    .select({ r: deNghiSua, ma_tb: thietBi.ma_tb, ten_tb: thietBi.ten_tb, model: thietBi.model, serial: thietBi.serial, nhom: thietBi.nhom, hang_sx: thietBi.hang_sx, ten_khoa: khoa.ten_khoa, nguoi_cap_nhat: nguoiCapNhat.username })
    .from(deNghiSua)
    .innerJoin(thietBi, eq(deNghiSua.thiet_bi_id, thietBi.id))
    .innerJoin(khoa, eq(deNghiSua.khoa_id, khoa.id))
    .leftJoin(nguoiCapNhat, eq(deNghiSua.nguoi_cap_nhat_id, nguoiCapNhat.id));
  const [rows, [{ total }]] = await Promise.all([
    base.where(where).orderBy(desc(deNghiSua.ngay_de_nghi), desc(deNghiSua.id)).limit(size).offset(offset),
    db.select({ total: count() }).from(deNghiSua).innerJoin(thietBi, eq(deNghiSua.thiet_bi_id, thietBi.id)).where(where),
  ]);
  return { rows: rows.map(({ r, ...x }) => ({ ...r, ...x })), total, page, size };
}

export async function getRepair(user: SessionUser, id: number) {
  const rows = await db
    .select({ r: deNghiSua, d: thietBi, ten_khoa: khoa.ten_khoa, nguoi_tao: users.username })
    .from(deNghiSua)
    .innerJoin(thietBi, eq(deNghiSua.thiet_bi_id, thietBi.id))
    .innerJoin(khoa, eq(deNghiSua.khoa_id, khoa.id))
    .leftJoin(users, eq(deNghiSua.nguoi_tao_id, users.id))
    .where(eq(deNghiSua.id, id));
  const x = rows[0];
  if (!x || (!user.isAdmin && x.r.khoa_id !== user.khoa_id)) return null;
  return { ...x.r, device: x.d, ten_khoa: x.ten_khoa, nguoi_tao: x.nguoi_tao };
}

// ───────────── Kiểm định ─────────────
export async function listInspections(p: SP) {
  const { size, page, offset } = paging(p);
  const where = and(
    ...filterConds(await inspectionDefs(), p),
    dateParam(p, 'tu') ? gte(hoSoKiemDinh.ngay_kd, dateParam(p, 'tu')) : undefined,
    dateParam(p, 'den') ? lte(hoSoKiemDinh.ngay_kd, dateParam(p, 'den')) : undefined,
    search(sp(p, 'q'), [sql`${thietBi.ma_tb}`, sql`${thietBi.ten_tb}`, sql`${thietBi.model}`, sql`${thietBi.serial}`, sql`${hoSoKiemDinh.don_vi_kd}`, sql`${hoSoKiemDinh.thong_tin_them}`]),
  );
  const [rows, [{ total }], years] = await Promise.all([
    db
      .select({ h: hoSoKiemDinh, ma_tb: thietBi.ma_tb, ten_tb: thietBi.ten_tb, model: thietBi.model, serial: thietBi.serial, ten_khoa: khoa.ten_khoa })
      .from(hoSoKiemDinh)
      .innerJoin(thietBi, eq(hoSoKiemDinh.thiet_bi_id, thietBi.id))
      .innerJoin(khoa, eq(thietBi.khoa_id, khoa.id))
      .where(where)
      .orderBy(desc(hoSoKiemDinh.ngay_kd), desc(hoSoKiemDinh.id))
      .limit(size)
      .offset(offset),
    db.select({ total: count() }).from(hoSoKiemDinh).innerJoin(thietBi, eq(hoSoKiemDinh.thiet_bi_id, thietBi.id)).where(where),
    db.selectDistinct({ y: hoSoKiemDinh.nam_kd }).from(hoSoKiemDinh).orderBy(desc(hoSoKiemDinh.nam_kd)),
  ]);
  return { rows: rows.map(({ h, ...x }) => ({ ...h, ...x })), total, page, size, years: years.map((y) => y.y).filter(Boolean) as number[] };
}

export async function getInspection(id: number) {
  const [x] = await db
    .select({ h: hoSoKiemDinh, ma_tb: thietBi.ma_tb, ten_tb: thietBi.ten_tb, model: thietBi.model, serial: thietBi.serial, ten_khoa: khoa.ten_khoa })
    .from(hoSoKiemDinh)
    .innerJoin(thietBi, eq(hoSoKiemDinh.thiet_bi_id, thietBi.id))
    .innerJoin(khoa, eq(thietBi.khoa_id, khoa.id))
    .where(eq(hoSoKiemDinh.id, id));
  return x ? { ...x.h, ma_tb: x.ma_tb, ten_tb: x.ten_tb, model: x.model, serial: x.serial, ten_khoa: x.ten_khoa } : null;
}

// ───────────── Người dùng, nhật ký ─────────────
export async function listUsers(p: SP) {
  const where = and(
    eqIf(users.vai_tro, sp(p, 'vai_tro')),
    eqIf(users.trang_thai, sp(p, 'trang_thai')),
    search(sp(p, 'q'), [sql`${users.username}`, sql`${users.ten_khoa}`, sql`${users.ho_ten}`, sql`${khoa.ma_khoa}`]),
  );
  return db
    .select({
      id: users.id, username: users.username, ho_ten: users.ho_ten, ten_khoa: users.ten_khoa, khoa_id: users.khoa_id,
      ma_khoa: khoa.ma_khoa, vai_tro: users.vai_tro, trang_thai: users.trang_thai, last_login: users.last_login, phai_doi_mk: users.phai_doi_mk, mat_khau_cap: users.mat_khau_cap,
    })
    .from(users)
    .leftJoin(khoa, eq(users.khoa_id, khoa.id))
    .where(where)
    .orderBy(asc(users.id));
}

export async function listLogs(p: SP) {
  const { size, page, offset } = paging(p);
  const where = and(
    eqIf(nhatKy.hanh_dong, sp(p, 'hanh_dong')),
    eqIf(nhatKy.doi_tuong, sp(p, 'doi_tuong')),
    dateParam(p, 'tu') ? gte(nhatKy.thoi_gian, new Date(dateParam(p, 'tu') + 'T00:00:00+07:00')) : undefined,
    dateParam(p, 'den') ? lte(nhatKy.thoi_gian, new Date(dateParam(p, 'den') + 'T23:59:59+07:00')) : undefined,
    search(sp(p, 'q'), [sql`${nhatKy.username}`, sql`${nhatKy.noi_dung}`]),
  );
  const [rows, [{ total }], actions] = await Promise.all([
    db.select().from(nhatKy).where(where).orderBy(desc(nhatKy.thoi_gian), desc(nhatKy.id)).limit(size).offset(offset),
    db.select({ total: count() }).from(nhatKy).where(where),
    db.selectDistinct({ a: nhatKy.hanh_dong }).from(nhatKy).orderBy(asc(nhatKy.hanh_dong)),
  ]);
  return { rows, total, page, size, actions: actions.map((a) => a.a) };
}

// ───────────── Tổng quan ─────────────
export type Alert = { type: 'danger' | 'warning'; title: string; text: string; href: string };

export async function dashboard(user: SessionUser) {
  const scope = user.isAdmin ? undefined : eq(thietBi.khoa_id, user.khoa_id ?? -1);
  const repairScope = user.isAdmin ? undefined : eq(deNghiSua.khoa_id, user.khoa_id ?? -1);

  const [devices, byKhoa, byStatus, byProgress, recent] = await Promise.all([
    db
      .select({
        id: thietBi.id, ma_tb: thietBi.ma_tb, ten_tb: thietBi.ten_tb, model: thietBi.model, serial: thietBi.serial,
        tinh_trang: thietBi.tinh_trang, tinh_trang_bh: thietBi.tinh_trang_bh, ngay_het_bh: thietBi.ngay_het_bh,
        loai_kd: thietBi.loai_kd, ngay_kd_cuoi: thietBi.ngay_kd_cuoi, ngay_kd_tiep: thietBi.ngay_kd_tiep, ket_qua_kd: thietBi.ket_qua_kd,
      })
      .from(thietBi)
      .where(scope),
    db.select({ k: khoa.ten_khoa, n: count() }).from(thietBi).innerJoin(khoa, eq(thietBi.khoa_id, khoa.id)).where(scope).groupBy(khoa.ten_khoa).orderBy(desc(count())),
    db.select({ k: thietBi.tinh_trang, n: count() }).from(thietBi).where(scope).groupBy(thietBi.tinh_trang).orderBy(desc(count())),
    db.select({ k: deNghiSua.tien_do, n: count() }).from(deNghiSua).where(repairScope).groupBy(deNghiSua.tien_do),
    db
      .select({ id: deNghiSua.id, so_phieu: deNghiSua.so_phieu, ma_tb: thietBi.ma_tb, ten_tb: thietBi.ten_tb, ten_khoa: khoa.ten_khoa, ngay_de_nghi: deNghiSua.ngay_de_nghi, tien_do: deNghiSua.tien_do, muc_do_uu_tien: deNghiSua.muc_do_uu_tien })
      .from(deNghiSua)
      .innerJoin(thietBi, eq(deNghiSua.thiet_bi_id, thietBi.id))
      .innerJoin(khoa, eq(deNghiSua.khoa_id, khoa.id))
      .where(repairScope)
      .orderBy(desc(deNghiSua.ngay_de_nghi), desc(deNghiSua.id))
      .limit(8),
  ]);

  const alerts: Alert[] = [];
  for (const d of devices) {
    const label = [d.ma_tb, d.ten_tb, d.model && `Model: ${d.model}`, d.serial && `Serial: ${d.serial}`].filter(Boolean).join(' · ');
    const href = `/thiet-bi/${d.id}`;
    const bh = daysFromToday(d.ngay_het_bh);
    if (bh !== null && bh <= 60) alerts.push({ type: bh < 0 ? 'danger' : 'warning', title: 'Bảo hành', text: label + (bh < 0 ? ' đã hết bảo hành' : ` còn ${bh} ngày bảo hành`), href });
    if (user.isAdmin && d.loai_kd === 'Cần kiểm định') {
      if (d.ket_qua_kd === 'Không đạt') alerts.push({ type: 'danger', title: 'Kiểm định không đạt', text: label + ' có kết quả kiểm định gần nhất: Không đạt', href });
      const kd = daysFromToday(d.ngay_kd_tiep);
      if (!d.ngay_kd_cuoi) alerts.push({ type: 'danger', title: 'Kiểm định', text: label + ' chưa có hồ sơ kiểm định', href });
      else if (kd !== null && kd <= 90) alerts.push({ type: kd < 0 ? 'danger' : 'warning', title: 'Kiểm định', text: label + (kd < 0 ? ' đã quá hạn kiểm định' : ` còn ${kd} ngày đến hạn kiểm định`), href });
    }
  }
  alerts.sort((a, b) => (a.type === b.type ? 0 : a.type === 'danger' ? -1 : 1));

  const repairing = byProgress.filter((x) => !/Hoàn thành|Đã đóng/.test(x.k)).reduce((s, x) => s + x.n, 0);
  return {
    cards: {
      total: devices.length,
      normal: devices.filter((x) => x.tinh_trang === 'Hoạt động bình thường').length,
      broken: devices.filter((x) => /Báo hỏng|Hỏng một phần/.test(x.tinh_trang)).length,
      repairing,
      warranty: devices.filter((x) => x.tinh_trang_bh === 'Còn bảo hành').length,
      inspect: devices.filter((x) => x.loai_kd === 'Cần kiểm định').length,
    },
    byKhoa, byStatus, byProgress, recent,
    alerts: alerts.slice(0, 50),
    alertTotal: alerts.length,
  };
}
