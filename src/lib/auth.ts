import { randomUUID } from 'node:crypto';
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

export const profile = {
  id: true,
  name: true,
  email: true,
  role: true,
  kecamatanId: true,
  kecamatan: { select: { nama: true } },
  merchantName: true,
  merchantMcc: true,
  merchantLat: true,
  merchantLng: true,
} as const;

export async function session(id: number | null, meta?: { userAgent?: string | null; ipAddress?: string | null }) {
  const cookieStore = await cookies();
  if (id === null) {
    const existing = cookieStore.get(name)?.value;
    if (existing) {
      try {
        const { payload } = await jwtVerify(existing, key(), { issuer, algorithms: ['HS256'] });
        if (typeof payload.jti === 'string') {
          await prisma.userSession.updateMany({
            where: { id: payload.jti, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        }
      } catch {
        // Ignore expired/invalid cookie during logout
      }
    }
    cookieStore.set(name, '', {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: process.env.NODE_ENV === 'production' && process.env.LOCAL_HTTP_AUDIT !== 'true',
      maxAge: 0,
    });
    return;
  }

  const jti = randomUUID();
  const expiresAt = new Date(Date.now() + ttl * 1000);
  await prisma.userSession.create({
    data: {
      id: jti,
      userId: id,
      userAgent: meta?.userAgent?.slice(0, 180) ?? null,
      ipAddress: meta?.ipAddress?.slice(0, 64) ?? null,
      expiresAt,
    },
  });

  const token = await new SignJWT({})
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer(issuer)
    .setSubject(String(id))
    .setJti(jti)
    .setIssuedAt()
    .setExpirationTime(`${ttl}s`)
    .sign(key());

  cookieStore.set(name, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    secure: process.env.NODE_ENV === 'production' && process.env.LOCAL_HTTP_AUDIT !== 'true',
    maxAge: ttl,
  });
}

export async function optionalSession() {
  const token = (await cookies()).get(name)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), {
      issuer,
      algorithms: ['HS256'],
      requiredClaims: ['exp'],
    });
    const id = idParam.parse(payload.sub);
    const jti = typeof payload.jti === 'string' ? payload.jti : undefined;
    if (jti) {
      const active = await prisma.userSession.findUnique({
        where: { id: jti },
        select: { userId: true, revokedAt: true, expiresAt: true },
      });
      if (!active || active.userId !== id || active.revokedAt !== null || active.expiresAt < new Date()) {
        return null;
      }
    }
    return await prisma.user.findUnique({ where: { id }, select: profile });
  } catch {
    return null;
  }
}

export async function requireRole(...roles: Role[]) {
  const token = (await cookies()).get(name)?.value;
  const denied = new ApiError(401, 'Silakan masuk kembali.');
  if (!token) throw denied;
  const secret = key();
  let id: number;
  let jti: string | undefined;
  try {
    const { payload } = await jwtVerify(token, secret, {
      issuer,
      algorithms: ['HS256'],
      requiredClaims: ['exp'],
    });
    id = idParam.parse(payload.sub);
    jti = typeof payload.jti === 'string' ? payload.jti : undefined;
  } catch {
    throw denied;
  }

  if (jti) {
    const active = await prisma.userSession.findUnique({
      where: { id: jti },
      select: { userId: true, revokedAt: true, expiresAt: true },
    });
    if (!active || active.userId !== id || active.revokedAt !== null || active.expiresAt < new Date()) {
      throw denied;
    }
  }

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
