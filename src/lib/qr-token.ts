import { createHmac, timingSafeEqual } from 'node:crypto';

function getQrSecret(): string {
  const secret = process.env.JWT_SECRET || process.env.SESSION_SECRET || '';
  if (secret.length < 32) {
    throw new Error('JWT_SECRET belum dikonfigurasi untuk penandatanganan QR KKS.');
  }
  return secret;
}

/**
 * Menghasilkan token HMAC-SHA256 16-hex untuk memvalidasi tautan QR Kartu KKS Digital.
 * Tidak memuat NIK atau data pribadi sensitif.
 */
export function signKksQrToken(nomorKartu: string): string {
  const normalized = nomorKartu.trim().toUpperCase();
  return createHmac('sha256', getQrSecret())
    .update(`kks-qr-v2:${normalized}`)
    .digest('hex')
    .slice(0, 16);
}

export function verifyKksQrToken(nomorKartu: string, sig: string): boolean {
  const cleanSig = sig.trim().toLowerCase();
  if (!/^[0-9a-f]{16}$/.test(cleanSig)) return false;
  const expected = signKksQrToken(nomorKartu);
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(cleanSig, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}
