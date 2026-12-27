import { Suspense } from 'react';
import type { Metadata } from 'next';
import { Loader2 } from 'lucide-react';
import KasirClient from './kasir-client';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Terminal Kasir e-Warong · TepatBansos Dermayu',
  description:
    'Terminal kasir e-Warong mobile-first berbasis QR Kartu KKS Digital dengan validasi 4 Gerbang real-time.',
};

export default function KasirPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-paper flex items-center justify-center p-6">
          <div className="civic-card flex flex-col items-center gap-3 px-6 py-8 text-center">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-hairline bg-paper text-lumbung">
              <Loader2 className="h-5 w-5 animate-spin" />
            </span>
            <p className="text-sm font-bold text-ink">Memuat Terminal Kasir e-Warong…</p>
          </div>
        </div>
      }
    >
      <KasirClient />
    </Suspense>
  );
}
