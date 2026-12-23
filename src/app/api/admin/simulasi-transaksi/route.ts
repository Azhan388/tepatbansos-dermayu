import { bayar } from '@/lib/kartu';
import { z } from 'zod';
import { json, route } from '@/lib/api';
import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
export const dynamic = "force-dynamic";

const skenario = {
  PANGAN:{merchantName:'Beras · e-Warong',nominal:150000},
  PENDIDIKAN:{merchantName:'Perlengkapan · Koperasi Sekolah',nominal:100000},
  TERLARANG_JUDOL:{merchantName:'Top-Up Merchant Terindikasi Judi Online',nominal:200000},
};
const form = z.strictObject({kpmId:z.int32().positive(),kategori:z.enum(['PANGAN','PENDIDIKAN','TERLARANG_JUDOL'])});
export const POST = route(async (req:Request) => {
  const user = await requireRole('ADMIN');
  const input = form.parse(await json(req));
  const data = await prisma.$transaction(tx=>bayar(tx,{...input,...skenario[input.kategori]},`Simulasi oleh ${user.name}`));
  return Response.json({data});
});
