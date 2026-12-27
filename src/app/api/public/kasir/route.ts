import { z } from 'zod';
import { ApiError, json, route } from '@/lib/api';
import { optionalSession } from '@/lib/auth';
import { eksekusiPos4Gate } from '@/lib/kartu';
import { prisma } from '@/lib/prisma';
import { signKksQrToken, verifyKksQrToken } from '@/lib/qr-token';
import { enforcePersistentRateLimit } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';

const MAX_FOTO_DATA_CHARS = 240_000;
const DATA_URL_RE = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/;
const ALLOWED_CASHIER_MCCS = new Set(['5411', '5942', '5912']);

function validateBuktiFotoData(raw?: string): string | null {
  if (!raw) return null;
  if (raw.length > MAX_FOTO_DATA_CHARS) {
    throw new ApiError(400, 'Ukuran foto bukti terlalu besar (maksimal ~180 KB setelah kompresi).');
  }
  const match = DATA_URL_RE.exec(raw);
  if (!match) {
    throw new ApiError(400, 'Format foto bukti harus JPEG, PNG, atau WebP yang valid.');
  }
  const mimeSub = match[1];
  const buf = Buffer.from(match[2], 'base64');
  if (buf.length < 16 || buf.length > 185_000) {
    throw new ApiError(400, 'Berkas foto bukti tidak valid atau melebihi batas ukuran.');
  }
  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng =
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a;
  const isWebp =
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP';

  if (
    (mimeSub === 'jpeg' && !isJpeg) ||
    (mimeSub === 'png' && !isPng) ||
    (mimeSub === 'webp' && !isWebp)
  ) {
    throw new ApiError(400, 'Isi berkas foto tidak sesuai dengan tipe gambar yang diizinkan.');
  }
  return raw;
}

const kasirPostSchema = z.strictObject({
  kartu: z.string().trim().min(6).max(40),
  sig: z.string().trim().regex(/^[0-9a-f]{16}$/i, 'Token QR tidak valid.'),
  nominal: z.int32().min(1000).max(5_000_000),
  itemNote: z.string().trim().max(160).optional(),
  buktiFotoNama: z.string().trim().max(120).optional(),
  buktiFotoData: z.string().min(32, 'Bukti foto serah-terima wajib diunggah demi audit anti-kolusi.').max(MAX_FOTO_DATA_CHARS),
});

async function loadCardDetail(nomorKartu: string, includeHistory: boolean) {
  const card = await prisma.keluargaKPM.findFirst({
    where: {
      nomorKartuPKH: nomorKartu,
      statusVerifikasi: 'TERVERIFIKASI',
    },
    select: {
      id: true,
      namaKepalaKeluarga: true,
      nomorKartuPKH: true,
      statusKartu: true,
      desil: true,
      saldoPangan: true,
      saldoPendidikan: true,
      saldoKesehatan: true,
      kecamatan: { select: { nama: true, latitude: true, longitude: true } },
    },
  });
  if (!card) return null;

  if (!includeHistory) {
    return { card, recentTx: [] };
  }

  const recentTx = await prisma.transaksiBansos.findMany({
    where: { kpmId: card.id },
    orderBy: { createdAt: 'desc' },
    take: 6,
    select: {
      id: true,
      merchantName: true,
      mccCode: true,
      nominal: true,
      status: true,
      alasanBlokir: true,
      distanceKm: true,
      buktiFotoData: true,
      createdAt: true,
    },
  });

  return { card, recentTx };
}

function serializeMerchantSession(user: Awaited<ReturnType<typeof optionalSession>>) {
  if (!user || user.role !== 'MERCHANT' || !user.merchantName || !user.merchantMcc) return null;
  return {
    name: user.name,
    email: user.email,
    merchantName: user.merchantName,
    merchantMcc: user.merchantMcc,
    merchantLat: user.merchantLat,
    merchantLng: user.merchantLng,
    kecamatan: user.kecamatan?.nama ?? 'Indramayu',
  };
}

