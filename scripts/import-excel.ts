/**
 * Nhập dữ liệu từ file Excel tải về từ Google Sheet cũ (APP_SAN_NHI.xlsx).
 *   npm run import:excel -- "C:\duong-dan\APP_SAN_NHI.xlsx" [--reset]
 * --reset: xoá sạch dữ liệu hiện có trước khi nhập.
 * Mật khẩu cũ được mã hoá bcrypt; mọi tài khoản bị yêu cầu đổi mật khẩu lần đầu.
 */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import ExcelJS from 'exceljs';
import { drizzle } from 'drizzle-orm/postgres-js';
import { sql } from 'drizzle-orm';
import postgres from 'postgres';
import * as s from '../src/db/schema';

const file = process.argv.slice(2).find((a) => !a.startsWith('--'));
const reset = process.argv.includes('--reset');
if (!file) {
  console.error('Cách dùng: npm run import:excel -- <file.xlsx> [--reset]');
  process.exit(1);
}

const client = postgres(process.env.DATABASE_URL ?? 'postgres://tbyt:tbyt_dev_password@localhost:5433/tbyt', { max: 1, onnotice: () => {} });
const db = drizzle(client, { schema: s });
const warn: string[] = [];

type Row = Record<string, unknown>;

function readSheet(wb: ExcelJS.Workbook, name: string): Row[] {
  const ws = wb.getWorksheet(name);
  if (!ws) { warn.push(`Không có sheet ${name}`); return []; }
  const header: string[] = [];
  ws.getRow(1).eachCell((c, i) => { header[i] = String(c.value ?? '').trim().replace(/^\uFEFF/, ''); });
  const out: Row[] = [];
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const o: Row = { _row: n };
    let has = false;
    header.forEach((h, i) => {
      if (!h) return;
      let v = row.getCell(i).value as unknown;
      if (v && typeof v === 'object' && !(v instanceof Date)) {
        const x = v as { text?: string; result?: unknown; hyperlink?: string; richText?: { text: string }[] };
        v = x.hyperlink ?? x.text ?? x.result ?? (x.richText ? x.richText.map((t) => t.text).join('') : null);
      }
      if (v !== null && v !== undefined && v !== '') has = true;
      o[h] = v;
    });
    if (has) out.push(o);
  });
  return out;
}

const txt = (v: unknown) => {
  if (v === null || v === undefined) return null;
  const t = String(v).replace(/\u00A0/g, ' ').trim();
  return t === '' ? null : t;
};
const num = (v: unknown) => {
  const t = txt(v);
  if (t === null) return null;
  const n = Number(t.replace(',', '.'));
  return Number.isFinite(n) ? Math.trunc(n) : null;
};
function dt(v: unknown, where: string): string | null {
  if (v === null || v === undefined || v === '') return null;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const t = String(v).trim();
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  warn.push(`${where}: ngày không đọc được "${t}" (bỏ trống)`);
  return null;
}
const ts = (v: unknown) => (v instanceof Date ? v : v ? new Date(String(v)) : null);
const validTs = (v: unknown) => { const d = ts(v); return d && !Number.isNaN(d.getTime()) ? d : undefined; };

function normLoaiKd(v: unknown) {
  const t = String(v ?? '').toLowerCase();
  if (t.includes('không')) return 'Không cần kiểm định';
  if (t.includes('cần') || t.includes('phải')) return 'Cần kiểm định';
  return 'Không cần kiểm định';
}

function maFromName(name: string) {
  const base = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'D').split(/\s+/).map((w) => w[0]?.toUpperCase() ?? '').join('');
  return base || 'KHOA';
}

