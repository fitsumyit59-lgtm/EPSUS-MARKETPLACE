import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  BarChart3,
  Calendar,
  Copy,
  Edit3,
  Eye,
  EyeOff,
  Film,
  Plus,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  EventAudienceItem,
  EventCategoryItem,
  EventItem,
  EventStatus,
  User,
} from '../../types';
import { api } from '../../services/api';
import { hasAdminPermission } from '../../lib/adminPermissions';
import {
  formatEventSchedule,
  formatMoney,
  prepareMediaForUpload,
  resolveMediaUrl,
  validateVideoDurationUnder5Min,
} from '../../lib/media';
import { useOverlayDismiss } from '../../lib/navigation';
import { PageStage } from '../../components/MotionPrimitives';
import { UploadProgressBar, UploadProgressState } from '../../components/UploadProgressBar';
import { AdminConfirmModal } from '../../components/admin/AdminConfirmModal';
import {
  AdminDataToolbar,
  AdminPaginationBar,
  exportRowsToCsv,
} from '../../components/admin/AdminDataToolbar';

interface AdminEventsSectionProps {
  mode: 'manage' | 'publish';
  currentUser: User;
  events: EventItem[];
  categories: EventCategoryItem[];
  audiences: EventAudienceItem[];
  onCategoriesChange?: (next: EventCategoryItem[]) => void;
  onAudiencesChange?: (next: EventAudienceItem[]) => void;
  onEventsChanged: () => void;
  onSwitchToPublish: () => void;
  onBackToManage?: () => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

const FALLBACK_CATEGORIES = [
  'Music & Concerts',
  'Tech & Innovation',
  'Art & Culture',
  'Sports & Fitness',
  'Business & Gala',
  'Festivals & Nightlife',
  'Workshops',
];

export const AdminEventsSection: React.FC<AdminEventsSectionProps> = ({
  mode,
  currentUser,
  events,
  categories,
  audiences,
  onCategoriesChange,
  onAudiencesChange,
  onEventsChanged,
  onSwitchToPublish,
  onBackToManage,
  onToast,
}) => {
  const canManage = hasAdminPermission(currentUser, 'events.manage');
  const canDelete = hasAdminPermission(currentUser, 'events.delete');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('date_asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [analyticsEvent, setAnalyticsEvent] = useState<EventItem | null>(null);
  const [showTaxonomies, setShowTaxonomies] = useState(false);

  const [newCategoryName, setNewCategoryName] = useState('');
  const [savingCategory, setSavingCategory] = useState(false);
  const [newAudienceName, setNewAudienceName] = useState('');
  const [savingAudience, setSavingAudience] = useState(false);

  const categoryNames = useMemo(() => {
    const active = categories.filter((c) => c.isActive).map((c) => c.name);
    const list = active.length > 0 ? active : FALLBACK_CATEGORIES;
    return Array.from(new Set(list));
  }, [categories]);

  const audienceNames = useMemo(() => {
    const active = audiences.filter((a) => a.isActive).map((a) => a.name);
    return active.length > 0
      ? active
      : ['Everyone / Open to All', 'EPSU Students', 'University Students', 'VIP & Sponsors'];
  }, [audiences]);

  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(categoryNames[0] || FALLBACK_CATEGORIES[0]);
  const [targetAudience, setTargetAudience] = useState(
    audienceNames[0] || 'Everyone / Open to All'
  );
  const [date, setDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [time, setTime] = useState('18:00');
  const [endTime, setEndTime] = useState('22:00');
  const [venue, setVenue] = useState('');
  const [city, setCity] = useState('Addis Ababa');
  const [organizerName, setOrganizerName] = useState('TEAM DYNAMIC');
  const [organizerContact, setOrganizerContact] = useState('+251 911 240 880');
  const [price, setPrice] = useState('500');
  const [totalTickets, setTotalTickets] = useState('200');
  const [posterUrl, setPosterUrl] = useState('/media/hero.jpg');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoDurationSeconds, setVideoDurationSeconds] = useState<number | undefined>(undefined);
  const [status, setStatus] = useState<EventStatus>('published');
  const [scheduledPublishAt, setScheduledPublishAt] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isSponsored, setIsSponsored] = useState(false);
  const [sponsorLabel, setSponsorLabel] = useState('');
  const [serviceFeePercent, setServiceFeePercent] = useState('0');
  const [uploadingPoster, setUploadingPoster] = useState(false);
  const [posterProgress, setPosterProgress] = useState<UploadProgressState | null>(null);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [videoProgress, setVideoProgress] = useState<UploadProgressState | null>(null);
  const videoAbortRef = React.useRef<AbortController | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<EventItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadIntoForm = (evt: EventItem) => {
    setEditingEvent(evt);
    setTitle(evt.title);
    setSubtitle(evt.subtitle || '');
    setDescription(evt.description || '');
    setCategory(evt.category || categoryNames[0] || FALLBACK_CATEGORIES[0]);
    setTargetAudience(evt.targetAudience || 'Everyone / Open to All');
    setDate(evt.date);
    setEndDate(evt.endDate || evt.date);
    setTime(evt.time);
    setEndTime(evt.endTime || '22:00');
    setVenue(evt.venue);
    setCity(evt.city || 'Addis Ababa');
    setOrganizerName(evt.organizerName || 'TEAM DYNAMIC');
    setOrganizerContact(evt.organizerContact || '');
    setPrice(String(evt.price));
    setTotalTickets(String(evt.totalTickets));
    setPosterUrl(evt.posterUrl);
    setVideoUrl(evt.videoUrl || '');
    setVideoDurationSeconds(evt.videoDurationSeconds);
    setStatus(evt.status);
    setScheduledPublishAt(evt.scheduledPublishAt || '');
    setIsFeatured(evt.isFeatured);
    setIsSponsored(Boolean(evt.isSponsored));
    setSponsorLabel(evt.sponsorLabel || '');
    setServiceFeePercent(String(evt.serviceFeePercent ?? 0));
  };

  const resetForm = () => {
    setEditingEvent(null);
    setTitle('');
    setSubtitle('');
    setDescription('');
    setCategory(categoryNames[0] || FALLBACK_CATEGORIES[0]);
    setTargetAudience(audienceNames[0] || 'Everyone / Open to All');
    setDate('');
    setEndDate('');
    setTime('18:00');
    setEndTime('22:00');
    setVenue('');
    setCity('Addis Ababa');
    setOrganizerName('TEAM DYNAMIC');
    setOrganizerContact('+251 911 240 880');
    setPrice('500');
    setTotalTickets('200');
    setPosterUrl('/media/hero.jpg');
    setVideoUrl('');
    setVideoDurationSeconds(undefined);
    setStatus('published');
    setScheduledPublishAt('');
    setIsFeatured(false);
    setIsSponsored(false);
    setSponsorLabel('');
    setServiceFeePercent('0');
  };

  useOverlayDismiss(Boolean(editingEvent), resetForm);
  useOverlayDismiss(Boolean(analyticsEvent), () => setAnalyticsEvent(null));

  const handlePosterUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPoster(true);
    setPosterProgress({
      percent: 0,
      loaded: 0,
      total: file.size,
      fileName: file.name,
      label: `Uploading poster: ${file.name}`,
    });
    try {
      const dataUrl = await prepareMediaForUpload(file, 'posters');
      const res = await api.uploadMedia(dataUrl, 'posters', file.name, {
        onProgress: (info) =>
          setPosterProgress({ ...info, fileName: file.name, label: `Uploading poster: ${file.name}` }),
      });
      setPosterUrl(res.url);
      onToast('success', 'Event poster uploaded.');
    } catch (err: any) {
      onToast('error', err.message || 'Poster upload failed.');
    } finally {
      setUploadingPoster(false);
      setPosterProgress(null);
      e.target.value = '';
    }
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingVideo(true);
    const controller = new AbortController();
    videoAbortRef.current = controller;
    setVideoProgress({
      percent: 0,
      loaded: 0,
      total: file.size,
      fileName: file.name,
      label: `Uploading promo video: ${file.name}`,
    });
    try {
      const durationSec = await validateVideoDurationUnder5Min(file);
      const uploaded = await api.uploadBinaryMedia(file, 'videos', {
        signal: controller.signal,
        onProgress: (info) =>
          setVideoProgress({ ...info, fileName: file.name, label: `Uploading promo video: ${file.name}` }),
      });
      setVideoUrl(uploaded.url);
      setVideoDurationSeconds(durationSec > 0 ? Math.round(durationSec) : undefined);
      onToast('success', 'Event promo video uploaded (auto-loops for attendees).');
    } catch (err: any) {
      if (String(err?.message || '').includes('cancel')) {
        onToast('info', 'Promo video upload cancelled.');
      } else {
        onToast('error', err.message || 'Promo video upload failed.');
      }
    } finally {
      setUploadingVideo(false);
      setVideoProgress(null);
      videoAbortRef.current = null;
      e.target.value = '';
    }
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalEndDate = endDate || date;
    if (finalEndDate < date) {
      onToast('error', 'End date cannot be earlier than start date.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title,
        subtitle,
        description,
        category,
        targetAudience: targetAudience.trim() || 'Everyone / Open to All',
        date,
        endDate: finalEndDate,
        time,
        endTime,
        venue,
        city,
        organizerName,
        organizerContact,
        price: Number(price),
        totalTickets: Number(totalTickets),
        posterUrl,
        videoUrl,
        videoDurationSeconds,
        status,
        scheduledPublishAt: status === 'scheduled' ? scheduledPublishAt : null,
        isFeatured,
        isSponsored,
        sponsorLabel: isSponsored ? sponsorLabel.trim() : '',
        serviceFeePercent: Math.max(0, Math.min(25, Number(serviceFeePercent) || 0)),
      };
      if (editingEvent) {
        await api.updateEvent(editingEvent.id, payload);
        onToast('success', `Updated "${title}".`);
      } else {
        await api.createEvent(payload);
        onToast('success', `Created "${title}".`);
      }
      resetForm();
      onEventsChanged();
    } catch (err: any) {
      onToast('error', err.message || 'Could not save event.');
    } finally {
      setSaving(false);
    }
  };

