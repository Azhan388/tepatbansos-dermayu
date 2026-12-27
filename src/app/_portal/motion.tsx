'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState, type ReactNode } from 'react';

/** 1. Odometer Rolling Numbers (tabular-nums, prefers-reduced-motion aware) */
export function OdometerNumber({
  value,
  prefix = '',
  suffix = '',
  decimals = 0,
  className = '',
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const start = prevRef.current;
    const end = value;
    prevRef.current = value;
    if (reduced || start === end) {
      setDisplay(end);
      return;
    }
    const duration = 280;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(start + (end - start) * eased);
      if (progress < 1) raf = requestAnimationFrame(tick);
      else setDisplay(end);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, reduced]);

  const formatted = display.toLocaleString('id-ID', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return (
    <span className={`font-mono tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

/**
 * 2. Sliding Active Tab Pill — Mobile-First 360px Safe
 * Uses horizontal scroll pill strip on narrow screens so long labels NEVER collide or clip.
 */
export function SlidingTabs<T extends string>({
  items,
  active,
  onChange,
  layoutId,
  ariaLabel,
}: {
  items: readonly { id: T; label: string; count?: number }[];
  active: T;
  onChange: (id: T) => void;
  layoutId: string;
  ariaLabel: string;
}) {
  const reduced = useReducedMotion();
  return (
    <div className="w-full rounded-2xl border border-hairline bg-bg-subtle/90 p-1.5 shadow-xs">
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="flex flex-wrap items-center gap-1.5"
      >
        {items.map((item) => {
          const isActive = item.id === active;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onChange(item.id)}
              className={`btn-tactile relative z-10 inline-flex shrink-0 min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-bold transition-colors sm:min-h-[42px] sm:gap-2 sm:px-4 sm:text-sm ${
                isActive ? 'text-white' : 'text-secondary hover:text-ink'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId={layoutId}
                  transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 460, damping: 36 }}
                  className="absolute inset-0 -z-10 rounded-xl bg-lumbung shadow-sm"
                />
              )}
              <span>{item.label}</span>
              {typeof item.count === 'number' && (
                <span
                  className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded-md tabular-nums ${
                    isActive ? 'bg-white/15 text-white' : 'bg-bg-surface text-secondary border border-hairline'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** 3. Hold-to-Confirm Circular Progress (1.2 detik untuk aksi berisiko tinggi) */
export function HoldToConfirmButton({
  label,
  holdingLabel = 'Tahan 1,2 detik…',
  onConfirm,
  disabled = false,
  tone = 'danger',
  durationMs = 1200,
  className = '',
}: {
  label: string;
  holdingLabel?: string;
  onConfirm: () => void;
  disabled?: boolean;
  tone?: 'danger' | 'primary';
  durationMs?: number;
  className?: string;
}) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const firedRef = useRef(false);

  function stop() {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    setHolding(false);
    setProgress(0);
  }

  function startHold() {
    if (disabled) return;
    firedRef.current = false;
    setHolding(true);
    startRef.current = performance.now();
    const tick = (now: number) => {
      const pct = Math.min(1, (now - startRef.current) / durationMs);
      setProgress(pct);
      if (pct >= 1) {
        if (!firedRef.current) {
          firedRef.current = true;
          stop();
          onConfirm();
        }
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }

  useEffect(() => () => stop(), []);

  const radius = 8;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress);
  const colors =
    tone === 'danger'
      ? 'border-[var(--civic-denied)] text-[var(--civic-denied)] hover:bg-[var(--civic-denied)] hover:text-bg-surface'
      : 'border-lumbung bg-lumbung text-bg-surface hover:bg-brand-lumbung-hover';

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={startHold}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          startHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') stop();
      }}
      aria-label={`${label} (tahan 1,2 detik untuk konfirmasi)`}
      className={`btn-tactile relative inline-flex min-h-[44px] select-none items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-4 py-2 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${colors} ${className}`}
    >
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" className="shrink-0 -rotate-90">
        <circle cx="10" cy="10" r={radius} fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2.5" />
        <circle
          cx="10"
          cy="10"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
        />
      </svg>
      <span>{holding ? holdingLabel : label}</span>
    </button>
  );
}

/** 4. Interactive 3D Tilt Kartu KKS Digital (desktop pointer only, max 5 deg) */
export function TiltKksCard({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  const reduced = useReducedMotion();
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  function handleMove(e: React.PointerEvent<HTMLDivElement>) {
    if (reduced || e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: Number((-y * 10).toFixed(2)), ry: Number((x * 10).toFixed(2)) });
  }

  return (
    <motion.div
      onPointerMove={handleMove}
      onPointerLeave={() => setTilt({ rx: 0, ry: 0 })}
      animate={{ rotateX: tilt.rx, rotateY: tilt.ry }}
      transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 320, damping: 24 }}
      style={{ transformPerspective: 900, transformStyle: 'preserve-3d' }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
