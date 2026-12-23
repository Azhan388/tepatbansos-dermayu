import { prisma } from './prisma';

export async function pengawasan() {
  const include = {kpm:{select:{namaKepalaKeluarga:true}}};
  const orderBy = {createdAt:'desc'} as const;
  const audit = await prisma.auditLog.findMany({include,orderBy});
  const transaksi = await prisma.transaksiBansos.findMany({include,orderBy});
  const kartu = await prisma.keluargaKPM.findMany({where:{statusVerifikasi:'TERVERIFIKASI',nomorKartuPKH:{not:null}},
    select:{id:true,namaKepalaKeluarga:true,nomorKartuPKH:true,statusKartu:true,saldoPangan:true,saldoPendidikan:true,saldoKesehatan:true},
    orderBy:{namaKepalaKeluarga:'asc'}});
  return {audit,transaksi,kartu};
}
