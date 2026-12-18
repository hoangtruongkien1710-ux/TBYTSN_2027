import type { Metadata } from 'next';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Đăng nhập' };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <section className="login-shell">
      <div className="login-card">
        <div className="brand-mark" aria-hidden="true">+</div>
        <h1>Quản lý TBYT</h1>
        <p>Hệ thống quản lý trang thiết bị y tế Sản Nhi</p>
        <LoginForm next={next ?? '/'} />
        <small>Đăng nhập bằng tên tài khoản hoặc mã khoa, không phân biệt chữ hoa, chữ thường.</small>
      </div>
    </section>
  );
}
