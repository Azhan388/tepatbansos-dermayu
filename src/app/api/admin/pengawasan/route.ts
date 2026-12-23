import { pengawasan } from '@/lib/pengawasan';
import { z } from 'zod';
import { ApiError, json, route } from '@/lib/api';
import { requireRole } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
export const dynamic = "force-dynamic";

export const GET = route(async (_req:Request) => {
  await requireRole('ADMIN');
  return Response.json({data:await pengawasan()});
});

const form = z.strictObject({kpmId:z.int32().positive(),statusKartu:z.enum(['AKTIF','DIBEKUKAN'])});
export const PATCH = route(async (req:Request) => {
  const user = await requireRole('ADMIN');
  const {kpmId,statusKartu} = form.parse(await json(req));
  const beku = statusKartu==='DIBEKUKAN';
  const sebelum = beku?'AKTIF':'DIBEKUKAN';
  const data = await prisma.$transaction(async tx=>{
    const result = await tx.keluargaKPM.updateMany({where:{id:kpmId,statusVerifikasi:'TERVERIFIKASI',
      nomorKartuPKH:{not:null},statusKartu:sebelum},data:{statusKartu}});
    if (!result.count) throw new ApiError(409,'Status kartu tidak sesuai. Muat ulang data.');
    return tx.auditLog.create({data:{kpmId,actorName:user.name,actorRole:user.role,
      aksi:beku?'BEKUKAN_KARTU':'AKTIFKAN_KARTU',nilaiSebelum:sebelum,nilaiSesudah:statusKartu,
      alasan:'Tindakan manual melalui monitor kartu PKH'}});
  });
  return Response.json({data});
});
