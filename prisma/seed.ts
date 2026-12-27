import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { hitungDesilDTSEN } from '../src/lib/dtsen';
import { eksekusiPos4Gate, terbitkan } from '../src/lib/kartu';
import { appendAuditBlock } from '../src/lib/ledger';
import { hitungRankingSAW } from '../src/lib/saw';
// Titik dalam poligon daratan terbesar tiap kecamatan (31 kecamatan Indramayu), GADM 4.1 IDN level 3.
import points from './coordinates.json';

const db = new PrismaClient();

// Data sampel realistis mencakup seluruh 31 kecamatan Kabupaten Indramayu:
// [nama, kecamatan, desa, penghasilanBulanan, jumlahTanggungan, skorHunian, skorPekerjaan, skorSanitasi]
const profiles = [
  ['Ratna Wulandari', 'Indramayu', 'Karangsong', 450000, 5, 5, 5, 4],
  ['Darsa Wijaya', 'Indramayu', 'Lemahmekar', 7800000, 2, 1, 1, 1],
  ['Siti Marni', 'Sindang', 'Penganjang', 850000, 4, 4, 4, 3],
  ['Tarsim Hidayat', 'Sindang', 'Sindang', 3200000, 3, 2, 2, 2],
  ['Sri Rahayu', 'Balongan', 'Balongan', 520000, 5, 4, 5, 5],
  ['Dedi Suhendra', 'Balongan', 'Majakerta', 5600000, 2, 2, 1, 1],
  ['Wati Kurniasih', 'Lohbener', 'Lohbener', 1250000, 4, 3, 4, 3],
  ['Ujang Darma', 'Lohbener', 'Pamayahan', 2200000, 3, 3, 3, 2],
  ['Yayah Aminah', 'Jatibarang', 'Jatibarang', 9300000, 1, 1, 1, 1],
  ['Rudi Hartono', 'Jatibarang', 'Bulak', 950000, 5, 4, 4, 3],
  ['Eni Rosidah', 'Karangampel', 'Karangampel', 2800000, 2, 2, 3, 2],
  ['Rasdi Sutara', 'Karangampel', 'Dukuhjeruk', 750000, 4, 4, 5, 4],
  ['Iis Rohani', 'Krangkeng', 'Krangkeng', 400000, 6, 5, 5, 5],
  ['Dian Kusuma', 'Krangkeng', 'Singakerta', 1500000, 3, 3, 4, 3],
  ['Heri Sasmita', 'Losarang', 'Jangga', 1700000, 4, 3, 3, 3],
  ['Tuti Masitoh', 'Losarang', 'Losarang', 620000, 5, 5, 5, 4],
  ['Sarinah Dewi', 'Kandanghaur', 'Eretan Kulon', 480000, 6, 5, 5, 4],
  ['Kusnadi Jaya', 'Kandanghaur', 'Eretan Wetan', 2300000, 4, 3, 3, 2],
  ['Lilis Nurhayati', 'Patrol', 'Patrol', 8300000, 1, 1, 1, 1],
  ['Asep Firmansyah', 'Patrol', 'Patrol Lor', 1100000, 4, 4, 4, 3],
  ['Nur Aini', 'Haurgeulis', 'Haurgeulis', 4100000, 3, 2, 2, 1],
  ['Wawan Suryana', 'Haurgeulis', 'Sukajati', 1800000, 5, 3, 4, 3],
  ['Tini Kartini', 'Gantar', 'Gantar', 550000, 6, 5, 5, 5],
  ['Wahyu Santosa', 'Gantar', 'Mekarjaya', 1300000, 4, 4, 4, 3],
  ['Yati Komariah', 'Terisi', 'Cibereng', 2000000, 2, 3, 3, 3],
  ['Darto Mulyana', 'Terisi', 'Rajasinga', 890000, 5, 4, 5, 4],
  ['Rina Puspita', 'Kroya', 'Kroya', 1450000, 3, 4, 4, 3],
  ['Arif Haryanto', 'Kroya', 'Sukamelang', 6500000, 2, 1, 1, 1],
  ['Ida Nuraeni', 'Cantigi', 'Cantigi Kulon', 590000, 4, 5, 5, 5],
  ['Sudir Rahmat', 'Cantigi', 'Cantigi Wetan', 1650000, 4, 3, 4, 4],
  ['Surti Haryati', 'Pasekan', 'Pasekan', 690000, 5, 5, 4, 4],
  ['Hasan Basri', 'Arahan', 'Arahan Kidul', 1450000, 4, 3, 3, 3],
  ['Rokayah', 'Sliyeg', 'Sliyeg', 870000, 5, 4, 5, 4],
  ['Sutrisno', 'Kertasemaya', 'Kertasemaya', 3600000, 2, 2, 2, 1],
  ['Komariah', 'Sukagumiwang', 'Sukagumiwang', 600000, 6, 5, 4, 5],
  ['Maman Sudirman', 'Bangodua', 'Bangodua', 1100000, 4, 4, 3, 3],
  ['Rohimah', 'Tukdana', 'Tukdana', 725000, 5, 5, 5, 4],
  ['Aminudin', 'Widasari', 'Widasari', 2950000, 3, 2, 2, 2],
  ['Nurhayati', 'Kedokan Bunder', 'Kedokanbunder', 1650000, 4, 4, 4, 3],
  ['Kasim Sanjaya', 'Juntinyuat', 'Juntinyuat', 950000, 6, 4, 5, 5],
  ['Mimin Sumiati', 'Lelea', 'Lelea', 2350000, 3, 3, 3, 2],
  ['Tarmidi', 'Cikedung', 'Cikedung', 560000, 6, 5, 5, 4],
  ['Yuni Lestari', 'Gabuswetan', 'Gabuswetan', 3150000, 2, 2, 2, 2],
  ['Warsim', 'Bongas', 'Bongas', 880000, 5, 4, 4, 4],
  ['Sulastri', 'Anjatan', 'Anjatan', 2150000, 4, 3, 3, 3],
  ['Sukardi', 'Sukra', 'Sukra', 780000, 5, 4, 5, 4],
  ['Iwan Setiawan', 'Pasekan', 'Brondong', 820000, 5, 5, 4, 4],
  ['Yanti Sari', 'Arahan', 'Arahan Lor', 1250000, 4, 4, 4, 3],
  ['Rasmin', 'Sliyeg', 'Sliyeg Lor', 1780000, 4, 3, 3, 2],
  ['Siti Rohmah', 'Kertasemaya', 'Tulungagung', 2300000, 3, 3, 3, 2],
  ['Daman Heryana', 'Bangodua', 'Karanggetas', 990000, 4, 4, 5, 4],
  ['Tini Susanti', 'Tukdana', 'Kerticala', 760000, 6, 4, 5, 5],
  ['Eman Sulaeman', 'Lelea', 'Tugu', 1490000, 4, 4, 3, 3],
  ['Rini Handayani', 'Anjatan', 'Anjatan Baru', 1650000, 5, 4, 3, 3],
] as const;

