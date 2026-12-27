import { ApiError } from './api';
import { prisma } from './prisma';

interface Bucket {
  count: number;
  resetAt: number;
}

const store = new Map<string, Bucket>();

export function getClientIp(req: Request): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('x-real-ip')?.trim() ||
    'local-client'
  );
}

export function checkRateLimit(
  scope: string,
  ip: string,
  maxRequests: number,
  windowMs: number,
  now = Date.now(),
): { allowed: boolean; remaining: number; resetAt: number } {
  const key = `${scope}:${ip}`;
  const existing = store.get(key);

  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowMs;
    store.set(key, { count: 1, resetAt });
    if (store.size > 5000) {
      for (const [k, v] of store.entries()) {
        if (v.resetAt <= now) store.delete(k);
      }
    }
    return { allowed: true, remaining: Math.max(0, maxRequests - 1), resetAt };
  }

  if (existing.count >= maxRequests) {
    return { allowed: false, remaining: 0, resetAt: existing.resetAt };
  }
  existing.count += 1;
  return { allowed: true, remaining: Math.max(0, maxRequests - existing.count), resetAt: existing.resetAt };
}

export function enforceRateLimit(
  req: Request,
  scope: string,
  maxRequests: number,
  windowMs: number,
  message = 'Terlalu banyak permintaan. Coba lagi beberapa menit lagi.',
) {
  const result = checkRateLimit(scope, getClientIp(req), maxRequests, windowMs);
  if (!result.allowed) {
    throw new ApiError(429, message);
  }
}

/**
 * Persistent PostgreSQL rate limiter that survives Vercel serverless cold starts.
 */
export async function enforcePersistentRateLimit(
  req: Request,
  scope: string,
  maxRequests: number,
  windowMs: number,
  message = 'Terlalu banyak permintaan. Coba lagi beberapa menit lagi.',
) {
  const now = new Date();
  const key = `${scope}:${getClientIp(req)}`;
  try {
    const existing = await prisma.rateLimitBucket.findUnique({ where: { key } });
    if (!existing || existing.resetAt <= now) {
      await prisma.rateLimitBucket.upsert({
        where: { key },
        create: { key, count: 1, resetAt: new Date(now.getTime() + windowMs) },
        update: { count: 1, resetAt: new Date(now.getTime() + windowMs) },
      });
      return;
    }
    if (existing.count >= maxRequests) {
      throw new ApiError(429, message);
    }
    await prisma.rateLimitBucket.update({
      where: { key },
      data: { count: { increment: 1 } },
    });
  } catch (err) {
    if (err instanceof ApiError) throw err;
    enforceRateLimit(req, scope, maxRequests, windowMs, message);
  }
}

export function resetRateLimits() {
  store.clear();
}
