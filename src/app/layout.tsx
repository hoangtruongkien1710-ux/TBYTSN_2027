import type { Metadata, Viewport } from 'next';
import { ToastProvider } from '@/components/toast';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'Quản lý TBYT Sản Nhi', template: '%s · TBYT Sản Nhi' },
  description: 'Hệ thống quản lý trang thiết bị y tế Sản Nhi',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

// Đặt theme trước khi vẽ để tránh nháy màu
const themeScript = `try{document.documentElement.dataset.theme=localStorage.getItem('tbyt_theme')||'light'}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" data-theme="light" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