const tickets = [
  ['USUL', 'BARU', 'Penghasilan keluarga turun drastis setelah musim paceklik nelayan berakhir.', null],
  ['SANGGAH', 'BARU', 'Keluarga sudah pindah domisili ke luar kabupaten sejak 6 bulan lalu.', null],
  ['USUL', 'SELESAI', 'Biaya perawatan anggota keluarga lansia meningkat.', 'Data tanggungan dan kesehatan telah diperbarui.'],
  ['SANGGAH', 'SELESAI', 'Jumlah tanggungan berbeda dengan hasil kunjungan lapangan RT.', 'Jumlah tanggungan telah dikoreksi sesuai KK.'],
  ['USUL', 'BARU', 'Mohon pendataan ulang setelah pencari nafkah kehilangan pekerjaan.', null],
] as const;

async function main() {
  if (process.env.DEMO_MODE !== 'true') throw new Error('Seed akun contoh memerlukan DEMO_MODE=true.');
  const adminHash = await bcrypt.hash('admin123', 12);
  const verifierHash = await bcrypt.hash('verif123', 12);

  const rankedPreview = hitungRankingSAW(
    profiles.map((p, idx) => ({
      idx,
      penghasilanBulanan: p[3],
      jumlahTanggungan: p[4],
      skorHunian: p[5],
      skorPekerjaan: p[6],
      skorSanitasi: p[7],
    })),
  );
  const desilByIdx = new Map(rankedPreview.map((r) => [r.idx, hitungDesilDTSEN(r.skorAkhir, r.penghasilanBulanan, r.jumlahTanggungan).desil]));

  await db.$transaction(
    async (tx) => {
      const ids = new Map<string, number>();
      for (const { nama, latitude, longitude } of points) {
        const row = await tx.kecamatan.upsert({
          where: { nama },
          create: { nama, latitude, longitude },
          update: { latitude, longitude },
        });
        ids.set(nama, row.id);
      }

      const adminEmail = 'admin@tepatbansos.indramayu.id';
      const admin = await tx.user.upsert({
        where: { email: adminEmail },
        update: {},
        create: { email: adminEmail, name: 'Admin Dinas Indramayu', role: 'ADMIN', passwordHash: adminHash },
      });

      const verifierEmail = 'verifikator@sindang.indramayu.id';
      const verifier = await tx.user.upsert({
        where: { email: verifierEmail },
        update: {},
        create: {
          email: verifierEmail,
          name: 'Verifikator Sindang',
          role: 'VERIFIKATOR',
          passwordHash: verifierHash,
          kecamatanId: ids.get('Sindang')!,
        },
      });

      const streets = ['Gang Randu', 'Jalan Tambak', 'Gang Kenanga', 'Jalan Kebun Mangga', 'Gang Lumbung'];
      const aktif = new Map<string, number>();

      for (const [i, profile] of profiles.entries()) {
        const [namaKepalaKeluarga, nama, desa, penghasilanBulanan, jumlahTanggungan, skorHunian, skorPekerjaan, skorSanitasi] = profile;
        const nik = `3212${String(i + 1).padStart(12, '0')}`;
        const kecamatanId = ids.get(nama);
        if (!kecamatanId) throw new Error(`Kecamatan tidak ditemukan: ${nama}`);
        const desil = desilByIdx.get(i) ?? 5;
        // Kasus demo Survey Drift pada Siti Marni (penghasilan turun >50% dari sebelumnya Rp2.400.000)
        const isDriftDemo = namaKepalaKeluarga === 'Siti Marni';
        const home = await tx.keluargaKPM.upsert({
          where: { nik },
          update: { desil },
          create: {
            nik,
            namaKepalaKeluarga,
            kecamatanId,
            desa,
            penghasilanBulanan,
            jumlahTanggungan,
            skorHunian,
            skorPekerjaan,
            skorSanitasi,
            desil,
            previousC1: isDriftDemo ? 2_400_000 : null,
            driftFlag: isDriftDemo ? 'SURVEY_DRIFT' : null,
            alamat: `${streets[i % 5]} No. ${3 + i}, RT 0${1 + (i % 6)}/RW 0${1 + (i % 3)}`,
            createdById: nama === 'Sindang' ? verifier.id : admin.id,
            statusVerifikasi: penghasilanBulanan >= 6_000_000 ? 'DITOLAK' : i % 4 === 0 ? 'MENUNGGU' : 'TERVERIFIKASI',
          },
        });
        if (home.statusVerifikasi === 'TERVERIFIKASI') {
          if (!home.nomorKartuPKH) await tx.keluargaKPM.update({ where: { id: home.id }, data: terbitkan(home.id) });
          if (home.statusKartu !== 'DIBEKUKAN') aktif.set(namaKepalaKeluarga, home.id);
        }
        if (!tickets[i]) continue;
        const [jenis, status, alasan, tanggapanAdmin] = tickets[i];
        const kodeTiket = `SGH-2026-000${i + 1}`;
        await tx.laporanSanggah.upsert({
          where: { kodeTiket },
          update: {},
          create: {
            kodeTiket,
            jenis,
            status,
            alasan,
            tanggapanAdmin,
            nikTarget: home.nik,
            namaTarget: home.namaKepalaKeluarga,
            kecamatanId: home.kecamatanId,
            namaPelapor: profiles[i + 15][0],
            noHpPelapor: `08123456000${i}`,
          },
        });
      }

      const waktu = (i: number) => new Date(Date.UTC(2026, 11, 10, 1, i * 12));
      const auditSeeds = [
        {
          id: 'audit-demo-0',
          nama: 'Siti Marni',
          actor: verifier,
          aksi: 'SURVEY_UPDATE',
          nilaiSebelum: 'penghasilanBulanan: 2400000 · Tanggungan: 3',
          nilaiSesudah: 'penghasilanBulanan: 850000 · Tanggungan: 4',
          alasan: 'Peringatan Survey Drift: Penghasilan turun drastis 65% dalam satu kali ubah survei',
          isAnomali: true,
        },
        {
          id: 'audit-demo-1',
          nama: 'Tuti Masitoh',
          actor: admin,
          aksi: 'KPM_VERIFY',
          nilaiSebelum: 'MENUNGGU · Desil 2',
          nilaiSesudah: 'TERVERIFIKASI · Desil 2 · Kartu AKTIF',
          alasan: 'Hasil kunjungan lapangan sesuai berkas DTSEN',
          isAnomali: false,
        },
        {
          id: 'audit-demo-2',
          nama: 'Dedi Suhendra',
          actor: admin,
          aksi: 'ANOMALY_OVERRIDE',
          nilaiSebelum: 'MENUNGGU · Desil 8 · SAW 26.40',
          nilaiSesudah: 'TERVERIFIKASI · Desil 8 · Indikasi Inklusi Error',
          alasan: 'Desil 8 diloloskan atas rekomendasi lisan tanpa bukti tambahan',
          isAnomali: true,
        },
      ] as const;

      for (const [i, item] of auditSeeds.entries()) {
        const kpmId = aktif.get(item.nama);
        if (!kpmId || (await tx.auditLog.findUnique({ where: { id: item.id } }))) continue;
        await appendAuditBlock(tx, {
          id: item.id,
          kpmId,
          actorName: item.actor.name,
          actorRole: item.actor.role,
          aksi: item.aksi,
          nilaiSebelum: item.nilaiSebelum,
          nilaiSesudah: item.nilaiSesudah,
          alasan: item.alasan,
          isAnomali: item.isAnomali,
          createdAt: waktu(i),
        });
        if (item.isAnomali) {
          await tx.keluargaKPM.update({ where: { id: kpmId }, data: { indikasiIntervensi: true } });
        }
      }

      const contohPos = [
        ['Siti Marni', '5411', 150000, 'e-Warong Beras Sindang', -6.3401, 108.3112],
        ['Tuti Masitoh', '5942', 100000, 'Koperasi Sekolah Jangga', -6.3921, 108.1652],
        ['Rudi Hartono', '5912', 75000, 'Apotek & Klinik Desa Bulak', -6.4671, 108.3144],
        ['Wati Kurniasih', '5411', 85000, 'e-Warong Telur Lohbener', -6.3958, 108.2681],
        ['Rasdi Sutara', '5942', 120000, 'Toko Buku Karangampel', -6.4622, 108.4521],
        ['Wati Kurniasih', '7995', 200000, 'PG-Slot88 Top-Up Gateway (MCC 7995)', -6.1751, 106.8650],
        ['Rasdi Sutara', '6011', 250000, 'Agen Tarik Tunai Luar Kota (MCC 6011)', -6.9175, 107.6191],
      ] as const;

      for (const [i, [nama, mccCode, nominal, merchantName, merchantLat, merchantLng]] of contohPos.entries()) {
        const kpmId = aktif.get(nama);
        const id = `transaksi-demo-${i}`;
        if (!kpmId || (await tx.transaksiBansos.findUnique({ where: { id } }))) continue;
        await eksekusiPos4Gate(
          tx,
          { id, kpmId, mccCode, nominal, merchantName, merchantLat, merchantLng, createdAt: waktu(i + 4) },
          'Simulasi awal seed data',
        );
      }
    },
    { timeout: 60_000 },
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
