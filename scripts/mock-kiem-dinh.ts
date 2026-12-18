/**
 * Tạo dữ liệu MẪU: nhiều thiết bị cần kiểm định + hồ sơ kiểm định nhiều tình huống
 * (quá hạn, sắp đến hạn, còn hạn, chưa kiểm định, không đạt, có nhiều lần kiểm định).
 *   npx tsx scripts/mock-kiem-dinh.ts          → thêm (bỏ qua nếu đã có)
 *   npx tsx scripts/mock-kiem-dinh.ts --rm     → xoá toàn bộ dữ liệu mẫu này
 * Thiết bị mẫu có mã bắt đầu bằng "MOCK.KD."
 */
import 'dotenv/config';
import { and, eq, like, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as s from '../src/db/schema';

const client = postgres(process.env.DATABASE_URL ?? 'postgres://tbyt:tbyt_dev_password@localhost:5433/tbyt', { max: 1, onnotice: () => {} });
const db = drizzle(client, { schema: s });

const TODAY = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' }));
const iso = (d: Date) => d.toISOString().slice(0, 10);
const day = (offset: number) => { const d = new Date(Date.UTC(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate())); d.setUTCDate(d.getUTCDate() + offset); return d; };
const addM = (d: Date, m: number) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + m, d.getUTCDate()));

let seed = 20261218;
const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const between = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));

// [tên, nhóm, hãng, nước, model, tần suất tháng, tiền tố serial]
const TYPES: [string, string, string, string, string, number, string][] = [
  ['Máy thở xâm nhập', 'Máy thở', 'Drager', 'Đức', 'Evita V300', 12, 'DR'],
  ['Máy thở CPAP sơ sinh', 'Máy thở', 'Fisher & Paykel', 'New Zealand', 'Bubble CPAP', 12, 'FP'],
  ['Máy gây mê kèm thở', 'Gây mê', 'GE Healthcare', 'Mỹ', 'Aisys CS2', 12, 'GE'],
  ['Máy sốc điện (defibrillator)', 'Cấp cứu', 'Zoll', 'Mỹ', 'R Series', 6, 'ZL'],
  ['Monitor theo dõi bệnh nhân', 'Theo dõi', 'Philips', 'Hà Lan', 'MX450', 12, 'PH'],
  ['Lồng ấp sơ sinh', 'Sơ sinh', 'Atom', 'Nhật Bản', 'Incu-i', 12, 'AT'],
  ['Đèn chiếu vàng da', 'Sơ sinh', 'Drager', 'Đức', 'BiliLux', 12, 'BL'],
  ['Bơm tiêm điện', 'Truyền dịch', 'B.Braun', 'Đức', 'Perfusor Space', 12, 'BB'],
  ['Máy truyền dịch', 'Truyền dịch', 'Terumo', 'Nhật Bản', 'TE-LM800', 12, 'TM'],
  ['Máy điện tim 12 kênh', 'Chẩn đoán', 'Nihon Kohden', 'Nhật Bản', 'ECG-2550', 12, 'NK'],
  ['Máy siêu âm tổng quát', 'Chẩn đoán hình ảnh', 'Samsung', 'Hàn Quốc', 'HS60', 12, 'SS'],
  ['Máy X-quang di động', 'Chẩn đoán hình ảnh', 'Shimadzu', 'Nhật Bản', 'MobileDaRt', 12, 'SH'],
  ['Máy hấp tiệt trùng hơi nước', 'Tiệt trùng', 'Tuttnauer', 'Israel', '3870EA', 12, 'TT'],
  ['Tủ an toàn sinh học cấp II', 'Xét nghiệm', 'Esco', 'Singapore', 'Airstream A2', 12, 'ES'],
  ['Máy xét nghiệm sinh hoá tự động', 'Xét nghiệm', 'Mindray', 'Trung Quốc', 'BS-240', 12, 'MR'],
  ['Máy đo SpO2 để bàn', 'Theo dõi', 'Masimo', 'Mỹ', 'Rad-97', 12, 'MS'],
  ['Cân điện tử y tế', 'Đo lường', 'Seca', 'Đức', 'Seca 704', 24, 'SC'],
  ['Huyết áp kế cơ', 'Đo lường', 'Yamasu', 'Nhật Bản', 'No.500', 24, 'YM'],
  ['Nhiệt kế hồng ngoại', 'Đo lường', 'Omron', 'Nhật Bản', 'MC-720', 24, 'OM'],
  ['Máy hút dịch áp lực thấp', 'Hồi sức', 'Medela', 'Thuỵ Sĩ', 'Basic 30', 12, 'MD'],
];
const KHOA_PICK = ['KHSTC', 'KNTH', 'KNGTH', 'KCDHA', 'KGMHS', 'KCC', 'KXN'];
const KD_UNITS = ['Trung tâm Kiểm định TBYT Hà Nội', 'Viện Trang thiết bị và Công trình Y tế', 'Trung tâm Kiểm chuẩn Quatest 1', 'Công ty CP Kiểm định Y tế Miền Bắc'];
const SCEN = ['qua_han', 'sap_han', 'con_han', 'chua_kd', 'khong_dat', 'nhieu_lan', 'sap_han', 'qua_han', 'con_han', 'nhieu_lan'] as const;

