'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { logoutAction } from '@/actions/auth';
import { PasswordForm } from './forms/password-form';

const icons: Record<string, React.ReactNode> = {
  dash: <path d="M3 13h8V3H3zm0 8h8v-6H3zm10 0h8V11h-8zm0-18v6h8V3z" />,
  dev: <path d="M4 6h16v10H4zM2 18h20v2H2zm7-9h2v2H9zm4 0h2v2h-2z" />,
  rep: <path d="M22.7 19 13.6 9.9c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z" />,
  ins: <path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z" />,
  usr: <path d="M16 11c1.7 0 3-1.3 3-3s-1.3-3-3-3-3 1.3-3 3 1.3 3 3 3zm-8 0c1.7 0 3-1.3 3-3S9.7 5 8 5 5 6.3 5 8s1.3 3 3 3zm0 2c-2.3 0-7 1.2-7 3.5V19h14v-2.5C15 14.2 10.3 13 8 13zm8 0h-1c1.2.8 2 2 2 3.5V19h6v-2.5c0-2.3-4.7-3.5-7-3.5z" />,
  log: <path d="M13 3a9 9 0 0 0-9 9H1l4 4 4-4H6a7 7 0 1 1 2 4.9l-1.4 1.4A9 9 0 1 0 13 3zm-1 5v5l4.3 2.5.7-1.2-3.5-2.1V8z" />,
  set: <path d="M19.4 13a7.5 7.5 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3h-4l-.4 2.9a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.5 7.5 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1c.5.4 1.1.7 1.7 1L11 21h4l.4-2.9c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z" />,
  qr: <path d="M3 3h8v8H3zm2 2v4h4V5zm8-2h8v8h-8zm2 2v4h4V5zM3 13h8v8H3zm2 2v4h4v-4zm8-2h3v3h-3zm3 3h2v2h-2zm2 2h3v3h-3zm-5 0h3v3h-3zm5-5h3v3h-3z" />,
  chart: <path d="M5 9.2h3V19H5zM10.6 5h2.8v14h-2.8zm5.6 8H19v6h-2.8z" />,
  key: <path d="M12.6 10A6 6 0 1 0 12.6 14H17v4h4v-4h2v-4zM7 14a2 2 0 1 1 0-4 2 2 0 0 1 0 4z" />,
  out: <path d="M10 17v-3H3v-4h7V7l5 5zm9-14H12v2h7v14h-7v2h7c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2z" />,
};
const Icon = ({ n }: { n: string }) => <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{icons[n]}</svg>;

export function Shell({ isAdmin, userName, roleLabel, children }: { isAdmin: boolean; userName: string; roleLabel: string; children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState(false);

  const items: [string, string, string][] = [
    ['/', 'Tổng quan', 'dash'],
    ['/thiet-bi', 'Thiết bị', 'dev'],
    ['/sua-chua', 'Sửa chữa', 'rep'],
    ['/bao-cao', 'Báo cáo', 'chart'],
    ['/quet', 'Quét QR', 'qr'],
  ];
  if (isAdmin) items.push(['/kiem-dinh', 'Kiểm định', 'ins'], ['/nguoi-dung', 'Người dùng', 'usr'], ['/nhat-ky', 'Nhật ký', 'log'], ['/cai-dat', 'Cài đặt', 'set']);
  const active = (href: string) => (href === '/' ? path === '/' : path.startsWith(href));
  const title = items.find(([h]) => active(h))?.[1] ?? 'Tổng quan';

  return (
    <div className="app">
      <div className={'sidebar-overlay' + (open ? ' is-open' : '')} onClick={() => setOpen(false)} />
      <aside className={'app-sidebar' + (open ? ' is-open' : '')}>
        <div className="sidebar-brand"><span className="dot" /> <span>TBYT Sản Nhi</span></div>
        <nav className="sidebar-nav">
          {items.map(([href, label, icon]) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} className={'nav-item' + (active(href) ? ' active' : '')}>
              <Icon n={icon} /> {label}
            </Link>
          ))}
          <div className="nav-sep" />
          <button className="nav-item" type="button" onClick={() => setPw(true)}><Icon n="key" /> Đổi mật khẩu</button>
          <form action={logoutAction}>
            <button className="nav-item" type="submit"><Icon n="out" /> Đăng xuất</button>
          </form>
        </nav>
        <div className="sidebar-foot">Next.js · PostgreSQL</div>
      </aside>
      <div className="app-body">
        <header className="app-topbar">
          <button className="topbar-toggle" onClick={() => setOpen(true)} aria-label="Mở menu">☰</button>
          <div className="topbar-title"><h2>{title}</h2></div>
          <div className="user-chip"><b>{userName}</b><span>{roleLabel}</span></div>
          <ThemeToggle />
        </header>
        <main className="app-main">{children}</main>
      </div>
      {pw && <PasswordForm onClose={() => setPw(false)} />}
    </div>
  );
}

function ThemeToggle() {
  const toggle = () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('tbyt_theme', next); } catch {}
  };
  return <button className="btn secondary sm" type="button" onClick={toggle} aria-label="Đổi giao diện sáng/tối">◐</button>;
}
