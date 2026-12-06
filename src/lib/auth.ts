import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

export const SESSION_COOKIE_NAME = 'brr_session';

export interface SessionPayload {
  userId: number;
  username: string;
  nama: string;
  role: 'umum' | 'admin';
}

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET ?? process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('AUTH_SECRET belum disetel di environment.');
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  const expiration = payload.role === 'umum' ? '30d' : '7d';
  return new SignJWT({
    userId: payload.userId,
    username: payload.username,
    nama: payload.nama,
    role: payload.role,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(expiration)
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      typeof payload.userId !== 'number' ||
      typeof payload.username !== 'string' ||
      typeof payload.nama !== 'string' ||
      (payload.role !== 'umum' && payload.role !== 'admin')
    ) {
      return null;
    }
    return {
      userId: payload.userId,
      username: payload.username,
      nama: payload.nama,
      role: payload.role,
    };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function requireSession(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) {
    throw new Error('Sesi berakhir. Silakan login kembali.');
  }
  return session;
}

export async function requireAdmin(): Promise<SessionPayload> {
  const session = await requireSession();
  if (session.role !== 'admin') {
    throw new Error('Akses ditolak. Fitur ini khusus Admin.');
  }
  return session;
}

export function getSessionCookieMaxAge(role: 'umum' | 'admin'): number {
  return role === 'umum' ? 60 * 60 * 24 * 30 : 60 * 60 * 24 * 7;
}
