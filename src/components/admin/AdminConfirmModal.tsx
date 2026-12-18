import React, { useEffect, useState } from 'react';
import { AlertTriangle, ShieldAlert, X } from 'lucide-react';
import { useOverlayDismiss } from '../../lib/navigation';

interface AdminConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  severity?: 'warning' | 'danger';
  confirmPhrase?: string;
  requirePassword?: boolean;
  loading?: boolean;
  onConfirm: (payload: { phrase?: string; password?: string }) => void | Promise<void>;
  onCancel: () => void;
}

export const AdminConfirmModal: React.FC<AdminConfirmModalProps> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm Action',
  cancelLabel = 'Cancel',
  severity = 'warning',
  confirmPhrase,
  requirePassword = false,
  loading = false,
  onConfirm,
  onCancel,
}) => {
  const [phraseInput, setPhraseInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');

  useOverlayDismiss(open, () => {
    if (!loading) onCancel();
  });

  useEffect(() => {
    if (open) {
      setPhraseInput('');
      setPasswordInput('');
    }
  }, [open]);

  if (!open) return null;

  const phraseMatches = !confirmPhrase || phraseInput.trim() === confirmPhrase;
  const passwordMatches = !requirePassword || passwordInput.trim().length > 0;
  const canConfirm = phraseMatches && passwordMatches && !loading;

  return (
    <div
      className="fixed inset-0 z-50 de-modal-backdrop flex items-center justify-center p-4"
      onClick={() => {
        if (!loading) onCancel();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl border de-modal p-6 space-y-5 shadow-2xl animate-modal-reveal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-confirm-title"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                severity === 'danger'
                  ? 'bg-red-500/15 text-red-400 border border-red-500/30'
                  : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
              }`}
            >
              {severity === 'danger' ? (
                <ShieldAlert className="w-5 h-5" />
              ) : (
                <AlertTriangle className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 id="admin-confirm-title" className="font-display font-bold text-base">
                {title}
              </h3>
              <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                {severity === 'danger' ? 'High-Impact Operation' : 'Confirmation Required'}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="w-9 h-9 rounded-xl border border-[var(--surface-border)] de-surface-subtle flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            aria-label="Close confirmation dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{description}</p>

        {confirmPhrase && (
          <div className="space-y-1.5">
            <label className="block text-[11px] font-mono text-[var(--text-muted)]">
              Type <span className="font-bold text-[var(--text-primary)]">{confirmPhrase}</span> to
              confirm
            </label>
            <input
              type="text"
              value={phraseInput}
              onChange={(e) => setPhraseInput(e.target.value)}
              placeholder={confirmPhrase}
              className="w-full h-11 px-3.5 rounded-xl de-input border text-xs font-mono"
            />
          </div>
        )}

        {requirePassword && (
          <div className="space-y-1.5">
            <label className="block text-[11px] font-mono text-[var(--text-muted)]">
              Administrator Password
            </label>
            <input
              type="password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder="Enter your password"
              className="w-full h-11 px-3.5 rounded-xl de-input border text-xs"
            />
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="min-h-[42px] px-4 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold hover:border-[var(--accent)]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={!canConfirm}
            onClick={() =>
              onConfirm({
                phrase: phraseInput.trim() || undefined,
                password: passwordInput || undefined,
              })
            }
            className={`min-h-[42px] px-4 rounded-xl text-xs font-bold transition-opacity disabled:opacity-40 ${
              severity === 'danger'
                ? 'bg-red-600 hover:bg-red-500 text-white'
                : 'de-bg-accent'
            }`}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
