import assert from 'node:assert/strict';
import test from 'node:test';

const BASE = process.env.INTEGRATION_BASE_URL ?? 'http://localhost:3108';

async function loginCookie(email: string, password: string): Promise<string> {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(res.status, 200, `Login gagal untuk ${email}`);
  const setCookie = res.headers.get('set-cookie') ?? '';
  const match = setCookie.match(/dermayu_session=[^;]+/);
  assert.ok(match, 'Cookie dermayu_session harus disetel');
  return match[0];
}

test('API Integration: 6 HTTP Security Headers & tanpa X-Powered-By', async () => {
  const res = await fetch(`${BASE}/`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('x-powered-by'), null);
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.ok(res.headers.get('permissions-policy')?.includes('camera=()'));
  assert.ok(res.headers.get('strict-transport-security')?.includes('max-age=31536000'));
  assert.ok(res.headers.get('content-security-policy')?.includes("frame-ancestors 'none'"));
});

test('API Integration: Endpoint staf menolak akses tanpa login (401)', async () => {
  const r1 = await fetch(`${BASE}/api/kpm`);
  const r2 = await fetch(`${BASE}/api/admin/audit-verify`);
  const r3 = await fetch(`${BASE}/api/admin/export-csv`);
  assert.equal(r1.status, 401);
  assert.equal(r2.status, 401);
  assert.equal(r3.status, 401);
});

test('API Integration: RBAC Verifikator ditolak 403 di endpoint khusus Admin', async () => {
  const cookie = await loginCookie('verifikator@sindang.indramayu.id', 'verif123');
  const r1 = await fetch(`${BASE}/api/admin/audit-verify`, { headers: { Cookie: cookie } });
  const r2 = await fetch(`${BASE}/api/admin/export-csv`, { headers: { Cookie: cookie } });
  assert.equal(r1.status, 403);
  assert.equal(r2.status, 403);
});

test('API Integration: Public Cek Status menerapkan Anti-Stigma untuk kartu dibekukan', async () => {
  const res = await fetch(`${BASE}/api/public/cek-status?q=Wati%20Kurniasih`);
  assert.equal(res.status, 200);
  const text = await res.text();
  assert.ok(text.includes('Penyaluran Ditangguhkan Sementara'), 'Harus menampilkan pesan netral anti-stigma');
  assert.ok(!/judol|judi/i.test(text), 'Tidak boleh membocorkan kata judi/judol di API publik');
});

test('API Integration: Admin dapat memverifikasi Merkle Ledger & mengekspor CSV berkolom Desil DTSEN', async () => {
  const cookie = await loginCookie('admin@tepatbansos.indramayu.id', 'admin123');
  const auditRes = await fetch(`${BASE}/api/admin/audit-verify`, { headers: { Cookie: cookie } });
  assert.equal(auditRes.status, 200);
  const auditJson = (await auditRes.json()) as { data: { valid: boolean; merkleRoot: string; totalBlocks: number } };
  assert.equal(auditJson.data.valid, true);
  assert.equal(auditJson.data.merkleRoot.length, 64);
  assert.ok(auditJson.data.totalBlocks >= 5);

  const csvRes = await fetch(`${BASE}/api/admin/export-csv`, { headers: { Cookie: cookie } });
  assert.equal(csvRes.status, 200);
  const csv = await csvRes.text();
  assert.ok(csv.includes('Desil DTSEN'), 'Header CSV harus memuat kolom Desil DTSEN');
});
