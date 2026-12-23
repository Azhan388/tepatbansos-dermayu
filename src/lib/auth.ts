import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';
import type { Role } from '@prisma/client';
import { prisma } from './prisma';
import { ApiError, idParam } from './api';

const name = 'dermayu_session';
const issuer = 'tepatbansos-dermayu';
const ttl = 8 * 3600;
function key() {
  const secret = new TextEncoder().encode(process.env.JWT_SECRET ?? '');
  if (secret.length < 32) throw new Error('JWT_SECRET belum dikonfigurasi');
  return secret;
}
export const profile = { id: true, name: true, email: true, role: true, kecamatanId: true,
  kecamatan: { select: { nama: true } } } as const;

export async function session(id: number | null) {
  const token = id === null ? '' : await new SignJWT({}).setProtectedHeader({ alg: 'HS256' })
    .setIssuer(issuer).setSubject(String(id)).setIssuedAt().setExpirationTime(`${ttl}s`).sign(key());
  (await cookies()).set(name, token, { httpOnly: true, sameSite: 'lax', path: '/',
    secure: process.env.NODE_ENV === 'production', maxAge: id === null ? 0 : ttl });
}

export async function requireRole(...roles: Role[]) {
  const token = (await cookies()).get(name)?.value;
  const denied = new ApiError(401, 'Silakan masuk kembali.');
  if (!token) throw denied;
  const secret = key();
  let id: number;
  try {
    const { payload } = await jwtVerify(token, secret, { issuer, algorithms: ['HS256'], requiredClaims: ['exp'] });
    id = idParam.parse(payload.sub);
  } catch { throw denied; }
  const user = await prisma.user.findUnique({ where: { id }, select: profile });
  if (!user) throw denied;
  if (!roles.includes(user.role)) throw new ApiError(403, 'Akses ditolak.');
  return user;
}

export async function petugas() {
  const user = await requireRole('ADMIN', 'VERIFIKATOR');
  if (user.role === 'ADMIN') return { user, wilayah: undefined };
  if (!user.kecamatanId) throw new ApiError(403, 'Wilayah belum ditetapkan.');
  return { user, wilayah: user.kecamatanId };
}