function serializeSessionUser(user: Awaited<ReturnType<typeof optionalSession>>) {
  if (!user) return null;
  return {
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

export const GET = route(async (req: Request) => {
  const { searchParams } = new URL(req.url);
  const kartu = searchParams.get('kartu')?.trim().toUpperCase() ?? '';
  const sig = searchParams.get('sig')?.trim().toLowerCase() ?? '';
  const rawSession = await optionalSession();
  const sessionUser = serializeSessionUser(rawSession);
  const merchantSession = serializeMerchantSession(rawSession);

  if (!kartu || !sig) {
    if (!merchantSession) {
      return Response.json({
        mode: 'select_sample',
        sessionUser,
        merchantSession: null,
        samples: [],
      });
    }

    const sampleCards = await prisma.keluargaKPM.findMany({
      where: {
        statusVerifikasi: 'TERVERIFIKASI',
        nomorKartuPKH: { not: null },
        statusKartu: 'AKTIF',
      },
      select: {
        id: true,
        namaKepalaKeluarga: true,
        nomorKartuPKH: true,
        desil: true,
        kecamatan: { select: { nama: true } },
      },
      orderBy: { namaKepalaKeluarga: 'asc' },
      take: 3,
    });

    return Response.json({
      mode: 'select_sample',
      sessionUser,
      merchantSession,
      samples: sampleCards.map((s) => ({
        nama: s.namaKepalaKeluarga,
        nomorKartu: s.nomorKartuPKH!,
        desil: s.desil,
        kecamatan: s.kecamatan.nama,
        sig: signKksQrToken(s.nomorKartuPKH!),
      })),
    });
  }

  if (!verifyKksQrToken(kartu, sig)) {
    throw new ApiError(403, 'Tanda tangan QR Kartu KKS tidak valid atau telah diubah.');
  }

  if (!merchantSession) {
    return Response.json({
      mode: 'merchant_required',
      sessionUser,
      merchantSession: null,
      card: null,
      recentTx: [],
    });
  }

  const detail = await loadCardDetail(kartu, true);
  if (!detail) {
    throw new ApiError(404, 'Kartu KKS tidak ditemukan atau belum terverifikasi.');
  }

  return Response.json({
    mode: 'verified_qr',
    sessionUser,
    merchantSession,
    card: detail.card,
    recentTx: detail.recentTx,
  });
});

export const POST = route(async (req: Request) => {
  await enforcePersistentRateLimit(req, 'kasir_tx', 20, 60_000, 'Terlalu banyak transaksi kasir. Coba lagi sebentar lagi.');
  // Otorisasi ketat: hanya sesi aktif MERCHANT yang boleh memotong saldo KKS
  const rawSession = await optionalSession();
  if (!rawSession) {
    throw new ApiError(
      401,
      'Silakan masuk menggunakan akun Kasir Mitra Merchant terlebih dahulu untuk memproses transaksi.',
    );
  }
  const lockedMerchant = serializeMerchantSession(rawSession);
  if (rawSession.role !== 'MERCHANT' || !lockedMerchant) {
    throw new ApiError(
      403,
      'Akses ditolak. Akun Admin Dinas atau Verifikator tidak berwenang memotong saldo Kartu KKS warga. Keluar dan masuk sebagai Kasir Mitra Merchant.',
    );
  }

  const input = kasirPostSchema.parse(await json(req));
  const nomorKartu = input.kartu.toUpperCase();

  if (!verifyKksQrToken(nomorKartu, input.sig)) {
    throw new ApiError(403, 'Tanda tangan QR Kartu KKS tidak valid.');
  }

  const safeFotoData = validateBuktiFotoData(input.buktiFotoData);

  // Kunci MCC, nama merchant, dan GPS 100% dari akun MERCHANT di server
  const resolvedMcc = lockedMerchant.merchantMcc;
  const resolvedMerchantName = lockedMerchant.merchantName;
  const resolvedLat = lockedMerchant.merchantLat;
  const resolvedLng = lockedMerchant.merchantLng;

  if (!ALLOWED_CASHIER_MCCS.has(resolvedMcc)) {
    throw new ApiError(
      403,
      'Terminal Kasir Mitra hanya melayani kategori merchant resmi (MCC 5411, 5942, 5912). Pengujian blokir ATM/Judi Online dipisahkan di Simulator Switch Jaringan Pembayaran Admin.',
    );
  }

  const kpm = await prisma.keluargaKPM.findFirst({
    where: {
      nomorKartuPKH: nomorKartu,
      statusVerifikasi: 'TERVERIFIKASI',
    },
    select: { id: true },
  });

  if (!kpm) {
    throw new ApiError(404, 'Kartu KKS tidak ditemukan.');
  }

  const buktiTag = safeFotoData
    ? ` · Bukti foto terlampir (${input.buktiFotoNama || 'serah-terima.jpg'})`
    : input.buktiFotoNama
      ? ` · Bukti foto: ${input.buktiFotoNama}`
      : '';
  const itemTag = input.itemNote ? ` (${input.itemNote})` : '';
  const merchantDisplay = `${resolvedMerchantName}${itemTag}`.slice(0, 120);
  const actorLabel = `Kasir Mitra (${lockedMerchant.name})${buktiTag}`;

  const result = await prisma.$transaction((tx) =>
    eksekusiPos4Gate(
      tx,
      {
        kpmId: kpm.id,
        mccCode: resolvedMcc,
        merchantName: merchantDisplay,
        nominal: input.nominal,
        merchantLat: resolvedLat,
        merchantLng: resolvedLng,
        buktiFotoData: safeFotoData,
      },
      actorLabel,
    ),
  );

  const detail = await loadCardDetail(nomorKartu, true);

  return Response.json({
    ok: true,
    data: result.transaksi,
    evaluation: result.evaluation,
    card: detail?.card ?? null,
    recentTx: detail?.recentTx ?? [],
  });
});
