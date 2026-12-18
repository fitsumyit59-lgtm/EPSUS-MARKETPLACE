import React from 'react';
import { X } from 'lucide-react';
import { formatEtaSeconds, formatTransferSpeed } from '../lib/media';
import type { TransferStatus } from '../services/api';

export interface UploadProgressState {
  percent: number;
  loaded: number;
  total: number;
  fileName: string;
  label?: string;
  speedBytesPerSec?: number;
  etaSeconds?: number;
  status?: TransferStatus;
}

export function formatUploadBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.max(1, Math.round(kb))} KB`;
  const mb = kb / 1024;
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  return `${mb.toFixed(1)} MB`;
}

function getStatusHeadline(progress: UploadProgressState, pct: number): string {
  if (progress.status === 'preparing') return `Preparing ${progress.fileName}...`;
  if (progress.status === 'verifying') return `Verifying integrity of ${progress.fileName}...`;
  if (progress.status === 'completed') return `Completed ${progress.fileName}`;
  if (progress.status === 'failed') return `Transfer failed: ${progress.fileName}`;
  if (progress.status === 'cancelled') return `Cancelled ${progress.fileName}`;
  if (progress.status === 'downloading') {
    return progress.label || `Downloading ${progress.fileName}`;
  }
  if (pct >= 100) return `Finalizing ${progress.label || progress.fileName}...`;
  return progress.label || `Uploading ${progress.fileName}`;
}

interface UploadProgressBarProps {
  progress: UploadProgressState;
  onCancel?: () => void;
  compact?: boolean;
  className?: string;
}

export const UploadProgressBar: React.FC<UploadProgressBarProps> = ({
  progress,
  onCancel,
  compact = false,
  className = '',
}) => {
  const pct = Math.max(0, Math.min(100, Math.round(progress.percent)));
  const speedText = formatTransferSpeed(progress.speedBytesPerSec);
  const etaText = formatEtaSeconds(progress.etaSeconds);
  const metaParts = [
    `${formatUploadBytes(progress.loaded)}${progress.total > 0 ? ` / ${formatUploadBytes(progress.total)}` : ''}`,
    speedText,
    etaText,
  ].filter(Boolean);

  if (compact) {
    return (
      <div
        className={`rounded-xl border de-border-accent de-bg-accent-soft px-3 py-2 space-y-1.5 ${className}`}
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="font-semibold text-[var(--text-primary)] truncate">
            {getStatusHeadline(progress, pct)}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            {speedText && (
              <span className="font-mono text-[10px] text-[var(--text-secondary)] tabular-nums">
                {speedText}
              </span>
            )}
            <span className="font-mono font-bold de-text-accent tabular-nums">{pct}%</span>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="p-0.5 text-[var(--text-muted)] hover:text-red-500"
                title="Cancel"
                aria-label="Cancel transfer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
        <div className="w-full h-1.5 rounded-full bg-[var(--surface-border)]/70 overflow-hidden">
          <div
            className="h-full de-bg-accent rounded-full transition-[width] duration-150 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border de-border-accent de-bg-accent-soft p-3.5 sm:p-4 space-y-2 ${className}`}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
            {getStatusHeadline(progress, pct)}
          </div>
          <div className="text-[11px] font-mono text-[var(--text-secondary)] tabular-nums">
            {metaParts.join(' · ')}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono text-sm font-bold de-text-accent tabular-nums">
            {pct}%
          </span>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="w-8 h-8 rounded-lg border border-[var(--surface-border)] de-surface flex items-center justify-center text-[var(--text-muted)] hover:text-red-500"
              title="Cancel"
              aria-label="Cancel transfer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
      <div className="w-full h-2 rounded-full bg-[var(--surface-border)]/70 overflow-hidden">
        <div
          className="h-full de-bg-accent rounded-full transition-[width] duration-150 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

