import { z } from 'zod';
import { query, route } from '@/lib/api';
import { alasanBahasaAwam, maskingStatusKartuPublik } from '@/lib/dtsen';
import { nik, ranking } from '@/lib/kpm';
import { enforceRateLimit } from '@/lib/ratelimit';

// Minimal 5 karakter (atau 16 digit NIK) untuk mencegah enumerasi massal 3 huruf.
const schema = z.strictObject({
  q: z.union([nik, z.string().trim().min(5, 'Masukkan 16 digit NIK atau minimal 5 huruf nama kepala keluarga.').max(120).regex(/\p{L}/u)]),
});

export const dynamic = 'force-dynamic';

export const GET = route(async (req: Request) => {
  enforceRateLimit(req, 'public_cek_status', 20, 60_000, 'Terlalu banyak pencarian. Tunggu 1 menit lalu coba lagi.');
  const { q } = schema.parse(query(req));
  const keluarga = await ranking();
  const kondisi = (nilai: number) =>
    nilai >= 4 ? 'Sangat perlu perbaikan' : nilai === 3 ? 'Perlu perhatian' : 'Relatif baik';

  const data = keluarga
    .filter((k) => k.nik === q || k.namaKepalaKeluarga.toLowerCase().includes(q.toLowerCase()))
    .slice(0, 15)
    .map((k) => {
      const kartuPublik = maskingStatusKartuPublik(k.statusKartu);
      return {
        nik: `${k.nik.slice(0, 6)}******${k.nik.slice(-4)}`,
        namaKepalaKeluarga: k.namaKepalaKeluarga,
        kecamatan: k.kecamatan.nama,
        desa: k.desa,
        statusVerifikasi: k.statusVerifikasi,
        // Proteksi stigma: status DIBEKUKAN tidak pernah dibocorkan mentah ke halaman publik.
        statusKartuTampil: kartuPublik.statusTampil,
        keteranganKartu: kartuPublik.keterangan,
        isKartuDitangguhkan: kartuPublik.isDitangguhkan,
        desil: k.dtsen.desil,
        labelDesilSingkat: k.dtsen.labelSingkat,
        labelDesilAwam: k.dtsen.labelAwam,
        programLayak: k.dtsen.programLayak,
        toneDesil: k.dtsen.tone,
        alasanSederhana: alasanBahasaAwam(k),
        skorAkhir: k.skorAkhir,
        peringkat: k.peringkat,
        kategori: k.kategori,
        total: keluarga.length,
        rincianSAW: {
          r1: Number(k.r1.toFixed(4)),
          r2: Number(k.r2.toFixed(4)),
          r3: Number(k.r3.toFixed(4)),
          r4: Number(k.r4.toFixed(4)),
          r5: Number(k.r5.toFixed(4)),
          kontribusiC1: Number((k.kontribusiC1 * 100).toFixed(2)),
          kontribusiC2: Number((k.kontribusiC2 * 100).toFixed(2)),
          kontribusiC3: Number((k.kontribusiC3 * 100).toFixed(2)),
          kontribusiC4: Number((k.kontribusiC4 * 100).toFixed(2)),
          kontribusiC5: Number((k.kontribusiC5 * 100).toFixed(2)),
        },
        penghasilan:
          k.penghasilanBulanan < 1_000_000
            ? 'Di bawah Rp1 juta per bulan'
            : k.penghasilanBulanan < 3_000_000
              ? 'Rp1 juta hingga kurang dari Rp3 juta per bulan'
              : 'Rp3 juta atau lebih per bulan',
        tanggungan:
          k.jumlahTanggungan >= 5
            ? '5 orang atau lebih'
            : k.jumlahTanggungan >= 3
              ? '3–4 orang'
              : 'Kurang dari 3 orang',
        hunian: kondisi(k.skorHunian),
        sanitasi: kondisi(k.skorSanitasi),
      };
    });
  return Response.json({ data });
});
