import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { ApiError, json, route } from '@/lib/api';
import { profile, session } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { enforcePersistentRateLimit, getClientIp } from '@/lib/ratelimit';

const login = z.strictObject({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(1).refine((s) => Buffer.byteLength(s) <= 72),
});

export const dynamic = 'force-dynamic';

export const POST = route(async (req: Request) => {
  await enforcePersistentRateLimit(
    req,
    'auth_login',
    12,
    15 * 60_000,
    'Terlalu banyak percobaan masuk. Tunggu 15 menit sebelum mencoba lagi.',
  );

  const ipAddress = getClientIp(req);
  const userAgent = req.headers.get('user-agent') ?? null;
  const { email, password } = login.parse(await json(req));
  const account = await prisma.user.findUnique({ where: { email }, select: { ...profile, passwordHash: true } });

  if (!account || !(await bcrypt.compare(password, account.passwordHash))) {
    await prisma.loginAttempt.create({
      data: { email, ipAddress, success: false, reason: 'Kredensial tidak cocok' },
    });
    throw new ApiError(401, 'Email atau kata sandi salah.');
  }

  await prisma.loginAttempt.create({
    data: { email, ipAddress, success: true, reason: 'Login berhasil' },
  });

  const { passwordHash: _passwordHash, ...user } = account;
  await session(user.id, { userAgent, ipAddress });
  return Response.json({ user });
});
