import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  History,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Shield,
  ShieldAlert,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ActiveSessionInfo,
  ActivityLog,
  CustomRoleGroup,
  LoginAttemptItem,
  SecurityAlertItem,
  User,
} from '../../types';
import {
  ADMIN_ROLE_DEFINITIONS,
  AdminPermission,
  AdminRoleId,
  ALL_ADMIN_PERMISSIONS,
  getAdminRoleLabel,
  hasAdminPermission,
} from '../../lib/adminPermissions';
import { api } from '../../services/api';
import { formatRelativeTime } from '../../lib/media';
import { useOverlayDismiss } from '../../lib/navigation';
import { PageStage } from '../../components/MotionPrimitives';
import { AdminConfirmModal } from '../../components/admin/AdminConfirmModal';
import {
  AdminDataToolbar,
  AdminPaginationBar,
  exportRowsToCsv,
} from '../../components/admin/AdminDataToolbar';

interface AdminSecuritySectionProps {
  currentUser: User;
  users: Array<User & { ordersCount: number; ticketsCount: number; totalSpent: number }>;
  onRefresh: () => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

const LOGS_PAGE_SIZE = 20;

export const AdminSecuritySection: React.FC<AdminSecuritySectionProps> = ({
  currentUser,
  users,
  onRefresh,
  onToast,
}) => {
  const canManage = hasAdminPermission(currentUser, 'security.manage');

  const [subTab, setSubTab] = useState<'roles' | 'staff' | 'sessions' | 'alerts' | 'audit'>('roles');
  const [loading, setLoading] = useState(true);

  const [sessions, setSessions] = useState<ActiveSessionInfo[]>([]);
  const [alerts, setAlerts] = useState<SecurityAlertItem[]>([]);
  const [loginAttempts, setLoginAttempts] = useState<LoginAttemptItem[]>([]);
  const [roleGroups, setRoleGroups] = useState<CustomRoleGroup[]>([]);
  const [auditLogs, setAuditLogs] = useState<ActivityLog[]>([]);
  const [staffUsers, setStaffUsers] = useState<User[]>([]);

  // Role Group form modal
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<CustomRoleGroup | null>(null);
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [groupPerms, setGroupPerms] = useState<AdminPermission[]>([]);
  const [savingGroup, setSavingGroup] = useState(false);
  const [deleteGroupTarget, setDeleteGroupTarget] = useState<CustomRoleGroup | null>(null);
  const [deletingGroup, setDeletingGroup] = useState(false);

  // Staff access edit modal
  const [accessTarget, setAccessTarget] = useState<User | null>(null);
  const [accessRole, setAccessRole] = useState<'user' | 'admin'>('admin');
  const [accessAdminRole, setAccessAdminRole] = useState<AdminRoleId>('admin');
  const [accessGroupId, setAccessGroupId] = useState<string>('');
  const [accessCustomPerms, setAccessCustomPerms] = useState<AdminPermission[]>([]);
  const [access2fa, setAccess2fa] = useState(false);
  const [savingAccess, setSavingAccess] = useState(false);

  // Session revoke
  const [revokeTarget, setRevokeTarget] = useState<ActiveSessionInfo | null>(null);
  const [revoking, setRevoking] = useState(false);

  // Audit Log search & diff inspect
  const [logQuery, setLogQuery] = useState('');
  const [logEntityFilter, setLogEntityFilter] = useState('all');
  const [logPage, setLogPage] = useState(1);
  const [expandedLogIds, setExpandedLogIds] = useState<string[]>([]);

  useOverlayDismiss(groupModalOpen, () => setGroupModalOpen(false));
  useOverlayDismiss(Boolean(accessTarget), () => setAccessTarget(null));

  const loadSecurity = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getSecurityOverview();
      setSessions(res.sessions || []);
      setAlerts(res.alerts || []);
      setLoginAttempts(res.loginAttempts || []);
      setRoleGroups(res.customRoleGroups || []);
      setAuditLogs(res.auditLogs || []);
      setStaffUsers(res.staffUsers || []);
    } catch (err: any) {
      onToast('error', err.message || 'Could not load security telemetry.');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    loadSecurity();
  }, [loadSecurity]);

  const openGroupModal = (grp?: CustomRoleGroup) => {
    setEditingGroup(grp || null);
    setGroupName(grp?.name || '');
    setGroupDesc(grp?.description || '');
    setGroupPerms(grp?.permissions ? [...grp.permissions] : ['overview.view']);
    setGroupModalOpen(true);
  };

  const toggleGroupPerm = (perm: AdminPermission) => {
    setGroupPerms((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    if (groupPerms.length === 0) {
      onToast('error', 'Select at least one permission for the custom role group.');
      return;
    }
    setSavingGroup(true);
    try {
      if (editingGroup) {
        await api.updateRoleGroup(editingGroup.id, {
          name: groupName,
          description: groupDesc,
          permissions: groupPerms,
        });
        onToast('success', `Updated custom group "${groupName}".`);
      } else {
        await api.createRoleGroup({
          name: groupName,
          description: groupDesc,
          permissions: groupPerms,
        });
        onToast('success', `Created custom group "${groupName}".`);
      }
      setGroupModalOpen(false);
      await loadSecurity();
    } catch (err: any) {
      onToast('error', err.message || 'Failed to save role group.');
    } finally {
      setSavingGroup(false);
    }
  };

  const handleConfirmDeleteGroup = async () => {
    if (!deleteGroupTarget || !canManage) return;
    setDeletingGroup(true);
    try {
      await api.deleteRoleGroup(deleteGroupTarget.id);
      onToast('success', `Deleted custom role group "${deleteGroupTarget.name}".`);
      setDeleteGroupTarget(null);
      await loadSecurity();
    } catch (err: any) {
      onToast('error', err.message || 'Failed to delete role group.');
    } finally {
      setDeletingGroup(false);
    }
  };

  const openAccessEditor = (u: User) => {
    setAccessTarget(u);
    setAccessRole(u.role === 'admin' ? 'admin' : 'user');
    setAccessAdminRole((u.adminRole as AdminRoleId) || 'admin');
    setAccessGroupId(u.customRoleGroupId || '');
    setAccessCustomPerms(u.customPermissions || []);
    setAccess2fa(Boolean(u.twoFactorEnabled));
  };

  const handleSaveAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessTarget || !canManage) return;
    setSavingAccess(true);
    try {
      await api.updateUserAccess(accessTarget.id, {
        role: accessRole,
        adminRole: accessRole === 'admin' ? accessAdminRole : null,
        customRoleGroupId: accessRole === 'admin' ? accessGroupId || null : null,
        customPermissions: accessRole === 'admin' ? accessCustomPerms : [],
        twoFactorEnabled: access2fa,
      });
      onToast('success', `Updated RBAC profile for ${accessTarget.fullName}.`);
      setAccessTarget(null);
      onRefresh();
      await loadSecurity();
    } catch (err: any) {
      onToast('error', err.message || 'Could not update staff access.');
    } finally {
      setSavingAccess(false);
    }
  };

  const handleConfirmRevokeSession = async () => {
    if (!revokeTarget || !canManage) return;
    setRevoking(true);
    try {
      await api.revokeSession(revokeTarget.id);
      onToast('success', `Revoked active session for @${revokeTarget.userUsername}.`);
      setRevokeTarget(null);
      await loadSecurity();
    } catch (err: any) {
      onToast('error', err.message || 'Could not revoke session.');
    } finally {
      setRevoking(false);
    }
  };

  const entityTypes = useMemo(() => {
    const set = new Set<string>();
    for (const l of auditLogs) {
      if (l.entityType) set.add(l.entityType);
    }
    return Array.from(set).sort();
  }, [auditLogs]);

  const filteredLogs = useMemo(() => {
    const q = logQuery.trim().toLowerCase();
    return auditLogs.filter((l) => {
      if (logEntityFilter !== 'all' && l.entityType !== logEntityFilter) return false;
      if (!q) return true;
      return (
        l.actorName.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.entityType.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q)
      );
    });
  }, [auditLogs, logQuery, logEntityFilter]);

  useEffect(() => {
    setLogPage(1);
  }, [logQuery, logEntityFilter]);

  const totalLogPages = Math.max(1, Math.ceil(filteredLogs.length / LOGS_PAGE_SIZE));
  const currentLogPage = Math.min(logPage, totalLogPages);
  const paginatedLogs = useMemo(() => {
    const start = (currentLogPage - 1) * LOGS_PAGE_SIZE;
    return filteredLogs.slice(start, start + LOGS_PAGE_SIZE);
  }, [filteredLogs, currentLogPage]);

  const toggleExpandLog = (id: string) => {
    setExpandedLogIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleExportAuditCsv = () => {
    exportRowsToCsv(
      'dynamic-events-audit-log.csv',
      ['Timestamp', 'Actor', 'Action', 'Entity Type', 'Entity ID', 'Details', 'Previous JSON', 'Updated JSON'],
      filteredLogs.map((l) => [
        l.createdAt,
        l.actorName,
        l.action,
        l.entityType,
        l.entityId,
        l.details,
        l.previousValues ? JSON.stringify(l.previousValues) : '',
        l.updatedValues ? JSON.stringify(l.updatedValues) : '',
      ])
    );
    onToast('success', 'Exported immutable audit log CSV.');
  };

  return (
    <PageStage className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Security, RBAC &amp; Audit Control
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Manage granular staff permissions, custom role groups, active sessions, security alerts, and diff-tracked audit logs.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'roles', label: 'Role Matrix', icon: Shield },
              { id: 'staff', label: `Staff & Groups (${staffUsers.length})`, icon: UserCheck },
              { id: 'sessions', label: `Active Sessions (${sessions.length})`, icon: KeyRound },
              { id: 'alerts', label: `Alerts & Logins (${alerts.length})`, icon: ShieldAlert },
              { id: 'audit', label: `Audit Log (${auditLogs.length})`, icon: History },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
                  subTab === t.id
                    ? 'de-bg-accent border-transparent'
                    : 'de-surface-subtle border-[var(--surface-border)] hover:border-[var(--accent)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={loadSecurity}
            className="min-h-[38px] px-3 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-1"
            title="Refresh security telemetry"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* 1. Role Matrix */}
      {subTab === 'roles' && (
        <div className="rounded-3xl border de-surface overflow-x-auto">
          <table className="w-full text-left text-xs de-table">
            <thead className="border-b border-[var(--surface-border)] text-[var(--text-muted)] font-mono uppercase">
              <tr>
                <th className="p-3.5 min-w-[200px]">Permission Capability</th>
                {Object.values(ADMIN_ROLE_DEFINITIONS).map((r) => (
                  <th key={r.id} className="p-3 text-center whitespace-nowrap">
                    <div>{r.label}</div>
                    <div className="text-[10px] font-normal opacity-75">
                      {r.permissions.includes('*') ? 'All' : `${r.permissions.length} perms`}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--surface-border)]">
              {ALL_ADMIN_PERMISSIONS.map((perm) => (
                <tr key={perm.id} className="hover:bg-[var(--surface-subtle)] transition-colors">
                  <td className="p-3">
                    <div className="font-mono font-medium text-[var(--text-primary)]">{perm.id}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{perm.group} · {perm.label}</div>
                  </td>
                  {Object.values(ADMIN_ROLE_DEFINITIONS).map((r) => {
                    const granted = r.permissions.includes('*') || r.permissions.includes(perm.id);
                    return (
                      <td key={r.id} className="p-3 text-center">
                        <span
                          className={`inline-block w-5 h-5 leading-5 rounded-md font-mono font-bold ${
                            granted ? 'bg-emerald-500/15 text-emerald-500' : 'text-[var(--text-muted)] opacity-35'
                          }`}
                        >
                          {granted ? '✓' : '—'}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 2. Staff & Custom Groups */}
      {subTab === 'staff' && (
        <div className="space-y-6">
          {/* Custom Role Groups */}
          <div className="rounded-3xl border de-surface p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-extrabold">Custom Permission Groups</h3>
                <p className="text-xs text-[var(--text-secondary)]">
                  Create reusable permission bundles to augment staff roles without altering built-in tiers.
                </p>
              </div>
              {canManage && (
                <button
                  type="button"
                  onClick={() => openGroupModal()}
                  className="min-h-[38px] px-4 rounded-xl de-bg-accent text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  New Role Group
                </button>
              )}
            </div>

            {roleGroups.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No custom permission groups created yet.</p>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {roleGroups.map((g) => (
                  <div key={g.id} className="p-4 rounded-2xl border border-[var(--surface-border)] de-surface-subtle space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold text-sm text-[var(--text-primary)]">{g.name}</div>
                      <span className="font-mono text-[11px] de-text-accent tabular-nums">
                        {g.permissions.length} perms
                      </span>
                    </div>
                    <p className="text-[var(--text-secondary)] line-clamp-2">
                      {g.description || 'Custom RBAC permission group.'}
                    </p>
                    {canManage && (
                      <div className="flex gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => openGroupModal(g)}
                          className="min-h-[32px] px-2.5 rounded-lg border border-[var(--surface-border)] de-surface font-semibold hover:border-[var(--accent)]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteGroupTarget(g)}
                          className="min-h-[32px] px-2.5 rounded-lg border border-red-500/30 text-red-500 font-semibold hover:bg-red-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Staff Accounts Table */}
          <div className="rounded-3xl border de-surface overflow-x-auto">
            <table className="w-full text-left text-xs de-table">
              <thead className="border-b border-[var(--surface-border)] text-[var(--text-muted)] font-mono uppercase">
                <tr>
                  <th className="p-3.5">Administrator / Staff</th>
                  <th className="p-3.5">Assigned Role Tier</th>
                  <th className="p-3.5">Custom Group</th>
                  <th className="p-3.5">2FA Flag</th>
                  <th className="p-3.5 text-right">Access Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--surface-border)]">
                {staffUsers.map((u) => {
                  const grp = roleGroups.find((g) => g.id === u.customRoleGroupId);
                  return (
                    <tr key={u.id} className="hover:bg-[var(--surface-subtle)] transition-colors">
                      <td className="p-3.5">
                        <div className="font-semibold text-[var(--text-primary)]">{u.fullName}</div>
                        <div className="font-mono text-[11px] text-[var(--text-muted)]">
                          @{u.username} · {u.email}
                        </div>
                      </td>
                      <td className="p-3.5 font-mono de-text-accent font-semibold">
                        {getAdminRoleLabel(u)}
                      </td>
                      <td className="p-3.5 text-[var(--text-secondary)]">
                        {grp ? grp.name : '—'}
                      </td>
                      <td className="p-3.5 font-mono">
                        {u.twoFactorEnabled ? (
                          <span className="text-emerald-500">Enabled</span>
                        ) : (
                          <span className="text-[var(--text-muted)]">Off</span>
                        )}
                      </td>
                      <td className="p-3.5 text-right">
                        {canManage && (
                          <button
                            type="button"
                            onClick={() => openAccessEditor(u)}
                            className="min-h-[34px] px-3 rounded-xl border border-[var(--surface-border)] de-surface-subtle font-semibold hover:border-[var(--accent)]"
                          >
                            Configure Access
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {users
                  .filter((u) => u.role !== 'admin' && !staffUsers.some((s) => s.id === u.id))
                  .slice(0, 5)
                  .map((u) => (
                    <tr key={u.id} className="opacity-70 hover:opacity-100 hover:bg-[var(--surface-subtle)] transition-all">
                      <td className="p-3.5">
                        <div className="font-semibold text-[var(--text-primary)]">{u.fullName}</div>
                        <div className="font-mono text-[11px] text-[var(--text-muted)]">@{u.username}</div>
                      </td>
                      <td className="p-3.5 font-mono text-[var(--text-muted)]">Member</td>
                      <td className="p-3.5">—</td>
                      <td className="p-3.5 font-mono text-[var(--text-muted)]">—</td>
                      <td className="p-3.5 text-right">
                        {canManage && (
                          <button
                            type="button"
                            onClick={() => openAccessEditor(u)}
                            className="min-h-[34px] px-3 rounded-xl border border-[var(--surface-border)] de-surface-subtle font-semibold hover:border-[var(--accent)]"
                          >
                            Promote / Assign Role
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. Active Sessions */}
      {subTab === 'sessions' && (
        <div className="rounded-3xl border de-surface overflow-x-auto">
          <table className="w-full text-left text-xs de-table">
            <thead className="border-b border-[var(--surface-border)] text-[var(--text-muted)] font-mono uppercase">
              <tr>
                <th className="p-3.5">Account</th>
                <th className="p-3.5">Role</th>
                <th className="p-3.5">Created</th>
                <th className="p-3.5">Last Active</th>
                <th className="p-3.5">Expires</th>
                <th className="p-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--surface-border)]">
              {sessions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[var(--text-muted)]">
                    No active session tokens found.
                  </td>
                </tr>
              ) : (
                sessions.map((s) => (
                  <tr key={s.id} className="hover:bg-[var(--surface-subtle)] transition-colors">
                    <td className="p-3.5">
                      <div className="font-semibold text-[var(--text-primary)]">
                        {s.userName}{' '}
                        {s.isCurrent && (
                          <span className="ml-1.5 font-mono text-[10px] uppercase de-text-accent font-bold">
                            · THIS SESSION
                          </span>
                        )}
                      </div>
                      <div className="font-mono text-[11px] text-[var(--text-muted)]">@{s.userUsername}</div>
                    </td>
                    <td className="p-3.5 font-mono uppercase">
                      {s.adminRole || s.userRole}
                    </td>
                    <td className="p-3.5 font-mono text-[var(--text-muted)]">
                      {formatRelativeTime(s.createdAt)}
                    </td>
                    <td className="p-3.5 font-mono text-[var(--text-muted)]">
                      {formatRelativeTime(s.lastActiveAt)}
                    </td>
                    <td className="p-3.5 font-mono text-[var(--text-muted)]">
                      {new Date(s.expiresAt).toLocaleDateString()}
                    </td>
                    <td className="p-3.5 text-right">
                      {canManage && !s.isCurrent && (
                        <button
                          type="button"
                          onClick={() => setRevokeTarget(s)}
                          className="min-h-[34px] px-3 rounded-xl border border-red-500/30 text-red-500 font-semibold hover:bg-red-500/10"
                        >
                          Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* 4. Security Alerts & Login Attempts */}
      {subTab === 'alerts' && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="rounded-3xl border de-surface p-5 space-y-3">
            <h3 className="font-display text-base font-extrabold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 de-text-accent" />
              Security Alerts ({alerts.length})
            </h3>
            {alerts.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-6">No security anomalies recorded.</p>
            ) : (
              <div className="divide-y divide-[var(--surface-border)] max-h-[460px] overflow-y-auto pr-1">
                {alerts.map((a) => (
                  <div key={a.id} className="py-3 space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-semibold ${
                          a.severity === 'critical'
                            ? 'text-red-500'
                            : a.severity === 'warning'
                              ? 'de-text-accent'
                              : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {a.title}
                      </span>
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">
                        {formatRelativeTime(a.createdAt)}
                      </span>
                    </div>
                    <p className="text-[var(--text-secondary)]">{a.details}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-3xl border de-surface p-5 space-y-3">
            <h3 className="font-display text-base font-extrabold flex items-center gap-2">
              <Lock className="w-4 h-4 de-text-accent" />
              Recent Login Attempts ({loginAttempts.length})
            </h3>
            {loginAttempts.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-6">No recent login attempts logged.</p>
            ) : (
              <div className="divide-y divide-[var(--surface-border)] max-h-[460px] overflow-y-auto pr-1">
                {loginAttempts.map((l) => (
                  <div key={l.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="font-mono font-semibold text-[var(--text-primary)] truncate">
                        {l.identifier}
                      </div>
                      {l.reason && <div className="text-[11px] text-[var(--text-muted)]">{l.reason}</div>}
                    </div>
                    <div className="text-right shrink-0">
                      <div className={`font-mono font-bold uppercase ${l.success ? 'text-emerald-500' : 'text-red-500'}`}>
                        {l.success ? 'Success' : 'Failed'}
                      </div>
                      <div className="text-[10px] font-mono text-[var(--text-muted)]">
                        {formatRelativeTime(l.createdAt)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. Immutable Audit Log */}
      {subTab === 'audit' && (
        <div className="space-y-4">
          <AdminDataToolbar
            search={logQuery}
            onSearchChange={setLogQuery}
            searchPlaceholder="Search actor, action, entity, or audit details..."
            filters={[
              {
                id: 'entity',
                label: 'Entity',
                value: logEntityFilter,
                onChange: setLogEntityFilter,
                options: [
                  { value: 'all', label: `All (${auditLogs.length})` },
                  ...entityTypes.map((et) => ({ value: et, label: et })),
                ],
              },
            ]}
            onExportCsv={handleExportAuditCsv}
            extraRight={
              <span className="text-xs font-mono text-[var(--text-muted)] px-2 tabular-nums">
                {filteredLogs.length} entry(ies)
              </span>
            }
          />

          <div className="rounded-3xl border de-surface divide-y divide-[var(--surface-border)]">
            {paginatedLogs.length === 0 ? (
              <div className="p-10 text-center text-xs text-[var(--text-muted)]">
                No audit log entries match the current filter.
              </div>
            ) : (
              paginatedLogs.map((l) => {
                const hasDiff = Boolean(l.previousValues || l.updatedValues);
                const expanded = expandedLogIds.includes(l.id);
                return (
                  <div key={l.id} className="p-4 text-xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="font-mono font-bold de-text-accent">{l.action}</span>
                        <span className="text-[var(--text-muted)]">·</span>
                        <span className="font-semibold text-[var(--text-primary)]">{l.actorName}</span>
                        <span className="text-[var(--text-muted)] font-mono">
                          [{l.entityType}:{l.entityId}]
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          {new Date(l.createdAt).toLocaleString()}
                        </span>
                        {hasDiff && (
                          <button
                            type="button"
                            onClick={() => toggleExpandLog(l.id)}
                            className="px-2 py-1 rounded-lg border border-[var(--surface-border)] de-surface-subtle font-mono text-[11px] inline-flex items-center gap-1 hover:border-[var(--accent)]"
                          >
                            Diff {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-[var(--text-secondary)]">{l.details}</p>
                    {expanded && hasDiff && (
                      <div className="grid sm:grid-cols-2 gap-3 pt-2">
                        <div className="p-3 rounded-xl border border-[var(--surface-border)] de-surface-subtle">
                          <div className="text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">
                            Previous Values
                          </div>
                          <pre className="text-[11px] font-mono whitespace-pre-wrap break-all text-red-400">
                            {JSON.stringify(l.previousValues || {}, null, 2)}
                          </pre>
                        </div>
                        <div className="p-3 rounded-xl border border-[var(--surface-border)] de-surface-subtle">
                          <div className="text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">
                            Updated Values
                          </div>
                          <pre className="text-[11px] font-mono whitespace-pre-wrap break-all text-emerald-500">
                            {JSON.stringify(l.updatedValues || {}, null, 2)}
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <AdminPaginationBar
            page={currentLogPage}
            totalItems={filteredLogs.length}
            pageSize={LOGS_PAGE_SIZE}
            onPageChange={setLogPage}
          />
        </div>
      )}

      {/* Custom Role Group Modal */}
      {groupModalOpen && (
        <div
          className="fixed inset-0 z-50 de-modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setGroupModalOpen(false)}
        >
          <form
            onSubmit={handleSaveGroup}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-t-3xl sm:rounded-3xl border de-modal p-5 sm:p-6 pb-safe space-y-4 max-h-[92dvh] overflow-y-auto animate-modal-reveal"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xl font-bold">
                {editingGroup ? 'Edit Custom Role Group' : 'Create Custom Role Group'}
              </h3>
              <button
                type="button"
                onClick={() => setGroupModalOpen(false)}
                className="w-9 h-9 rounded-xl border border-[var(--surface-border)] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Group Name
                </label>
                <input
                  type="text"
                  required
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="Festival Gate Leads"
                  className="w-full h-11 px-3 rounded-xl de-input text-sm"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={groupDesc}
                  onChange={(e) => setGroupDesc(e.target.value)}
                  placeholder="Scope summary..."
                  className="w-full h-11 px-3 rounded-xl de-input text-sm"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="text-xs font-mono uppercase tracking-wider text-[var(--text-muted)]">
                Assigned Permissions ({groupPerms.length} selected)
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                {Array.from(
                  ALL_ADMIN_PERMISSIONS.reduce((acc, p) => {
                    const list = acc.get(p.group) || [];
                    list.push(p);
                    acc.set(p.group, list);
                    return acc;
                  }, new Map<string, typeof ALL_ADMIN_PERMISSIONS>()).entries()
                ).map(([groupLabel, perms]) => (
                  <div key={groupLabel} className="p-3 rounded-2xl border border-[var(--surface-border)] de-surface-subtle space-y-1.5">
                    <div className="font-semibold text-xs text-[var(--text-primary)]">{groupLabel}</div>
                    {perms.map((p) => (
                      <label key={p.id} className="flex items-center gap-2 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={groupPerms.includes(p.id)}
                          onChange={() => toggleGroupPerm(p.id)}
                        />
                        <span>{p.label}</span>
                      </label>
                    ))}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setGroupModalOpen(false)}
                className="min-h-[40px] px-4 rounded-xl border border-[var(--surface-border)] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingGroup}
                className="min-h-[40px] px-5 rounded-xl de-bg-accent text-xs font-semibold disabled:opacity-50"
              >
                {savingGroup ? 'Saving...' : 'Save Role Group'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Staff Access Configuration Modal */}
      {accessTarget && (
        <div
          className="fixed inset-0 z-50 de-modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setAccessTarget(null)}
        >
          <form
            onSubmit={handleSaveAccess}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl border de-modal p-5 sm:p-6 pb-safe space-y-4 max-h-[92dvh] overflow-y-auto animate-modal-reveal"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold">Configure Staff Access</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  {accessTarget.fullName} (@{accessTarget.username})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAccessTarget(null)}
                className="w-9 h-9 rounded-xl border border-[var(--surface-border)] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Account Role
                </label>
                <select
                  disabled={accessTarget.id === currentUser.id}
                  value={accessRole}
                  onChange={(e) => setAccessRole(e.target.value as 'user' | 'admin')}
                  className="w-full h-11 px-3 rounded-xl de-input text-sm disabled:opacity-60"
                >
                  <option value="user">Standard Member</option>
                  <option value="admin">Admin Portal Staff</option>
                </select>
              </div>
              {accessRole === 'admin' && (
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Admin Role Tier
                  </label>
                  <select
                    value={accessAdminRole}
                    onChange={(e) => setAccessAdminRole(e.target.value as AdminRoleId)}
                    className="w-full h-11 px-3 rounded-xl de-input text-sm"
                  >
                    {Object.values(ADMIN_ROLE_DEFINITIONS).map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {accessRole === 'admin' && (
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Custom Role Group (Optional)
                </label>
                <select
                  value={accessGroupId}
                  onChange={(e) => setAccessGroupId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl de-input text-sm"
                >
                  <option value="">None</option>
                  {roleGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g.permissions.length} permissions)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={access2fa}
                onChange={(e) => setAccess2fa(e.target.checked)}
              />
              <span>Mark Two-Factor Requirement Active on Account</span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAccessTarget(null)}
                className="min-h-[40px] px-4 rounded-xl border border-[var(--surface-border)] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingAccess}
                className="min-h-[40px] px-5 rounded-xl de-bg-accent text-xs font-semibold disabled:opacity-50"
              >
                {savingAccess ? 'Updating...' : 'Save Access Profile'}
              </button>
            </div>
          </form>
        </div>
      )}

      <AdminConfirmModal
        open={Boolean(revokeTarget)}
        onCancel={() => setRevokeTarget(null)}
        onConfirm={handleConfirmRevokeSession}
        loading={revoking}
        severity="warning"
        title="Revoke Active Session?"
        description={
          revokeTarget
            ? `Immediately invalidate this active session for ${revokeTarget.userName} (@${revokeTarget.userUsername})? They will need to sign in again.`
            : ''
        }
        confirmLabel="Revoke Session"
      />

      <AdminConfirmModal
        open={Boolean(deleteGroupTarget)}
        onCancel={() => setDeleteGroupTarget(null)}
        onConfirm={handleConfirmDeleteGroup}
        loading={deletingGroup}
        severity="danger"
        title="Delete Custom Role Group?"
        description={
          deleteGroupTarget
            ? `Delete "${deleteGroupTarget.name}"? Staff assigned to this group will lose its supplementary permissions.`
            : ''
        }
        confirmLabel="Delete Group"
      />
    </PageStage>
  );
};
