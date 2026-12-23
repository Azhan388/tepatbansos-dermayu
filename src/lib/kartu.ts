import type { Prisma } from '@prisma/client';
import { ApiError } from './api';

export function terbitkan(id: number) {
  const angka = String(id).padStart(8,'0');
  return { nomorKartuPKH: `KKS-3212-${angka.slice(0,-4)}-${angka.slice(-4)}`, statusKartu:'AKTIF',
    saldoPangan:600000, saldoPendidikan:400000, saldoKesehatan:300000 };
}

const pos = { PANGAN:'saldoPangan', PENDIDIKAN:'saldoPendidikan', KESEHATAN:'saldoKesehatan' } as const;
type Pembayaran = { kpmId:number; kategori:keyof typeof pos | 'TERLARANG_JUDOL'; nominal:number; merchantName:string; id?:string; createdAt?:Date };

export async function bayar(tx:Prisma.TransactionClient, input:Pembayaran, pemicu:string) {
  const { kpmId, kategori, nominal, createdAt } = input;
  const where = {id:kpmId,statusKartu:'AKTIF',statusVerifikasi:'TERVERIFIKASI',nomorKartuPKH:{not:null}} as const;
  const blokir = kategori === 'TERLARANG_JUDOL';
  const alasanBlokir = blokir ? 'Merchant terindikasi judi online' : null;
  // Syarat saldo dan status diuji dalam UPDATE yang sama agar debit tidak berlomba.
  const result = blokir ? await tx.keluargaKPM.updateMany({where,data:{statusKartu:'DIBEKUKAN'}})
    : await tx.keluargaKPM.updateMany({where:{...where,[pos[kategori]]:{gte:nominal}},data:{[pos[kategori]]:{decrement:nominal}}});
  if (!result.count) throw new ApiError(409,'Kartu tidak aktif atau saldo pos tidak mencukupi.');
  if (blokir) await tx.auditLog.create({data:{id:input.id, kpmId, createdAt, actorName:'Pengawas otomatis',actorRole:'SISTEM',
    aksi:'BEKUKAN_KARTU',nilaiSebelum:'AKTIF',nilaiSesudah:'DIBEKUKAN',alasan:`${alasanBlokir} · ${pemicu}`}});
  return tx.transaksiBansos.create({data:{...input,status:blokir?'DIBLOKIR':'DISETUJUI',alasanBlokir}});
}