async function remove() {
  const devs = await db.select({ id: s.thietBi.id }).from(s.thietBi).where(like(s.thietBi.ma_tb, 'MOCK.KD.%'));
  if (!devs.length) return console.log('Không có dữ liệu mẫu để xoá.');
  const ids = devs.map((d) => d.id);
  await db.delete(s.deNghiSua).where(inArray(s.deNghiSua.thiet_bi_id, ids));
  await db.delete(s.thietBi).where(inArray(s.thietBi.id, ids)); // hồ sơ KĐ xoá theo (cascade)
  console.log(`Đã xoá ${ids.length} thiết bị mẫu và hồ sơ kiểm định của chúng.`);
}

async function main() {
  if (process.argv.includes('--rm')) return remove();
  const khoaRows = await db.select().from(s.khoa);
  const khoaByMa = new Map(khoaRows.map((k) => [k.ma_khoa, k]));
  const N = 72;
  let created = 0, records = 0;

  for (let i = 0; i < N; i++) {
    const ma = `MOCK.KD.${String(i + 1).padStart(3, '0')}`;
    const [exists] = await db.select({ id: s.thietBi.id }).from(s.thietBi).where(eq(s.thietBi.ma_tb, ma));
    if (exists) continue;

    const t = TYPES[i % TYPES.length];
    const k = khoaByMa.get(pick(KHOA_PICK)) ?? khoaRows[0];
    const freq = t[5];
    const scen = SCEN[i % SCEN.length];
    const namSx = between(2015, 2025);
    const sd = addM(day(-between(60, 1500)), 0);
    const nguon = pick(['Máy mới', 'Máy mới', 'Máy đã qua sử dụng', 'Chưa xác định']);

    // Dựng chuỗi kiểm định lùi từ ngày gần nhất
    let lastDate: Date | null = null;
    let times = 0;
    let lastResult = 'Đạt';
    if (scen === 'qua_han') { lastDate = day(-(freq * 30 + between(15, 200))); times = between(1, 3); }
    else if (scen === 'sap_han') { lastDate = day(-(freq * 30 - between(5, 80))); times = between(1, 3); }
    else if (scen === 'con_han') { lastDate = day(-between(20, Math.max(40, freq * 30 - 120))); times = between(1, 2); }
    else if (scen === 'khong_dat') { lastDate = day(-between(5, 60)); times = between(1, 2); lastResult = 'Không đạt'; }
    else if (scen === 'nhieu_lan') { lastDate = day(-between(30, Math.max(60, freq * 30 - 100))); times = 4; }

    const dates: Date[] = [];
    if (lastDate) for (let n = 0; n < times; n++) dates.push(addM(lastDate, -freq * n));
    dates.reverse(); // cũ → mới

    const hasWarranty = namSx >= 2022 && rnd() > 0.3;
    const tinhTrang = i % 17 === 5 ? 'Báo hỏng' : i % 23 === 7 ? 'Ngừng sử dụng' : 'Hoạt động bình thường';

    const [dev] = await db.insert(s.thietBi).values({
      ma_tb: ma, ten_tb: t[0], khoa_id: k.id, nhom: t[1], model: t[4],
      serial: `${t[6]}${namSx}${String(between(1000, 9999))}`, hang_sx: t[2], nuoc_sx: t[3], nam_sx: namSx,
      ngay_su_dung: iso(sd), tinh_trang: tinhTrang,
      tinh_trang_bh: hasWarranty ? 'Còn bảo hành' : pick(['Hết bảo hành', 'Hết bảo hành', 'Không bảo hành']),
      ngay_het_bh: hasWarranty ? iso(day(between(30, 700))) : iso(day(-between(30, 900))),
      loai_kd: 'Cần kiểm định', nguon_goc_tb: nguon,
      gia_tri: String(between(8, 900) * 1_000_000),
      nguon_von: pick(['Ngân sách', 'Xã hội hoá', 'Viện trợ', 'Dịch vụ']),
      ghi_chu: 'Dữ liệu mẫu',
    }).returning();
    created++;

    const unit = pick(KD_UNITS);
    const rows = dates.map((d, idx) => {
      const isLast = idx === dates.length - 1;
      const kq = isLast ? lastResult : 'Đạt';
      return {
        thiet_bi_id: dev.id,
        tan_suat: `Tần suất ${freq} tháng`,
        lan_kd: idx + 1,
        ngay_kd: iso(d),
        ket_qua: kq,
        nam_kd: d.getUTCFullYear(),
        // không đạt → hẹn kiểm lại sau 1 tháng; đạt → theo tần suất
        ngay_kd_tiep: iso(kq === 'Không đạt' ? addM(d, 1) : addM(d, freq)),
        don_vi_kd: unit,
        link_giay_kd: rnd() > 0.5 ? `https://example.com/giay-kd/${ma}-${idx + 1}.pdf` : null,
        ghi_chu: kq === 'Không đạt' ? 'Sai số vượt giới hạn, cần hiệu chuẩn lại' : null,
      };
    });
    if (rows.length) { await db.insert(s.hoSoKiemDinh).values(rows); records += rows.length; }

    const last = rows[rows.length - 1];
    await db.update(s.thietBi).set(
      last
        ? { ngay_kd_cuoi: last.ngay_kd, ket_qua_kd: last.ket_qua, ngay_kd_tiep: last.ngay_kd_tiep }
        : { ket_qua_kd: 'Chưa kiểm định' },
    ).where(and(eq(s.thietBi.id, dev.id)));
  }
  console.log(`Đã tạo ${created} thiết bị cần kiểm định và ${records} hồ sơ kiểm định (mẫu).`);
}

main().then(() => client.end()).catch(async (e) => { console.error(e); await client.end(); process.exit(1); });
