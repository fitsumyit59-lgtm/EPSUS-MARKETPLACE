import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Clock } from 'lucide-react';
import { parseLocalDateTime } from '../lib/media';
import { EASE_SMOOTH } from './MotionPrimitives';

interface LiveCountdownProps {
  date?: string;
  time?: string;
  endDate?: string;
  endTime?: string;
  compact?: boolean;
}

export const LiveCountdown: React.FC<LiveCountdownProps> = ({
  date,
  time,
  endDate,
  endTime,
  compact = false,
}) => {
  const [now, setNow] = useState(() => Date.now());

  const startMs = parseLocalDateTime(date, time, '00:00');
  const endMs = parseLocalDateTime(endDate || date, endTime, '23:59');

  useEffect(() => {
    setNow(Date.now());
    if (!startMs) return;
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [startMs, endMs]);

  if (!startMs) return null;

  if (endMs && now > endMs) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
        <Clock className="w-3.5 h-3.5" />
        Event Concluded
      </span>
    );
  }

  if (now >= startMs) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-emerald-500">
        <Clock className="w-3.5 h-3.5" />
        Happening Now
      </span>
    );
  }

  const remaining = Math.max(0, startMs - now);
  const days = Math.floor(remaining / 86_400_000);
  const hours = Math.floor((remaining % 86_400_000) / 3_600_000);
  const mins = Math.floor((remaining % 3_600_000) / 60_000);
  const secs = Math.floor((remaining % 60_000) / 1000);

  if (compact) {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold tabular-nums de-text-accent">
        <Clock className="w-3 h-3 shrink-0" />
        {days > 0
          ? `${days}d ${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`
          : `${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`}
      </span>
    );
  }

  const blocks = [
    { label: 'DAYS', val: String(days).padStart(2, '0') },
    { label: 'HRS', val: String(hours).padStart(2, '0') },
    { label: 'MIN', val: String(mins).padStart(2, '0') },
    { label: 'SEC', val: String(secs).padStart(2, '0') },
  ];

  return (
    <div className="inline-flex items-center gap-2" aria-label="Event countdown">
      {blocks.map((b) => (
        <div
          key={b.label}
          className={`min-w-[56px] px-2.5 py-2.5 rounded-2xl de-surface-specular border text-center transition-colors ${
            b.label === 'SEC' ? 'de-border-accent' : ''
          }`}
        >
          <div className="relative h-[22px] overflow-hidden flex items-center justify-center">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={b.val}
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 5 }}
                transition={{ duration: 0.16, ease: EASE_SMOOTH }}
                className={`font-mono text-lg font-bold tabular-nums leading-none inline-block ${
                  b.label === 'SEC' ? 'de-text-accent' : 'text-[var(--text-primary)]'
                }`}
              >
                {b.val}
              </motion.span>
            </AnimatePresence>
          </div>
          <div className="font-mono text-[9px] tracking-[0.16em] text-[var(--text-muted)] mt-1.5">
            {b.label}
          </div>
        </div>
      ))}
    </div>
  );
};
