// Điền "mật khẩu cấp" cho tài khoản đã nhập từ Excel (chỉ khi mật khẩu trong DB còn khớp). Dùng 1 lần.
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import ExcelJS from 'exceljs';
import postgres from 'postgres';
const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(process.argv[2]);
const ws = wb.getWorksheet('Users')!;
const h: Record<string, number> = {};
ws.getRow(1).eachCell((c, i) => { h[String(c.value).trim()] = i; });
const sql = postgres(process.env.DATABASE_URL ?? 'postgres://tbyt:tbyt_dev_password@localhost:5433/tbyt');
let n = 0;
for (let r = 2; r <= ws.rowCount; r++) {
  const u = String(ws.getRow(r).getCell(h.username).value ?? '').trim().toLowerCase();
  const pw = String(ws.getRow(r).getCell(h.password).value ?? '').trim();
  if (!u || !pw) continue;
  const [row] = await sql`select id, password_hash from users where lower(username)=${u} and mat_khau_cap is null and phai_doi_mk`;
  if (row && (await bcrypt.compare(pw, row.password_hash))) { await sql`update users set mat_khau_cap=${pw} where id=${row.id}`; n++; }
}
console.log('Đã điền', n, 'tài khoản');
await sql.end();
