import { PrismaClient } from '@prisma/client';

const cache = globalThis as typeof globalThis & { prisma?: PrismaClient };
export const prisma = cache.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== 'production') cache.prisma = prisma;
