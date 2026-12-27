import { prisma } from './prisma';
import { verifyLedgerChain } from './ledger';
import { signKksQrToken } from './qr-token';

export async function pengawasan() {
  const include = { kpm: { select: { namaKepalaKeluarga: true } } };
  const [audit, transaksi, kartuRaw] = await Promise.all([
    prisma.auditLog.findMany({
      include,
      orderBy: { sequence: 'desc' },
    }),
    prisma.transaksiBansos.findMany({
      include,
      orderBy: { createdAt: 'desc' },
    }),
    prisma.keluargaKPM.findMany({
      where: { statusVerifikasi: 'TERVERIFIKASI', nomorKartuPKH: { not: null } },
      select: {
        id: true,
        namaKepalaKeluarga: true,
        nomorKartuPKH: true,
        statusKartu: true,
        saldoPangan: true,
        saldoPendidikan: true,
        saldoKesehatan: true,
        desil: true,
        kecamatan: { select: { nama: true, latitude: true, longitude: true } },
      },
      orderBy: { namaKepalaKeluarga: 'asc' },
    }),
  ]);
  const kartu = kartuRaw.map((k) => {
    const nomor = k.nomorKartuPKH ?? `KKS-3212-0000-${String(k.id).padStart(4, '0')}`;
    return {
      ...k,
      qrToken: signKksQrToken(nomor),
    };
  });
  const ledgerStatus = verifyLedgerChain(audit);
  return { audit, transaksi, kartu, ledgerStatus };
}
