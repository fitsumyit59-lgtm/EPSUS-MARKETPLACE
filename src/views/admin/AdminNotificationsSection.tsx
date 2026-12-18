import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Bookmark,
  CalendarClock,
  Info,
  Megaphone,
  Plus,
  Send,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  Announcement,
  CampaignSegment,
  EventCategoryItem,
  EventItem,
  MarketingCampaign,
  NotificationTemplate,
  ScheduledNotificationItem,
  User,
} from '../../types';
import { hasAdminPermission } from '../../lib/adminPermissions';
import { api } from '../../services/api';
import { formatRelativeTime } from '../../lib/media';
import { PageStage } from '../../components/MotionPrimitives';
import { AdminConfirmModal } from '../../components/admin/AdminConfirmModal';
import { AdminDataToolbar, AdminPaginationBar } from '../../components/admin/AdminDataToolbar';

interface AdminNotificationsSectionProps {
  currentUser: User;
  announcements: Announcement[];
  events: EventItem[];
  categories: EventCategoryItem[];
  users: Array<User & { ordersCount: number; ticketsCount: number; totalSpent: number }>;
  onRefresh: () => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

const SEGMENT_LABELS: Record<CampaignSegment, string> = {
  all: 'All Active Members',
  'ticket-holders': 'Current Ticket Holders',
  'high-loyalty': 'High-Loyalty Patrons (150+ pts)',
  interests: 'Matching Category Interests',
  inactive: 'Inactive Members (7+ days)',
};

const PAGE_SIZE = 8;

export const AdminNotificationsSection: React.FC<AdminNotificationsSectionProps> = ({
  currentUser,
  announcements,
  events,
  categories,
  users,
  onRefresh,
  onToast,
}) => {
  const canManage = hasAdminPermission(currentUser, 'notifications.manage');

  const [subTab, setSubTab] = useState<'announcements' | 'campaigns' | 'scheduled' | 'templates'>('announcements');

  // Direct Announcement state
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [priority, setPriority] = useState<'normal' | 'important' | 'urgent'>('normal');
  const [targetAudience, setTargetAudience] = useState<'all' | 'specific'>('all');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [publishingAnnouncement, setPublishingAnnouncement] = useState(false);

  const [annQuery, setAnnQuery] = useState('');
  const [annPage, setAnnPage] = useState(1);
  const [deleteAnnTarget, setDeleteAnnTarget] = useState<Announcement | null>(null);
  const [deletingAnn, setDeletingAnn] = useState(false);

  // Segmented Campaigns state
  const [campaigns, setCampaigns] = useState<MarketingCampaign[]>([]);
  const [loadingCampaigns, setLoadingCampaigns] = useState(false);
  const [cmpTitle, setCmpTitle] = useState('');
  const [cmpType, setCmpType] = useState<'launch' | 'early-bird' | 'reminder' | 'referral' | 'loyalty' | 're-engagement'>('launch');
  const [cmpSegment, setCmpSegment] = useState<CampaignSegment>('all');
  const [cmpInterests, setCmpInterests] = useState<string[]>([]);
  const [cmpSubject, setCmpSubject] = useState('');
  const [cmpMessage, setCmpMessage] = useState('');
  const [cmpEventId, setCmpEventId] = useState('');
  const [sendingCmp, setSendingCmp] = useState(false);

  // Scheduled Queue state
  const [scheduledList, setScheduledList] = useState<ScheduledNotificationItem[]>([]);
  const [loadingScheduled, setLoadingScheduled] = useState(false);
  const [schedTitle, setSchedTitle] = useState('');
  const [schedSubject, setSchedSubject] = useState('');
  const [schedMessage, setSchedMessage] = useState('');
  const [schedType, setSchedType] = useState<'announcement' | 'campaign'>('announcement');
  const [schedPriority, setSchedPriority] = useState<'normal' | 'important' | 'urgent'>('normal');
  const [schedSegment, setSchedSegment] = useState<CampaignSegment>('all');
  const [schedEventId, setSchedEventId] = useState('');
  const [schedFor, setSchedFor] = useState(() => {
    const next = new Date(Date.now() + 3600 * 1000 * 2);
    return new Date(next.getTime() - next.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const [creatingSched, setCreatingSched] = useState(false);
  const [cancelSchedTarget, setCancelSchedTarget] = useState<ScheduledNotificationItem | null>(null);
  const [cancellingSched, setCancellingSched] = useState(false);

  // Templates state
  const [templates, setTemplates] = useState<NotificationTemplate[]>([]);
  const [loadingTemplates, setLoadingTemplates] = useState(false);
  const [tplName, setTplName] = useState('');
  const [tplCategory, setTplCategory] = useState<'event' | 'payment' | 'ticket' | 'announcement' | 'system'>('announcement');
  const [tplSegment, setTplSegment] = useState<CampaignSegment>('all');
  const [tplSubject, setTplSubject] = useState('');
  const [tplMessage, setTplMessage] = useState('');
  const [savingTpl, setSavingTpl] = useState(false);
  const [deleteTplTarget, setDeleteTplTarget] = useState<NotificationTemplate | null>(null);
  const [deletingTpl, setDeletingTpl] = useState(false);

  const loadAuxData = useCallback(async () => {
    setLoadingCampaigns(true);
    setLoadingScheduled(true);
    setLoadingTemplates(true);
    try {
      const [cmpRes, schedRes, tplRes] = await Promise.all([
        api.getAdminCampaigns().catch(() => ({ campaigns: [] })),
        api.getScheduledNotifications().catch(() => ({ scheduled: [] })),
        api.getNotificationTemplates().catch(() => ({ templates: [] })),
      ]);
      setCampaigns(cmpRes.campaigns || []);
      setScheduledList(schedRes.scheduled || []);
      setTemplates(tplRes.templates || []);
    } finally {
      setLoadingCampaigns(false);
      setLoadingScheduled(false);
      setLoadingTemplates(false);
    }
  }, []);

  useEffect(() => {
    loadAuxData();
  }, [loadAuxData]);

  const filteredAnnouncements = useMemo(() => {
    const q = annQuery.trim().toLowerCase();
    return announcements.filter((a) => {
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.message.toLowerCase().includes(q) ||
        a.publishedByName.toLowerCase().includes(q)
      );
    });
  }, [announcements, annQuery]);

  const annTotalPages = Math.max(1, Math.ceil(filteredAnnouncements.length / PAGE_SIZE));
  const annCurrentPage = Math.min(annPage, annTotalPages);
  const paginatedAnnouncements = useMemo(() => {
    const start = (annCurrentPage - 1) * PAGE_SIZE;
    return filteredAnnouncements.slice(start, start + PAGE_SIZE);
  }, [filteredAnnouncements, annCurrentPage]);

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    if (targetAudience === 'specific' && selectedUserIds.length === 0) {
      onToast('error', 'Select at least one member for targeted announcements.');
      return;
    }
    setPublishingAnnouncement(true);
    try {
      const res = await api.publishAnnouncement({
        title,
        message,
        priority,
        targetAudience,
        targetUserIds: selectedUserIds,
      });
      setTitle('');
      setMessage('');
      setSelectedUserIds([]);
      onToast('success', `Announcement dispatched to ${res.recipientCount} member(s).`);
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Failed to publish announcement.');
    } finally {
      setPublishingAnnouncement(false);
    }
  };

  const handleConfirmDeleteAnnouncement = async () => {
    if (!deleteAnnTarget || !canManage) return;
    setDeletingAnn(true);
    try {
      await api.deleteAnnouncement(deleteAnnTarget.id);
      onToast('success', 'Announcement deleted.');
      setDeleteAnnTarget(null);
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Could not remove announcement.');
    } finally {
      setDeletingAnn(false);
    }
  };

  const handleLaunchCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    setSendingCmp(true);
    try {
      const res = await api.launchMarketingCampaign({
        title: cmpTitle,
        type: cmpType,
        targetSegment: cmpSegment,
        targetInterests: cmpSegment === 'interests' ? cmpInterests : undefined,
        subject: cmpSubject,
        message: cmpMessage,
        promoEventId: cmpEventId || undefined,
      });
      setCmpTitle('');
      setCmpSubject('');
      setCmpMessage('');
      onToast('success', `Campaign delivered to ${res.recipientCount} recipient(s) in-app.`);
      const cmpRes = await api.getAdminCampaigns();
      setCampaigns(cmpRes.campaigns || []);
    } catch (err: any) {
      onToast('error', err.message || 'Failed to dispatch campaign.');
    } finally {
      setSendingCmp(false);
    }
  };

  const handleCreateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    setCreatingSched(true);
    try {
      await api.createScheduledNotification({
        title: schedTitle,
        subject: schedSubject || schedTitle,
        message: schedMessage,
        type: schedType,
        priority: schedPriority,
        targetSegment: schedSegment,
        promoEventId: schedEventId || undefined,
        scheduledFor: new Date(schedFor).toISOString(),
      });
      setSchedTitle('');
      setSchedSubject('');
      setSchedMessage('');
      onToast('success', 'Broadcast queued for scheduled delivery.');
      const res = await api.getScheduledNotifications();
      setScheduledList(res.scheduled || []);
    } catch (err: any) {
      onToast('error', err.message || 'Failed to schedule notification.');
    } finally {
      setCreatingSched(false);
    }
  };