async function main() {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file!);
  const usersRows = readSheet(wb, 'Users');
  const devRows = readSheet(wb, 'ThietBi');
  const repRows = readSheet(wb, 'DenghiSua');
  const insRows = readSheet(wb, 'HoSoKiemDinh');
  const logRows = readSheet(wb, 'NhatKy');
  console.log(`Đọc được: ${usersRows.length} tài khoản, ${devRows.length} thiết bị, ${repRows.length} phiếu sửa, ${insRows.length} hồ sơ KĐ, ${logRows.length} nhật ký`);

  await db.transaction(async (tx) => {
    if (reset) {
      await tx.execute(sql`truncate nhat_ky, ho_so_kiem_dinh, de_nghi_sua, thiet_bi, users, khoa, dang_nhap_sai restart identity cascade`);
      console.log('Đã xoá dữ liệu cũ (--reset)');
    }

    // 1. Khoa: từ Users (đơn vị sử dụng) + tên khoa xuất hiện trong ThietBi
    const khoaByName = new Map<string, number>();
    for (const k of await tx.select().from(s.khoa)) khoaByName.set(k.ten_khoa.toLowerCase(), k.id);
    const usedMa = new Set((await tx.select({ m: s.khoa.ma_khoa }).from(s.khoa)).map((x) => x.m));
    async function ensureKhoa(name: string, ma?: string | null) {
      const key = name.toLowerCase();
      if (khoaByName.has(key)) return khoaByName.get(key)!;
      let code = (ma || maFromName(name)).toUpperCase();
      for (let i = 2; usedMa.has(code); i++) code = `${(ma || maFromName(name)).toUpperCase()}${i}`;
      usedMa.add(code);
      const [k] = await tx.insert(s.khoa).values({ ma_khoa: code, ten_khoa: name }).returning();
      khoaByName.set(key, k.id);
      return k.id;
    }
    for (const u of usersRows) {
      if (txt(u.vai_tro) === 'don_vi_su_dung' && txt(u.ten_khoa)) await ensureKhoa(txt(u.ten_khoa)!, txt(u.ma_khoa));
    }
    for (const d of devRows) if (txt(d.khoa)) await ensureKhoa(txt(d.khoa)!);

    // 2. Users
    let nUser = 0;
    for (const u of usersRows) {
      const username = txt(u.username)?.toLowerCase();
      if (!username) continue;
      const pw = txt(u.password);
      if (!pw) { warn.push(`Users dòng ${u._row}: ${username} không có mật khẩu, bỏ qua`); continue; }
      const vai_tro = txt(u.vai_tro) === 'admin' ? 'admin' : 'don_vi_su_dung';
      const ten_khoa = txt(u.ten_khoa) ?? (vai_tro === 'admin' ? 'Phòng vật tư' : username);
      const khoa_id = vai_tro === 'admin' ? null : await ensureKhoa(ten_khoa, txt(u.ma_khoa));
      const trang = /kho[áa]|locked/i.test(String(u.trang_thai ?? '')) ? 'Khoá' : 'Hoạt động';
      await tx
        .insert(s.users)
        .values({
          username, vai_tro, ten_khoa, khoa_id, trang_thai: trang,
          password_hash: await bcrypt.hash(pw, 10),
          phai_doi_mk: true,
          mat_khau_cap: pw,
          last_login: validTs(u.last_login) ?? null,
          created_at: validTs(u.created_at),
        })
        .onConflictDoNothing();
      nUser++;
    }

    // 3. Thiết bị
    const devByMa = new Map<string, { id: number; khoa_id: number }>();
    for (const d of await tx.select({ id: s.thietBi.id, ma: s.thietBi.ma_tb, khoa_id: s.thietBi.khoa_id }).from(s.thietBi)) devByMa.set(d.ma, d);
    let nDev = 0;
    for (const d of devRows) {
      const ma = txt(d.ma_tb);
      const ten = txt(d.ten_tb);
      const khoaName = txt(d.khoa);
      if (!ma || !ten || !khoaName) { warn.push(`ThietBi dòng ${d._row}: thiếu mã/tên/khoa, bỏ qua`); continue; }
      if (devByMa.has(ma)) { warn.push(`ThietBi dòng ${d._row}: mã ${ma} trùng, bỏ qua`); continue; }
      const w = `ThietBi dòng ${d._row}`;
      const loai = normLoaiKd(d.loai_kd);
      const [row] = await tx
        .insert(s.thietBi)
        .values({
          ma_tb: ma, ten_tb: ten, khoa_id: await ensureKhoa(khoaName),
          nhom: txt(d.nhom), model: txt(d.model), serial: txt(d.serial), hang_sx: txt(d.hang_sx), nuoc_sx: txt(d.nuoc_sx),
          nam_sx: num(d.nam_sx), ngay_su_dung: dt(d.ngay_su_dung, w),
          tinh_trang: txt(d.tinh_trang) ?? 'Hoạt động bình thường', tinh_trang_bh: txt(d.tinh_trang_bh),
          ngay_bh: dt(d.ngay_bh, w), ngay_het_bh: dt(d.ngay_het_bh, w), don_vi_bh: txt(d.don_vi_bh),
          loai_kd: loai,
          ngay_kd_cuoi: loai === 'Cần kiểm định' ? dt(d.ngay_kd_cuoi, w) : null,
          ket_qua_kd: loai === 'Cần kiểm định' ? txt(d.ket_qua_kd) ?? 'Chưa kiểm định' : 'Không áp dụng',
          ngay_kd_tiep: loai === 'Cần kiểm định' ? dt(d.ngay_kd_tiep, w) : null,
          nguon_goc_tb: ['Máy mới', 'Máy đã qua sử dụng'].includes(txt(d.nguon_goc_tb) ?? '') ? txt(d.nguon_goc_tb)! : 'Chưa xác định',
          ghi_chu: txt(d.ghi_chu),
          created_at: validTs(d.created_at),
        })
        .returning({ id: s.thietBi.id, khoa_id: s.thietBi.khoa_id });
      devByMa.set(ma, row);
      nDev++;
    }

    // 4. Phiếu sửa chữa
    let nRep = 0;
    const counter: Record<string, number> = {};
    const sorted = [...repRows].sort((a, b) => String(dt(a.ngay_de_nghi, '') ?? '').localeCompare(String(dt(b.ngay_de_nghi, '') ?? '')));
    for (const r of sorted) {
      const ma = txt(r.ma_tb);
      const dev = ma ? devByMa.get(ma) : undefined;
      if (!dev) { warn.push(`DenghiSua dòng ${r._row}: không tìm thấy thiết bị ${ma}, bỏ qua`); continue; }
      const w = `DenghiSua dòng ${r._row}`;
      const ngay = dt(r.ngay_de_nghi, w) ?? new Date().toISOString().slice(0, 10);
      const y = ngay.slice(0, 4);
      counter[y] = (counter[y] ?? 0) + 1;
      await tx.insert(s.deNghiSua).values({
        so_phieu: `SC-${y}-${String(counter[y]).padStart(4, '0')}`,
        thiet_bi_id: dev.id, khoa_id: dev.khoa_id,
        tinh_trang_hong: txt(r.tinh_trang_hong), muc_do_uu_tien: txt(r.muc_do_uu_tien),
        nguoi_yeu_cau: txt(r.nguoi_yeu_cau), sdt_nguoi_yeu_cau: txt(r.sdt_nguoi_yeu_cau)?.replace(/^(\d{9})$/, '0$1') ?? null,
        ngay_de_nghi: ngay, tinh_trang_khao_sat: txt(r.tinh_trang_khao_sat), phuong_an: txt(r.phuong_an),
        don_vi_sua_chua: txt(r.don_vi_sua_chua), ngay_bat_dau_sua: dt(r.ngay_bat_dau_sua, w), ngay_hoan_thanh: dt(r.ngay_hoan_thanh, w),
        tien_do: txt(r.tien_do) ?? 'Mới tạo', tinh_trang_cuoi: txt(r.tinh_trang_cuoi), bao_hanh_sau_sua: txt(r.bao_hanh_sau_sua),
        ngay_bh_sau_sua: dt(r.ngay_bh_sau_sua, w), ngay_het_bh_sau_sua: dt(r.ngay_het_bh_sau_sua, w),
        noi_dung_sua: txt(r.noi_dung_sua), ghi_chu: txt(r.ghi_chu), created_at: validTs(r.created_at),
      });
      nRep++;
    }

    // 5. Hồ sơ kiểm định
    let nIns = 0;
    for (const h of insRows) {
      const ma = txt(h.ma_tb);
      const dev = ma ? devByMa.get(ma) : undefined;
      const w = `HoSoKiemDinh dòng ${h._row}`;
      const ngay = dt(h.ngay_kd, w);
      if (!dev || !ngay || !txt(h.ket_qua)) { warn.push(`${w}: thiếu thiết bị/ngày/kết quả, bỏ qua`); continue; }
      await tx.insert(s.hoSoKiemDinh).values({
        thiet_bi_id: dev.id, tan_suat: txt(h.tan_suat), lan_kd: num(h.lan_kd), ngay_kd: ngay, ket_qua: txt(h.ket_qua)!,
        link_giay_kd: txt(h.link_giay_kd), nam_kd: num(h.nam_kd) ?? Number(ngay.slice(0, 4)), ngay_kd_tiep: dt(h.ngay_kd_tiep, w),
        don_vi_kd: txt(h.don_vi_kd), ghi_chu: txt(h.ghi_chu), created_at: validTs(h.created_at),
      });
      nIns++;
    }
    // Đồng bộ thông tin KĐ trên thiết bị theo hồ sơ mới nhất
    await tx.execute(sql`
      update thiet_bi t set ngay_kd_cuoi = h.ngay_kd, ket_qua_kd = h.ket_qua, ngay_kd_tiep = h.ngay_kd_tiep
      from (select distinct on (thiet_bi_id) * from ho_so_kiem_dinh order by thiet_bi_id, ngay_kd desc, id desc) h
      where h.thiet_bi_id = t.id and t.loai_kd = 'Cần kiểm định'`);

    // 6. Nhật ký cũ
    let nLog = 0;
    for (const l of logRows) {
      const hd = txt(l.hanh_dong);
      if (!hd) continue;
      await tx.insert(s.nhatKy).values({
        thoi_gian: validTs(l.thoi_gian) ?? new Date(), username: txt(l.username), vai_tro: txt(l.vai_tro),
        hanh_dong: hd, doi_tuong: txt(l.doi_tuong), doi_tuong_id: txt(l.doi_tuong_id), noi_dung: txt(l.noi_dung) ? `[Google Sheet] ${txt(l.noi_dung)}` : '[Google Sheet]',
      });
      nLog++;
    }
    await tx.insert(s.nhatKy).values({ hanh_dong: 'Nhập dữ liệu', doi_tuong: 'he_thong', noi_dung: `Nhập từ Excel: ${nUser} user, ${nDev} thiết bị, ${nRep} phiếu, ${nIns} hồ sơ KĐ, ${nLog} nhật ký` });
    console.log(`Đã nhập: ${nUser} tài khoản, ${nDev} thiết bị, ${nRep} phiếu sửa, ${nIns} hồ sơ KĐ, ${nLog} nhật ký, ${khoaByName.size} khoa`);
  });

  if (warn.length) {
    console.log(`\nCảnh báo (${warn.length}):`);
    warn.slice(0, 50).forEach((w) => console.log(' - ' + w));
  }
}

main()
  .then(() => client.end())
  .catch(async (e) => {
    console.error('LỖI:', e.message);
    await client.end();
    process.exit(1);
  });