  const togglePublish = async (evt: EventItem) => {
    try {
      const nextStatus: EventStatus = evt.status === 'published' ? 'draft' : 'published';
      await api.updateEvent(evt.id, { status: nextStatus });
      onToast('success', `Event "${evt.title}" set to ${nextStatus}.`);
      onEventsChanged();
    } catch (err: any) {
      onToast('error', err.message || 'Could not update status.');
    }
  };

  const handleDuplicate = async (evt: EventItem) => {
    try {
      const res = await api.duplicateEvent(evt.id);
      onToast('success', `Duplicated "${evt.title}" as draft (${res.event.title}).`);
      onEventsChanged();
    } catch (err: any) {
      onToast('error', err.message || 'Could not duplicate event.');
    }
  };

  const handleArchiveToggle = async (evt: EventItem) => {
    try {
      const nextStatus: EventStatus = evt.status === 'archived' ? 'draft' : 'archived';
      await api.updateEvent(evt.id, { status: nextStatus });
      onToast(
        'info',
        nextStatus === 'archived'
          ? `Archived "${evt.title}" (historical records preserved).`
          : `Restored "${evt.title}" to draft.`
      );
      onEventsChanged();
    } catch (err: any) {
      onToast('error', err.message || 'Could not update archive state.');
    }
  };

