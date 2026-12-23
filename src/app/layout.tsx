import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/plus-jakarta-sans/index.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import './globals.css';

export const metadata: Metadata = { title: 'TepatBansos Dermayu', description: 'Portal data bantuan sosial Kabupaten Indramayu.' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="id"><body className="min-h-screen bg-paper text-ink">{children}</body></html>;
}