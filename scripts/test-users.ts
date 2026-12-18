/** Tạo/xoá 2 tài khoản kiểm thử cục bộ: kiemthu_admin, kiemthu_khoa (mật khẩu = TEST_PASSWORD trong .env)
 *   npx tsx scripts/test-users.ts        → tạo
 *   npx tsx scripts/test-users.ts --rm   → xoá */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { eq, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as s from '../src/db/schema';

const client = postgres(process.env.DATABASE_URL!, { max: 1 });
const db = drizzle(client);
async function main() {
  const names = ['kiemthu_admin', 'kiemthu_khoa'];
  await db.delete(s.users).where(inArray(s.users.username, names));
  if (process.argv.includes('--rm')) return console.log('Đã xoá tài khoản kiểm thử');
  const pw = process.env.TEST_PASSWORD;
  if (!pw) throw new Error('Thiếu TEST_PASSWORD');
  const [k] = await db.select().from(s.khoa).where(eq(s.khoa.ma_khoa, 'KHSTC'));
  const hash = await bcrypt.hash(pw, 10);
  await db.insert(s.users).values([
    { username: 'kiemthu_admin', ten_khoa: 'Phòng vật tư', vai_tro: 'admin', password_hash: hash },
    { username: 'kiemthu_khoa', ten_khoa: k.ten_khoa, khoa_id: k.id, vai_tro: 'don_vi_su_dung', password_hash: hash },
  ]);
  console.log('Đã tạo tài khoản kiểm thử');
}
main().then(() => client.end());
