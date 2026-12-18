import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { EASE_SMOOTH } from './MotionPrimitives';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

export const ToastStack: React.FC<{
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  return (
    <div
      aria-live="polite"
      className="fixed top-4 right-4 z-[100] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 24, scale: 0.96 }}
            transition={{ duration: 0.2, ease: EASE_SMOOTH }}
            role="status"
            className="pointer-events-auto flex items-start gap-3 px-3.5 py-3 rounded-2xl border de-dock text-sm"
          >
            {t.type === 'success' && (
              <span className="w-7 h-7 rounded-xl bg-emerald-500/14 border border-emerald-500/25 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              </span>
            )}
            {t.type === 'error' && (
              <span className="w-7 h-7 rounded-xl bg-red-500/14 border border-red-500/25 flex items-center justify-center shrink-0">
                <AlertCircle className="w-4 h-4 text-red-500" />
              </span>
            )}
            {t.type === 'info' && (
              <span className="w-7 h-7 rounded-xl de-bg-accent-soft border border-[var(--accent-ring)] flex items-center justify-center shrink-0">
                <Info className="w-4 h-4 de-text-accent" />
              </span>
            )}
            <span className="flex-1 text-[var(--text-primary)] font-medium leading-snug pt-1">
              {t.text}
            </span>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)] p-1.5 rounded-lg shrink-0"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};
