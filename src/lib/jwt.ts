import { jwtVerify, SignJWT } from 'jose';
import { SESSION_HOURS } from './constants';

function key() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) {
    if (process.env.NODE_ENV === 'production' && !s) throw new Error('Thiếu AUTH_SECRET');
  }
  return new TextEncoder().encode(s || 'dev-only-secret-dev-only-secret-123456');
}

export type TokenPayload = { uid: number; iat?: number; exp?: number };

export async function signToken(uid: number) {
  return new SignJWT({ uid })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HOURS}h`)
    .sign(key());
}

export async function verifyToken(token?: string): Promise<TokenPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    return typeof payload.uid === 'number' ? (payload as TokenPayload) : null;
  } catch {
    return null;
  }
}

export const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.COOKIE_SECURE === 'true',
  path: '/',
  maxAge: SESSION_HOURS * 3600,
};
