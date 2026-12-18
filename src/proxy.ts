import { NextResponse, type NextRequest } from 'next/server';
import { COOKIE_NAME } from '@/lib/constants';
import { cookieOptions, signToken, verifyToken } from '@/lib/jwt';

// Chặn truy cập khi chưa đăng nhập; gia hạn phiên khi đã dùng hơn 1 giờ.
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get(COOKIE_NAME)?.value;
  const payload = await verifyToken(token);
  const isLogin = pathname === '/login';

  if (!payload && !isLogin) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.search = pathname !== '/' ? `?next=${encodeURIComponent(pathname)}` : '';
    return NextResponse.redirect(url);
  }
  if (payload && isLogin) return NextResponse.redirect(new URL('/', req.url));

  const res = NextResponse.next();
  if (payload?.iat && Date.now() / 1000 - payload.iat > 3600) {
    res.cookies.set(COOKIE_NAME, await signToken(payload.uid), cookieOptions);
  }
  return res;
}

export const config = {
  matcher: ['/((?!api/health|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|ico)$).*)'],
};
