const AUDIT_ACTION_LABELS: Record<string, string> = {
  KPM_CREATE: 'Pendataan Keluarga Baru',
  KPM_UPDATE: 'Pembaruan Data Survei',
  KPM_VERIFY: 'Verifikasi Kelayakan',
  KPM_REJECT: 'Penolakan Kelayakan',
  KPM_RESET_PENDING: 'Pengembalian ke Status Menunggu',
  KPM_DELETE: 'Penghapusan Data Keluarga',
  KPM_OVERRIDE: 'Keputusan Khusus Admin',
  KPM_STATUS_UPDATE: 'Perubahan Status Kelayakan',
  PII_NIK_REVEAL: 'Akses Buka NIK',
  NIK_REVEAL: 'Akses Buka NIK',
  KARTU_FREEZE: 'Pembekuan Kartu KKS',
  KARTU_UNFREEZE: 'Aktivasi Ulang Kartu KKS',
  KARTU_STATUS_UPDATE: 'Perubahan Status Kartu KKS',
  TX_APPROVED: 'Belanja Kartu Disetujui',
  TX_BLOCKED: 'Transaksi Kartu Diblokir',
  POS_APPROVED: 'Belanja Kartu Disetujui',
  POS_BLOCKED: 'Transaksi Kartu Diblokir',
  ONCHAIN_ANCHOR: 'Kunci Bukti ke Base Sepolia',
  SANGGAH_CREATE: 'Laporan Warga Masuk',
  SANGGAH_RESOLVE: 'Tindak Lanjut Laporan Warga',
  TAMPER_DEMO: 'Simulasi Uji Manipulasi',
  TAMPER_RESTORE: 'Pemulihan Catatan Audit',
};

export function formatAuditAction(aksi: string): string {
  const key = (aksi || '').trim().toUpperCase();
  if (AUDIT_ACTION_LABELS[key]) return AUDIT_ACTION_LABELS[key];
  return key
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function formatRoleLabel(role?: string | null): string {
  const key = (role || '').trim().toUpperCase();
  if (key === 'ADMIN') return 'Admin Dinas';
  if (key === 'VERIFIKATOR') return 'Petugas Lapangan';
  if (key === 'MERCHANT') return 'Kasir Mitra Merchant';
  if (key === 'SYSTEM') return 'Sistem Otomatis';
  return role || 'Petugas';
}

export function formatLocationLabel(desa?: string | null, kecamatan?: string | null): string {
  const d = (desa || '').trim();
  const k = (kecamatan || '').trim();
  if (!d || d.toLowerCase() === k.toLowerCase()) {
    return k ? `Kec. ${k}` : 'Indramayu';
  }
  return k ? `Desa ${d}, Kec. ${k}` : `Desa ${d}`;
}
