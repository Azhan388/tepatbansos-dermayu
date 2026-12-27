import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import NextTopLoader from 'nextjs-toploader';
import '@fontsource-variable/plus-jakarta-sans/index.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import './globals.css';
import { ToastViewport } from '@/components/ToastProvider';

export const viewport: Viewport = {
  themeColor: '#163A2B',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: {
    default: 'TepatBansos Dermayu · Sistem Penyaluran Bansos Terverifikasi Indramayu',
    template: '%s · TepatBansos Dermayu',
  },
  description:
    'Portal transparansi bantuan sosial Kabupaten Indramayu berbasis DTSEN 2026 (Desil 1-10), Kartu KKS Terprogram 4-Gate Anti-Judol, dan Verifikasi Audit On-Chain Base Sepolia.',
  applicationName: 'TepatBansos Dermayu',
  keywords: ['TepatBansos', 'Indramayu', 'DTSEN 2026', 'Bansos', 'SAW', 'Anti-Judol', 'Base Sepolia', 'Pelayanan Publik'],
  openGraph: {
    type: 'website',
    locale: 'id_ID',
    siteName: 'TepatBansos Dermayu',
    title: 'TepatBansos Dermayu · Bansos Tepat Sasaran Kabupaten Indramayu',
    description: 'Cek status Desil DTSEN 2026, peta sebaran 31 kecamatan Indramayu, dan audit kriptografi on-chain.',
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-paper text-ink antialiased">
        <NextTopLoader color="#163A2B" height={3} showSpinner={false} shadow={false} />
        {children}
        <ToastViewport />
      </body>
    </html>
  );
}
