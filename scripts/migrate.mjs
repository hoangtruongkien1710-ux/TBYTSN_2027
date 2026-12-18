// Chạy các file SQL trong ./drizzle theo thứ tự, ghi nhận vào bảng _migrations.
// Dùng được cả trong container (standalone) lẫn trên máy: node scripts/migrate.mjs
import fs from 'node:fs';
import path from 'node:path';
import postgres from 'postgres';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('Thiếu DATABASE_URL');
  process.exit(1);
}

const sql = postgres(url, { max: 1, onnotice: () => {} });
const dir = path.resolve(process.cwd(), 'drizzle');

async function main() {
  for (let i = 0; i < 20; i++) {
    try { await sql`select 1`; break; } catch (e) {
      if (i === 19) throw e;
      console.log('Chờ PostgreSQL...');
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  await sql`create extension if not exists unaccent`;
  await sql`create table if not exists _migrations (name text primary key, applied_at timestamptz default now())`;
  const done = new Set((await sql`select name from _migrations`).map((r) => r.name));
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort() : [];
  for (const file of files) {
    if (done.has(file)) continue;
    const content = fs.readFileSync(path.join(dir, file), 'utf8');
    const statements = content.split('--> statement-breakpoint').map((s) => s.trim()).filter(Boolean);
    await sql.begin(async (tx) => {
      for (const st of statements) await tx.unsafe(st);
      await tx`insert into _migrations (name) values (${file})`;
    });
    console.log('Đã chạy migration', file);
  }
  console.log('Migration hoàn tất.');

  // Triển khai lần đầu (DB trống): tạo tài khoản admin nếu có ADMIN_PASSWORD
  const adminPw = process.env.ADMIN_PASSWORD;
  if (adminPw) {
    const [{ n }] = await sql`select count(*)::int as n from users`;
    if (n === 0) {
      const { default: bcrypt } = await import('bcryptjs');
      const hash = await bcrypt.hash(adminPw, 10);
      await sql`insert into users (username, ten_khoa, vai_tro, password_hash, phai_doi_mk) values ('admin', 'Phòng vật tư', 'admin', ${hash}, true)`;
      console.log('Đã tạo tài khoản admin (đăng nhập bằng "admin" và mật khẩu ADMIN_PASSWORD, nên đổi ngay).');
    }
  }
}

main()
  .then(() => sql.end())
  .catch(async (e) => {
    console.error(e);
    await sql.end();
    process.exit(1);
  });
