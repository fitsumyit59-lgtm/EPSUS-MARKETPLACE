import React, { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  Copy,
  KeyRound,
  Plus,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import {
  AccountStatus,
  DigitalTicket,
  EventMemory,
  PasswordRecoveryRequest,
  TicketOrder,
  User,
} from '../../types';
import {
  ADMIN_ROLE_DEFINITIONS,
  AdminRoleId,
  getAdminRoleLabel,
  hasAdminPermission,
} from '../../lib/adminPermissions';
import { api } from '../../services/api';
import { formatMoney, formatRelativeTime } from '../../lib/media';
import { useOverlayDismiss } from '../../lib/navigation';
import { PageStage } from '../../components/MotionPrimitives';
import { AdminConfirmModal } from '../../components/admin/AdminConfirmModal';
import {
  AdminDataToolbar,
  AdminPaginationBar,
  exportRowsToCsv,
} from '../../components/admin/AdminDataToolbar';

interface AdminUsersSectionProps {
  currentUser: User;
  users: Array<User & { ordersCount: number; ticketsCount: number; totalSpent: number }>;
  passwordRecoveryRequests: PasswordRecoveryRequest[];
  onPasswordRecoveriesChange?: (next: PasswordRecoveryRequest[]) => void;
  currency: string;
  initialInspectUserId?: string | null;
  onClearInspectUser?: () => void;
  onRefresh: () => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

const ACCOUNT_STATUSES: AccountStatus[] = ['active', 'suspended', 'restricted', 'deactivated'];

export const AdminUsersSection: React.FC<AdminUsersSectionProps> = ({
  currentUser,
  users,
  passwordRecoveryRequests,
  onPasswordRecoveriesChange,
  currency,
  initialInspectUserId,
  onClearInspectUser,
  onRefresh,
  onToast,
}) => {
  const canManage = hasAdminPermission(currentUser, 'users.manage');
  const canDelete = hasAdminPermission(currentUser, 'users.delete');

  const [subTab, setSubTab] = useState<'members' | 'recoveries'>('members');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [verifiedFilter, setVerifiedFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [selectedUserHistory, setSelectedUserHistory] = useState<{
    user: User;
    orders: TicketOrder[];
    tickets: DigitalTicket[];
    memories: EventMemory[];
  } | null>(null);

  const [editingAccount, setEditingAccount] = useState<User | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editRole, setEditRole] = useState<'user' | 'admin'>('user');
  const [editAdminRole, setEditAdminRole] = useState<AdminRoleId>('admin');
  const [editStatus, setEditStatus] = useState<AccountStatus>('active');
  const [editVerified, setEditVerified] = useState(false);
  const [editNotes, setEditNotes] = useState('');
  const [editNewPassword, setEditNewPassword] = useState('');
  const [editConfirmPassword, setEditConfirmPassword] = useState('');
  const [savingAccountEdit, setSavingAccountEdit] = useState(false);

  const [isAddAdminOpen, setIsAddAdminOpen] = useState(false);
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminUsername, setNewAdminUsername] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPhone, setNewAdminPhone] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<AdminRoleId>('admin');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [newAdminConfirm, setNewAdminConfirm] = useState('');
  const [creatingAdmin, setCreatingAdmin] = useState(false);

  const [removingTarget, setRemovingTarget] = useState<User | null>(null);
  const [deletingTarget, setDeletingTarget] = useState(false);
  const [processingRecoveryId, setProcessingRecoveryId] = useState<string | null>(null);

  useOverlayDismiss(Boolean(selectedUserHistory), () => setSelectedUserHistory(null));
  useOverlayDismiss(Boolean(editingAccount), () => setEditingAccount(null));
  useOverlayDismiss(isAddAdminOpen, () => setIsAddAdminOpen(false));

  const inspectUser = async (uid: string) => {
    try {
      const res = await api.getAdminUserHistory(uid);
      setSelectedUserHistory(res);
    } catch (err: any) {
      onToast('error', err.message || 'Could not load user history.');
    }
  };

  useEffect(() => {
    if (initialInspectUserId) {
      inspectUser(initialInspectUserId);
      onClearInspectUser?.();
    }
  }, [initialInspectUserId, onClearInspectUser]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = users.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (roleFilter === 'admin' && u.role !== 'admin') return false;
      if (roleFilter === 'user' && u.role !== 'user') return false;
      const isVer = Boolean(u.isVerified || u.emailVerified);
      if (verifiedFilter === 'verified' && !isVer) return false;
      if (verifiedFilter === 'unverified' && isVer) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q) ||
        (u.city || '').toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'spent_desc') return b.totalSpent - a.totalSpent;
      if (sortBy === 'tickets_desc') return b.ticketsCount - a.ticketsCount;
      if (sortBy === 'name_asc') return a.fullName.localeCompare(b.fullName);
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [users, search, statusFilter, roleFilter, verifiedFilter, sortBy]);

  const paginatedUsers = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredUsers.slice(start, start + pageSize);
  }, [filteredUsers, page, pageSize]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, roleFilter, verifiedFilter, sortBy]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectPage = () => {
    const pageIds = paginatedUsers.map((u) => u.id);
    const allSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleBulkAction = async (action: 'activate' | 'suspend' | 'verify') => {
    if (selectedIds.length === 0) return;
    try {
      const res = await api.bulkUserAction(selectedIds, action);
      onToast('success', `Updated ${res.updatedCount} account(s).`);
      setSelectedIds([]);
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Bulk action failed.');
    }
  };

  const handleToggleVerified = async (u: User) => {
    const current = Boolean(u.isVerified || u.emailVerified);
    try {
      await api.verifyUserAccount(u.id, !current);
      onToast('success', `${u.fullName} marked ${!current ? 'verified' : 'unverified'}.`);
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Could not toggle verification.');
    }
  };

  const handleChangeStatus = async (u: User, nextStatus: AccountStatus) => {
    try {
      await api.setUserStatus(u.id, nextStatus);
      onToast('info', `${u.fullName} status updated to ${nextStatus}.`);
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Could not update status.');
    }
  };

  const openEditAccount = (u: User) => {
    setEditingAccount(u);
    setEditFullName(u.fullName);
    setEditUsername(u.username);
    setEditEmail(u.email);
    setEditPhone(u.phone);
    setEditCity(u.city || '');
    setEditRole(u.role);
    setEditAdminRole((u.adminRole as AdminRoleId) || 'admin');
    setEditStatus(u.status);
    setEditVerified(Boolean(u.isVerified || u.emailVerified));
    setEditNotes(u.accountNotes || '');
    setEditNewPassword('');
    setEditConfirmPassword('');
  };

  const handleSaveAccountEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount) return;
    if (editNewPassword && editNewPassword !== editConfirmPassword) {
      onToast('error', 'New password and confirmation do not match.');
      return;
    }
    setSavingAccountEdit(true);
    try {
      await api.updateAdminUser(editingAccount.id, {
        fullName: editFullName,
        username: editUsername,
        email: editEmail,
        phone: editPhone,
        city: editCity,
        role: editRole,
        adminRole: editRole === 'admin' ? editAdminRole : null,
        status: editStatus,
        isVerified: editVerified,
        accountNotes: editNotes,
        ...(editNewPassword
          ? { newPassword: editNewPassword, confirmPassword: editConfirmPassword }
          : {}),
      });
      onToast('success', `Updated account for ${editFullName}.`);
      setEditingAccount(null);
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Could not update account.');
    } finally {
      setSavingAccountEdit(false);
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newAdminPassword !== newAdminConfirm) {
      onToast('error', 'Password and confirmation do not match.');
      return;
    }
    setCreatingAdmin(true);
    try {
      await api.createAdminAccount({
        fullName: newAdminName,
        username: newAdminUsername,
        email: newAdminEmail,
        phone: newAdminPhone,
        password: newAdminPassword,
        confirmPassword: newAdminConfirm,
        adminRole: newAdminRole,
      });
      onToast('success', `Staff account created for ${newAdminName}.`);
      setIsAddAdminOpen(false);
      setNewAdminName('');
      setNewAdminUsername('');
      setNewAdminEmail('');
      setNewAdminPhone('');
      setNewAdminPassword('');
      setNewAdminConfirm('');
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Could not create staff account.');
    } finally {
      setCreatingAdmin(false);
    }
  };

  const handleConfirmDeleteAccount = async () => {
    if (!removingTarget) return;
    setDeletingTarget(true);
    try {
      await api.deleteAdminUser(removingTarget.id);
      onToast('info', `Deleted account (${removingTarget.fullName}).`);
      setRemovingTarget(null);
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Could not remove account.');
    } finally {
      setDeletingTarget(false);
    }
  };

  const handleApproveRecovery = async (reqItem: PasswordRecoveryRequest) => {
    if (processingRecoveryId) return;
    setProcessingRecoveryId(reqItem.id);
    try {
      const res = await api.approvePasswordRecovery(reqItem.id);
      onPasswordRecoveriesChange?.(
        passwordRecoveryRequests.map((r) =>
          r.id === reqItem.id ? { ...res.request, approvalCode: res.approvalCode } : r
        )
      );
      onToast('success', `Approved reset for ${reqItem.userName}. Code: ${res.approvalCode}`);
    } catch (err: any) {
      onToast('error', err.message || 'Could not approve password recovery.');
    } finally {
      setProcessingRecoveryId(null);
    }
  };

  const handleRejectRecovery = async (reqItem: PasswordRecoveryRequest) => {
    if (processingRecoveryId) return;
    setProcessingRecoveryId(reqItem.id);
    try {
      const res = await api.rejectPasswordRecovery(reqItem.id, 'Rejected by administrator');
      onPasswordRecoveriesChange?.(
        passwordRecoveryRequests.map((r) => (r.id === reqItem.id ? res.request : r))
      );
      onToast('info', `Rejected password recovery for ${reqItem.userName}.`);
    } catch (err: any) {
      onToast('error', err.message || 'Could not reject request.');
    } finally {
      setProcessingRecoveryId(null);
    }
  };

  const pendingRecoveriesCount = passwordRecoveryRequests.filter((r) => r.status === 'pending').length;
  const verifiedCount = users.filter((u) => u.isVerified || u.emailVerified).length;
  const activeCount = users.filter((u) => u.status === 'active').length;

  return (
    <PageStage className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] de-text-accent font-semibold">
            MEMBER &amp; STAFF DIRECTORY
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
            User Management
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            {users.length} accounts · {activeCount} active · {verifiedCount} verified ·{' '}
            {users.filter((u) => u.role === 'admin').length} staff
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[var(--surface-border)] de-surface p-1">
            <button
              type="button"
              onClick={() => setSubTab('members')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                subTab === 'members' ? 'de-bg-accent' : 'text-[var(--text-secondary)]'
              }`}
            >
              Members ({users.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('recoveries')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 ${
                subTab === 'recoveries' ? 'de-bg-accent' : 'text-[var(--text-secondary)]'
              }`}
            >
              <span>Password Resets</span>
              {pendingRecoveriesCount > 0 && (
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-black/20">
                  {pendingRecoveriesCount}
                </span>
              )}
            </button>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={() => setIsAddAdminOpen(true)}
              className="min-h-[40px] px-4 rounded-xl de-bg-accent font-semibold text-xs inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Add Staff
            </button>
          )}
        </div>
      </div>

      {subTab === 'recoveries' ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {passwordRecoveryRequests.length === 0 ? (
            <div className="sm:col-span-2 lg:col-span-3 p-10 rounded-3xl border de-surface text-center text-xs text-[var(--text-muted)]">
              No password recovery requests on record.
            </div>
          ) : (
            passwordRecoveryRequests.map((reqItem) => (
              <div key={reqItem.id} className="rounded-2xl border de-surface p-4 space-y-3 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate">{reqItem.userName}</div>
                    <div className="font-mono text-[var(--text-muted)] truncate">
                      @{reqItem.userUsername} · {reqItem.userEmail}
                    </div>
                  </div>
                  <span
                    className={`font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${
                      reqItem.status === 'pending'
                        ? 'de-bg-accent-soft de-text-accent'
                        : reqItem.status === 'approved'
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : reqItem.status === 'completed'
                            ? 'de-surface-subtle text-[var(--text-muted)]'
                            : 'bg-red-500/15 text-red-500'
                    }`}
                  >
                    {reqItem.status}
                  </span>
                </div>

                <div className="text-[11px] text-[var(--text-muted)]">
                  Requested {formatRelativeTime(reqItem.requestedAt)}
                  {reqItem.approvalCode && (
                    <div className="mt-2 p-2 rounded-xl de-surface-subtle border border-[var(--surface-border)] flex items-center justify-between gap-2">
                      <span className="font-mono text-emerald-400 font-bold">
                        Code: {reqItem.approvalCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(reqItem.approvalCode || '');
                          onToast('info', 'Approval code copied.');
                        }}
                        className="p-1 rounded hover:bg-black/20"
                        aria-label="Copy approval code"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {reqItem.status === 'pending' && canManage && (
                  <div className="flex items-center gap-2 pt-2 border-t border-[var(--surface-border)]">
                    <button
                      type="button"
                      disabled={processingRecoveryId === reqItem.id}
                      onClick={() => handleApproveRecovery(reqItem)}
                      className="flex-1 min-h-[36px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold disabled:opacity-50"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={processingRecoveryId === reqItem.id}
                      onClick={() => handleRejectRecovery(reqItem)}
                      className="min-h-[36px] px-3 rounded-xl border border-red-500/40 text-red-500 font-semibold disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      ) : (
        <>
          <AdminDataToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search name, @username, email, phone, city..."
            filters={[
              {
                id: 'status',
                label: 'Status',
                value: statusFilter,
                onChange: setStatusFilter,
                options: [
                  { value: 'all', label: 'All' },
                  { value: 'active', label: 'Active' },
                  { value: 'suspended', label: 'Suspended' },
                  { value: 'restricted', label: 'Restricted' },
                  { value: 'deactivated', label: 'Deactivated' },
                ],
              },
              {
                id: 'role',
                label: 'Role',
                value: roleFilter,
                onChange: setRoleFilter,
                options: [
                  { value: 'all', label: 'All' },
                  { value: 'user', label: 'Members' },
                  { value: 'admin', label: 'Staff / Admin' },
                ],
              },
              {
                id: 'verified',
                label: 'Verified',
                value: verifiedFilter,
                onChange: setVerifiedFilter,
                options: [
                  { value: 'all', label: 'All' },
                  { value: 'verified', label: 'Verified' },
                  { value: 'unverified', label: 'Unverified' },
                ],
              },
            ]}
            sortValue={sortBy}
            onSortChange={setSortBy}
            sortOptions={[
              { value: 'newest', label: 'Newest Joined' },
              { value: 'spent_desc', label: 'Highest Spend' },
              { value: 'tickets_desc', label: 'Most Tickets' },
              { value: 'name_asc', label: 'Name A–Z' },
            ]}
            onExportCsv={() =>
              exportRowsToCsv(
                `dynamic-users-${new Date().toISOString().split('T')[0]}.csv`,
                ['ID', 'Full Name', 'Username', 'Email', 'Phone', 'Role', 'Staff Role', 'Status', 'Verified', 'Orders', 'Tickets', 'Total Spent'],
                filteredUsers.map((u) => [
                  u.id,
                  u.fullName,
                  u.username,
                  u.email,
                  u.phone,
                  u.role,
                  getAdminRoleLabel(u),
                  u.status,
                  Boolean(u.isVerified || u.emailVerified),
                  u.ordersCount,
                  u.ticketsCount,
                  u.totalSpent,
                ])
              )
            }
            selectedCount={canManage ? selectedIds.length : 0}
            onClearSelection={() => setSelectedIds([])}
            bulkActions={
              canManage
                ? [
                    { id: 'activate', label: 'Activate', onClick: () => handleBulkAction('activate') },
                    { id: 'verify', label: 'Verify Selected', tone: 'accent', onClick: () => handleBulkAction('verify') },
                    { id: 'suspend', label: 'Suspend', tone: 'danger', onClick: () => handleBulkAction('suspend') },
                  ]
                : []
            }
          />

          <div className="rounded-3xl border de-surface overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs de-table">
                <thead className="border-b border-[var(--surface-border)] text-[var(--text-muted)] font-mono uppercase bg-[var(--surface-subtle)]/40">
                  <tr>
                    {canManage && (
                      <th className="p-3.5 w-10">
                        <input
                          type="checkbox"
                          aria-label="Select all on page"
                          checked={
                            paginatedUsers.length > 0 &&
                            paginatedUsers.every((u) => selectedIds.includes(u.id))
                          }
                          onChange={toggleSelectPage}
                        />
                      </th>
                    )}
                    <th className="p-3.5">Member</th>
                    <th className="p-3.5">Contact</th>
                    <th className="p-3.5">Role &amp; Verification</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5">Orders &amp; Spend</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--surface-border)]">
                  {paginatedUsers.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-10 text-center text-[var(--text-muted)]">
                        No users match your active filters.
                      </td>
                    </tr>
                  ) : (
                    paginatedUsers.map((u) => {
                      const isSelf = u.id === currentUser.id;
                      const isVer = Boolean(u.isVerified || u.emailVerified);
                      return (
                        <tr key={u.id} className="hover:bg-[var(--surface-subtle)]/60 transition-colors">
                          {canManage && (
                            <td className="p-3.5">
                              <input
                                type="checkbox"
                                checked={selectedIds.includes(u.id)}
                                onChange={() => toggleSelect(u.id)}
                                aria-label={`Select ${u.fullName}`}
                              />
                            </td>
                          )}
                          <td className="p-3.5">
                            <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                              <span>{u.fullName}</span>
                              {isVer && (
                                <span title="Verified" className="inline-flex shrink-0">
                                  <BadgeCheck className="w-3.5 h-3.5 text-emerald-400" />
                                </span>
                              )}
                            </div>
                            <div className="font-mono text-[11px] text-[var(--text-muted)]">
                              @{u.username}
                              {u.city ? ` · ${u.city}` : ''}
                            </div>
                          </td>
                          <td className="p-3.5">
                            <div className="truncate max-w-[190px]">{u.email}</div>
                            <div className="font-mono text-[11px] text-[var(--text-muted)]">
                              {u.phone || '—'}
                            </div>
                          </td>
                          <td className="p-3.5 space-y-1">
                            <div className="font-mono text-[11px] uppercase">
                              <span className={u.role === 'admin' ? 'de-text-accent font-bold' : 'text-[var(--text-muted)]'}>
                                {getAdminRoleLabel(u)}
                              </span>
                            </div>
                            {canManage && (
                              <button
                                type="button"
                                onClick={() => handleToggleVerified(u)}
                                className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${
                                  isVer
                                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                                    : 'de-surface-subtle text-[var(--text-muted)] border-[var(--surface-border)]'
                                }`}
                              >
                                {isVer ? 'Verified' : 'Mark Verified'}
                              </button>
                            )}
                          </td>
                          <td className="p-3.5">
                            {canManage && !isSelf ? (
                              <select
                                aria-label={`Status for ${u.fullName}`}
                                value={u.status}
                                onChange={(e) => handleChangeStatus(u, e.target.value as AccountStatus)}
                                className="h-8 px-2 rounded-lg de-input border text-[11px] font-mono uppercase"
                              >
                                {ACCOUNT_STATUSES.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span
                                className={`font-mono text-[11px] uppercase font-bold ${
                                  u.status === 'active'
                                    ? 'text-emerald-400'
                                    : u.status === 'restricted'
                                      ? 'text-amber-400'
                                      : 'text-red-400'
                                }`}
                              >
                                {u.status}
                              </span>
                            )}
                          </td>
                          <td className="p-3.5 font-mono tabular-nums">
                            <div>
                              {u.ordersCount} orders · {u.ticketsCount} passes
                            </div>
                            <div className="de-text-accent font-semibold">
                              {formatMoney(u.totalSpent, currency)}
                            </div>
                          </td>
                          <td className="p-3.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => inspectUser(u.id)}
                                className="h-8 px-2.5 rounded-lg border border-[var(--surface-border)] de-surface-subtle font-semibold hover:border-[var(--accent)]"
                              >
                                History
                              </button>
                              {canManage && (
                                <button
                                  type="button"
                                  onClick={() => openEditAccount(u)}
                                  className="h-8 px-2.5 rounded-lg border border-[var(--surface-border)] de-surface-subtle font-semibold inline-flex items-center gap-1 hover:border-[var(--accent)]"
                                >
                                  <KeyRound className="w-3 h-3 de-text-accent" />
                                  Edit
                                </button>
                              )}
                              {canDelete && !isSelf && (
                                <button
                                  type="button"
                                  onClick={() => setRemovingTarget(u)}
                                  className="h-8 w-8 rounded-lg border border-red-500/30 text-red-400 inline-flex items-center justify-center hover:bg-red-500/10"
                                  aria-label={`Delete ${u.fullName}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <div className="px-4 pb-4">
              <AdminPaginationBar
                page={page}
                pageSize={pageSize}
                totalItems={filteredUsers.length}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
              />
            </div>
          </div>
        </>
      )}

      {/* User History Drawer */}
      {selectedUserHistory && (
        <div
          className="fixed inset-0 z-50 de-modal-backdrop flex items-center justify-center p-4"
          onClick={() => setSelectedUserHistory(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-3xl border de-modal p-6 space-y-5 max-h-[85dvh] overflow-y-auto shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display font-bold text-lg">{selectedUserHistory.user.fullName}</h3>
                <p className="text-xs font-mono text-[var(--text-muted)]">
                  @{selectedUserHistory.user.username} · {selectedUserHistory.user.email} · Joined{' '}
                  {formatRelativeTime(selectedUserHistory.user.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUserHistory(null)}
                className="w-9 h-9 rounded-xl border border-[var(--surface-border)] de-surface-subtle flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedUserHistory.user.accountNotes && (
              <div className="p-3 rounded-2xl border border-[var(--surface-border)] de-surface-subtle text-xs">
                <div className="font-mono text-[10px] uppercase text-[var(--text-muted)] mb-1">
                  Admin Notes
                </div>
                {selectedUserHistory.user.accountNotes}
              </div>
            )}

            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-2xl border border-[var(--surface-border)] de-surface-subtle">
                <div className="text-[var(--text-muted)]">Orders</div>
                <div className="font-display text-xl font-bold tabular-nums">
                  {selectedUserHistory.orders.length}
                </div>
              </div>
              <div className="p-3 rounded-2xl border border-[var(--surface-border)] de-surface-subtle">
                <div className="text-[var(--text-muted)]">Passes</div>
                <div className="font-display text-xl font-bold tabular-nums">
                  {selectedUserHistory.tickets.length}
                </div>
              </div>
              <div className="p-3 rounded-2xl border border-[var(--surface-border)] de-surface-subtle">
                <div className="text-[var(--text-muted)]">Memories</div>
                <div className="font-display text-xl font-bold tabular-nums">
                  {selectedUserHistory.memories.length}
                </div>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)]">
                Recent Orders
              </div>
              {selectedUserHistory.orders.length === 0 ? (
                <p className="text-[var(--text-muted)]">No orders placed yet.</p>
              ) : (
                selectedUserHistory.orders.slice(0, 8).map((o) => (
                  <div
                    key={o.id}
                    className="p-3 rounded-xl border border-[var(--surface-border)] de-surface-subtle flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-mono font-bold">{o.orderNumber}</div>
                      <div className="text-[var(--text-muted)]">
                        {o.eventTitle} · {o.quantity}x
                      </div>
                    </div>
                    <div className="text-right font-mono">
                      <div className="font-bold de-text-accent">
                        {formatMoney(o.totalAmount, o.currency)}
                      </div>
                      <div className="text-[10px] uppercase">{o.status}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Account & Notes Modal */}
      {editingAccount && (
        <div
          className="fixed inset-0 z-50 de-modal-backdrop flex items-center justify-center p-4"
          onClick={() => setEditingAccount(null)}
        >
          <form
            onSubmit={handleSaveAccountEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl border de-modal p-6 space-y-4 max-h-[90dvh] overflow-y-auto shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg">
                Edit Account · @{editingAccount.username}
              </h3>
              <button
                type="button"
                onClick={() => setEditingAccount(null)}
                className="w-8 h-8 rounded-lg de-surface-subtle flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">
                  Full Name
                </label>
                <input
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl de-input border"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">
                  Username
                </label>
                <input
                  required
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl de-input border font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl de-input border"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">
                  Phone
                </label>
                <input
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl de-input border"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">
                  Role
                </label>
                <select
                  value={editRole}
                  disabled={editingAccount.id === currentUser.id}
                  onChange={(e) => setEditRole(e.target.value as 'user' | 'admin')}
                  className="w-full h-10 px-3 rounded-xl de-input border"
                >
                  <option value="user">Member</option>
                  <option value="admin">Staff / Administrator</option>
                </select>
              </div>
              {editRole === 'admin' && (
                <div>
                  <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">
                    Staff Role Tier
                  </label>
                  <select
                    value={editAdminRole}
                    disabled={editingAccount.id === currentUser.id}
                    onChange={(e) => setEditAdminRole(e.target.value as AdminRoleId)}
                    className="w-full h-10 px-3 rounded-xl de-input border"
                  >
                    {Object.values(ADMIN_ROLE_DEFINITIONS).map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">
                  Status
                </label>
                <select
                  value={editStatus}
                  disabled={editingAccount.id === currentUser.id}
                  onChange={(e) => setEditStatus(e.target.value as AccountStatus)}
                  className="w-full h-10 px-3 rounded-xl de-input border uppercase font-mono"
                >
                  {ACCOUNT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">
                  City
                </label>
                <input
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl de-input border"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={editVerified}
                onChange={(e) => setEditVerified(e.target.checked)}
              />
              Account Verified Badge
            </label>

            <div>
              <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">
                Internal Admin Notes
              </label>
              <textarea
                rows={2}
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Verification details, VIP notes, or compliance observations..."
                className="w-full p-3 rounded-xl de-input border text-xs"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs pt-2 border-t border-[var(--surface-border)]">
              <div>
                <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">
                  New Password (optional)
                </label>
                <input
                  type="password"
                  value={editNewPassword}
                  onChange={(e) => setEditNewPassword(e.target.value)}
                  placeholder="Leave blank to keep"
                  className="w-full h-10 px-3 rounded-xl de-input border"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-[var(--text-muted)] mb-1">
                  Confirm Password
                </label>
                <input
                  type="password"
                  value={editConfirmPassword}
                  onChange={(e) => setEditConfirmPassword(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl de-input border"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingAccount(null)}
                className="min-h-[40px] px-4 rounded-xl border border-[var(--surface-border)] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingAccountEdit}
                className="min-h-[40px] px-5 rounded-xl de-bg-accent text-xs font-bold"
              >
                {savingAccountEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Staff Modal */}
      {isAddAdminOpen && (
        <div
          className="fixed inset-0 z-50 de-modal-backdrop flex items-center justify-center p-4"
          onClick={() => setIsAddAdminOpen(false)}
        >
          <form
            onSubmit={handleCreateAdmin}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border de-modal p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 de-text-accent" />
                Provision Staff Account
              </h3>
              <button
                type="button"
                onClick={() => setIsAddAdminOpen(false)}
                className="w-8 h-8 rounded-lg de-surface-subtle flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <input
                required
                placeholder="Full Name"
                value={newAdminName}
                onChange={(e) => setNewAdminName(e.target.value)}
                className="w-full h-10 px-3 rounded-xl de-input border"
              />
              <input
                required
                placeholder="Username"
                value={newAdminUsername}
                onChange={(e) => setNewAdminUsername(e.target.value)}
                className="w-full h-10 px-3 rounded-xl de-input border font-mono"
              />
              <input
                type="email"
                required
                placeholder="Email address"
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                className="w-full h-10 px-3 rounded-xl de-input border"
              />
              <input
                required
                placeholder="Phone number"
                value={newAdminPhone}
                onChange={(e) => setNewAdminPhone(e.target.value)}
                className="w-full h-10 px-3 rounded-xl de-input border"
              />
              <select
                value={newAdminRole}
                onChange={(e) => setNewAdminRole(e.target.value as AdminRoleId)}
                className="w-full h-10 px-3 rounded-xl de-input border"
              >
                {Object.values(ADMIN_ROLE_DEFINITIONS).map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
              <input
                type="password"
                required
                placeholder="Password (min 8 chars)"
                value={newAdminPassword}
                onChange={(e) => setNewAdminPassword(e.target.value)}
                className="w-full h-10 px-3 rounded-xl de-input border"
              />
              <input
                type="password"
                required
                placeholder="Confirm Password"
                value={newAdminConfirm}
                onChange={(e) => setNewAdminConfirm(e.target.value)}
                className="w-full h-10 px-3 rounded-xl de-input border"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsAddAdminOpen(false)}
                className="min-h-[40px] px-4 rounded-xl border border-[var(--surface-border)] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingAdmin}
                className="min-h-[40px] px-5 rounded-xl de-bg-accent text-xs font-bold"
              >
                {creatingAdmin ? 'Creating...' : 'Create Staff Account'}
              </button>
            </div>
          </form>
        </div>
      )}

      <AdminConfirmModal
        open={Boolean(removingTarget)}
        title="Delete User Account"
        description={`Permanently delete ${removingTarget?.fullName || ''} (@${removingTarget?.username || ''})? Active sessions will be revoked immediately.`}
        confirmLabel="Delete Account"
        severity="danger"
        loading={deletingTarget}
        onConfirm={handleConfirmDeleteAccount}
        onCancel={() => setRemovingTarget(null)}
      />
    </PageStage>
  );
};
