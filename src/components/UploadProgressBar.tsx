import React from 'react';
import { X } from 'lucide-react';

export interface UploadProgressState {
  percent: number;
  loaded: number;
  total: number;
  fileName: string;
  label?: string;
}

export function formatUploadBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.max(1, Math.round(kb))} KB`;
  const mb = kb / 1024;
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  return `${mb.toFixed(1)} MB`;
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
            {pct >= 100
              ? `Finalizing ${progress.label || progress.fileName}...`
              : progress.label || `Uploading ${progress.fileName}`}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="font-mono font-bold de-text-accent tabular-nums">{pct}%</span>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="p-0.5 text-[var(--text-muted)] hover:text-red-500"
                title="Cancel"
                aria-label="Cancel upload"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
        <div className="w-full h-1.5 rounded-full bg-black/25 overflow-hidden">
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
            {pct >= 100
              ? `Finalizing ${progress.label || progress.fileName}...`
              : progress.label || `Uploading ${progress.fileName}`}
          </div>
          <div className="text-[11px] font-mono text-[var(--text-secondary)] tabular-nums">
            {formatUploadBytes(progress.loaded)} / {formatUploadBytes(progress.total)}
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
              aria-label="Cancel upload"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
      <div className="w-full h-2 rounded-full bg-black/25 overflow-hidden">
        <div
          className="h-full de-bg-accent rounded-full transition-[width] duration-150 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};
