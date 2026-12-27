import { Loader2, ShieldCheck } from 'lucide-react';

export default function Loading() {
  return (
    <div
      className="min-h-dvh bg-paper text-ink flex flex-col"
      role="status"
      aria-live="polite"
      aria-label="Memuat halaman TepatBansos Dermayu"
    >
      {/* Header konsisten saat transisi antar-halaman */}
      <div className="h-16 border-b border-hairline bg-bg-surface px-4 sm:px-6 flex items-center justify-between">
        <div className="flex items-center gap-2 text-[15px] sm:text-xl font-extrabold tracking-tight text-lumbung">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-lumbung text-white shadow-xs shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </span>
          <span className="whitespace-nowrap">
            TepatBansos <span className="text-accent-bata">Dermayu</span>
          </span>
        </div>
        <span className="inline-flex items-center gap-2 text-xs font-semibold text-secondary whitespace-nowrap">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-lumbung shrink-0" />
          Memuat data…
        </span>
      </div>

      {/* Centered Branded Loader: 100% SSR-visible dari frame 0 (tanpa opacity: 0) */}
      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="civic-card w-full max-w-xs overflow-hidden shadow-md">
          <div className="h-1.5 w-full bg-lumbung" />
          <div className="p-7 text-center space-y-5">
            <div className="relative mx-auto flex h-16 w-16 items-center justify-center">
              <span
                aria-hidden="true"
                className="absolute inset-0 rounded-full border-2 border-hairline border-t-lumbung border-r-accent-bata animate-spin"
              />
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-lumbung text-white shadow-sm">
                <ShieldCheck className="w-6 h-6" />
              </span>
            </div>

            <div className="space-y-1.5">
              <p className="text-base font-extrabold tracking-tight text-ink">Menyiapkan Layanan</p>
              <p className="text-xs text-secondary leading-relaxed">
                Memuat data bansos Kabupaten Indramayu secara aman.
              </p>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg-subtle">
              <div className="h-full w-1/2 rounded-full bg-lumbung animate-studio-slide" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