  const handleConfirmCancelSchedule = async () => {
    if (!cancelSchedTarget || !canManage) return;
    setCancellingSched(true);
    try {
      await api.cancelScheduledNotification(cancelSchedTarget.id);
      onToast('success', 'Scheduled broadcast cancelled.');
      setCancelSchedTarget(null);
      const res = await api.getScheduledNotifications();
      setScheduledList(res.scheduled || []);
    } catch (err: any) {
      onToast('error', err.message || 'Could not cancel scheduled broadcast.');
    } finally {
      setCancellingSched(false);
    }
  };

  const handleCreateTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    setSavingTpl(true);
    try {
      await api.createNotificationTemplate({
        name: tplName,
        category: tplCategory,
        subject: tplSubject,
        message: tplMessage,
        targetSegment: tplSegment,
      });
      setTplName('');
      setTplSubject('');
      setTplMessage('');
      onToast('success', 'Notification template saved.');
      const res = await api.getNotificationTemplates();
      setTemplates(res.templates || []);
    } catch (err: any) {
      onToast('error', err.message || 'Could not save template.');
    } finally {
      setSavingTpl(false);
    }
  };

  const handleConfirmDeleteTemplate = async () => {
    if (!deleteTplTarget || !canManage) return;
    setDeletingTpl(true);
    try {
      await api.deleteNotificationTemplate(deleteTplTarget.id);
      onToast('success', 'Template deleted.');
      setDeleteTplTarget(null);
      const res = await api.getNotificationTemplates();
      setTemplates(res.templates || []);
    } catch (err: any) {
      onToast('error', err.message || 'Could not delete template.');
    } finally {
      setDeletingTpl(false);
    }
  };

  const applyTemplateToAnnouncement = (t: NotificationTemplate) => {
    setTitle(t.subject);
    setMessage(t.message);
    setTargetAudience('all');
    setSubTab('announcements');
    onToast('info', `Loaded "${t.name}" into Announcement composer.`);
  };

  const applyTemplateToCampaign = (t: NotificationTemplate) => {
    setCmpTitle(t.name);
    setCmpSubject(t.subject);
    setCmpMessage(t.message);
    setCmpSegment(t.targetSegment);
    setSubTab('campaigns');
    onToast('info', `Loaded "${t.name}" into Campaign composer.`);
  };

  return (
    <PageStage className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Notifications &amp; Communications Hub
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Dispatch platform announcements, segmented audience campaigns, scheduled queues, and reusable templates.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'announcements', label: 'Direct Announcements', icon: Megaphone },
              { id: 'campaigns', label: 'Segmented Campaigns', icon: Send },
              { id: 'scheduled', label: `Scheduled (${scheduledList.filter((s) => s.status === 'scheduled').length})`, icon: CalendarClock },
              { id: 'templates', label: `Templates (${templates.length})`, icon: Bookmark },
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
        </div>
      </div>

      {/* Honest Delivery Channel Notice */}
      <div className="rounded-2xl border border-[var(--surface-border)] de-surface-subtle p-4 flex items-start gap-3 text-xs text-[var(--text-secondary)]">
        <Info className="w-4 h-4 de-text-accent shrink-0 mt-0.5" />
        <div>
          <strong className="text-[var(--text-primary)]">Live Delivery Scope:</strong> All broadcasts, campaigns, and scheduled queues dispatch immediately to recipient{' '}
          <strong className="text-[var(--text-primary)]">In-App Notification Centers</strong> over live WebSocket/SSE streams. External SMTP email and browser Web Push channels require external provider credentials in deployment configuration.
        </div>
      </div>

      {/* 1. Direct Announcements */}
      {subTab === 'announcements' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <form onSubmit={handlePublishAnnouncement} className="lg:col-span-5 rounded-3xl border de-surface p-6 space-y-4 self-start">
            <h3 className="font-display text-lg font-extrabold flex items-center gap-2">
              <Megaphone className="w-4 h-4 de-text-accent" />
              Publish Announcement
            </h3>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Announcement Title
              </label>
              <input
                type="text"
                required
                disabled={!canManage}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Doors Open Earlier Tonight"
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Message Body
              </label>
              <textarea
                rows={4}
                required
                disabled={!canManage}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Important operational update or schedule reminder..."
                className="w-full p-3.5 rounded-xl de-input text-sm disabled:opacity-60"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Priority Level
                </label>
                <select
                  disabled={!canManage}
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as typeof priority)}
                  className="w-full h-11 px-3 rounded-xl de-input text-sm disabled:opacity-60"
                >
                  <option value="normal">Normal</option>
                  <option value="important">Important</option>
                  <option value="urgent">Urgent Alert</option>
                </select>
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Target Audience
                </label>
                <select
                  disabled={!canManage}
                  value={targetAudience}
                  onChange={(e) => setTargetAudience(e.target.value as 'all' | 'specific')}
                  className="w-full h-11 px-3 rounded-xl de-input text-sm disabled:opacity-60"
                >
                  <option value="all">All Active Members</option>
                  <option value="specific">Selected Members</option>
                </select>
              </div>
            </div>

            {targetAudience === 'specific' && (
              <div className="max-h-44 overflow-y-auto rounded-2xl border border-[var(--surface-border)] p-3 space-y-1.5 text-xs">
                <div className="text-[11px] font-mono text-[var(--text-muted)] mb-1">
                  Selected: {selectedUserIds.length} member(s)
                </div>
                {users.filter((u) => u.status === 'active').map((u) => (
                  <label key={u.id} className="flex items-center gap-2 cursor-pointer py-1">
                    <input
                      type="checkbox"
                      disabled={!canManage}
                      checked={selectedUserIds.includes(u.id)}
                      onChange={() =>
                        setSelectedUserIds((prev) =>
                          prev.includes(u.id) ? prev.filter((x) => x !== u.id) : [...prev, u.id]
                        )
                      }
                    />
                    <span className="font-medium truncate">{u.fullName}</span>
                    <span className="text-[var(--text-muted)] font-mono">@{u.username}</span>
                  </label>
                ))}
              </div>
            )}

            <button
              type="submit"
              disabled={!canManage || publishingAnnouncement}
              className="w-full min-h-[44px] rounded-xl de-bg-accent font-semibold text-sm disabled:opacity-50"
            >
              {publishingAnnouncement ? 'Broadcasting...' : 'Broadcast Announcement'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            <AdminDataToolbar
              search={annQuery}
              onSearchChange={(v) => {
                setAnnQuery(v);
                setAnnPage(1);
              }}
              searchPlaceholder="Search published announcements..."
              extraRight={
                <span className="text-xs font-mono text-[var(--text-muted)] px-2 tabular-nums">
                  {filteredAnnouncements.length} announcement(s)
                </span>
              }
            />

            {paginatedAnnouncements.length === 0 ? (
              <div className="p-10 rounded-3xl border de-surface text-center text-sm text-[var(--text-muted)]">
                No announcements match your query.
              </div>
            ) : (
              <div className="space-y-3">
                {paginatedAnnouncements.map((a) => (
                  <div key={a.id} className="p-4 rounded-2xl border de-surface flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`font-mono uppercase font-bold ${
                            a.priority === 'urgent'
                              ? 'text-red-500'
                              : a.priority === 'important'
                                ? 'de-text-accent'
                                : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {a.priority}
                        </span>
                        <span className="text-[var(--text-muted)]">·</span>
                        <span className="font-semibold text-[var(--text-primary)]">{a.title}</span>
                      </div>
                      <p className="text-xs text-[var(--text-secondary)] whitespace-pre-wrap">{a.message}</p>
                      <div className="text-[11px] font-mono text-[var(--text-muted)]">
                        {a.targetAudience === 'all' ? 'All active members' : `${a.targetUserIds.length} member(s)`} · By{' '}
                        {a.publishedByName} · {formatRelativeTime(a.createdAt)}
                      </div>
                    </div>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => setDeleteAnnTarget(a)}
                        className="w-9 h-9 rounded-xl border border-[var(--surface-border)] hover:border-red-500/40 text-red-500 flex items-center justify-center shrink-0"
                        title="Delete announcement"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <AdminPaginationBar
              page={annCurrentPage}
              totalItems={filteredAnnouncements.length}
              pageSize={PAGE_SIZE}
              onPageChange={setAnnPage}
            />
          </div>
        </div>
      )}

      {/* 2. Segmented Campaigns */}
      {subTab === 'campaigns' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <form onSubmit={handleLaunchCampaign} className="lg:col-span-5 rounded-3xl border de-surface p-6 space-y-4 self-start">
            <h3 className="font-display text-lg font-extrabold flex items-center gap-2">
              <Send className="w-4 h-4 de-text-accent" />
              Launch Segmented Campaign
            </h3>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Campaign Title
                </label>
                <input
                  type="text"
                  required
                  disabled={!canManage}
                  value={cmpTitle}
                  onChange={(e) => setCmpTitle(e.target.value)}
                  placeholder="Summer Early Bird Drop"
                  className="w-full h-11 px-3 rounded-xl de-input text-sm disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Campaign Type
                </label>
                <select
                  disabled={!canManage}
                  value={cmpType}
                  onChange={(e) => setCmpType(e.target.value as typeof cmpType)}
                  className="w-full h-11 px-3 rounded-xl de-input text-sm disabled:opacity-60"
                >
                  <option value="launch">Event Launch</option>
                  <option value="early-bird">Early Bird Access</option>
                  <option value="reminder">Event Reminder</option>
                  <option value="loyalty">Loyalty Reward</option>
                  <option value="referral">Referral Push</option>
                  <option value="re-engagement">Win-Back</option>
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Target Segment
                </label>
                <select
                  disabled={!canManage}
                  value={cmpSegment}
                  onChange={(e) => setCmpSegment(e.target.value as CampaignSegment)}
                  className="w-full h-11 px-3 rounded-xl de-input text-sm disabled:opacity-60"
                >
                  {Object.entries(SEGMENT_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Linked Event (Optional)
                </label>
                <select
                  disabled={!canManage}
                  value={cmpEventId}
                  onChange={(e) => setCmpEventId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl de-input text-sm disabled:opacity-60"
                >
                  <option value="">None</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {cmpSegment === 'interests' && categories.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  Filter by Interest Categories
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {categories.map((cat) => {
                    const active = cmpInterests.includes(cat.name);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        disabled={!canManage}
                        onClick={() =>
                          setCmpInterests((prev) =>
                            prev.includes(cat.name) ? prev.filter((x) => x !== cat.name) : [...prev, cat.name]
                          )
                        }
                        className={`px-2.5 py-1 rounded-lg border text-xs font-semibold ${
                          active
                            ? 'de-bg-accent border-transparent'
                            : 'de-surface-subtle border-[var(--surface-border)]'
                        }`}
                      >
                        {cat.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Notification Headline
              </label>
              <input
                type="text"
                required
                disabled={!canManage}
                value={cmpSubject}
                onChange={(e) => setCmpSubject(e.target.value)}
                placeholder="Reserve your VIP pass before Friday"
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Campaign Body
              </label>
              <textarea
                rows={4}
                required
                disabled={!canManage}
                value={cmpMessage}
                onChange={(e) => setCmpMessage(e.target.value)}
                placeholder="Personalized offer or event reminder..."
                className="w-full p-3.5 rounded-xl de-input text-sm disabled:opacity-60"
              />
            </div>

            <button
              type="submit"
              disabled={!canManage || sendingCmp}
              className="w-full min-h-[44px] rounded-xl de-bg-accent font-semibold text-sm disabled:opacity-50"
            >
              {sendingCmp ? 'Dispatching...' : 'Dispatch Segmented Campaign'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-3xl border de-surface p-6 space-y-4">
            <h3 className="font-display text-lg font-extrabold">
              Campaign Dispatch History ({campaigns.length})
            </h3>
            {loadingCampaigns ? (
              <div className="py-10 text-center text-xs text-[var(--text-muted)]">Loading campaign log...</div>
            ) : campaigns.length === 0 ? (
              <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                No segmented campaigns have been dispatched yet.
              </div>
            ) : (
              <div className="divide-y divide-[var(--surface-border)]">
                {campaigns.map((c) => (
                  <div key={c.id} className="py-3.5 space-y-1 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text-primary)]">{c.title}</span>
                      <span className="font-mono font-bold tabular-nums text-emerald-500">
                        {c.sentCount} delivered
                      </span>
                    </div>
                    <div className="font-medium text-[var(--text-secondary)]">{c.subject}</div>
                    <div className="text-[11px] font-mono text-[var(--text-muted)]">
                      {c.type.toUpperCase()} · {SEGMENT_LABELS[c.targetSegment] || c.targetSegment}
                      {c.promoEventTitle ? ` · ${c.promoEventTitle}` : ''} · {formatRelativeTime(c.createdAt)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. Scheduled Queue */}
      {subTab === 'scheduled' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <form onSubmit={handleCreateSchedule} className="lg:col-span-5 rounded-3xl border de-surface p-6 space-y-4 self-start">
            <h3 className="font-display text-lg font-extrabold flex items-center gap-2">
              <CalendarClock className="w-4 h-4 de-text-accent" />
              Schedule Automated Broadcast
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Broadcast Type
                </label>
                <select
                  disabled={!canManage}
                  value={schedType}
                  onChange={(e) => setSchedType(e.target.value as 'announcement' | 'campaign')}
                  className="w-full h-11 px-3 rounded-xl de-input text-sm disabled:opacity-60"
                >
                  <option value="announcement">Announcement</option>
                  <option value="campaign">Segmented Campaign</option>
                </select>
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Priority
                </label>
                <select
                  disabled={!canManage}
                  value={schedPriority}
                  onChange={(e) => setSchedPriority(e.target.value as typeof schedPriority)}
                  className="w-full h-11 px-3 rounded-xl de-input text-sm disabled:opacity-60"
                >
                  <option value="normal">Normal</option>
                  <option value="important">Important</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Scheduled Date &amp; Time
              </label>
              <input
                type="datetime-local"
                required
                disabled={!canManage}
                value={schedFor}
                onChange={(e) => setSchedFor(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl de-input font-mono text-xs disabled:opacity-60"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Target Segment
                </label>
                <select
                  disabled={!canManage}
                  value={schedSegment}
                  onChange={(e) => setSchedSegment(e.target.value as CampaignSegment)}
                  className="w-full h-11 px-3 rounded-xl de-input text-xs disabled:opacity-60"
                >
                  {Object.entries(SEGMENT_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Linked Event
                </label>
                <select
                  disabled={!canManage}
                  value={schedEventId}
                  onChange={(e) => setSchedEventId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl de-input text-xs disabled:opacity-60"
                >
                  <option value="">None</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Broadcast Title / Label
              </label>
              <input
                type="text"
                required
                disabled={!canManage}
                value={schedTitle}
                onChange={(e) => setSchedTitle(e.target.value)}
                placeholder="24-Hour Doors Reminder"
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Headline (Subject)
              </label>
              <input
                type="text"
                disabled={!canManage}
                value={schedSubject}
                onChange={(e) => setSchedSubject(e.target.value)}
                placeholder="Defaults to title if blank"
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Message
              </label>
              <textarea
                rows={3}
                required
                disabled={!canManage}
                value={schedMessage}
                onChange={(e) => setSchedMessage(e.target.value)}
                placeholder="Message to dispatch when scheduled time arrives..."
                className="w-full p-3.5 rounded-xl de-input text-sm disabled:opacity-60"
              />
            </div>

            <button
              type="submit"
              disabled={!canManage || creatingSched}
              className="w-full min-h-[44px] rounded-xl de-bg-accent font-semibold text-sm disabled:opacity-50"
            >
              {creatingSched ? 'Scheduling...' : 'Queue Scheduled Broadcast'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-3xl border de-surface p-6 space-y-4">
            <h3 className="font-display text-lg font-extrabold">
              Scheduled Delivery Queue ({scheduledList.length})
            </h3>
            {loadingScheduled ? (
              <div className="py-10 text-center text-xs text-[var(--text-muted)]">Loading scheduled queue...</div>
            ) : scheduledList.length === 0 ? (
              <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                No scheduled broadcasts queued.
              </div>
            ) : (
              <div className="divide-y divide-[var(--surface-border)]">
                {scheduledList.map((s) => (
                  <div key={s.id} className="py-3.5 flex items-start justify-between gap-3 text-xs">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[var(--text-primary)]">{s.title}</span>
                        <span
                          className={`font-mono text-[10px] uppercase font-bold ${
                            s.status === 'sent'
                              ? 'text-emerald-500'
                              : s.status === 'cancelled'
                                ? 'text-[var(--text-muted)]'
                                : 'de-text-accent'
                          }`}
                        >
                          {s.status}
                        </span>
                      </div>
                      <p className="text-[var(--text-secondary)]">{s.message}</p>
                      <div className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                        Run at: {new Date(s.scheduledFor).toLocaleString()} · {SEGMENT_LABELS[s.targetSegment] || s.targetSegment}
                        {s.sentCount !== undefined ? ` · Sent to ${s.sentCount}` : ''}
                      </div>
                    </div>
                    {canManage && s.status === 'scheduled' && (
                      <button
                        type="button"
                        onClick={() => setCancelSchedTarget(s)}
                        className="min-h-[34px] px-3 rounded-xl border border-red-500/30 text-red-500 font-semibold inline-flex items-center gap-1 shrink-0 hover:bg-red-500/10"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Cancel
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. Notification Templates */}
      {subTab === 'templates' && (
        <div className="grid lg:grid-cols-12 gap-6">
          <form onSubmit={handleCreateTemplate} className="lg:col-span-5 rounded-3xl border de-surface p-6 space-y-4 self-start">
            <h3 className="font-display text-lg font-extrabold flex items-center gap-2">
              <Plus className="w-4 h-4 de-text-accent" />
              Save Reusable Template
            </h3>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Template Name
              </label>
              <input
                type="text"
                required
                disabled={!canManage}
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                placeholder="VIP Gate Check-in Notice"
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm disabled:opacity-60"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Category
                </label>
                <select
                  disabled={!canManage}
                  value={tplCategory}
                  onChange={(e) => setTplCategory(e.target.value as typeof tplCategory)}
                  className="w-full h-11 px-3 rounded-xl de-input text-xs disabled:opacity-60"
                >
                  <option value="announcement">Announcement</option>
                  <option value="event">Event</option>
                  <option value="ticket">Ticket</option>
                  <option value="payment">Payment</option>
                  <option value="system">System</option>
                </select>
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Default Segment
                </label>
                <select
                  disabled={!canManage}
                  value={tplSegment}
                  onChange={(e) => setTplSegment(e.target.value as CampaignSegment)}
                  className="w-full h-11 px-3 rounded-xl de-input text-xs disabled:opacity-60"
                >
                  {Object.entries(SEGMENT_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Subject Line
              </label>
              <input
                type="text"
                required
                disabled={!canManage}
                value={tplSubject}
                onChange={(e) => setTplSubject(e.target.value)}
                placeholder="Have your digital QR pass ready"
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Template Copy
              </label>
              <textarea
                rows={4}
                required
                disabled={!canManage}
                value={tplMessage}
                onChange={(e) => setTplMessage(e.target.value)}
                placeholder="Standard copy for rapid reuse..."
                className="w-full p-3.5 rounded-xl de-input text-sm disabled:opacity-60"
              />
            </div>

            <button
              type="submit"
              disabled={!canManage || savingTpl}
              className="w-full min-h-[44px] rounded-xl de-bg-accent font-semibold text-sm disabled:opacity-50"
            >
              {savingTpl ? 'Saving...' : 'Save Template'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-3xl border de-surface p-6 space-y-4">
            <h3 className="font-display text-lg font-extrabold flex items-center gap-2">
              <Bell className="w-4 h-4 de-text-accent" />
              Saved Templates ({templates.length})
            </h3>
            {loadingTemplates ? (
              <div className="py-10 text-center text-xs text-[var(--text-muted)]">Loading templates...</div>
            ) : templates.length === 0 ? (
              <div className="py-10 text-center text-xs text-[var(--text-muted)]">
                No templates saved yet.
              </div>
            ) : (
              <div className="space-y-3">
                {templates.map((t) => (
                  <div key={t.id} className="p-4 rounded-2xl border border-[var(--surface-border)] de-surface-subtle space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-sm text-[var(--text-primary)]">{t.name}</span>
                        <span className="ml-2 font-mono text-[11px] uppercase de-text-accent">
                          {t.category} · {SEGMENT_LABELS[t.targetSegment] || t.targetSegment}
                        </span>
                      </div>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => setDeleteTplTarget(t)}
                          className="w-8 h-8 rounded-lg border border-red-500/30 text-red-500 flex items-center justify-center hover:bg-red-500/10"
                          title="Delete template"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="font-medium text-[var(--text-primary)]">{t.subject}</div>
                    <p className="text-[var(--text-secondary)] whitespace-pre-wrap">{t.message}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => applyTemplateToAnnouncement(t)}
                        className="min-h-[34px] px-3 rounded-lg border border-[var(--surface-border)] de-surface font-semibold hover:border-[var(--accent)]"
                      >
                        Use in Announcement
                      </button>
                      <button
                        type="button"
                        onClick={() => applyTemplateToCampaign(t)}
                        className="min-h-[34px] px-3 rounded-lg border border-[var(--surface-border)] de-surface font-semibold hover:border-[var(--accent)]"
                      >
                        Use in Campaign
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <AdminConfirmModal
        open={Boolean(deleteAnnTarget)}
        onCancel={() => setDeleteAnnTarget(null)}
        onConfirm={handleConfirmDeleteAnnouncement}
        loading={deletingAnn}
        severity="danger"
        title="Delete Announcement?"
        description={
          deleteAnnTarget
            ? `Remove "${deleteAnnTarget.title}" from the announcement archive?`
            : ''
        }
        confirmLabel="Delete Announcement"
      />

      <AdminConfirmModal
        open={Boolean(cancelSchedTarget)}
        onCancel={() => setCancelSchedTarget(null)}
        onConfirm={handleConfirmCancelSchedule}
        loading={cancellingSched}
        severity="warning"
        title="Cancel Scheduled Broadcast?"
        description={
          cancelSchedTarget
            ? `Prevent "${cancelSchedTarget.title}" from sending at ${new Date(cancelSchedTarget.scheduledFor).toLocaleString()}?`
            : ''
        }
        confirmLabel="Cancel Broadcast"
      />

      <AdminConfirmModal
        open={Boolean(deleteTplTarget)}
        onCancel={() => setDeleteTplTarget(null)}
        onConfirm={handleConfirmDeleteTemplate}
        loading={deletingTpl}
        severity="danger"
        title="Delete Notification Template?"
        description={deleteTplTarget ? `Remove "${deleteTplTarget.name}" permanently?` : ''}
        confirmLabel="Delete Template"
      />
    </PageStage>
  );
};