  const handleBulkStatus = async (action: 'publish' | 'draft' | 'archive' | 'cancel' | 'complete') => {
    if (selectedIds.length === 0) return;
    try {
      const res = await api.bulkEventAction(selectedIds, action);
      onToast('success', `Updated ${res.updatedCount} event(s).`);
      setSelectedIds([]);
      onEventsChanged();
    } catch (err: any) {
      onToast('error', err.message || 'Bulk update failed.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteEvent(confirmDeleteTarget.id);
      onToast('info', `Deleted "${confirmDeleteTarget.title}".`);
      setConfirmDeleteTarget(null);
      onEventsChanged();
    } catch (err: any) {
      onToast('error', err.message || 'Could not delete event.');
    } finally {
      setDeleting(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCategoryName.trim();
    if (!trimmed || savingCategory) return;
    setSavingCategory(true);
    try {
      const res = await api.createCategory({ name: trimmed, isActive: true });
      const next = Array.isArray(res.categories) ? res.categories : [...categories, res.category];
      onCategoriesChange?.(next);
      setNewCategoryName('');
      onToast('success', `Added category "${res.category.name}".`);
    } catch (err: any) {
      onToast('error', err.message || 'Could not add category.');
    } finally {
      setSavingCategory(false);
    }
  };

  const handleToggleCategory = async (cat: EventCategoryItem) => {
    try {
      const res = await api.updateCategory(cat.id, { isActive: !cat.isActive });
      const next = Array.isArray(res.categories)
        ? res.categories
        : categories.map((c) => (c.id === cat.id ? res.category : c));
      onCategoriesChange?.(next);
    } catch (err: any) {
      onToast('error', err.message || 'Could not update category.');
    }
  };

  const handleDeleteCategory = async (cat: EventCategoryItem) => {
    try {
      const res = await api.deleteCategory(cat.id);
      const next = Array.isArray(res.categories)
        ? res.categories
        : categories.filter((c) => c.id !== cat.id);
      onCategoriesChange?.(next);
      onToast('info', `Removed category "${cat.name}".`);
    } catch (err: any) {
      onToast('error', err.message || 'Could not delete category.');
    }
  };

  const handleAddAudience = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newAudienceName.trim();
    if (!trimmed || savingAudience) return;
    setSavingAudience(true);
    try {
      const res = await api.createAudience({ name: trimmed, isActive: true });
      const next = Array.isArray(res.audiences) ? res.audiences : [...audiences, res.audience];
      onAudiencesChange?.(next);
      setNewAudienceName('');
      onToast('success', `Added audience "${res.audience.name}".`);
    } catch (err: any) {
      onToast('error', err.message || 'Could not add audience.');
    } finally {
      setSavingAudience(false);
    }
  };

  const handleDeleteAudience = async (aud: EventAudienceItem) => {
    try {
      const res = await api.deleteAudience(aud.id);
      const next = Array.isArray(res.audiences)
        ? res.audiences
        : audiences.filter((a) => a.id !== aud.id);
      onAudiencesChange?.(next);
      onToast('info', `Removed audience "${aud.name}".`);
    } catch (err: any) {
      onToast('error', err.message || 'Could not delete audience.');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = events.filter((e) => {
      if (statusFilter !== 'all' && e.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && e.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.venue.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        (e.targetAudience || '').toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'sold_desc') return b.soldTickets - a.soldTickets;
      if (sortBy === 'revenue_desc') return b.soldTickets * b.price - a.soldTickets * a.price;
      if (sortBy === 'title_asc') return a.title.localeCompare(b.title);
      return a.date.localeCompare(b.date);
    });
  }, [events, search, statusFilter, categoryFilter, sortBy]);

  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, categoryFilter, sortBy]);

