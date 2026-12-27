import { route } from '@/lib/api';
import { requireRole } from '@/lib/auth';
import { ranking } from '@/lib/kpm';

function cell(value: string | number) {
  const text = String(value);
  const safe = /^\s*[=+@-]/.test(text) ? "'" + text : text;
  return `"${safe.replaceAll('"', '""')}"`;
}

function maskNik(nik: string): string {
  if (!nik || nik.length < 10) return '****************';
  return `${nik.slice(0, 6)}******${nik.slice(-4)}`;
}

export const dynamic = 'force-dynamic';

export const GET = route(async (_req: Request) => {
  await requireRole('ADMIN');
  const rows = (await ranking()).map((k) => [
    k.peringkat,
    maskNik(k.nik),
    k.namaKepalaKeluarga,
    k.kecamatan.nama,
    k.desa,
    k.statusVerifikasi,
    k.penghasilanBulanan,
    k.jumlahTanggungan,
    k.skorHunian,
    k.skorPekerjaan,
    k.skorSanitasi,
    k.skorAkhir.toFixed(2),
    `Desil ${k.desil}`,
    k.kategori,
  ]);
  rows.unshift([
    'Peringkat',
    'NIK (Tersamarkan)',
    'Kepala Keluarga',
    'Kecamatan',
    'Desa',
    'Status Verifikasi',
    'Penghasilan Bulanan',
    'Tanggungan',
    'Hunian',
    'Pekerjaan',
    'Sanitasi',
    'Skor SAW',
    'Desil DTSEN',
    'Kategori',
  ]);
  return new Response('\uFEFF' + rows.map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n', {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="peringkat-saw.csv"',
      'Cache-Control': 'no-store',
    },
  });
});
