import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Eye,
  EyeOff,
  Flag,
  Heart,
  MessageSquare,
  Settings,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { AdminTabId, EventMemory, User } from '../../types';
import { hasAdminPermission } from '../../lib/adminPermissions';
import { api } from '../../services/api';
import { formatRelativeTime, resolveMediaUrl } from '../../lib/media';
import { useOverlayDismiss } from '../../lib/navigation';
import { PageStage } from '../../components/MotionPrimitives';
import { AdminConfirmModal } from '../../components/admin/AdminConfirmModal';
import {
  AdminDataToolbar,
  AdminPaginationBar,
  exportRowsToCsv,
} from '../../components/admin/AdminDataToolbar';

interface AdminMemoriesSectionProps {
  currentUser: User;
  memories: EventMemory[];
  onRefresh: () => void;
  onNavigateTab: (tab: AdminTabId) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

const PAGE_SIZE = 12;

export const AdminMemoriesSection: React.FC<AdminMemoriesSectionProps> = ({
  currentUser,
  memories,
  onRefresh,
  onNavigateTab,
  onToast,
}) => {
  const canModerate = hasAdminPermission(currentUser, 'memories.manage');

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'reported' | 'hidden' | 'visible'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'reports' | 'likes'>('newest');
  const [page, setPage] = useState(1);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const [inspectMemoryId, setInspectMemoryId] = useState<string | null>(null);
  const [liveMemories, setLiveMemories] = useState<EventMemory[] | null>(null);
  const [loadingComments, setLoadingComments] = useState(false);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<EventMemory | null>(null);
  const [deletingMemory, setDeletingMemory] = useState(false);

  useOverlayDismiss(Boolean(inspectMemoryId), () => setInspectMemoryId(null));

  const sourceList = useMemo(() => {
    if (!liveMemories) return memories;
    const liveMap = new Map(liveMemories.map((m) => [m.id, m]));
    return memories.map((m) => liveMap.get(m.id) || m);
  }, [memories, liveMemories]);

  const counts = useMemo(() => {
    const reported = sourceList.filter((m) => (m.reports?.length || 0) > 0 && !m.isHidden).length;
    const hidden = sourceList.filter((m) => m.isHidden).length;
    const comments = sourceList.reduce((sum, m) => sum + Number(m.commentsCount || 0), 0);
    return { total: sourceList.length, reported, hidden, comments };
  }, [sourceList]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = sourceList.filter((m) => {
      if (filter === 'reported' && (!m.reports || m.reports.length === 0)) return false;
      if (filter === 'hidden' && !m.isHidden) return false;
      if (filter === 'visible' && m.isHidden) return false;
      if (!q) return true;
      return (
        m.userName.toLowerCase().includes(q) ||
        m.userUsername.toLowerCase().includes(q) ||
        m.eventTitle.toLowerCase().includes(q) ||
        m.caption.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'reports') {
        return (b.reports?.length || 0) - (a.reports?.length || 0) || b.createdAt.localeCompare(a.createdAt);
      }
      if (sortBy === 'likes') {
        return (b.likes?.length || 0) - (a.likes?.length || 0) || b.createdAt.localeCompare(a.createdAt);
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [sourceList, query, filter, sortBy]);

  useEffect(() => {
    setPage(1);
  }, [query, filter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, currentPage]);

  const inspectedMemory = useMemo(
    () => (inspectMemoryId ? sourceList.find((m) => m.id === inspectMemoryId) || null : null),
    [inspectMemoryId, sourceList]
  );

  const openCommentsInspector = async (mem: EventMemory) => {
    setInspectMemoryId(mem.id);
    setLoadingComments(true);
    try {
      const res = await api.getAdminMemories();
      setLiveMemories(res.memories || []);
    } catch (err: any) {
      onToast('error', err.message || 'Could not load memory comments.');
    } finally {
      setLoadingComments(false);
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleToggleHidden = async (m: EventMemory) => {
    if (!canModerate) return;
    try {
      await api.moderateMemory(m.id, { isHidden: !m.isHidden });
      onToast('success', !m.isHidden ? 'Memory hidden from public feed.' : 'Memory restored to public feed.');
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Could not moderate memory.');
    }
  };

  const handleDismissReports = async (m: EventMemory) => {
    if (!canModerate) return;
    try {
      await api.moderateMemory(m.id, { clearReports: true });
      onToast('success', 'Reports dismissed.');
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Could not clear reports.');
    }
  };

  const handleBulkHideRestore = async (hide: boolean) => {
    if (!canModerate || selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      await Promise.all(selectedIds.map((id) => api.moderateMemory(id, { isHidden: hide })));
      onToast(
        'success',
        `${selectedIds.length} memory item(s) ${hide ? 'hidden from' : 'restored to'} feed.`
      );
      setSelectedIds([]);
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Bulk moderation failed.');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleDeleteComment = async (memoryId: string, commentId: string) => {
    if (!canModerate) return;
    setDeletingCommentId(commentId);
    try {
      await api.deleteMemoryComment(memoryId, commentId);
      setLiveMemories((prev) =>
        (prev || []).map((m) =>
          m.id === memoryId
            ? {
                ...m,
                commentsCount: Math.max(0, (m.commentsCount || 1) - 1),
                comments: (m.comments || []).filter((c) => c.id !== commentId),
              }
            : m
        )
      );
      onToast('success', 'Comment removed.');
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Failed to delete comment.');
    } finally {
      setDeletingCommentId(null);
    }
  };

  const handleConfirmDeleteMemory = async () => {
    if (!deleteTarget || !canModerate) return;
    setDeletingMemory(true);
    try {
      await api.deleteMemory(deleteTarget.id);
      onToast('success', 'Memory permanently deleted.');
      setSelectedIds((prev) => prev.filter((id) => id !== deleteTarget.id));
      if (inspectMemoryId === deleteTarget.id) setInspectMemoryId(null);
      setDeleteTarget(null);
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Delete failed.');
    } finally {
      setDeletingMemory(false);
    }
  };

  const handleExportCsv = () => {
    exportRowsToCsv(
      'dynamic-events-memories.csv',
      ['ID', 'Author', 'Username', 'Event', 'Caption', 'Type', 'Likes', 'Comments', 'Reports', 'Status', 'Created'],
      filtered.map((m) => [
        m.id,
        m.userName,
        m.userUsername,
        m.eventTitle,
        m.caption,
        m.mediaType,
        m.likes?.length || 0,
        m.commentsCount || 0,
        m.reports?.length || 0,
        m.isHidden ? 'Hidden' : 'Visible',
        m.createdAt,
      ])
    );
    onToast('success', 'Exported memories moderation ledger CSV.');
  };

  return (
    <PageStage className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Event Memories &amp; Community Moderation
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Review attendee-submitted event photos and videos, resolve user reports, and moderate public comments.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigateTab('settings')}
          className="min-h-[40px] px-4 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)]"
        >
          <Settings className="w-3.5 h-3.5 de-text-accent" />
          Moderation Rules
        </button>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl border de-surface">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            Total Memories
          </div>
          <div className="text-2xl font-display font-extrabold tabular-nums mt-1">{counts.total}</div>
        </div>
        <div className="p-4 rounded-2xl border de-surface">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            Flagged Queue
          </div>
          <div className={`text-2xl font-display font-extrabold tabular-nums mt-1 ${counts.reported > 0 ? 'text-red-500' : ''}`}>
            {counts.reported}
          </div>
        </div>
        <div className="p-4 rounded-2xl border de-surface">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            Hidden From Feed
          </div>
          <div className="text-2xl font-display font-extrabold tabular-nums mt-1">{counts.hidden}</div>
        </div>
        <div className="p-4 rounded-2xl border de-surface">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            Community Comments
          </div>
          <div className="text-2xl font-display font-extrabold tabular-nums mt-1">{counts.comments}</div>
        </div>
      </div>

      {/* Toolbar */}
      <AdminDataToolbar
        search={query}
        onSearchChange={setQuery}
        searchPlaceholder="Search by author, @username, event, or caption..."
        filters={[
          {
            id: 'status',
            label: 'Filter',
            value: filter,
            onChange: (val) => setFilter(val as typeof filter),
            options: [
              { value: 'all', label: `All (${sourceList.length})` },
              { value: 'reported', label: `Reported (${sourceList.filter((m) => (m.reports?.length || 0) > 0).length})` },
              { value: 'visible', label: `Visible (${sourceList.filter((m) => !m.isHidden).length})` },
              { value: 'hidden', label: `Hidden (${counts.hidden})` },
            ],
          },
        ]}
        sortValue={sortBy}
        onSortChange={(val) => setSortBy(val as typeof sortBy)}
        sortOptions={[
          { value: 'newest', label: 'Newest' },
          { value: 'reports', label: 'Most Reported' },
          { value: 'likes', label: 'Most Liked' },
        ]}
        selectedCount={selectedIds.length}
        onClearSelection={() => setSelectedIds([])}
        bulkActions={
          canModerate
            ? [
                {
                  id: 'hide',
                  label: bulkBusy ? 'Updating...' : 'Hide Selected',
                  onClick: () => handleBulkHideRestore(true),
                },
                {
                  id: 'restore',
                  label: bulkBusy ? 'Updating...' : 'Restore Selected',
                  onClick: () => handleBulkHideRestore(false),
                  tone: 'accent',
                },
              ]
            : []
        }
        onExportCsv={handleExportCsv}
        extraRight={
          <span className="text-xs font-mono text-[var(--text-muted)] px-2 tabular-nums">
            {filtered.length} matching
          </span>
        }
      />

      {/* Memories Grid */}
      {paginated.length === 0 ? (
        <div className="p-12 rounded-3xl border de-surface text-center text-sm text-[var(--text-muted)]">
          No community memories match the current filter.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
          {paginated.map((m) => {
            const isSelected = selectedIds.includes(m.id);
            const reportsCount = m.reports?.length || 0;
            return (
              <div
                key={m.id}
                className={`rounded-3xl border de-surface overflow-hidden flex flex-col justify-between transition-colors ${
                  isSelected ? 'de-border-accent' : ''
                }`}
              >
                <div>
                  <div className="relative h-48 bg-black/50">
                    {m.mediaType === 'video' ? (
                      <video
                        src={resolveMediaUrl(m.mediaUrl)}
                        controls
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <img
                        src={resolveMediaUrl(m.mediaUrl)}
                        alt={m.caption}
                        className="w-full h-full object-cover"
                      />
                    )}
                    {canModerate && (
                      <button
                        type="button"
                        onClick={() => handleToggleSelect(m.id)}
                        className={`absolute top-2.5 left-2.5 w-8 h-8 rounded-xl border flex items-center justify-center backdrop-blur-md transition-colors ${
                          isSelected
                            ? 'de-bg-accent border-transparent'
                            : 'bg-black/60 border-white/20 text-white hover:bg-black/80'
                        }`}
                        aria-label="Select memory"
                      >
                        <CheckSquare className="w-4 h-4" />
                      </button>
                    )}
                    <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                      {reportsCount > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-red-600 text-white text-[10px] font-mono font-bold inline-flex items-center gap-1">
                          <Flag className="w-3 h-3" /> {reportsCount}
                        </span>
                      )}
                      {m.isHidden && (
                        <span className="px-2 py-0.5 rounded-md bg-black/80 text-white text-[10px] font-mono font-bold uppercase">
                          Hidden
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-[var(--text-primary)] truncate">{m.userName}</div>
                        <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                          @{m.userUsername} · {m.eventTitle}
                        </div>
                      </div>
                      <span className="text-[11px] font-mono text-[var(--text-muted)] shrink-0">
                        {formatRelativeTime(m.createdAt)}
                      </span>
                    </div>

                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                      {m.caption || 'No caption provided.'}
                    </p>

                    <div className="flex items-center gap-4 text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Heart className="w-3.5 h-3.5" /> {m.likes?.length || 0}
                      </span>
                      <button
                        type="button"
                        onClick={() => openCommentsInspector(m)}
                        className="inline-flex items-center gap-1 hover:text-[var(--accent)]"
                      >
                        <MessageSquare className="w-3.5 h-3.5" /> {m.commentsCount || 0} comments
                      </button>
                    </div>

                    {reportsCount > 0 && (
                      <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-[11px] text-red-400 space-y-0.5">
                        <div className="font-semibold">Latest Report Reason:</div>
                        <div className="text-[var(--text-secondary)]">
                          {m.reports[m.reports.length - 1]?.reason || 'Flagged by community member'}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                <div className="p-3.5 pt-3 border-t border-[var(--surface-border)] flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => openCommentsInspector(m)}
                    className="min-h-[36px] px-3 rounded-xl border border-[var(--surface-border)] de-surface-subtle font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)]"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Comments
                  </button>
                  {canModerate && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleToggleHidden(m)}
                        className="flex-1 min-h-[36px] px-3 rounded-xl border border-[var(--surface-border)] de-surface-subtle font-semibold inline-flex items-center justify-center gap-1.5 hover:border-[var(--accent)]"
                      >
                        {m.isHidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        {m.isHidden ? 'Restore' : 'Hide'}
                      </button>
                      {reportsCount > 0 && (
                        <button
                          type="button"
                          onClick={() => handleDismissReports(m)}
                          className="min-h-[36px] px-3 rounded-xl border border-emerald-500/30 text-emerald-500 font-semibold inline-flex items-center gap-1 hover:bg-emerald-500/10"
                          title="Dismiss reports"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Clear
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(m)}
                        className="min-h-[36px] px-3 rounded-xl border border-red-500/30 text-red-500 font-semibold inline-flex items-center gap-1 hover:bg-red-500/10"
                        title="Delete permanently"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AdminPaginationBar
        page={currentPage}
        totalItems={filtered.length}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />

      {/* Comments Inspector Modal */}
      {inspectedMemory && (
        <div
          className="fixed inset-0 z-50 de-modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setInspectMemoryId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl border de-modal p-5 sm:p-6 pb-safe space-y-4 max-h-[88dvh] overflow-y-auto animate-modal-reveal"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display text-lg font-bold truncate">
                  Comments on {inspectedMemory.userName}&apos;s Memory
                </h3>
                <p className="text-xs text-[var(--text-muted)] truncate">{inspectedMemory.eventTitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setInspectMemoryId(null)}
                className="w-9 h-9 rounded-xl border border-[var(--surface-border)] flex items-center justify-center shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {loadingComments ? (
              <div className="py-8 text-center text-xs text-[var(--text-muted)]">Loading comments...</div>
            ) : !(inspectedMemory.comments && inspectedMemory.comments.length > 0) ? (
              <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                No public comments posted on this memory yet.
              </div>
            ) : (
              <div className="divide-y divide-[var(--surface-border)]">
                {inspectedMemory.comments.map((c) => (
                  <div key={c.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-[var(--text-primary)]">{c.userName}</span>
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          @{c.userUsername} · {formatRelativeTime(c.createdAt)}
                        </span>
                      </div>
                      <p className="text-[var(--text-secondary)] break-words">{c.text}</p>
                    </div>
                    {canModerate && (
                      <button
                        type="button"
                        disabled={deletingCommentId === c.id}
                        onClick={() => handleDeleteComment(inspectedMemory.id, c.id)}
                        className="min-h-[32px] px-2.5 rounded-lg border border-red-500/30 text-red-500 text-[11px] font-semibold shrink-0 hover:bg-red-500/10 disabled:opacity-50"
                      >
                        {deletingCommentId === c.id ? '...' : 'Remove'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <AdminConfirmModal
        open={Boolean(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteMemory}
        loading={deletingMemory}
        severity="danger"
        title="Permanently Delete Memory?"
        description={
          deleteTarget
            ? `This will permanently delete the community memory uploaded by ${deleteTarget.userName} for "${deleteTarget.eventTitle}" and all its comments.`
            : ''
        }
        confirmLabel="Delete Memory"
      />
    </PageStage>
  );
};