  if ((mode === 'publish' || editingEvent) && canManage) {
    const selectCategories = Array.from(new Set([...categoryNames, category].filter(Boolean)));
    return (
      <PageStage className="space-y-6 max-w-4xl">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            {(editingEvent || onBackToManage) && (
              <button
                type="button"
                onClick={editingEvent ? resetForm : onBackToManage}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] mb-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Event Management
              </button>
            )}
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
              {editingEvent ? `Edit Event: ${editingEvent.title}` : 'Create & Publish Event'}
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Published events appear immediately in the discovery marketplace and member dashboard.
            </p>
          </div>
          {editingEvent && (
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2 rounded-xl border border-[var(--surface-border)] text-xs font-semibold"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSaveEvent} className="rounded-3xl border de-surface p-6 space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Event Title
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Addis Summer Jazz Festival"
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm border"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm border"
              >
                {selectCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-4 rounded-2xl border border-[var(--surface-border)] de-surface-subtle space-y-2.5">
            <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)]">
              Target Audience
            </label>
            <input
              type="text"
              required
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              placeholder="e.g. Everyone / Open to All"
              className="w-full h-11 px-3.5 rounded-xl de-input text-sm border"
            />
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {audienceNames.map((aud) => (
                <button
                  key={aud}
                  type="button"
                  onClick={() => setTargetAudience(aud)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                    targetAudience === aud
                      ? 'de-bg-accent border-transparent'
                      : 'border-[var(--surface-border)] de-surface text-[var(--text-secondary)] hover:border-[var(--accent)]'
                  }`}
                >
                  {aud}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Subtitle / Tagline
            </label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Short one-line headline"
              className="w-full h-11 px-3.5 rounded-xl de-input text-sm border"
            />
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Full Event Description
            </label>
            <textarea
              rows={4}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Schedule highlights, performers, entry rules..."
              className="w-full p-3.5 rounded-xl de-input text-sm border"
            />
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Start Date
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => {
                  const next = e.target.value;
                  setDate(next);
                  if (!endDate || endDate < next) setEndDate(next);
                }}
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm border"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Start Time
              </label>
              <input
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm border"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                End Date
              </label>
              <input
                type="date"
                required
                min={date || undefined}
                value={endDate || date}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm border"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                End Time
              </label>
              <input
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm border"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Venue Name
              </label>
              <input
                type="text"
                required
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="Millennium Hall"
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm border"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                City
              </label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm border"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Ticket Price (ETB)
              </label>
              <input
                type="number"
                min="0"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl de-input font-mono text-sm border"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Ticket Quantity
              </label>
              <input
                type="number"
                min="1"
                required
                value={totalTickets}
                onChange={(e) => setTotalTickets(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl de-input font-mono text-sm border"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Organizer
              </label>
              <input
                type="text"
                value={organizerName}
                onChange={(e) => setOrganizerName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm border"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Contact
              </label>
              <input
                type="text"
                value={organizerContact}
                onChange={(e) => setOrganizerContact(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm border"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="grid sm:grid-cols-2 gap-4 items-center">
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Event Poster Image
                </label>
                <label className="flex items-center justify-center gap-2 h-24 rounded-2xl border border-dashed border-[var(--surface-border)] hover:border-[var(--accent)] cursor-pointer text-xs text-[var(--text-muted)]">
                  <Upload className="w-4 h-4 de-text-accent" />
                  <span>{uploadingPoster ? 'Uploading poster...' : 'Upload custom event poster'}</span>
                  <input type="file" accept="image/*" onChange={handlePosterUpload} className="hidden" />
                </label>
              </div>
              <div className="aspect-[16/9] max-h-28 rounded-xl overflow-hidden border border-[var(--surface-border)]">
                <img
                  src={resolveMediaUrl(posterUrl)}
                  alt="Event poster preview"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            {posterProgress && <UploadProgressBar progress={posterProgress} compact />}
          </div>

          <div className="space-y-3 pt-2 border-t border-[var(--surface-border)]">
            <div className="grid sm:grid-cols-2 gap-4 items-center">
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Event Promo Video (&lt; 5 Min · Auto-Loops)
                </label>
                <label className="flex flex-col items-center justify-center gap-1.5 h-28 px-4 rounded-2xl border border-dashed border-[var(--surface-border)] hover:border-[var(--accent)] cursor-pointer text-xs text-[var(--text-secondary)] text-center">
                  <Film className="w-4 h-4 de-text-accent" />
                  <span className="font-medium">
                    {uploadingVideo
                      ? 'Validating & uploading video...'
                      : videoUrl
                        ? 'Replace Event Promo Video'
                        : 'Upload promo video (.mp4, .mov, .webm)'}
                  </span>
                  <input
                    type="file"
                    accept="video/*,.mp4,.mov,.webm,.mkv,.avi,.m4v,.ogv"
                    onChange={handleVideoUpload}
                    className="hidden"
                  />
                </label>
              </div>
              {videoUrl ? (
                <div className="space-y-2">
                  <div className="relative aspect-video max-h-36 rounded-xl overflow-hidden border border-[var(--surface-border)] bg-black">
                    <video
                      src={resolveMediaUrl(videoUrl)}
                      autoPlay
                      muted
                      loop
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
                    <span>
                      {videoDurationSeconds ? `Duration: ${videoDurationSeconds}s` : 'Auto-loop video ready'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setVideoUrl('');
                        setVideoDurationSeconds(undefined);
                      }}
                      className="text-red-400 hover:underline inline-flex items-center gap-1"
                    >
                      <X className="w-3 h-3" /> Remove
                    </button>
                  </div>
                </div>
              ) : (
                <div className="h-28 rounded-xl border border-[var(--surface-border)] de-surface-subtle flex items-center justify-center text-xs text-[var(--text-muted)]">
                  No promo video attached (optional)
                </div>
              )}
            </div>
            {videoProgress && (
              <UploadProgressBar
                progress={videoProgress}
                onCancel={() => videoAbortRef.current?.abort()}
              />
            )}
          </div>

          <div className="grid sm:grid-cols-3 gap-4 items-end pt-2 border-t border-[var(--surface-border)]">
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Publication Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as EventStatus)}
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm border"
              >
                <option value="published">Publish Immediately</option>
                <option value="draft">Save as Draft</option>
                <option value="scheduled">Schedule Publication</option>
                {editingEvent && <option value="completed">Completed</option>}
                {editingEvent && <option value="cancelled">Cancelled</option>}
                {editingEvent && <option value="archived">Archived</option>}
              </select>
            </div>

            {status === 'scheduled' && (
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Publish Date &amp; Time
                </label>
                <input
                  type="datetime-local"
                  required
                  value={scheduledPublishAt}
                  onChange={(e) => setScheduledPublishAt(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl de-input text-xs border"
                />
              </div>
            )}

            <label className="flex items-center gap-2.5 h-11 text-sm text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
              />
              Feature on User Dashboard
            </label>
          </div>

          <div className="grid sm:grid-cols-3 gap-4 items-end pt-2 border-t border-[var(--surface-border)]">
            <label className="flex items-center gap-2.5 h-11 text-xs font-semibold text-[var(--text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={isSponsored}
                onChange={(e) => setIsSponsored(e.target.checked)}
              />
              Promoted / Partner Event
            </label>
            {isSponsored && (
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Sponsor Label
                </label>
                <input
                  type="text"
                  value={sponsorLabel}
                  onChange={(e) => setSponsorLabel(e.target.value)}
                  placeholder="Sponsored Partner"
                  maxLength={60}
                  className="w-full h-11 px-3.5 rounded-xl de-input text-xs border"
                />
              </div>
            )}
            <div>
              <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Platform Service Fee (%)
              </label>
              <input
                type="number"
                min={0}
                max={25}
                step={0.5}
                value={serviceFeePercent}
                onChange={(e) => setServiceFeePercent(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl de-input font-mono text-xs border"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving || uploadingPoster || uploadingVideo}
            className="min-h-[46px] px-6 rounded-xl de-bg-accent font-semibold text-sm inline-flex items-center gap-2 disabled:opacity-50"
          >
            <Calendar className="w-4 h-4" />
            {saving ? 'Saving...' : editingEvent ? 'Update Event' : 'Save Event'}
          </button>
        </form>
      </PageStage>
    );
  }

  return (
    <PageStage className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] de-text-accent font-semibold">
            EVENTS &amp; CATALOG OPERATIONS
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
            Event Management
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Publish, duplicate, schedule, archive, analyze attendance, and manage categories &amp; audiences.
          </p>
        </div>
        {canManage && (
          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setShowTaxonomies((v) => !v)}
              className="min-h-[42px] px-4 rounded-xl border border-[var(--surface-border)] de-surface text-xs font-semibold inline-flex items-center gap-2 hover:border-[var(--accent)]"
            >
              <Tag className="w-4 h-4 de-text-accent" />
              {showTaxonomies ? 'Hide Categories' : 'Categories & Audiences'}
            </button>
            <button
              type="button"
              onClick={onSwitchToPublish}
              className="min-h-[42px] px-4 rounded-xl de-bg-accent font-semibold text-xs inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              New Event
            </button>
          </div>
        )}
      </div>

      {showTaxonomies && canManage && (
        <div className="grid lg:grid-cols-2 gap-6 animate-fade-in">
          <div className="rounded-3xl border de-surface p-5 space-y-4">
            <h3 className="font-display font-bold text-base flex items-center gap-2">
              <Tag className="w-4 h-4 de-text-accent" />
              Event Categories ({categories.length})
            </h3>
            <form onSubmit={handleAddCategory} className="flex gap-2">
              <input
                type="text"
                required
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="New category name"
                className="flex-1 h-10 px-3 rounded-xl de-input text-xs border"
              />
              <button
                type="submit"
                disabled={savingCategory}
                className="h-10 px-4 rounded-xl de-bg-accent text-xs font-semibold"
              >
                {savingCategory ? 'Adding...' : 'Add'}
              </button>
            </form>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs"
                >
                  <span className={cat.isActive ? 'font-semibold' : 'line-through text-[var(--text-muted)]'}>
                    {cat.name}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleToggleCategory(cat)}
                      className="px-2 py-1 rounded-lg border border-[var(--surface-border)] de-surface text-[11px] font-semibold"
                    >
                      {cat.isActive ? 'Active' : 'Hidden'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(cat)}
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border de-surface p-5 space-y-4">
            <h3 className="font-display font-bold text-base flex items-center gap-2">
              <Users className="w-4 h-4 de-text-accent" />
              Target Audiences ({audiences.length})
            </h3>
            <form onSubmit={handleAddAudience} className="flex gap-2">
              <input
                type="text"
                required
                value={newAudienceName}
                onChange={(e) => setNewAudienceName(e.target.value)}
                placeholder="e.g. VIP & Sponsors"
                className="flex-1 h-10 px-3 rounded-xl de-input text-xs border"
              />
              <button
                type="submit"
                disabled={savingAudience}
                className="h-10 px-4 rounded-xl de-bg-accent text-xs font-semibold"
              >
                {savingAudience ? 'Adding...' : 'Add'}
              </button>
            </form>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {audiences.map((aud) => (
                <div
                  key={aud.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs"
                >
                  <span className="font-semibold">{aud.name}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteAudience(aud)}
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <AdminDataToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search events, venues, audiences..."
        filters={[
          {
            id: 'status',
            label: 'Status',
            value: statusFilter,
            onChange: setStatusFilter,
            options: [
              { value: 'all', label: 'All' },
              { value: 'published', label: 'Published' },
              { value: 'scheduled', label: 'Scheduled' },
              { value: 'draft', label: 'Draft' },
              { value: 'completed', label: 'Completed' },
              { value: 'cancelled', label: 'Cancelled' },
              { value: 'archived', label: 'Archived' },
            ],
          },
          {
            id: 'category',
            label: 'Category',
            value: categoryFilter,
            onChange: setCategoryFilter,
            options: [
              { value: 'all', label: 'All' },
              ...Array.from(new Set(events.map((e) => e.category))).map((c) => ({
                value: c,
                label: c,
              })),
            ],
          },
        ]}
        sortValue={sortBy}
        onSortChange={setSortBy}
        sortOptions={[
          { value: 'date_asc', label: 'Upcoming Date' },
          { value: 'sold_desc', label: 'Most Tickets Sold' },
          { value: 'revenue_desc', label: 'Highest Revenue' },
          { value: 'title_asc', label: 'Title A–Z' },
        ]}
        onExportCsv={() =>
          exportRowsToCsv(
            `dynamic-events-${new Date().toISOString().split('T')[0]}.csv`,
            ['ID', 'Title', 'Category', 'Date', 'Venue', 'City', 'Status', 'Price', 'Sold', 'Capacity', 'Revenue', 'Views'],
            filtered.map((e) => [
              e.id,
              e.title,
              e.category,
              e.date,
              e.venue,
              e.city,
              e.status,
              e.price,
              e.soldTickets,
              e.totalTickets,
              e.soldTickets * e.price,
              e.viewsCount ?? 0,
            ])
          )
        }
        selectedCount={canManage ? selectedIds.length : 0}
        onClearSelection={() => setSelectedIds([])}
        bulkActions={
          canManage
            ? [
                { id: 'publish', label: 'Publish', tone: 'accent', onClick: () => handleBulkStatus('publish') },
                { id: 'draft', label: 'Move to Draft', onClick: () => handleBulkStatus('draft') },
                { id: 'archive', label: 'Archive', onClick: () => handleBulkStatus('archive') },
                { id: 'cancel', label: 'Cancel', tone: 'danger', onClick: () => handleBulkStatus('cancel') },
              ]
            : []
        }
      />

      <div className="space-y-3">
        {paginated.length === 0 ? (
          <div className="p-10 rounded-3xl border de-surface text-center text-xs text-[var(--text-muted)]">
            No events match your current filters.
          </div>
        ) : (
          paginated.map((evt) => {
            const eventRevenue = evt.soldTickets * evt.price;
            const sellPct =
              evt.totalTickets > 0 ? Math.min(100, Math.round((evt.soldTickets / evt.totalTickets) * 100)) : 0;
            const selected = selectedIds.includes(evt.id);

            return (
              <div
                key={evt.id}
                className={`p-4 sm:p-5 rounded-2xl border de-surface flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  selected ? 'border-[var(--accent)]' : ''
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {canManage && (
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() =>
                        setSelectedIds((prev) =>
                          prev.includes(evt.id) ? prev.filter((x) => x !== evt.id) : [...prev, evt.id]
                        )
                      }
                      aria-label={`Select ${evt.title}`}
                    />
                  )}
                  <img
                    src={resolveMediaUrl(evt.posterUrl)}
                    alt={evt.title}
                    loading="lazy"
                    className="w-20 h-14 rounded-xl object-cover shrink-0 border border-[var(--surface-border)]"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase">
                      <span
                        className={`font-bold ${
                          evt.status === 'published'
                            ? 'text-emerald-400'
                            : evt.status === 'scheduled'
                              ? 'de-text-accent'
                              : evt.status === 'archived'
                                ? 'text-amber-400'
                                : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {evt.status}
                      </span>
                      <span className="text-[var(--text-muted)]">·</span>
                      <span className="text-[var(--text-muted)]">{evt.category}</span>
                      {evt.isFeatured && (
                        <>
                          <span className="text-[var(--text-muted)]">·</span>
                          <span className="de-text-accent font-semibold">FEATURED</span>
                        </>
                      )}
                    </div>
                    <h3 className="font-display font-bold text-base truncate">{evt.title}</h3>
                    <div className="text-xs text-[var(--text-muted)] truncate">
                      {formatEventSchedule(evt.date, evt.time, evt.endDate, evt.endTime).rangeLabel} ·{' '}
                      {evt.venue}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between lg:justify-end gap-4 pt-3 lg:pt-0 border-t lg:border-t-0 border-[var(--surface-border)]">
                  <div className="text-left lg:text-right text-xs">
                    <div className="text-[var(--text-muted)]">
                      {sellPct}% sold ({evt.soldTickets}/{evt.totalTickets})
                    </div>
                    <div className="font-mono font-bold tabular-nums de-text-accent">
                      {formatMoney(eventRevenue, evt.currency)}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAnalyticsEvent(evt)}
                      className="h-9 px-3 rounded-lg border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)]"
                    >
                      <BarChart3 className="w-3.5 h-3.5 de-text-accent" />
                      Stats
                    </button>
                    {canManage && (
                      <>
                        <button
                          type="button"
                          onClick={() => togglePublish(evt)}
                          className="h-9 px-3 rounded-lg border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)]"
                        >
                          {evt.status === 'published' ? (
                            <>
                              <EyeOff className="w-3.5 h-3.5" /> Draft
                            </>
                          ) : (
                            <>
                              <Eye className="w-3.5 h-3.5" /> Publish
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(evt)}
                          className="h-9 px-3 rounded-lg border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)]"
                          title="Duplicate event as draft"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          Duplicate
                        </button>
                        <button
                          type="button"
                          onClick={() => handleArchiveToggle(evt)}
                          className="h-9 px-3 rounded-lg border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)]"
                        >
                          <Archive className="w-3.5 h-3.5" />
                          {evt.status === 'archived' ? 'Restore' : 'Archive'}
                        </button>
                        <button
                          type="button"
                          onClick={() => loadIntoForm(evt)}
                          className="h-9 px-3 rounded-lg border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)]"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Edit
                        </button>
                      </>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteTarget(evt)}
                        className="h-9 w-9 rounded-lg border border-red-500/30 text-red-400 inline-flex items-center justify-center hover:bg-red-500/10"
                        aria-label={`Delete ${evt.title}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <AdminPaginationBar
        page={page}
        pageSize={pageSize}
        totalItems={filtered.length}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
      />

      {/* Event Analytics & Attendance Drawer */}
      {analyticsEvent && (
        <div
          className="fixed inset-0 z-50 de-modal-backdrop flex items-center justify-center p-4"
          onClick={() => setAnalyticsEvent(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl border de-modal p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-mono uppercase tracking-widest de-text-accent">
                  Event Telemetry
                </p>
                <h3 className="font-display font-bold text-lg">{analyticsEvent.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setAnalyticsEvent(null)}
                className="w-8 h-8 rounded-lg de-surface-subtle flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl border border-[var(--surface-border)] de-surface-subtle">
                <div className="text-[var(--text-muted)]">Gross Ticket Sales</div>
                <div className="font-mono text-lg font-bold de-text-accent tabular-nums">
                  {formatMoney(analyticsEvent.soldTickets * analyticsEvent.price, analyticsEvent.currency)}
                </div>
              </div>
              <div className="p-3.5 rounded-2xl border border-[var(--surface-border)] de-surface-subtle">
                <div className="text-[var(--text-muted)]">Capacity Sold / Pending</div>
                <div className="font-mono text-lg font-bold tabular-nums">
                  {analyticsEvent.soldTickets} / {analyticsEvent.totalTickets} ({analyticsEvent.pendingTickets} pending)
                </div>
              </div>
              <div className="p-3.5 rounded-2xl border border-[var(--surface-border)] de-surface-subtle">
                <div className="text-[var(--text-muted)]">Page Views &amp; Saves</div>
                <div className="font-mono text-base font-bold tabular-nums">
                  {analyticsEvent.viewsCount ?? 0} views · {analyticsEvent.savesCount ?? 0} saves
                </div>
              </div>
              <div className="p-3.5 rounded-2xl border border-[var(--surface-border)] de-surface-subtle">
                <div className="text-[var(--text-muted)]">Shares &amp; Conversion</div>
                <div className="font-mono text-base font-bold tabular-nums">
                  {analyticsEvent.sharesCount ?? 0} shares ·{' '}
                  {analyticsEvent.viewsCount
                    ? `${Math.round((analyticsEvent.soldTickets / Math.max(1, analyticsEvent.viewsCount)) * 1000) / 10}%`
                    : '0%'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <AdminConfirmModal
        open={Boolean(confirmDeleteTarget)}
        title="Delete Event"
        description={`Delete "${confirmDeleteTarget?.title || ''}"? Events with existing ticket orders cannot be deleted (archive them instead).`}
        confirmLabel="Delete Event"
        severity="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteTarget(null)}
      />
    </PageStage>
  );
};
