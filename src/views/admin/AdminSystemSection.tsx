import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Cpu,
  Database,
  HardDrive,
  RefreshCw,
  Server,
  ShieldAlert,
  Wifi,
} from 'lucide-react';
import { PlatformSettings, ServerErrorLog, User } from '../../types';
import { hasAdminPermission } from '../../lib/adminPermissions';
import { api } from '../../services/api';
import { formatUploadBytes } from '../../components/UploadProgressBar';
import { PageStage } from '../../components/MotionPrimitives';
import { AdminConfirmModal } from '../../components/admin/AdminConfirmModal';
import { AdminBackboneSection } from './AdminBackboneSection';

interface AdminSystemSectionProps {
  currentUser: User;
  settings: PlatformSettings;
  initialSubTab?: 'telemetry' | 'backbone';
  onSettingsUpdated: (next: PlatformSettings) => void;
  onDatabaseRestored: () => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

interface TelemetryState {
  uptimeSeconds: number;
  nodeVersion: string;
  platform: string;
  memoryRssMb: number;
  heapUsedMb: number;
  heapTotalMb: number;
  activeRealtimeClients: number;
  activeAdminClients: number;
  activeSessionsCount: number;
  dbSizeBytes: number;
  uploadsSizeBytes: number;
  totalMediaFiles: number;
  maintenanceMode: boolean;
  stateVersion: number;
  serverErrors: ServerErrorLog[];
}

function formatUptime(sec: number): string {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${sec % 60}s`;
}

export const AdminSystemSection: React.FC<AdminSystemSectionProps> = ({
  currentUser,
  settings,
  initialSubTab = 'telemetry',
  onSettingsUpdated,
  onDatabaseRestored,
  onToast,
}) => {
  const canManage = hasAdminPermission(currentUser, ['system.manage', 'settings.manage']);
  const [subTab, setSubTab] = useState<'telemetry' | 'backbone'>(initialSubTab);
  const [telemetry, setTelemetry] = useState<TelemetryState | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmMaintenanceOpen, setConfirmMaintenanceOpen] = useState(false);
  const [togglingMaintenance, setTogglingMaintenance] = useState(false);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const loadTelemetry = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getSystemTelemetry();
      setTelemetry(res);
    } catch (err: any) {
      onToast('error', err.message || 'Could not load system telemetry.');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    if (subTab === 'telemetry') {
      loadTelemetry();
    }
  }, [subTab, loadTelemetry]);

  const handleConfirmToggleMaintenance = async () => {
    if (!canManage) return;
    setTogglingMaintenance(true);
    const nextState = !(telemetry?.maintenanceMode ?? settings.maintenanceMode);
    try {
      const res = await api.setMaintenanceMode(nextState);
      onSettingsUpdated(res.settings);
      setTelemetry((prev) => (prev ? { ...prev, maintenanceMode: res.maintenanceMode } : prev));
      setConfirmMaintenanceOpen(false);
      onToast(
        'success',
        res.maintenanceMode
          ? 'Maintenance Mode enabled — new ticket checkouts are temporarily paused.'
          : 'Maintenance Mode disabled — platform checkouts resumed.'
      );
    } catch (err: any) {
      onToast('error', err.message || 'Could not toggle maintenance mode.');
    } finally {
      setTogglingMaintenance(false);
    }
  };

  const maintenanceActive = telemetry?.maintenanceMode ?? Boolean(settings.maintenanceMode);

  return (
    <PageStage className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
            System Health, Telemetry &amp; Backups
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Monitor live server runtime health, memory usage, connected WebSocket/SSE streams, error logs, and Telegram-safe storage backups.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSubTab('telemetry')}
            className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
              subTab === 'telemetry'
                ? 'de-bg-accent border-transparent'
                : 'de-surface-subtle border-[var(--surface-border)] hover:border-[var(--accent)]'
            }`}
          >
            <Activity className="w-3.5 h-3.5" />
            Health &amp; Telemetry
          </button>
          <button
            type="button"
            onClick={() => setSubTab('backbone')}
            className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
              subTab === 'backbone'
                ? 'de-bg-accent border-transparent'
                : 'de-surface-subtle border-[var(--surface-border)] hover:border-[var(--accent)]'
            }`}
          >
            <Database className="w-3.5 h-3.5" />
            Backups &amp; Migrations
          </button>
        </div>
      </div>

      {subTab === 'backbone' ? (
        <AdminBackboneSection onDatabaseRestored={onDatabaseRestored} onToast={onToast} />
      ) : (
        <div className="space-y-6">
          {/* Maintenance Mode Banner */}
          <div className="rounded-3xl border de-surface p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  maintenanceActive
                    ? 'bg-amber-500/15 text-amber-500'
                    : 'bg-emerald-500/15 text-emerald-500'
                }`}
              >
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <div className="font-display font-bold text-base">
                  Checkout Status: {maintenanceActive ? 'Maintenance Mode Active' : 'Operational'}
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  {maintenanceActive
                    ? 'Public browsing remains online while new ticket checkouts are safely paused.'
                    : 'Ticketing, payment proof submission, and live real-time broadcasts are running normally.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadTelemetry}
                className="min-h-[38px] px-3.5 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              {canManage && (
                <button
                  type="button"
                  onClick={() => setConfirmMaintenanceOpen(true)}
                  className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold ${
                    maintenanceActive
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      : 'border border-amber-500/40 text-amber-500 hover:bg-amber-500/10'
                  }`}
                >
                  {maintenanceActive ? 'Resume Checkouts' : 'Enable Maintenance Mode'}
                </button>
              )}
            </div>
          </div>

          {/* Runtime Metrics */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="p-4 rounded-2xl border de-surface">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 de-text-accent" /> Process Uptime
              </div>
              <div className="text-2xl font-display font-extrabold tabular-nums mt-1">
                {telemetry ? formatUptime(telemetry.uptimeSeconds) : '—'}
              </div>
              <div className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">
                {telemetry ? `${telemetry.nodeVersion} · ${telemetry.platform}` : 'Loading...'}
              </div>
            </div>

            <div className="p-4 rounded-2xl border de-surface">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 de-text-accent" /> Memory Usage
              </div>
              <div className="text-2xl font-display font-extrabold tabular-nums mt-1">
                {telemetry ? `${telemetry.memoryRssMb} MB` : '—'}
              </div>
              <div className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums mt-0.5">
                Heap: {telemetry ? `${telemetry.heapUsedMb} / ${telemetry.heapTotalMb} MB` : '—'}
              </div>
            </div>

            <div className="p-4 rounded-2xl border de-surface">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                <Wifi className="w-3.5 h-3.5 de-text-accent" /> Live Connections
              </div>
              <div className="text-2xl font-display font-extrabold tabular-nums mt-1">
                {telemetry ? telemetry.activeRealtimeClients : '—'}
              </div>
              <div className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums mt-0.5">
                Admin clients: {telemetry?.activeAdminClients ?? 0} · Sessions: {telemetry?.activeSessionsCount ?? 0}
              </div>
            </div>

            <div className="p-4 rounded-2xl border de-surface">
              <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 de-text-accent" /> Storage State
              </div>
              <div className="text-2xl font-display font-extrabold tabular-nums mt-1">
                {telemetry ? formatUploadBytes(telemetry.dbSizeBytes + telemetry.uploadsSizeBytes) : '—'}
              </div>
              <div className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums mt-0.5">
                DB: {telemetry ? formatUploadBytes(telemetry.dbSizeBytes) : '—'} · Rev v{telemetry?.stateVersion ?? 0}
              </div>
            </div>
          </div>

          {/* Server Errors Log */}
          <div className="rounded-3xl border de-surface p-6 space-y-3">
            <h3 className="font-display text-base font-extrabold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 de-text-accent" />
              Recent Server Error Trace ({telemetry?.serverErrors?.length || 0})
            </h3>
            {!(telemetry?.serverErrors?.length) ? (
              <p className="text-xs text-[var(--text-muted)] py-6">
                No runtime server exceptions recorded since startup.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs de-table">
                  <thead className="border-b border-[var(--surface-border)] text-[var(--text-muted)] font-mono uppercase">
                    <tr>
                      <th className="p-3">Time</th>
                      <th className="p-3">Method &amp; Route</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Message</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--surface-border)]">
                    {telemetry.serverErrors.map((errItem) => (
                      <tr key={errItem.id}>
                        <td className="p-3 font-mono text-[var(--text-muted)] whitespace-nowrap">
                          {new Date(errItem.createdAt).toLocaleString()}
                        </td>
                        <td className="p-3 font-mono">
                          {errItem.method} {errItem.route}
                        </td>
                        <td className="p-3 font-mono font-bold text-red-500">{errItem.statusCode}</td>
                        <td className="p-3 text-[var(--text-secondary)]">{errItem.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <AdminConfirmModal
        open={confirmMaintenanceOpen}
        onCancel={() => setConfirmMaintenanceOpen(false)}
        onConfirm={handleConfirmToggleMaintenance}
        loading={togglingMaintenance}
        severity="warning"
        title={maintenanceActive ? 'Resume Public Checkouts?' : 'Enable Maintenance Mode?'}
        description={
          maintenanceActive
            ? 'Attendees will immediately be able to reserve tickets and submit new payment proofs.'
            : 'New ticket reservations and payment submissions will be paused cleanly while all existing tickets and accounts stay accessible.'
        }
        confirmLabel={maintenanceActive ? 'Resume Checkouts' : 'Pause Checkouts'}
      />
    </PageStage>
  );
};
