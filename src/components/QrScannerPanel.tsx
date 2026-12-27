'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, CameraOff, ImageUp, Loader2, QrCode, ShieldAlert } from 'lucide-react';

type Props = {
  onDecoded: (kartu: string, sig: string) => void;
  onClose?: () => void;
  compact?: boolean;
};

type BarcodeDetectorLike = {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
};

export function extractKksParamsFromQr(rawText: string): { kartu: string; sig: string } | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;
  try {
    const parsed = trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? new URL(trimmed)
      : new URL(trimmed.startsWith('/') ? trimmed : `/${trimmed}`, 'https://tepatbansos.local');
    const kartu = parsed.searchParams.get('kartu')?.trim().toUpperCase() ?? '';
    const sig = parsed.searchParams.get('sig')?.trim().toLowerCase() ?? '';
    if (kartu.length >= 6 && /^[0-9a-f]{16}$/i.test(sig)) {
      return { kartu, sig };
    }
    return null;
  } catch {
    return null;
  }
}

export function QrScannerPanel({ onDecoded, onClose, compact = false }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const decodedLockRef = useRef(false);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [scanError, setScanError] = useState('');
  const [scanHint, setScanHint] = useState('');

  const stopCamera = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setCameraStarting(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const handlePayload = useCallback(
    (rawValue: string) => {
      if (decodedLockRef.current) return;
      const params = extractKksParamsFromQr(rawValue);
      if (!params) {
        setScanError('QR terbaca, tetapi bukan QR resmi Kartu KKS TepatBansos Dermayu.');
        return;
      }
      decodedLockRef.current = true;
      stopCamera();
      setScanError('');
      setScanHint(`QR terdeteksi: ${params.kartu}`);
      onDecoded(params.kartu, params.sig);
    },
    [onDecoded, stopCamera],
  );

  const startCamera = async () => {
    setScanError('');
    setScanHint('');
    decodedLockRef.current = false;

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setScanError('Browser ini tidak mendukung akses kamera langsung. Gunakan tombol Pindai dari Gambar QR di bawah.');
      return;
    }

    setCameraStarting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;
      setCameraActive(true);
      setCameraStarting(false);

      // Tunggu elemen <video> terpasang lalu mulai loop deteksi
      window.setTimeout(async () => {
        const video = videoRef.current;
        if (!video || !streamRef.current) return;
        video.srcObject = streamRef.current;
        try {
          await video.play();
        } catch {
          // beberapa browser butuh play ulang
        }

        let detector: BarcodeDetectorLike | null = null;
        if ('BarcodeDetector' in window) {
          try {
            const Ctor = (window as unknown as { BarcodeDetector: new (opts: { formats: string[] }) => BarcodeDetectorLike }).BarcodeDetector;
            detector = new Ctor({ formats: ['qr_code'] });
          } catch {
            detector = null;
          }
        }

        timerRef.current = window.setInterval(async () => {
          const v = videoRef.current;
          const canvas = canvasRef.current;
          if (!v || !canvas || v.readyState < 2 || v.videoWidth === 0 || decodedLockRef.current) return;

          if (detector) {
            try {
              const codes = await detector.detect(v);
              const hit = codes.find((c) => c.rawValue);
              if (hit?.rawValue) {
                handlePayload(hit.rawValue);
                return;
              }
            } catch {
              // fallback ke jsQR di bawah
            }
          }

          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) return;
          const targetW = Math.min(640, v.videoWidth);
          const scale = targetW / v.videoWidth;
          const targetH = Math.max(1, Math.round(v.videoHeight * scale));
          canvas.width = targetW;
          canvas.height = targetH;
          ctx.drawImage(v, 0, 0, targetW, targetH);
          const imgData = ctx.getImageData(0, 0, targetW, targetH);
          const code = jsQR(imgData.data, imgData.width, imgData.height, { inversionAttempts: 'dontInvert' });
          if (code?.data) {
            handlePayload(code.data);
          }
        }, 180);
      }, 60);
    } catch (err) {
      setCameraStarting(false);
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setScanError('Izin kamera ditolak oleh browser. Aktifkan izin kamera pada pengaturan browser atau gunakan Pindai dari Gambar QR.');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setScanError('Kamera tidak ditemukan pada perangkat ini. Gunakan tombol Pindai dari Gambar QR.');
      } else {
        setScanError('Gagal menyalakan kamera. Pastikan situs dibuka lewat HTTPS dan tidak sedang dipakai aplikasi lain.');
      }
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanError('');
    setScanHint('Membaca kode QR dari gambar…');
    decodedLockRef.current = false;

    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('read')));
        reader.onerror = () => reject(new Error('read'));
        reader.readAsDataURL(file);
      });

      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('img'));
        el.src = dataUrl;
      });

      const decodeAtScale = (maxSide: number) => {
        const scale = Math.max(img.width, img.height) > maxSide ? maxSide / Math.max(img.width, img.height) : 1;
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (!ctx) return null;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        return jsQR(imageData.data, w, h, { inversionAttempts: 'attemptBoth' });
      };

      const found = decodeAtScale(1200) ?? decodeAtScale(720) ?? decodeAtScale(1800);
      if (!found?.data) {
        setScanHint('');
        setScanError('Kode QR tidak terdeteksi pada gambar tersebut. Pastikan QR terlihat jelas dan berkontras tinggi.');
      } else {
        handlePayload(found.data);
      }
    } catch {
      setScanHint('');
      setScanError('Gagal memproses berkas gambar QR.');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <section className={`civic-card ${compact ? 'p-4' : 'p-5'} space-y-4`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-hairline bg-paper text-lumbung shrink-0">
            <QrCode className="w-5 h-5" />
          </span>
          <div className="min-w-0 space-y-0.5">
            <h2 className="text-base font-extrabold text-ink">Pemindai QR Kartu KKS</h2>
            <p className="text-xs text-secondary leading-relaxed">
              Arahkan kamera belakang ke QR Kartu KKS warga langsung di halaman ini tanpa keluar browser atau membuka tab baru.
            </p>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="text-xs font-bold text-secondary hover:text-ink px-2 py-1 rounded-lg border border-hairline bg-paper shrink-0"
          >
            Tutup
          </button>
        )}
      </div>

      {/* Live Camera Viewfinder */}
      {cameraActive && (
        <div className="relative overflow-hidden rounded-2xl border-2 border-lumbung bg-[#111815]">
          <video
            ref={videoRef}
            playsInline
            muted
            className="w-full aspect-[4/3] object-cover block"
          />
          {/* High-contrast viewfinder corner brackets (zero gradients) */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-8">
            <div className="relative h-44 w-44 sm:h-52 sm:w-52">
              <span className="absolute left-0 top-0 h-7 w-7 border-l-4 border-t-4 border-white rounded-tl-md" />
              <span className="absolute right-0 top-0 h-7 w-7 border-r-4 border-t-4 border-white rounded-tr-md" />
              <span className="absolute left-0 bottom-0 h-7 w-7 border-l-4 border-b-4 border-white rounded-bl-md" />
              <span className="absolute right-0 bottom-0 h-7 w-7 border-r-4 border-b-4 border-white rounded-br-md" />
            </div>
          </div>
          <div className="flex items-center justify-between gap-2 bg-[#163A2B] px-3.5 py-2 text-xs font-semibold text-white">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-white animate-pulse" />
              Kamera aktif · Arahkan ke QR Kartu KKS
            </span>
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#163A2B] whitespace-nowrap"
            >
              <CameraOff className="w-3.5 h-3.5" />
              Tutup Kamera
            </button>
          </div>
        </div>
      )}

      <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={handleImageUpload}
        className="sr-only"
        aria-label="Pilih berkas gambar QR Kartu KKS"
      />

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row gap-2.5">
        {!cameraActive ? (
          <button
            type="button"
            disabled={cameraStarting}
            onClick={() => void startCamera()}
            className="primary btn-tactile flex-1 inline-flex items-center justify-center gap-2 min-h-[46px] text-xs sm:text-sm font-bold"
          >
            {cameraStarting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                Membuka Kamera…
              </>
            ) : (
              <>
                <Camera className="w-4 h-4 shrink-0" />
                Nyalakan Kamera QR
              </>
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={stopCamera}
            className="outline-btn btn-tactile flex-1 inline-flex items-center justify-center gap-2 min-h-[46px] text-xs sm:text-sm font-bold text-status-danger-text border-status-danger-border"
          >
            <CameraOff className="w-4 h-4 shrink-0" />
            Matikan Kamera
          </button>
        )}

        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="outline-btn btn-tactile flex-1 inline-flex items-center justify-center gap-2 min-h-[46px] text-xs sm:text-sm font-bold"
        >
          <ImageUp className="w-4 h-4 text-lumbung shrink-0" />
          Pindai dari Gambar QR
        </button>
      </div>

      {scanHint && (
        <p role="status" className="text-xs font-semibold text-lumbung">
          {scanHint}
        </p>
      )}

      {scanError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-status-danger-border bg-paper p-3 text-xs font-semibold text-status-danger-text"
        >
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{scanError}</span>
        </div>
      )}
    </section>
  );
}
