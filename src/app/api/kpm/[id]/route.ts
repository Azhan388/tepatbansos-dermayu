import { terbitkan } from '@/lib/kartu';
import { hitungRankingSAW, kontradiksi } from '@/lib/saw';
import { ApiError, idParam, json, route, type IdContext } from '@/lib/api';
import { petugas } from '@/lib/auth';
import { cekAkses, perubahan } from '@/lib/kpm';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export const PATCH = route(async (req: Request, ctx: IdContext) => {
  const { user, wilayah } = await petugas();
  const id = idParam.parse((await ctx.params).id);
  const {alasan,...input} = perubahan.parse(await json(req, 3 * 1024 * 1024));
  cekAkses(wilayah, input);
  const status = input.statusVerifikasi;
  if (!Object.keys(input).length || (status && Object.keys(input).length>1))
    throw new ApiError(400,'Pisahkan perubahan survei dan keputusan verifikasi.');
  const data = await prisma.$transaction(async tx => {
    const where = {id,kecamatanId:wilayah};
    const before = await tx.keluargaKPM.findUniqueOrThrow({where});
    let skor:number|undefined;
    if (status) {
      const rows = await tx.keluargaKPM.findMany({select:{id:true,penghasilanBulanan:true,jumlahTanggungan:true,
        skorHunian:true,skorPekerjaan:true,skorSanitasi:true}});
      skor = hitungRankingSAW(rows).find(k=>k.id===id)!.skorAkhir;
    }
    const isAnomali = status && skor!==undefined ? kontradiksi(status,skor) : false;
    if (isAnomali && !alasan) throw new ApiError(400,'Alasan wajib untuk keputusan yang bertentangan dengan skor SAW.');
    // Verifikasi ulang tidak boleh mengisi ulang saldo atau mencabut pembekuan.
    const kartu = !status || before.statusKartu==='DIBEKUKAN' ? {} : status!=='TERVERIFIKASI'
      ? {statusKartu:'BELUM_AKTIF'} : before.nomorKartuPKH ? {statusKartu:'AKTIF'} : terbitkan(id);
    const after = await tx.keluargaKPM.update({where,data:{...input,...kartu,...(isAnomali?{indikasiIntervensi:true}:{})}});
    const keys = (Object.keys(input) as (keyof typeof input)[]).filter(key=>before[key]!==after[key]);
    function snapshot(row:typeof before) {
      if (status) return `${row.statusVerifikasi} · SAW ${skor} · Kartu ${row.statusKartu}`;
      return keys.map(key=>{
        const value = row[key];
        if (key==='fotoRumahUrl') return value?'Foto tersedia':'Tanpa foto';
        if (key==='nik') return `NIK …${row.nik.slice(-4)}`;
        return `${key}: ${value ?? '—'}`;
      }).join(' · ') || 'Tidak berubah';
    }
    await tx.auditLog.create({data:{kpmId:id,actorName:user.name,actorRole:user.role,isAnomali,
      aksi:status?'UBAH_VERIFIKASI':'EDIT_DATA_KPM',nilaiSebelum:snapshot(before),nilaiSesudah:snapshot(after),
      alasan:alasan || input.catatanVerifikator || (status?'Keputusan admin':'Pembaruan survei lapangan')}});
    return after;
  },{isolationLevel:'Serializable'});
  return Response.json({ data });
});

export const DELETE = route(async (_req: Request, ctx: IdContext) => {
  const { wilayah } = await petugas();
  const id = idParam.parse((await ctx.params).id);
  await prisma.keluargaKPM.delete({ where: { id, kecamatanId: wilayah } });
  return new Response(null, { status: 204 });
});
