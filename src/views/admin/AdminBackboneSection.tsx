import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Database,
  Download,
  FileCheck2,
  FolderLock,
  HardDrive,
  History,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { BackboneBackupInfo, BackboneStatusData } from '../../types';
import { api } from '../../services/api';
import { formatRelativeTime } from '../../lib/media';
import { useOverlayDismiss } from '../../lib/navigation';
import { PageStage } from '../../components/MotionPrimitives';

interface AdminBackboneSectionProps {
  onDatabaseRestored: () => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const AdminBackboneSection: React.FC<AdminBackboneSectionProps> = ({
  onDatabaseRestored,
  onToast,
}) => {
  const [status, setStatus] = useState<BackboneStatusData | null>(null);
  const [loading, setLoading] = useState(true);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [verifyingDeployment, setVerifyingDeployment] = useState(false);
  const [verifyingFile, setVerifyingFile] = useState<string | null>(null);

  // Explicit authorization restore modal
  const [restoreTarget, setRestoreTarget] = useState<BackboneBackupInfo | null>(null);
  const [adminPassword, setAdminPassword] = useState('');
  const [confirmPhrase, setConfirmPhrase] = useState('');
  const [restoring, setRestoring] = useState(false);

  useOverlayDismiss(Boolean(restoreTarget), () => setRestoreTarget(null));

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getBackboneStatus();
      setStatus(res);
    } catch (err: any) {
      onToast('error', err.message || 'Could not load permanent storage backbone status.');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleRunVerification = async () => {
    setVerifyingDeployment(true);
    try {
      const next = await api.runBackboneVerification();
      setStatus(next);
      onToast(
        next.verification.overallStatus === 'pass' ? 'success' : 'info',
        `Deployment verification complete (${next.verification.overallStatus.toUpperCase()}).`
      );
    } catch (err: any) {
      onToast('error', err.message || 'Verification failed.');
    } finally {
      setVerifyingDeployment(false);
    }
  };

  const handleCreateBackup = async () => {
    setCreatingBackup(true);
    try {
      const res = await api.createBackboneBackup();
      setStatus(res.status);
      onToast('success', `Verified backup snapshot created (${res.snapshot.filename}).`);
    } catch (err: any) {
      onToast('error', err.message || 'Backup creation failed.');
    } finally {
      setCreatingBackup(false);
    }
  };

  const handleVerifySnapshot = async (filename: string) => {
    setVerifyingFile(filename);
    try {
      const res = await api.verifyBackboneBackup(filename);
      if (res.valid) {
        onToast('success', `SHA-256 checksum & schema verified for ${filename}.`);
      } else {
        onToast('error', res.error || 'Integrity check failed.');
      }
    } catch (err: any) {
      onToast('error', err.message || 'Integrity verification failed.');
    } finally {
      setVerifyingFile(null);
    }
  };

  const handleDownloadSnapshot = async (filename: string) => {
    try {
      await api.downloadBackboneBackup(filename);
      onToast('info', `Downloaded ${filename}`);
    } catch (err: any) {
      onToast('error', err.message || 'Failed to download backup.');
    }
  };

  const handleConfirmRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restoreTarget) return;
    setRestoring(true);
    try {
      const res = await api.restoreBackboneBackup({
        filename: restoreTarget.filename,
        adminPassword,
        confirmPhrase,
      });
      setStatus(res.status);
      setRestoreTarget(null);
      setAdminPassword('');
      setConfirmPhrase('');
      onToast(
        'success',
        `Restored ${res.restoredFrom}. Pre-restore safety snapshot saved as ${res.preRestoreBackup}.`
      );
      onDatabaseRestored();
    } catch (err: any) {
      onToast('error', err.message || 'Backup restoration failed.');
    } finally {
      setRestoring(false);
    }
  };

  if (loading && !status) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="h-9 w-72 rounded-xl de-skeleton" />
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-2xl border border-[var(--surface-border)] de-skeleton"
            />
          ))}
        </div>
      </div>
    );
  }

  if (!status) {
    return (
      <div className="p-8 rounded-3xl border de-surface text-center space-y-3">
        <p className="text-sm text-[var(--text-muted)]">
          Could not load storage backbone telemetry.
        </p>
        <button
          type="button"
          onClick={loadStatus}
          className="min-h-[40px] px-4 rounded-xl de-bg-accent text-xs font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  const verification = status.verification;
  const passCount = verification.checks.filter((c) => c.status === 'pass').length;

  return (
    <PageStage className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.18em] de-text-accent font-semibold mb-1.5">
            <FolderLock className="w-3.5 h-3.5" />
            Non-Destructive Architecture Active
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Permanent Storage, Migrations &amp; Backups
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Zero-data-loss persistence, independent media mirroring, versioned schema migrations, and SHA-256 verified recovery.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={verifyingDeployment}
            onClick={handleRunVerification}
            className="min-h-[42px] px-4 rounded-xl border border-[var(--surface-border)] de-surface text-xs font-semibold inline-flex items-center gap-2 hover:border-[var(--accent)] whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${verifyingDeployment ? 'animate-spin' : ''}`} />
            {verifyingDeployment ? 'Checking...' : 'Run 11-Point Check'}
          </button>
          <button
            type="button"
            disabled={creatingBackup}
            onClick={handleCreateBackup}
            className="min-h-[42px] px-4 rounded-xl de-bg-accent text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Archive className="w-4 h-4" />
            {creatingBackup ? 'Creating Snapshot...' : 'Create Verified Backup'}
          </button>
        </div>
      </div>

      {/* Top Backbone Summary Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl border de-surface space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Environment</span>
            <Database className="w-4 h-4 de-text-accent" />
          </div>
          <div className="font-display text-xl font-bold uppercase">{status.environment}</div>
          <div className="text-[11px] font-mono text-emerald-500">
            Update-Never-Reset Guard Enabled
          </div>
        </div>

        <div className="p-5 rounded-2xl border de-surface space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Schema Version</span>
            <History className="w-4 h-4 de-text-accent" />
          </div>
          <div className="font-display text-xl font-bold font-mono tabular-nums">
            v{status.schemaVersion} / v{status.targetSchemaVersion}
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">
            {status.migrationHistory.length} non-destructive migration(s)
          </div>
        </div>

        <div className="p-5 rounded-2xl border de-surface space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Deployment Safety Lock</span>
            <Lock className="w-4 h-4 de-text-accent" />
          </div>
          <div
            className={`font-display text-xl font-bold uppercase ${
              verification.deploymentSafetyLock === 'unlocked'
                ? 'text-emerald-500'
                : 'text-red-500'
            }`}
          >
            {verification.deploymentSafetyLock === 'unlocked' ? 'Verified Safe' : 'Locked'}
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">
            {passCount}/{verification.checks.length} integrity checks passing
          </div>
        </div>

        <div className="p-5 rounded-2xl border de-surface space-y-2">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Verified Snapshots</span>
            <HardDrive className="w-4 h-4 de-text-accent" />
          </div>
          <div className="font-display text-xl font-bold font-mono tabular-nums">{status.backups.length}</div>
          <div className="text-[11px] text-[var(--text-muted)]">
            {status.mediaAssetsCount} indexed media assets
          </div>
        </div>
      </div>

      {/* Persistent Storage Paths */}
      <section className="p-5 rounded-3xl border de-surface space-y-3">
        <h3 className="font-display text-base font-bold flex items-center gap-2">
          <FolderLock className="w-4 h-4 de-text-accent" />
          Independent Persistent Storage Locations
        </h3>
        <div className="grid md:grid-cols-3 gap-3 text-xs font-mono">
          <div className="p-3 rounded-xl de-surface-subtle border border-[var(--surface-border)]">
            <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Database Backbone
            </div>
            <div className="truncate text-[var(--text-primary)]">{status.paths.dataDir}</div>
          </div>
          <div className="p-3 rounded-xl de-surface-subtle border border-[var(--surface-border)]">
            <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Persistent Media Store
            </div>
            <div className="truncate text-[var(--text-primary)]">{status.paths.uploadsDir}</div>
          </div>
          <div className="p-3 rounded-xl de-surface-subtle border border-[var(--surface-border)]">
            <div className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Independent Backup Vault
            </div>
            <div className="truncate text-[var(--text-primary)]">{status.paths.backupDir}</div>
          </div>
        </div>
      </section>

      {/* Deployment Verification Checklist */}
      <section className="p-6 rounded-3xl border de-surface space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 de-text-accent" />
              Deployment Verification Checklist
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Last checked {formatRelativeTime(verification.checkedAt)}
            </p>
          </div>
          <span
            className={`px-3 py-1 rounded-lg text-xs font-mono uppercase font-bold ${
              verification.overallStatus === 'pass'
                ? 'bg-emerald-500/15 text-emerald-500'
                : verification.overallStatus === 'warn'
                  ? 'bg-amber-500/15 text-amber-500'
                  : 'bg-red-500/15 text-red-500'
            }`}
          >
            {verification.overallStatus}
          </span>
        </div>

        <div className="grid md:grid-cols-2 gap-3">
          {verification.checks.map((chk) => (
            <div
              key={chk.id}
              className="p-3.5 rounded-2xl border border-[var(--surface-border)] de-surface-subtle flex items-start gap-3"
            >
              {chk.status === 'pass' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              ) : chk.status === 'warn' ? (
                <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[var(--text-primary)]">
                  {chk.label}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] mt-0.5 break-words">
                  {chk.detail}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Backups & Recovery Manager */}
      <section className="p-6 rounded-3xl border de-surface space-y-4">
        <div>
          <h3 className="font-display text-lg font-bold flex items-center gap-2">
            <Archive className="w-5 h-5 de-text-accent" />
            Backup Snapshots &amp; Authorized Recovery
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            Every snapshot includes a SHA-256 checksum and mirrors uploaded media independently. Restoration creates an automatic pre-restore backup first and requires administrator password confirmation.
          </p>
        </div>

        {status.backups.length === 0 ? (
          <div className="p-8 rounded-2xl border border-dashed border-[var(--surface-border)] text-center text-xs text-[var(--text-muted)]">
            No snapshots created yet. Click &ldquo;Create Verified Backup&rdquo; above.
          </div>
        ) : (
          <div className="space-y-3">
            {status.backups.map((b) => (
              <div
                key={b.filename}
                className="p-4 rounded-2xl border border-[var(--surface-border)] de-surface-subtle flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[var(--text-primary)] truncate">
                      {b.filename}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-500 font-mono text-[10px] uppercase">
                      {b.kind}
                    </span>
                    <span className="px-2 py-0.5 rounded de-bg-accent-soft de-text-accent font-mono text-[10px]">
                      v{b.schemaVersion}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] flex flex-wrap gap-x-3 gap-y-1">
                    <span>{formatRelativeTime(b.createdAt)}</span>
                    <span>{(b.sizeBytes / 1024).toFixed(1)} KB</span>
                    <span>
                      {b.counts.users} users · {b.counts.events} events · {b.counts.tickets} tickets · {b.counts.memories} memories · {b.mediaFilesCount} files
                    </span>
                    <span className="font-mono">SHA-256: {b.sha256.slice(0, 14)}…</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={verifyingFile === b.filename}
                    onClick={() => handleVerifySnapshot(b.filename)}
                    className="min-h-[36px] px-3 rounded-xl border border-[var(--surface-border)] de-surface text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)]"
                  >
                    <FileCheck2 className="w-3.5 h-3.5 text-emerald-500" />
                    {verifyingFile === b.filename ? 'Verifying...' : 'Verify SHA-256'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadSnapshot(b.filename)}
                    className="min-h-[36px] px-3 rounded-xl border border-[var(--surface-border)] de-surface text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRestoreTarget(b);
                      setAdminPassword('');
                      setConfirmPhrase('');
                    }}
                    className="min-h-[36px] px-3 rounded-xl border de-border-accent de-bg-accent-soft de-text-accent text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restore
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Safe Database Migration Ledger */}
      <section className="p-6 rounded-3xl border de-surface space-y-4">
        <h3 className="font-display text-lg font-bold flex items-center gap-2">
          <History className="w-5 h-5 de-text-accent" />
          Versioned Schema Migration History
        </h3>
        <div className="space-y-2.5">
          {status.migrationHistory.map((m) => (
            <div
              key={`${m.version}-${m.appliedAt}`}
              className="p-3.5 rounded-2xl border border-[var(--surface-border)] de-surface-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
            >
              <div>
                <div className="font-semibold text-[var(--text-primary)]">
                  v{m.version} · {m.name}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  {m.description}
                </div>
              </div>
              <div className="text-right font-mono text-[11px] text-[var(--text-muted)] shrink-0">
                <div className="text-emerald-500 uppercase font-bold">{m.status}</div>
                <div>{formatRelativeTime(m.appliedAt)}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Explicit Authorization Restore Modal */}
      {restoreTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setRestoreTarget(null)}
        >
          <form
            onSubmit={handleConfirmRestore}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl border de-modal p-5 sm:p-6 pb-safe space-y-4 max-h-[92dvh] overflow-y-auto animate-modal-reveal"
          >
            <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--surface-border)] mx-auto" />
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl de-bg-accent-soft de-text-accent flex items-center justify-center shrink-0">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold">Authorize Backup Restoration</h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    Current live state will be backed up automatically before restoring.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRestoreTarget(null)}
                className="w-11 h-11 sm:w-9 sm:h-9 rounded-xl hover:bg-[var(--surface-subtle)] flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl de-surface-subtle border border-[var(--surface-border)] text-xs space-y-1">
              <div className="font-mono de-text-accent truncate">{restoreTarget.filename}</div>
              <div className="text-[var(--text-secondary)]">
                {restoreTarget.counts.users} users · {restoreTarget.counts.events} events ·{' '}
                {restoreTarget.counts.tickets} tickets · {restoreTarget.counts.memories} memories
              </div>
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Type <span className="de-text-accent font-mono">RESTORE BACKUP</span> to confirm
              </label>
              <input
                type="text"
                required
                value={confirmPhrase}
                onChange={(e) => setConfirmPhrase(e.target.value)}
                placeholder="RESTORE BACKUP"
                className="w-full h-10 px-3 rounded-xl de-input text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Administrator Password
              </label>
              <input
                type="password"
                required
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Enter your admin password"
                className="w-full h-10 px-3 rounded-xl de-input text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRestoreTarget(null)}
                className="min-h-[40px] px-4 rounded-xl border border-[var(--surface-border)] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={restoring || confirmPhrase.trim() !== 'RESTORE BACKUP'}
                className="min-h-[40px] px-5 rounded-xl de-bg-accent disabled:opacity-50 text-xs font-semibold"
              >
                {restoring ? 'Restoring...' : 'Authorize & Restore'}
              </button>
            </div>
          </form>
        </div>
      )}
    </PageStage>
  );
};
