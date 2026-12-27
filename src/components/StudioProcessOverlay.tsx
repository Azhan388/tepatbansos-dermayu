'use client';

import { useEffect } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, Check, CheckCircle2, ShieldCheck } from 'lucide-react';

export interface ProcessStepItem {
  label: string;
  done: boolean;
  active: boolean;
}

export interface StudioProcessOverlayProps {
  open: boolean;
  phase: 'processing' | 'success' | 'error';
  title: string;
  subtitle: string;
  steps?: ProcessStepItem[];
  badgeText?: string;
  detailText?: string;
  actionLabel?: string;
  onClose?: () => void;
}

export function StudioProcessOverlay({
  open,
  phase,
  title,
  subtitle,
  steps = [],
  badgeText,
  detailText,
  actionLabel = 'Selesai',
  onClose,
}: StudioProcessOverlayProps) {
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!open || phase === 'processing' || !onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, phase, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-live="assertive"
          aria-label={title}
          initial={reduced ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.18 }}
          className="fixed inset-0 z-[80] flex items-center justify-center bg-ink/55 backdrop-blur-xs p-4"
        >
          <motion.div
            initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }}
            transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 32 }}
            className="w-full max-w-sm rounded-2xl border border-border-strong bg-bg-surface shadow-2xl overflow-hidden"
          >
            {/* Top solid status bar */}
            <div
              className={`h-1.5 w-full ${
                phase === 'error'
                  ? 'bg-status-danger-text'
                  : phase === 'success'
                    ? 'bg-lumbung'
                    : 'bg-lumbung'
              }`}
            />

            <div className="p-6 text-center space-y-5">
              {/* Centered Studio Emblem */}
              <div className="relative mx-auto flex h-16 w-16 items-center justify-center">
                {phase === 'processing' && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 rounded-full border-2 border-hairline border-t-lumbung border-r-accent-bata animate-spin"
                  />
                )}
                <span
                  className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-sm ${
                    phase === 'error' ? 'bg-status-danger-text' : 'bg-lumbung'
                  }`}
                >
                  {phase === 'success' ? (
                    <CheckCircle2 className="w-6 h-6" />
                  ) : phase === 'error' ? (
                    <AlertCircle className="w-6 h-6" />
                  ) : (
                    <ShieldCheck className="w-6 h-6" />
                  )}
                </span>
              </div>

              {/* Title & Subtitle */}
              <div className="space-y-1.5">
                {badgeText && (
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider border ${
                      phase === 'error'
                        ? 'bg-status-danger-bg text-status-danger-text border-status-danger-border'
                        : 'bg-status-ok-bg text-lumbung border-status-ok-border'
                    }`}
                  >
                    {badgeText}
                  </span>
                )}
                <h2 className="text-lg font-extrabold tracking-tight text-ink">{title}</h2>
                <p className="text-xs sm:text-sm text-secondary leading-relaxed">{subtitle}</p>
              </div>

              {/* Live 3-Step Verification Progress List */}
              {steps.length > 0 && (
                <div className="rounded-xl border border-hairline bg-paper p-3 text-left space-y-2">
                  {steps.map((step, idx) => (
                    <div key={step.label} className="flex items-center gap-2.5 text-xs">
                      <span
                        className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold transition-colors ${
                          step.done
                            ? 'bg-lumbung text-white'
                            : step.active
                              ? 'border-2 border-lumbung bg-bg-surface text-lumbung'
                              : 'border border-border-strong bg-bg-surface text-ink-muted'
                        }`}
                      >
                        {step.done ? <Check className="w-3 h-3" /> : idx + 1}
                      </span>
                      <span
                        className={
                          step.done
                            ? 'font-semibold text-ink'
                            : step.active
                              ? 'font-bold text-lumbung'
                              : 'text-ink-muted'
                        }
                      >
                        {step.label}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Optional Summary Box on Success/Error */}
              {detailText && phase !== 'processing' && (
                <div
                  className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold leading-relaxed text-left ${
                    phase === 'error'
                      ? 'border-status-danger-border bg-status-danger-bg text-status-danger-text'
                      : 'border-status-ok-border bg-status-ok-bg text-status-ok-text'
                  }`}
                >
                  {detailText}
                </div>
              )}

              {/* Progress Track while Processing OR Action Button when Done */}
              {phase === 'processing' ? (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-bg-subtle">
                  <div className="h-full w-1/2 rounded-full bg-lumbung animate-studio-slide" />
                </div>
              ) : (
                onClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    className={`w-full min-h-[44px] inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-sm font-bold text-white transition-colors ${
                      phase === 'error'
                        ? 'bg-status-danger-text hover:opacity-90'
                        : 'bg-lumbung hover:bg-brand-lumbung-hover'
                    }`}
                  >
                    {actionLabel}
                  </button>
                )
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
