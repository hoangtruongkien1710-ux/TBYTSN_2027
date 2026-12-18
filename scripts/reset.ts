/**
 * Xoá TOÀN BỘ dữ liệu (dữ liệu mẫu) để bắt đầu dùng thật, rồi tạo tài khoản admin.
 *   npm run db:reset -- --yes
 *   ADMIN_PASSWORD=... npm run db:reset -- --yes
 */
import 'dotenv/config';
import { execSync } from 'node:child_process';
import postgres from 'postgres';

if (!process.argv.includes('--yes')) {
  console.error('Lệnh này xoá toàn bộ dữ liệu. Chạy lại với --yes để xác nhận.');
  process.exit(1);
}
const sql = postgres(process.env.DATABASE_URL ?? 'postgres://tbyt:tbyt_dev_password@localhost:5433/tbyt', { max: 1, onnotice: () => {} });
sql`truncate nhat_ky, ho_so_kiem_dinh, de_nghi_sua, thiet_bi, users, khoa, dang_nhap_sai restart identity cascade`
  .then(async () => {
    await sql.end();
    console.log('Đã xoá toàn bộ dữ liệu.');
    execSync('npx tsx scripts/seed.ts', { stdio: 'inherit' });
  })
  .catch(async (e) => { console.error(e.message); await sql.end(); process.exit(1); });
