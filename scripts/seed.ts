/**
 * Tạo tài khoản admin đầu tiên khi DB chưa có user nào.
 *   npm run db:seed            → mật khẩu ngẫu nhiên, in ra màn hình 1 lần
 *   ADMIN_PASSWORD=... npm run db:seed
 */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { count } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as s from '../src/db/schema';

const client = postgres(process.env.DATABASE_URL ?? 'postgres://tbyt:tbyt_dev_password@localhost:5433/tbyt', { max: 1, onnotice: () => {} });
const db = drizzle(client, { schema: s });

async function main() {
  const [{ n }] = await db.select({ n: count() }).from(s.users);
  if (n > 0) {
    console.log(`DB đã có ${n} tài khoản, không tạo thêm.`);
    return;
  }
  const pw = process.env.ADMIN_PASSWORD || Math.random().toString(36).slice(2, 10);
  await db.insert(s.users).values({
    username: 'admin', ten_khoa: 'Phòng vật tư', vai_tro: 'admin',
    password_hash: await bcrypt.hash(pw, 10), phai_doi_mk: true, mat_khau_cap: pw,
  });
  console.log(`Đã tạo tài khoản admin. Mật khẩu: ${pw} (hãy đổi sau khi đăng nhập)`);
}

main().then(() => client.end()).catch(async (e) => { console.error(e); await client.end(); process.exit(1); });
