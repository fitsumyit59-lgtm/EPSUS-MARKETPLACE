import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Bookmark,
  Calendar,
  Check,
  Copy,
  CreditCard,
  Eye,
  MapPin,
  Minus,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  Sparkles,
  Upload,
  User as UserIcon,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  AdCampaignItem,
  EventCategoryItem,
  EventItem,
  PaymentMethod,
  PlatformSettings,
  TicketOrder,
  User,
} from '../types';
import { api, createIdempotencyKey } from '../services/api';
import {
  formatEventSchedule,
  formatMoney,
  isEventEnded,
  prepareMediaForUpload,
  resolveMediaUrl,
} from '../lib/media';
import { LiveCountdown } from '../components/LiveCountdown';
import { AdSlot } from '../components/AdSlot';
import { UploadProgressBar, UploadProgressState } from '../components/UploadProgressBar';
import { useOverlayDismiss } from '../lib/navigation';
import { SpotlightCard } from '../components/MotionPrimitives';

interface ExploreEventsViewProps {
  user: User;
  events: EventItem[];
  categories?: EventCategoryItem[];
  paymentMethods: PaymentMethod[];
  settings: PlatformSettings;
  ads?: AdCampaignItem[];
  isAuthenticated?: boolean;
  selectedEvent: EventItem | null;
  search: string;
  category: string;
  sortBy: 'date' | 'price-asc' | 'price-desc';
  onSearchChange: (val: string) => void;
  onCategoryChange: (val: string) => void;
  onSortByChange: (val: 'date' | 'price-asc' | 'price-desc') => void;
  onSelectEvent: (event: EventItem | null) => void;
  onBackFromDetail?: () => void;
  backLabel?: string;
  onOrderSubmitted: (order: TicketOrder) => void;
  onGoToTickets: (subTab?: 'passes' | 'orders') => void;
  onUserUpdated?: (user: User) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const ExploreEventsView: React.FC<ExploreEventsViewProps> = ({
  user,
  events,
  categories: configuredCategories,
  paymentMethods,
  settings,
  ads = [],
  isAuthenticated = true,
  selectedEvent,
  search,
  category,
  sortBy,
  onSearchChange,
  onCategoryChange,
  onSortByChange,
  onSelectEvent,
  onBackFromDetail,
  backLabel,
  onOrderSubmitted,
  onGoToTickets,
  onUserUpdated,
  onToast,
}) => {
  const [quantity, setQuantity] = useState(1);
  const [selectedPmId, setSelectedPmId] = useState<string>(paymentMethods[0]?.id || '');
  const [transactionRef, setTransactionRef] = useState('');
  const [payerName, setPayerName] = useState(user.fullName);
  const [payerPhone, setPayerPhone] = useState(user.phone);
  const [proofUrl, setProofUrl] = useState('');
  const [proofFileName, setProofFileName] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofProgress, setProofProgress] = useState<UploadProgressState | null>(null);
  const [onlySaved, setOnlySaved] = useState(false);
  const [togglingSaveId, setTogglingSaveId] = useState<string | null>(null);
  const [togglingFollow, setTogglingFollow] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedOrder, setSubmittedOrder] = useState<TicketOrder | null>(null);
  const [copiedKey, setCopiedKey] = useState('');
  const [visibleCount, setVisibleCount] = useState(12);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const orderIdempotencyKeyRef = useRef<string>(createIdempotencyKey('order'));
  const proofAbortRef = useRef<AbortController | null>(null);
  const trackedViewIdRef = useRef<string | null>(null);

  useOverlayDismiss(confirmDiscardOpen, () => setConfirmDiscardOpen(false));

  useEffect(() => {
    setVisibleCount(12);
  }, [search, category, sortBy, onlySaved]);

  const prevEventIdRef = useRef<string | null>(null);
  useEffect(() => {
    const nextId = selectedEvent?.id || null;
    if (nextId && nextId !== prevEventIdRef.current) {
      orderIdempotencyKeyRef.current = createIdempotencyKey('order');
      setQuantity(1);
      setTransactionRef('');
      setPayerName(user.fullName);
      setPayerPhone(user.phone);
      setProofUrl('');
      setProofFileName('');
      setSubmittedOrder(null);
      setSelectedPmId(paymentMethods[0]?.id || '');
      if (trackedViewIdRef.current !== nextId) {
        trackedViewIdRef.current = nextId;
        api.trackEventView(nextId).catch(() => {});
      }
    }
    prevEventIdRef.current = nextId;
  }, [selectedEvent?.id, paymentMethods, user.fullName, user.phone]);

  const publishedEvents = useMemo(
    () => events.filter((e) => e.status === 'published'),
    [events]
  );

  const categories = useMemo(() => {
    const dynamicNames = (configuredCategories || [])
      .filter((c) => c.isActive)
      .map((c) => c.name);
    const eventNames = publishedEvents.map((e) => e.category);
    return ['All', ...Array.from(new Set([...dynamicNames, ...eventNames].filter(Boolean)))];
  }, [configuredCategories, publishedEvents]);

  const savedSet = useMemo(() => new Set(user.savedEventIds || []), [user.savedEventIds]);
  const followedSet = useMemo(() => new Set(user.followedOrganizers || []), [user.followedOrganizers]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = publishedEvents.filter((e) => {
      if (onlySaved && !savedSet.has(e.id)) return false;
      if (category !== 'All' && e.category !== category) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.venue.toLowerCase().includes(q) ||
        e.city.toLowerCase().includes(q) ||
        e.organizerName.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        (e.targetAudience || '').toLowerCase().includes(q)
      );
    });
    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.price - a.price);
    return [...list].sort((a, b) => a.date.localeCompare(b.date));
  }, [publishedEvents, search, category, sortBy, onlySaved, savedSet]);

  const activePaymentMethod = useMemo(() => {
    return paymentMethods.find((m) => m.id === selectedPmId) || paymentMethods[0] || null;
  }, [paymentMethods, selectedPmId]);

  const hasBetweenAd = useMemo(
    () =>
      (ads || []).some(
        (a) =>
          a.status === 'active' &&
          Array.isArray(a.placements) &&
          a.placements.includes('explore_between')
      ),
    [ads]
  );

  const handleNavigateEventById = (eventId: string) => {
    const found = events.find((ev) => ev.id === eventId);
    if (found) onSelectEvent(found);
  };

  const hasUnsavedDraft = Boolean(
    selectedEvent && !submittedOrder && (transactionRef.trim() || proofUrl)
  );

  const performBack = () => {
    setSubmittedOrder(null);
    setConfirmDiscardOpen(false);
    if (onBackFromDetail) {
      onBackFromDetail();
    } else {
      onSelectEvent(null);
    }
  };

  const handleBackRequest = () => {
    if (hasUnsavedDraft) {
      setConfirmDiscardOpen(true);
      return;
    }
    performBack();
  };

  const handleCopy = (label: string, val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedKey(label);
    setTimeout(() => setCopiedKey(''), 1800);
  };

  const handleProofFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    proofAbortRef.current?.abort();
    const controller = new AbortController();
    proofAbortRef.current = controller;
    setUploadingProof(true);
    setProofProgress({
      percent: 0,
      loaded: 0,
      total: file.size,
      fileName: file.name,
      label: `Uploading ${file.name}`,
    });
    try {
      const dataUrl = await prepareMediaForUpload(file, 'proofs');
      const uploaded = await api.uploadMedia(dataUrl, 'proofs', file.name, {
        signal: controller.signal,
        onProgress: (info) =>
          setProofProgress({
            percent: info.percent,
            loaded: info.loaded,
            total: info.total,
            fileName: file.name,
            label: `Uploading ${file.name}`,
          }),
      });
      setProofUrl(uploaded.url);
      setProofFileName(file.name);
      onToast('success', 'Payment proof uploaded.');
    } catch (err: any) {
      if (!String(err?.message || '').toLowerCase().includes('cancel')) {
        onToast('error', err.message || 'Failed to upload payment proof.');
      } else {
        onToast('info', 'Upload cancelled.');
      }
    } finally {
      setUploadingProof(false);
      setProofProgress(null);
      proofAbortRef.current = null;
    }
  };

  const handleToggleSave = async (evtId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (togglingSaveId) return;
    setTogglingSaveId(evtId);
    try {
      const res = await api.toggleSaveEvent(evtId);
      onUserUpdated?.(res.user);
      onToast('info', res.saved ? 'Saved to your wishlist.' : 'Removed from saved events.');
    } catch (err: any) {
      onToast('error', err.message || 'Could not update saved event.');
    } finally {
      setTogglingSaveId(null);
    }
  };

  const handleShareEvent = async (evt: EventItem, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const base = typeof window !== 'undefined' ? window.location.origin : '';
    const refPart = user.referralCode ? `?ref=${encodeURIComponent(user.referralCode)}` : '';
    const shareUrl = `${base}/${refPart}#explore?event=${encodeURIComponent(evt.id)}`;
    let shared = false;
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({
          title: evt.title,
          text: `${evt.title} · ${evt.venue} (${evt.city})`,
          url: shareUrl,
        });
        shared = true;
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
    }
    if (!shared) {
      try {
        await navigator.clipboard?.writeText(shareUrl);
        onToast('success', 'Invite & event link copied! (+5 loyalty points)');
        shared = true;
      } catch {
        onToast('error', 'Could not copy share link.');
      }
    }
    if (shared) {
      await api.trackEventShare(evt.id).catch(() => {});
    }
  };

  const handleToggleFollowOrganizer = async (organizerName: string) => {
    if (!organizerName || togglingFollow) return;
    setTogglingFollow(true);
    try {
      const res = await api.toggleFollowOrganizer(organizerName);
      onUserUpdated?.(res.user);
      onToast(
        'info',
        res.following
          ? `Following ${organizerName}. You'll get updates on their new drops.`
          : `Unfollowed ${organizerName}.`
      );
    } catch (err: any) {
      onToast('error', err.message || 'Could not update organizer follow.');
    } finally {
      setTogglingFollow(false);
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent || submitting) return;
    if (!activePaymentMethod) {
      onToast('error', 'No active payment method configured. Please contact support.');
      return;
    }
    if (!proofUrl) {
      onToast('error', 'Please upload your payment proof screenshot or receipt.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.createOrder(
        {
          eventId: selectedEvent.id,
          quantity,
          paymentMethodId: activePaymentMethod.id,
          transactionReference: transactionRef,
          payerName,
          payerPhone,
          proofUrl,
          proofFileName,
        },
        orderIdempotencyKeyRef.current
      );
      orderIdempotencyKeyRef.current = createIdempotencyKey('order');
      setSubmittedOrder(res.order);
      onOrderSubmitted(res.order);
      onToast('success', `Order ${res.order.orderNumber} submitted for admin verification.`);
    } catch (err: any) {
      onToast('error', err.message || 'Could not submit ticket order.');
    } finally {
      setSubmitting(false);
    }
  };

  if (selectedEvent) {
    const remaining = Math.max(
      0,
      selectedEvent.totalTickets - selectedEvent.soldTickets - (selectedEvent.pendingTickets || 0)
    );
    const maxAllowed = Math.min(remaining, settings.maxTicketsPerOrder || 10);
    const total = selectedEvent.price * quantity;
    const isSaved = savedSet.has(selectedEvent.id);
    const isFollowingOrganizer = followedSet.has(selectedEvent.organizerName);
    const sched = formatEventSchedule(
      selectedEvent.date,
      selectedEvent.time,
      selectedEvent.endDate,
      selectedEvent.endTime
    );

    return (
      <div className="space-y-6 animate-fade-in">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleBackRequest}
            className="min-h-[44px] px-3.5 -ml-2 rounded-xl inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]"
          >
            <ArrowLeft className="w-4 h-4" />
            {backLabel ? `Back to ${backLabel}` : 'Back to Explore Events'}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={togglingSaveId === selectedEvent.id}
              onClick={() => handleToggleSave(selectedEvent.id)}
              className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                isSaved
                  ? 'de-bg-accent-soft de-border-accent de-text-accent'
                  : 'de-surface border-[var(--surface-border)] hover:border-[var(--accent)]'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
              {isSaved ? 'Saved' : 'Save'}
            </button>

            <button
              type="button"
              onClick={() => handleShareEvent(selectedEvent)}
              className="min-h-[40px] px-3.5 rounded-xl border de-surface border-[var(--surface-border)] hover:border-[var(--accent)] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5 de-text-accent" />
              Share Invite
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-12 gap-8 items-start">
          {/* Left Event Showcase */}
          <div className="lg:col-span-7 space-y-6">
            <div className="relative aspect-[16/10] rounded-3xl overflow-hidden border border-[var(--surface-border)] bg-black shadow-2xl group">
              <img
                src={resolveMediaUrl(selectedEvent.posterUrl)}
                alt={selectedEvent.title}
                decoding="async"
                fetchPriority="high"
                className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
              <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent pointer-events-none" />
              <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-end justify-between gap-2 text-white">
                <div className="text-xs font-mono uppercase tracking-[0.2em] text-white/90">
                  {selectedEvent.category} · {selectedEvent.city}
                </div>
                {selectedEvent.targetAudience && (
                  <div className="text-xs font-mono font-bold px-3 py-1 rounded-lg bg-black/65 backdrop-blur-md border border-white/15">
                    For: {selectedEvent.targetAudience}
                  </div>
                )}
              </div>
            </div>

            {selectedEvent.videoUrl && (
              <div className="rounded-3xl overflow-hidden border de-surface shadow-lg relative bg-black">
                <video
                  src={resolveMediaUrl(selectedEvent.videoUrl)}
                  autoPlay
                  muted
                  loop
                  playsInline
                  disablePictureInPicture
                  controls={false}
                  controlsList="nodownload noplaybackrate nofullscreen"
                  onContextMenu={(e) => e.preventDefault()}
                  className="w-full aspect-video object-cover pointer-events-none select-none"
                />
                <div className="px-4 py-2.5 de-surface border-t border-[var(--surface-border)] flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
                  <span className="de-text-accent font-semibold uppercase tracking-wider">
                    Event Promo Reel
                  </span>
                  <span>Continuous Auto-Loop</span>
                </div>
              </div>
            )}

            <div className="space-y-4">
              {selectedEvent.isSponsored && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border de-border-accent de-bg-accent-soft text-[11px] font-mono font-bold de-text-accent">
                  <Sparkles className="w-3 h-3" />
                  {selectedEvent.sponsorLabel || 'Featured Partner'}
                </div>
              )}

              <h1 className="font-display text-3xl sm:text-4xl font-extrabold leading-tight text-balance">
                {selectedEvent.title}
              </h1>
              {selectedEvent.subtitle && (
                <p className="text-base text-[var(--text-secondary)] font-medium leading-relaxed">
                  {selectedEvent.subtitle}
                </p>
              )}

              {/* Genuine Social Proof Row */}
              <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                  <Users className="w-3.5 h-3.5 de-text-accent" />
                  <strong className="text-[var(--text-primary)]">{selectedEvent.soldTickets}</strong> attending
                </span>
                {(selectedEvent.savesCount || 0) > 0 && (
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <Bookmark className="w-3.5 h-3.5 de-text-accent" />
                    <strong className="text-[var(--text-primary)]">{selectedEvent.savesCount}</strong> saved
                  </span>
                )}
                {(selectedEvent.viewsCount || 0) > 0 && (
                  <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <Eye className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    {selectedEvent.viewsCount} views
                  </span>
                )}
                {remaining > 0 && remaining <= 15 && (
                  <span className="font-mono text-amber-400 font-semibold tabular-nums">
                    Only {remaining} passes remaining
                  </span>
                )}
              </div>

              <div className="pt-1 space-y-3">
                <LiveCountdown
                  date={selectedEvent.date}
                  time={selectedEvent.time}
                  endDate={selectedEvent.endDate}
                  endTime={selectedEvent.endTime}
                />
                <button
                  type="button"
                  onClick={() =>
                    document.getElementById('checkout-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                  className="lg:hidden w-full min-h-[46px] rounded-2xl de-bg-accent font-semibold text-sm flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-transform"
                >
                  Reserve Tickets · {formatMoney(selectedEvent.price, selectedEvent.currency)}
                </button>
              </div>

              <div className="grid sm:grid-cols-3 gap-4 py-4 border-y border-[var(--surface-border)] text-sm">
                <div className="flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 de-text-accent mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs text-[var(--text-muted)]">Schedule</div>
                    <div className="font-semibold text-xs mt-0.5">Starts: {sched.startLabel}</div>
                    <div className="text-xs text-[var(--text-muted)] font-mono mt-0.5">
                      Ends: {sched.endLabel}
                    </div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 de-text-accent mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs text-[var(--text-muted)]">Venue</div>
                    <div className="font-semibold text-sm">{selectedEvent.venue}</div>
                    <div className="text-xs text-[var(--text-muted)]">{selectedEvent.city}</div>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <UserIcon className="w-4 h-4 de-text-accent mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs text-[var(--text-muted)]">Organizer</div>
                    <div className="font-semibold text-sm truncate">{selectedEvent.organizerName}</div>
                    <div className="text-xs text-[var(--text-muted)] font-mono truncate">
                      {selectedEvent.organizerContact}
                    </div>
                    <button
                      type="button"
                      disabled={togglingFollow}
                      onClick={() => handleToggleFollowOrganizer(selectedEvent.organizerName)}
                      className={`mt-1.5 min-h-[28px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 transition-colors ${
                        isFollowingOrganizer
                          ? 'de-bg-accent-soft de-border-accent de-text-accent'
                          : 'border-[var(--surface-border)] hover:border-[var(--accent)]'
                      }`}
                    >
                      <UserPlus className="w-3 h-3" />
                      {isFollowingOrganizer ? 'Following' : 'Follow Organizer'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <h2 className="font-display text-lg font-bold">About This Event</h2>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
                  {selectedEvent.description}
                </p>
              </div>

              {selectedEvent.sponsors && selectedEvent.sponsors.length > 0 && (
                <div className="rounded-2xl border de-surface-subtle p-4 space-y-3">
                  <div className="text-[11px] font-mono uppercase tracking-[0.18em] de-text-accent">
                    Official Ticket Pass Partners
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {selectedEvent.sponsors.map((sp) => (
                      <div
                        key={sp.sponsorId}
                        className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-panel)] p-3 flex items-center gap-2.5"
                      >
                        {sp.logoUrl ? (
                          <img
                            src={resolveMediaUrl(sp.logoUrl)}
                            alt={sp.name}
                            className="w-8 h-8 rounded-lg object-contain bg-white p-0.5 shrink-0"
                          />
                        ) : (
                          <div
                            className="w-8 h-8 rounded-lg flex items-center justify-center font-display font-bold text-xs text-zinc-950 shrink-0"
                            style={{ backgroundColor: sp.accentColor || 'var(--accent)' }}
                          >
                            {sp.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">Sponsored by {sp.name}</div>
                          <div className="text-[11px] text-[var(--text-secondary)] truncate">
                            {sp.promoOffer || sp.tagline || `${sp.tier} Partner`}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Event Detail Safe Left-Column Ad Placement (Never near checkout/QR) */}
              <AdSlot
                ads={ads}
                placement="event_detail"
                variant="banner"
                isAuthenticated={isAuthenticated}
                onNavigateEvent={handleNavigateEventById}
                onToast={onToast}
              />
            </div>
          </div>

          {/* Right Contiguous Checkout Card */}
          <div
            id="checkout-panel"
            className="lg:col-span-5 lg:sticky lg:top-6 scroll-mt-20 rounded-3xl border de-surface p-4 sm:p-6 space-y-6 shadow-xl"
          >
            {submittedOrder ? (
              <div className="space-y-5 py-2 animate-fade-in">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
                  <Check className="w-6 h-6" />
                </div>
                <div className="space-y-1.5">
                  <div className="text-xs font-mono uppercase tracking-wider text-emerald-500 font-bold">
                    Payment Proof Submitted
                  </div>
                  <h2 className="font-display text-2xl font-bold">
                    Order {submittedOrder.orderNumber}
                  </h2>
                  <p className="text-sm text-[var(--text-secondary)]">
                    Administrators are reviewing your {submittedOrder.paymentMethodName} receipt. Your consolidated QR pass will unlock right after approval.
                  </p>
                </div>

                <div className="rounded-2xl border de-surface-subtle p-4 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Event</span>
                    <span className="font-semibold text-right">{submittedOrder.eventTitle}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Tickets Reserved</span>
                    <span className="font-mono font-semibold">{submittedOrder.quantity}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Total Submitted</span>
                    <span className="font-mono font-bold de-text-accent">
                      {formatMoney(submittedOrder.totalAmount, submittedOrder.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Reference</span>
                    <span className="font-mono">{submittedOrder.transactionReference}</span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() => onGoToTickets('orders')}
                    className="flex-1 h-12 rounded-xl de-bg-accent font-semibold text-sm"
                  >
                    Track in My Tickets
                  </button>
                  <button
                    type="button"
                    onClick={performBack}
                    className="h-12 px-4 rounded-xl border border-[var(--surface-border)] text-sm font-medium"
                  >
                    Browse More
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitOrder} className="space-y-5">
                <div className="flex items-start justify-between gap-4 border-b border-[var(--surface-border)] pb-4">
                  <div>
                    <div className="text-xs text-[var(--text-muted)]">Unit Price</div>
                    <div className="font-mono text-2xl font-bold tabular-nums">
                      {formatMoney(selectedEvent.price, selectedEvent.currency)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-[var(--text-muted)]">Availability</div>
                    <div
                      className={`font-mono text-sm font-bold tabular-nums ${
                        remaining > 0 ? 'text-emerald-500' : 'text-red-500'
                      }`}
                    >
                      {remaining > 0 ? `${remaining} / ${selectedEvent.totalTickets} left` : 'Sold Out'}
                    </div>
                  </div>
                </div>

                {/* Quantity Stepper */}
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold">Pass Quantity</div>
                    <div className="text-xs text-[var(--text-muted)]">
                      Consolidated into 1 group QR pass (max {maxAllowed})
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={quantity <= 1}
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="w-11 h-11 rounded-xl border border-[var(--surface-border)] flex items-center justify-center disabled:opacity-40 hover:border-[var(--accent)]"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="w-10 text-center font-mono font-bold text-base tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      disabled={quantity >= maxAllowed}
                      onClick={() => setQuantity((q) => Math.min(maxAllowed, q + 1))}
                      className="w-11 h-11 rounded-xl border border-[var(--surface-border)] flex items-center justify-center disabled:opacity-40 hover:border-[var(--accent)]"
                      aria-label="Increase quantity"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-2xl de-surface-subtle border space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-[var(--text-secondary)]">
                      Total Payable
                    </span>
                    <span className="font-mono text-xl font-bold tabular-nums de-text-accent">
                      {formatMoney(total, selectedEvent.currency)}
                    </span>
                  </div>
                  {(selectedEvent.serviceFeePercent || 0) > 0 && (
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] font-mono">
                      <span>Includes {selectedEvent.serviceFeePercent}% platform fee</span>
                      <span>
                        {formatMoney(
                          Math.round((total * (selectedEvent.serviceFeePercent || 0)) / 100),
                          selectedEvent.currency
                        )}
                      </span>
                    </div>
                  )}
                </div>

                {/* Payment Method Selector */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-[var(--text-secondary)]">
                      Payment Method
                    </label>
                    <span className="text-[11px] font-mono text-[var(--text-muted)]">
                      Manual Proof Review
                    </span>
                  </div>

                  {paymentMethods.length === 0 ? (
                    <div className="p-3 rounded-xl border border-red-500/30 bg-red-500/10 text-xs text-red-400">
                      No payment methods are currently active. Please contact event support.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      {paymentMethods.map((pm) => (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => setSelectedPmId(pm.id)}
                          className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-xs font-semibold ${
                            activePaymentMethod?.id === pm.id
                              ? 'de-border-accent de-bg-accent-soft'
                              : 'border-[var(--surface-border)] hover:border-[var(--accent)]'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <CreditCard className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{pm.name}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {activePaymentMethod && (
                    <div className="p-4 rounded-2xl border de-border-accent de-bg-accent-soft space-y-3 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-[var(--text-primary)]">
                            {activePaymentMethod.name}
                          </div>
                          <div className="text-[var(--text-secondary)]">
                            {activePaymentMethod.description}
                          </div>
                        </div>
                        <ShieldCheck className="w-4 h-4 de-text-accent shrink-0" />
                      </div>

                      <div className="space-y-1.5 pt-2 border-t border-[var(--surface-border)] text-[var(--text-primary)]">
                        <div className="flex items-center justify-between">
                          <span className="text-[var(--text-secondary)]">Account Name</span>
                          <span className="font-semibold">{activePaymentMethod.accountName}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[var(--text-secondary)]">Account / Phone</span>
                          <button
                            type="button"
                            onClick={() => handleCopy('acc', activePaymentMethod.accountNumber)}
                            className="inline-flex items-center gap-1.5 font-mono font-bold hover:de-text-accent"
                          >
                            {activePaymentMethod.accountNumber}
                            {copiedKey === 'acc' ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      {activePaymentMethod.instructions && (
                        <p className="text-[var(--text-primary)] leading-relaxed de-surface p-2.5 rounded-xl border">
                          {activePaymentMethod.instructions}
                        </p>
                      )}

                      {activePaymentMethod.qrImageUrl && (
                        <div className="pt-1">
                          <div className="text-[11px] uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
                            Scan Payment QR
                          </div>
                          <img
                            src={activePaymentMethod.qrImageUrl}
                            alt={`${activePaymentMethod.name} QR Code`}
                            loading="lazy"
                            decoding="async"
                            className="w-36 h-36 object-contain rounded-xl bg-white p-2 border border-[var(--surface-border)]"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Payment Proof Submission */}
                <div className="space-y-3 pt-1">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                        Payer Name
                      </label>
                      <input
                        type="text"
                        required
                        value={payerName}
                        onChange={(e) => setPayerName(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl de-input border text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                        Payer Phone
                      </label>
                      <input
                        type="tel"
                        required
                        value={payerPhone}
                        onChange={(e) => setPayerPhone(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl de-input border text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                      Transaction Reference / FT Code
                    </label>
                    <input
                      type="text"
                      required
                      value={transactionRef}
                      onChange={(e) => setTransactionRef(e.target.value)}
                      placeholder="e.g. FT261098471 or Telebirr TXN ID"
                      className="w-full h-11 px-3.5 rounded-xl de-input border font-mono text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                      Payment Screenshot / Receipt
                    </label>
                    <label className="flex items-center justify-center gap-2 min-h-[56px] px-4 rounded-xl border border-dashed border-[var(--surface-border)] hover:border-[var(--accent)] cursor-pointer text-xs text-[var(--text-secondary)]">
                      <Upload className="w-4 h-4 de-text-accent shrink-0" />
                      <span className="truncate">
                        {uploadingProof
                          ? 'Uploading proof...'
                          : proofFileName
                            ? `Uploaded: ${proofFileName}`
                            : 'Choose screenshot or PDF receipt'}
                      </span>
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        onChange={handleProofFileChange}
                        className="hidden"
                      />
                    </label>
                    {proofProgress && (
                      <div className="mt-2">
                        <UploadProgressBar
                          compact
                          progress={proofProgress}
                          onCancel={() => proofAbortRef.current?.abort()}
                        />
                      </div>
                    )}
                    {proofUrl && (
                      <div className="mt-2 flex items-center justify-between p-2 rounded-xl border de-surface-subtle">
                        <span className="text-xs text-emerald-500 font-semibold truncate">
                          Proof attached
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setProofUrl('');
                            setProofFileName('');
                          }}
                          className="p-1 text-[var(--text-muted)] hover:text-red-500"
                          aria-label="Remove proof"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={
                    remaining === 0 ||
                    isEventEnded(selectedEvent.date, selectedEvent.endDate, selectedEvent.endTime) ||
                    submitting ||
                    uploadingProof ||
                    !activePaymentMethod
                  }
                  className="w-full h-12 rounded-xl de-bg-accent disabled:opacity-50 font-semibold text-sm"
                >
                  {isEventEnded(selectedEvent.date, selectedEvent.endDate, selectedEvent.endTime)
                    ? 'Event Has Ended'
                    : remaining === 0
                      ? 'Sold Out'
                      : submitting
                        ? 'Submitting Order...'
                        : `Submit Payment Proof · ${formatMoney(total, selectedEvent.currency)}`}
                </button>
              </form>
            )}
          </div>
        </div>

        {/* Unsaved Draft Confirmation Modal */}
        {confirmDiscardOpen && (
          <div
            className="fixed inset-0 z-50 de-modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setConfirmDiscardOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl border de-modal p-5 sm:p-6 pb-safe space-y-4 animate-modal-reveal"
            >
              <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--surface-border)] mx-auto" />
              <h3 className="font-display text-lg font-bold">Leave unfinished checkout?</h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                You have attached payment proof or entered a transaction reference that has not been submitted yet.
              </p>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmDiscardOpen(false)}
                  className="min-h-[44px] px-4 rounded-xl de-bg-accent text-xs font-semibold"
                >
                  Keep Editing
                </button>
                <button
                  type="button"
                  onClick={performBack}
                  className="min-h-[44px] px-4 rounded-xl border border-[var(--surface-border)] text-xs font-semibold hover:border-[var(--accent)]"
                >
                  Leave Page
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--surface-border)] pb-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.2em] de-text-accent">
            Event Marketplace
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold mt-1">
            Explore Events
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Browse upcoming experiences, inspect schedules, and reserve passes.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search events, venues, audiences..."
              className="w-full sm:w-68 h-11 pl-10 pr-4 rounded-xl border de-input text-sm"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => onSortByChange(e.target.value as any)}
            className="h-11 px-3.5 rounded-xl border de-input text-sm"
          >
            <option value="date">Soonest First</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Category & Saved Wishlist Filter Row */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => setOnlySaved((v) => !v)}
          className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border inline-flex items-center gap-1.5 transition-colors ${
            onlySaved
              ? 'de-bg-accent-soft de-border-accent de-text-accent'
              : 'de-surface text-[var(--text-secondary)] hover:border-[var(--accent)]'
          }`}
        >
          <Bookmark className={`w-3.5 h-3.5 ${onlySaved ? 'fill-current' : ''}`} />
          Saved ({savedSet.size})
        </button>

        {categories.map((cat) => {
          const active = category === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => onCategoryChange(cat)}
              className={`relative min-h-[40px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                active
                  ? 'border-transparent text-[var(--accent-foreground)]'
                  : 'de-surface text-[var(--text-secondary)] hover:border-[var(--accent)]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="explore-cat-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl de-bg-accent -z-0"
                />
              )}
              <span className="relative z-10">{cat}</span>
            </button>
          );
        })}
      </div>

      {/* Contextual Discovery / Search / Category Ad Slot */}
      <AdSlot
        ads={ads}
        placement={
          search.trim()
            ? 'search_results'
            : category !== 'All'
              ? 'category_page'
              : 'explore_feed'
        }
        variant="banner"
        isAuthenticated={isAuthenticated}
        onNavigateEvent={handleNavigateEventById}
        onToast={onToast}
      />

      {filteredEvents.length === 0 ? (
        <div className="rounded-3xl border de-surface p-12 text-center space-y-3">
          <h3 className="font-display text-xl font-bold">No matching events found</h3>
          <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
            Try clearing your search keyword or switching back to all categories.
          </p>
          <button
            type="button"
            onClick={() => {
              onSearchChange('');
              onCategoryChange('All');
              setOnlySaved(false);
            }}
            className="min-h-[44px] px-5 rounded-xl de-bg-accent font-semibold text-sm"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          <div className="de-grid-4k">
            {filteredEvents.slice(0, visibleCount).map((evt, idx) => {
              const left = Math.max(0, evt.totalTickets - evt.soldTickets - (evt.pendingTickets || 0));
              const isSaved = savedSet.has(evt.id);
              return (
                <React.Fragment key={evt.id}>
                <SpotlightCard
                  onClick={() => onSelectEvent(evt)}
                  className="group cursor-pointer rounded-3xl border de-surface-specular de-card-lift flex flex-col"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-black relative">
                    <img
                      src={resolveMediaUrl(evt.posterUrl)}
                      alt={evt.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                      {evt.isSponsored ? (
                        <span className="text-[10px] font-mono uppercase tracking-wider px-2.5 py-1 rounded-lg bg-black/70 text-amber-300 border border-amber-400/30 backdrop-blur-sm">
                          {evt.sponsorLabel || 'Partner'}
                        </span>
                      ) : (
                        <span />
                      )}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => handleToggleSave(evt.id, e)}
                          className={`w-8 h-8 rounded-lg backdrop-blur-sm border flex items-center justify-center transition-colors ${
                            isSaved
                              ? 'bg-[var(--accent)] text-[var(--accent-foreground)] border-transparent'
                              : 'bg-black/60 text-white border-white/15 hover:bg-black/80'
                          }`}
                          aria-label={isSaved ? 'Remove from saved' : 'Save event'}
                        >
                          <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => handleShareEvent(evt, e)}
                          className="w-8 h-8 rounded-lg bg-black/60 text-white border border-white/15 backdrop-blur-sm flex items-center justify-center hover:bg-black/80"
                          aria-label="Share event link"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-white">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-white/90 truncate">
                        {evt.category}
                      </span>
                      <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-sm tabular-nums">
                        {formatMoney(evt.price, evt.currency)}
                      </span>
                    </div>
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <LiveCountdown
                          compact
                          date={evt.date}
                          time={evt.time}
                          endDate={evt.endDate}
                          endTime={evt.endTime}
                        />
                        {evt.soldTickets > 0 && (
                          <span className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                            {evt.soldTickets} going
                          </span>
                        )}
                      </div>
                      <h2 className="font-display text-lg font-bold leading-snug">{evt.title}</h2>
                      {evt.targetAudience && (
                        <div className="text-[11px] font-mono text-[var(--text-secondary)]">
                          For:{' '}
                          <span className="font-semibold text-[var(--text-primary)]">
                            {evt.targetAudience}
                          </span>
                        </div>
                      )}
                      <p className="text-xs text-[var(--text-secondary)]">
                        {formatEventSchedule(evt.date, evt.time, evt.endDate, evt.endTime).rangeLabel}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                        {evt.subtitle || evt.description}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5 pt-1">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{evt.venue}</span>
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[var(--surface-border)] flex items-center justify-between gap-2">
                      <div className="text-[11px] font-mono tabular-nums">
                        {left === 0 ? (
                          <span className="text-red-500">Sold out</span>
                        ) : left <= 15 ? (
                          <span className="text-amber-400 font-semibold">Only {left} left</span>
                        ) : (
                          <span className="text-[var(--text-muted)]">{left} available</span>
                        )}
                      </div>
                      <span className="px-4 py-2 rounded-xl de-bg-accent text-xs font-semibold whitespace-nowrap">
                        Select Tickets
                      </span>
                    </div>
                  </div>
                </SpotlightCard>
                {idx === 2 && hasBetweenAd && (
                  <div className="sm:col-span-2 lg:col-span-3">
                    <AdSlot
                      ads={ads}
                      placement="explore_between"
                      variant="banner"
                      isAuthenticated={isAuthenticated}
                      onNavigateEvent={handleNavigateEventById}
                      onToast={onToast}
                    />
                  </div>
                )}
              </React.Fragment>
              );
            })}
          </div>
          {filteredEvents.length > visibleCount && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + 12)}
                className="min-h-[44px] px-6 rounded-xl border de-surface text-xs font-semibold hover:border-[var(--accent)]"
              >
                Show More Events ({filteredEvents.length - visibleCount} remaining)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
