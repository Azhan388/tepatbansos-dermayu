import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { ApiError, json, route } from '@/lib/api';
import { profile, session } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const login = z.strictObject({ email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(1).refine(s => Buffer.byteLength(s) <= 72) });

export const dynamic = 'force-dynamic';

export const POST = route(async (req: Request) => {
  const { email, password } = login.parse(await json(req));
  const account = await prisma.user.findUnique({ where: { email }, select: { ...profile, passwordHash: true } });
  if (!account || !await bcrypt.compare(password, account.passwordHash))
    throw new ApiError(401, 'Email atau kata sandi salah.');
  const { passwordHash, ...user } = account;
  await session(user.id);
  return Response.json({ user });
});
