import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bell,
  Bookmark,
  Calendar,
  Camera,
  Check,
  Clock,
  Copy,
  Flame,
  Heart,
  MapPin,
  Megaphone,
  Share2,
  Sparkles,
  Ticket,
  TrendingUp,
} from 'lucide-react';
import {
  AdCampaignItem,
  Announcement,
  AppNotification,
  DashboardCopyConfig,
  DigitalTicket,
  EventCategoryItem,
  EventItem,
  EventMemory,
  PlatformSettings,
  SponsorItem,
  TicketOrder,
  User,
  UserTabId,
} from '../types';
import { api } from '../services/api';
import { MemoryVideoPlayer } from '../components/MemoryVideoPlayer';
import { AdSlot } from '../components/AdSlot';
import {
  formatEventSchedule,
  formatMoney,
  formatRelativeTime,
  resolveMediaUrl,
} from '../lib/media';
import { LiveCountdown } from '../components/LiveCountdown';
import { AnimatedCounter, EASE_SMOOTH, RevealBlock, SpotlightCard } from '../components/MotionPrimitives';
import { resolveDashboardHeroHeightPx } from '../components/DashboardVideoEditor';

interface UserDashboardViewProps {
  user: User;
  settings: PlatformSettings;
  events: EventItem[];
  categories?: EventCategoryItem[];
  orders: TicketOrder[];
  tickets: DigitalTicket[];
  memories: EventMemory[];
  ads?: AdCampaignItem[];
  sponsors?: SponsorItem[];
  notifications: AppNotification[];
  announcements: Announcement[];
  isAuthenticated?: boolean;
  onSelectEvent: (event: EventItem) => void;
  onNavigateTab: (
    tab: UserTabId,
    opts?: { ticketsSubTab?: 'passes' | 'orders'; settingsSection?: 'all' | 'theme' | 'details' | 'password' }
  ) => void;
  onOpenAdmin?: () => void;
  onUserUpdated?: (user: User) => void;
  onToast?: (type: 'success' | 'error' | 'info', text: string) => void;
}

const DEFAULT_INTERESTS = [
  'Music & Concerts',
  'Tech & Innovation',
  'Art & Culture',
  'Sports & Fitness',
  'Business & Gala',
  'Festivals & Nightlife',
  'Workshops',
];

function resolveLoyaltyTier(points: number): string {
  if (points >= 1500) return 'VIP Patron';
  if (points >= 600) return 'Gold Circle';
  if (points >= 200) return 'Insider';
  return 'Member';
}

export const UserDashboardView: React.FC<UserDashboardViewProps> = ({
  user,
  settings,
  events,
  categories: configuredCategories,
  orders,
  tickets,
  memories,
  ads = [],
  sponsors = [],
  notifications,
  announcements,
  isAuthenticated = true,
  onSelectEvent,
  onNavigateTab,
  onOpenAdmin,
  onUserUpdated,
  onToast,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const railRef = useRef<HTMLDivElement | null>(null);
  const heroVideoRef = useRef<HTMLVideoElement | null>(null);

  // Interest picker & referral copy states
  const [editingInterests, setEditingInterests] = useState(false);
  const [savingInterest, setSavingInterest] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);

  const copy = settings.dashboardCopy || {};
  const textOf = (key: keyof DashboardCopyConfig, fallback: string): string => {
    const val = copy[key];
    if (val === undefined) return fallback;
    return String(val);
  };
  const showSection = (key: keyof DashboardCopyConfig): boolean => copy[key] !== false;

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

  const interestOptions = useMemo(() => {
    const dynamicNames = (configuredCategories || [])
      .filter((c) => c.isActive)
      .map((c) => c.name);
    return Array.from(new Set([...dynamicNames, ...DEFAULT_INTERESTS]));
  }, [configuredCategories]);

  const savedSet = useMemo(() => new Set(user.savedEventIds || []), [user.savedEventIds]);
  const followedSet = useMemo(() => new Set(user.followedOrganizers || []), [user.followedOrganizers]);

  const featuredEvent = useMemo(
    () => publishedEvents.find((e) => e.isFeatured) || publishedEvents[0] || null,
    [publishedEvents]
  );

  // Personalized recommendations scored from user interests, saved events, followed organizers, and past purchases
  const personalizedEvents = useMemo(() => {
    const interestSet = new Set(user.interests || []);
    const pastCategories = new Set(orders.map((o) => o.eventCategory).filter(Boolean));
    return [...publishedEvents]
      .map((ev) => {
        let score = 0;
        if (interestSet.has(ev.category)) score += 30;
        if (pastCategories.has(ev.category)) score += 16;
        if (followedSet.has(ev.organizerName)) score += 24;
        if (savedSet.has(ev.id)) score += 12;
        if (ev.isFeatured) score += 8;
        if (ev.isSponsored) score += 6;
        score += Math.min(20, (ev.soldTickets || 0) * 0.4 + (ev.savesCount || 0) * 0.5);
        return { ev, score };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((x) => x.ev);
  }, [publishedEvents, user.interests, orders, followedSet, savedSet]);

  const trendingEvents = useMemo(() => {
    return [...publishedEvents]
      .sort((a, b) => {
        const scoreA = (a.soldTickets || 0) * 3 + (a.savesCount || 0) * 2 + (a.viewsCount || 0);
        const scoreB = (b.soldTickets || 0) * 3 + (b.savesCount || 0) * 2 + (b.viewsCount || 0);
        return scoreB - scoreA;
      })
      .slice(0, 8);
  }, [publishedEvents]);

  const recentlyPublished = useMemo(
    () =>
      [...publishedEvents]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 4),
    [publishedEvents]
  );

  const curatedEvents = useMemo(() => {
    const filtered =
      selectedCategory === 'All'
        ? publishedEvents
        : publishedEvents.filter((e) => e.category === selectedCategory);
    return filtered.slice(0, 6);
  }, [publishedEvents, selectedCategory]);

  const pendingOrders = orders.filter((o) => o.status === 'pending');
  const myMemories = memories.filter((m) => m.userId === user.id);
  const unreadNotifs = notifications.filter((n) => !n.read);
  const validTicketsCount = tickets.filter((t) => t.status === 'valid').length;
  const loyaltyPoints = Number(user.loyaltyPoints || 0);
  const loyaltyTier = resolveLoyaltyTier(loyaltyPoints);

  // Dashboard Hero Video sizing, framing & segment looping
  const videoCfg = settings.dashboardVideoConfig || {};
  const heroHeightPx = resolveDashboardHeroHeightPx(videoCfg);
  const clipStart = Math.max(0, Number(videoCfg.clipStartSec || 0));
  const clipEnd = Math.max(0, Number(videoCfg.clipEndSec || 0));

  const hasHeroVideo = Boolean(settings.dashboardVideoEnabled && settings.dashboardVideoUrl);
  const hasPosterFallback = Boolean(settings.dashboardVideoEnabled && settings.dashboardVideoPosterUrl);

  const heroEyebrowText = textOf('heroEyebrow', '');
  const heroTitleText = textOf('heroTitle', `${settings.platformName} 2026`);
  const heroCtaText = textOf('heroCtaLabel', 'Discover Events');
  const taglineText = settings.tagline ?? '';

  const statPassesLabel = textOf('statPassesLabel', 'Active Passes');
  const statPendingLabel = textOf('statPendingLabel', 'Pending Proofs');
  const statMemoriesLabel = textOf('statMemoriesLabel', 'My Memories');
  const statAlertsLabel = textOf('statAlertsLabel', 'Unread Alerts');
  const featuredLabel = textOf('featuredLabel', 'Featured Experience');
  const featuredCtaLabel = textOf('featuredCtaLabel', 'Reserve Tickets');
  const recommendedTitle = textOf('recommendedTitle', 'Recommended For You');
  const recommendedSubtitle = textOf(
    'recommendedSubtitle',
    'Curated from your interests, followed organizers, and activity.'
  );
  const trendingTitle = textOf('trendingTitle', 'Trending Now');
  const trendingSubtitle = textOf(
    'trendingSubtitle',
    'Popular upcoming experiences across the city.'
  );
  const curatedTitle = textOf('curatedTitle', 'Curated For You');
  const curatedSubtitle = textOf('curatedSubtitle', 'Select a category or browse all live events.');
  const memoriesTitle = textOf('memoriesTitle', 'Community Memories');
  const memoriesSubtitle = textOf(
    'memoriesSubtitle',
    'Highlights shared by attendees from recent events.'
  );
  const recentTitle = textOf('recentTitle', 'Recently Added');
  const ordersTitle = textOf('ordersTitle', 'Recent Orders');

  const handleNavigateEventById = (eventId: string) => {
    const found = events.find((e) => e.id === eventId);
    if (found) {
      onSelectEvent(found);
    } else {
      onNavigateTab('explore');
    }
  };

  const scrollRail = (dir: 'left' | 'right') => {
    if (!railRef.current) return;
    railRef.current.scrollBy({
      left: dir === 'left' ? -340 : 340,
      behavior: 'smooth',
    });
  };

  const handleToggleSave = async (evtId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await api.toggleSaveEvent(evtId);
      onUserUpdated?.(res.user);
      onToast?.('info', res.saved ? 'Saved to wishlist.' : 'Removed from saved events.');
    } catch (err: any) {
      onToast?.('error', err.message || 'Could not update saved state.');
    }
  };

  const handleShareEvent = async (evt: EventItem, e: React.MouseEvent) => {
    e.stopPropagation();
    const base = typeof window !== 'undefined' ? window.location.origin : '';
    const refPart = user.referralCode ? `?ref=${encodeURIComponent(user.referralCode)}` : '';
    const url = `${base}/${refPart}#explore?event=${encodeURIComponent(evt.id)}`;
    let shared = false;
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: evt.title, url });
        shared = true;
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
    }
    if (!shared) {
      try {
        await navigator.clipboard?.writeText(url);
        onToast?.('success', 'Event & referral link copied! (+5 loyalty pts)');
        shared = true;
      } catch {
        onToast?.('error', 'Could not copy share link.');
      }
    }
    if (shared) {
      await api.trackEventShare(evt.id).catch(() => {});
    }
  };

  const handleCopyReferral = () => {
    if (!user.referralCode) return;
    const base = typeof window !== 'undefined' ? window.location.origin : '';
    const url = `${base}/?ref=${encodeURIComponent(user.referralCode)}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedRef(true);
    onToast?.('success', 'Invite link copied! Earn +75 pts when friends join.');
    setTimeout(() => setCopiedRef(false), 1800);
  };

  const handleToggleInterest = async (cat: string) => {
    if (savingInterest) return;
    const current = user.interests || [];
    const next = current.includes(cat) ? current.filter((c) => c !== cat) : [...current, cat];
    setSavingInterest(true);
    try {
      const res = await api.updateUserInterests(next);
      onUserUpdated?.(res.user);
    } catch (err: any) {
      onToast?.('error', err.message || 'Could not save interests.');
    } finally {
      setSavingInterest(false);
    }
  };

  const hasHeroMedia = hasHeroVideo || hasPosterFallback;
  const framedHeroHeightPx = Math.min(300, Math.max(200, Math.round(heroHeightPx * 0.82)));
  const activeSponsors = sponsors.filter((s) => s.isActive);

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Global Promotional Notice */}
      {settings.heroBannerMessage && (
        <motion.button
          type="button"
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: EASE_SMOOTH }}
          onClick={() => onNavigateTab('explore')}
          className="w-full text-left rounded-2xl border de-border-accent de-bg-accent-soft px-4 py-3 flex items-center justify-between gap-3 hover:opacity-95"
        >
          <span className="flex items-center gap-2.5 text-xs font-semibold min-w-0">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span className="truncate">{settings.heroBannerMessage}</span>
          </span>
          <span className="text-xs font-mono font-bold uppercase whitespace-nowrap shrink-0 inline-flex items-center gap-1">
            Explore <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </motion.button>
      )}

      {/* Precision Bento Home Hero + Framed Spotlight Stage */}
      {(showSection('showGreeting') || hasHeroMedia) && (
        <section className="relative rounded-3xl border de-surface-specular de-hero-mesh de-living-card p-5 sm:p-7 overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-32 de-grid-overlay opacity-45"
          />
          <div className={`relative z-10 grid gap-6 items-center ${hasHeroMedia ? 'lg:grid-cols-12' : ''}`}>
            <div className={`${hasHeroMedia ? 'lg:col-span-7' : ''} space-y-5 min-w-0`}>
              {/* User Identity & Loyalty Tier */}
              <div className="flex items-center gap-3.5 min-w-0">
                <button
                  type="button"
                  onClick={() => onNavigateTab('profile')}
                  className="shrink-0 rounded-2xl overflow-hidden border-2 border-[var(--accent)]/60 w-14 h-14 de-surface-subtle flex items-center justify-center hover:scale-[1.03] active:scale-95 transition-transform"
                  aria-label="Open profile"
                >
                  {user.avatar ? (
                    <img
                      src={resolveMediaUrl(user.avatar)}
                      alt={user.fullName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="font-display text-xl font-extrabold de-text-accent">
                      {user.fullName.charAt(0).toUpperCase()}
                    </span>
                  )}
                </button>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)] font-mono">
                    <span>@{user.username}</span>
                    {user.city && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{user.city}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="de-text-accent font-semibold">
                      {loyaltyTier} · {loyaltyPoints} pts
                    </span>
                  </div>
                  <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight leading-[1.06] truncate">
                    Hello, {user.fullName.split(' ')[0]}
                  </h1>
                </div>
              </div>

              {/* Clean Platform Editorial Headline */}
              <div className="space-y-1.5">
                {heroEyebrowText && (
                  <p className="text-[11px] font-mono uppercase tracking-[0.2em] de-text-accent">
                    {heroEyebrowText}
                  </p>
                )}
                {heroTitleText && (
                  <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                    {heroTitleText}
                  </h2>
                )}
                {taglineText && (
                  <p className="text-sm text-[var(--text-secondary)] max-w-xl leading-relaxed">
                    {taglineText}
                  </p>
                )}
              </div>

              {/* Action Controls */}
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {heroCtaText && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('explore')}
                    className="min-h-[44px] px-5 rounded-xl de-bg-accent text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shadow-sm"
                  >
                    {heroCtaText}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}

                {user.referralCode && (
                  <button
                    type="button"
                    onClick={handleCopyReferral}
                    className="min-h-[44px] px-3.5 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)]"
                  >
                    {copiedRef ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 de-text-accent" />
                    )}
                    <span>Invite (+75 pts)</span>
                  </button>
                )}

                {user.role === 'admin' && onOpenAdmin && (
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    className="min-h-[44px] px-4 rounded-xl border de-border-accent de-bg-accent-soft text-xs font-bold whitespace-nowrap"
                  >
                    Admin Console
                  </button>
                )}
              </div>
            </div>

            {/* Precision-Framed Compact Hero Video Stage (Zero Edge Bleed or Oversized Jamming) */}
            {hasHeroMedia && (
              <div className="lg:col-span-5">
                <div
                  className="relative rounded-2xl overflow-hidden border border-[var(--surface-border)] bg-zinc-950 shadow-2xl"
                  style={{ height: `${framedHeroHeightPx}px` }}
                >
                  {hasHeroVideo ? (
                    <>
                      {videoCfg.fitMode === 'contain' && (
                        <video
                          src={resolveMediaUrl(settings.dashboardVideoUrl!)}
                          autoPlay
                          muted
                          loop
                          playsInline
                          aria-hidden="true"
                          className="absolute inset-0 w-full h-full object-cover blur-2xl scale-125 opacity-45 saturate-150"
                        />
                      )}
                      <video
                        ref={heroVideoRef}
                        src={resolveMediaUrl(settings.dashboardVideoUrl!)}
                        poster={
                          settings.dashboardVideoPosterUrl
                            ? resolveMediaUrl(settings.dashboardVideoPosterUrl)
                            : undefined
                        }
                        autoPlay
                        muted
                        loop={clipStart <= 0 && clipEnd <= 0}
                        playsInline
                        preload="auto"
                        disablePictureInPicture
                        controls={false}
                        controlsList="nodownload noplaybackrate nofullscreen"
                        onContextMenu={(e) => e.preventDefault()}
                        onLoadedMetadata={(e) => {
                          const el = e.currentTarget;
                          if (clipStart > 0 && clipStart < (el.duration || 9999)) {
                            el.currentTime = clipStart;
                          }
                          el.play().catch(() => {});
                        }}
                        onTimeUpdate={(e) => {
                          const el = e.currentTarget;
                          const effectiveEnd =
                            clipEnd > clipStart ? clipEnd : Number.isFinite(el.duration) ? el.duration : 0;
                          if (effectiveEnd > clipStart && el.currentTime >= effectiveEnd) {
                            el.currentTime = clipStart;
                            el.play().catch(() => {});
                          }
                        }}
                        onEnded={(e) => {
                          const el = e.currentTarget;
                          el.currentTime = clipStart;
                          el.play().catch(() => {});
                        }}
                        onPause={(e) => {
                          e.currentTarget.play().catch(() => {});
                        }}
                        className={`relative z-10 w-full h-full ${
                          videoCfg.fitMode === 'contain' ? 'object-contain' : 'object-cover'
                        }`}
                        style={{
                          opacity: Math.min(1, Math.max(0.25, videoCfg.opacity ?? 0.72)),
                          objectPosition: `${videoCfg.focusX ?? 50}% ${videoCfg.focusY ?? 50}%`,
                          transform: `scale(${videoCfg.scale ?? 1})`,
                          transformOrigin: `${videoCfg.focusX ?? 50}% ${videoCfg.focusY ?? 50}%`,
                        }}
                      />
                    </>
                  ) : (
                    <img
                      src={resolveMediaUrl(settings.dashboardVideoPosterUrl!)}
                      alt={settings.platformName}
                      className="w-full h-full object-cover"
                    />
                  )}
                  <div className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-black/70 via-transparent to-black/15" />
                  <div className="pointer-events-none absolute bottom-3 left-3.5 right-3.5 z-30 flex items-center justify-between text-[11px] font-mono text-white/85">
                    <span className="uppercase tracking-[0.16em]">Live Showcase</span>
                    <span>{publishedEvents.length} Live Events</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Dashboard Hero Placement Ad */}
      <AdSlot
        ads={ads}
        placement="dashboard_hero"
        variant="banner"
        isAuthenticated={isAuthenticated}
        onNavigateEvent={handleNavigateEventById}
        onToast={onToast}
      />

      {/* Featured Hero Stage */}
      {showSection('showFeatured') && featuredEvent && (
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: EASE_SMOOTH }}
          className="rounded-3xl overflow-hidden border de-surface-specular grid lg:grid-cols-12 items-stretch"
        >
          <div
            onClick={() => onSelectEvent(featuredEvent)}
            className="lg:col-span-7 relative min-h-[290px] sm:min-h-[370px] cursor-pointer overflow-hidden group bg-black"
          >
            <img
              src={resolveMediaUrl(featuredEvent.posterUrl)}
              alt={featuredEvent.title}
              decoding="async"
              fetchPriority="high"
              className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-end justify-between gap-3 text-white">
              <div className="space-y-1">
                <div className="text-xs font-mono uppercase tracking-[0.18em] text-white/80">
                  {featuredLabel ? `${featuredLabel} · ` : ''}
                  {featuredEvent.category}
                </div>
                <div className="font-display text-2xl sm:text-3xl font-extrabold leading-tight text-balance">
                  {featuredEvent.title}
                </div>
              </div>
              <div className="font-mono text-lg font-bold px-3.5 py-1.5 rounded-xl bg-black/65 backdrop-blur-md border border-white/15 tabular-nums">
                {formatMoney(featuredEvent.price, featuredEvent.currency)}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              {featuredEvent.targetAudience && (
                <div className="text-xs font-mono font-semibold de-text-accent">
                  Curated For: {featuredEvent.targetAudience}
                </div>
              )}

              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {featuredEvent.subtitle || featuredEvent.description}
              </p>

              <div className="pt-1">
                <LiveCountdown
                  date={featuredEvent.date}
                  time={featuredEvent.time}
                  endDate={featuredEvent.endDate}
                  endTime={featuredEvent.endTime}
                />
              </div>

              <div className="pt-2 space-y-2 text-sm text-[var(--text-secondary)]">
                <div className="flex items-center gap-2.5">
                  <Calendar className="w-4 h-4 de-text-accent shrink-0" />
                  <span>
                    {
                      formatEventSchedule(
                        featuredEvent.date,
                        featuredEvent.time,
                        featuredEvent.endDate,
                        featuredEvent.endTime
                      ).rangeLabel
                    }
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <MapPin className="w-4 h-4 de-text-accent shrink-0" />
                  <span>
                    {featuredEvent.venue}, {featuredEvent.city}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--surface-border)] flex items-center justify-between gap-4">
              <div>
                <div className="text-xs text-[var(--text-muted)]">Passes Remaining</div>
                <div className="font-mono text-lg font-bold tabular-nums">
                  {Math.max(
                    0,
                    featuredEvent.totalTickets -
                      featuredEvent.soldTickets -
                      (featuredEvent.pendingTickets || 0)
                  )}{' '}
                  / {featuredEvent.totalTickets}
                </div>
              </div>
              {featuredCtaLabel && (
                <button
                  type="button"
                  onClick={() => onSelectEvent(featuredEvent)}
                  className="min-h-[46px] px-6 rounded-xl de-bg-accent font-semibold text-sm inline-flex items-center gap-2 whitespace-nowrap shrink-0 shadow-sm"
                >
                  {featuredCtaLabel}
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </motion.section>
      )}

      {/* Personal Activity Counters */}
      {showSection('showStats') && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => onNavigateTab('tickets', { ticketsSubTab: 'passes' })}
            className="text-left p-5 rounded-3xl border de-surface-specular de-card-lift de-spotlight-card"
          >
            <div className="flex items-center justify-between text-[var(--text-secondary)] text-xs font-medium min-h-[16px]">
              <span>{statPassesLabel}</span>
              <Ticket className="w-4 h-4 de-text-accent shrink-0" />
            </div>
            <div className="mt-3 text-3xl font-display font-extrabold tabular-nums">
              <AnimatedCounter value={validTicketsCount} />
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-1 tabular-nums">
              {tickets.length} issued total
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('tickets', { ticketsSubTab: 'orders' })}
            className="text-left p-5 rounded-3xl border de-surface-specular de-card-lift de-spotlight-card"
          >
            <div className="flex items-center justify-between text-[var(--text-secondary)] text-xs font-medium min-h-[16px]">
              <span>{statPendingLabel}</span>
              <Clock className="w-4 h-4 de-text-accent shrink-0" />
            </div>
            <div className="mt-3 text-3xl font-display font-extrabold tabular-nums">
              <AnimatedCounter value={pendingOrders.length} />
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-1 tabular-nums">
              {orders.filter((o) => o.status === 'approved').length} approved
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('memories')}
            className="text-left p-5 rounded-3xl border de-surface-specular de-card-lift de-spotlight-card"
          >
            <div className="flex items-center justify-between text-[var(--text-secondary)] text-xs font-medium min-h-[16px]">
              <span>{statMemoriesLabel}</span>
              <Camera className="w-4 h-4 de-text-accent shrink-0" />
            </div>
            <div className="mt-3 text-3xl font-display font-extrabold tabular-nums">
              <AnimatedCounter value={myMemories.length} />
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-1 tabular-nums">
              {memories.length} community clips
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('notifications')}
            className="text-left p-5 rounded-3xl border de-surface-specular de-card-lift de-spotlight-card"
          >
            <div className="flex items-center justify-between text-[var(--text-secondary)] text-xs font-medium min-h-[16px]">
              <span>{statAlertsLabel}</span>
              <Bell className="w-4 h-4 de-text-accent shrink-0" />
            </div>
            <div className="mt-3 text-3xl font-display font-extrabold tabular-nums">
              <AnimatedCounter value={unreadNotifs.length} />
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Updates &amp; announcements
            </p>
          </button>
        </section>
      )}

      {/* Latest Announcement Strip */}
      {showSection('showAnnouncements') && announcements.length > 0 && (
        <section
          onClick={() => onNavigateTab('notifications')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') onNavigateTab('notifications');
          }}
          className="cursor-pointer rounded-2xl border de-surface p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 de-card-lift"
        >
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl de-bg-accent-soft flex items-center justify-center shrink-0">
              <Megaphone className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-mono uppercase tracking-wider de-text-accent">
                Announcement · {formatRelativeTime(announcements[0].createdAt)}
              </div>
              <h2 className="text-sm font-bold mt-0.5">{announcements[0].title}</h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5 line-clamp-2">
                {announcements[0].message}
              </p>
            </div>
          </div>
          <span className="min-h-[40px] px-3.5 rounded-xl border border-[var(--surface-border)] text-xs font-semibold inline-flex items-center whitespace-nowrap shrink-0 self-start sm:self-center">
            View All ({unreadNotifs.length} unread)
          </span>
        </section>
      )}

      {/* Personalized "Recommended For You" + Interest Selector */}
      {showSection('showRecommended') && personalizedEvents.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              {recommendedTitle && (
                <h2 className="font-display text-2xl font-bold flex items-center gap-2">
                  <Award className="w-5 h-5 de-text-accent" />
                  {recommendedTitle}
                </h2>
              )}
              {recommendedSubtitle && (
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {recommendedSubtitle}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setEditingInterests((v) => !v)}
              className="min-h-[36px] px-3.5 rounded-xl border border-[var(--surface-border)] de-surface text-xs font-semibold hover:border-[var(--accent)]"
            >
              {editingInterests
                ? 'Done Personalizing'
                : (user.interests?.length || 0) > 0
                  ? `Tune Interests (${user.interests!.length})`
                  : 'Personalize Interests'}
            </button>
          </div>

          {(editingInterests || (user.interests?.length || 0) === 0) && (
            <div className="p-4 rounded-2xl border de-surface space-y-2.5">
              <div className="text-xs font-semibold text-[var(--text-secondary)]">
                Tap categories you enjoy so we surface the best upcoming events for you:
              </div>
              <div className="flex flex-wrap gap-2">
                {interestOptions.map((cat) => {
                  const picked = (user.interests || []).includes(cat);
                  return (
                    <button
                      key={cat}
                      type="button"
                      disabled={savingInterest}
                      onClick={() => handleToggleInterest(cat)}
                      className={`min-h-[34px] px-3 rounded-xl border text-xs font-semibold transition-colors ${
                        picked
                          ? 'de-bg-accent border-transparent text-[var(--accent-foreground)]'
                          : 'de-surface-subtle border-[var(--surface-border)] hover:border-[var(--accent)]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="de-grid-4k">
            {personalizedEvents.slice(0, 4).map((evt) => {
              const isSaved = savedSet.has(evt.id);
              return (
                <SpotlightCard
                  key={`rec-${evt.id}`}
                  onClick={() => onSelectEvent(evt)}
                  className="group cursor-pointer rounded-3xl border de-surface-specular de-card-lift flex flex-col"
                >
                  <div className="aspect-[16/10] relative overflow-hidden bg-black">
                    <img
                      src={resolveMediaUrl(evt.posterUrl)}
                      alt={evt.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                    <div className="absolute top-3 right-3 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => handleToggleSave(evt.id, e)}
                        className={`w-8 h-8 rounded-lg backdrop-blur-sm border flex items-center justify-center ${
                          isSaved
                            ? 'bg-[var(--accent)] text-[var(--accent-foreground)] border-transparent'
                            : 'bg-black/60 text-white border-white/15'
                        }`}
                        aria-label="Save event"
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleShareEvent(evt, e)}
                        className="w-8 h-8 rounded-lg bg-black/60 text-white border border-white/15 backdrop-blur-sm flex items-center justify-center"
                        aria-label="Share event"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="absolute bottom-3 left-3.5 right-3.5 flex items-center justify-between text-white">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-white/90 truncate">
                        {evt.category}
                      </span>
                      <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-sm tabular-nums">
                        {formatMoney(evt.price, evt.currency)}
                      </span>
                    </div>
                  </div>
                  <div className="p-4 space-y-1.5">
                    <h3 className="font-display text-base font-bold truncate">{evt.title}</h3>
                    <div className="text-xs text-[var(--text-secondary)] truncate">
                      {formatEventSchedule(evt.date, evt.time, evt.endDate, evt.endTime).rangeLabel}
                    </div>
                    <div className="text-xs text-[var(--text-muted)] flex items-center justify-between gap-2">
                      <span className="truncate flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 de-text-accent shrink-0" />
                        {evt.venue}
                      </span>
                      {evt.soldTickets > 0 && (
                        <span className="font-mono text-[11px] shrink-0 tabular-nums">
                          {evt.soldTickets} going
                        </span>
                      )}
                    </div>
                  </div>
                </SpotlightCard>
              );
            })}
          </div>
        </section>
      )}

      {/* Sponsored Dashboard Banner Ad */}
      <AdSlot
        ads={ads}
        placement="dashboard_banner"
        variant="banner"
        isAuthenticated={isAuthenticated}
        onNavigateEvent={handleNavigateEventById}
        onToast={onToast}
      />

      {/* Horizontal Trending Discovery Shelf */}
      {showSection('showTrending') && trendingEvents.length > 0 && (
        <RevealBlock>
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Flame className="w-5 h-5 de-text-accent shrink-0" />
              <div>
                {trendingTitle && <h2 className="font-display text-2xl font-bold">{trendingTitle}</h2>}
                {trendingSubtitle && (
                  <p className="text-xs text-[var(--text-secondary)]">{trendingSubtitle}</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => scrollRail('left')}
                className="w-10 h-10 rounded-xl border de-surface flex items-center justify-center hover:border-[var(--accent)]"
                aria-label="Scroll trending left"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollRail('right')}
                className="w-10 h-10 rounded-xl border de-surface flex items-center justify-center hover:border-[var(--accent)]"
                aria-label="Scroll trending right"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            ref={railRef}
            className="flex gap-4 overflow-x-auto no-scrollbar pb-2 snap-x snap-mandatory"
          >
            {trendingEvents.map((evt) => (
              <article
                key={`trend-${evt.id}`}
                onClick={() => onSelectEvent(evt)}
                className="snap-start shrink-0 w-[280px] sm:w-[320px] rounded-3xl overflow-hidden border de-surface de-card-lift cursor-pointer group flex flex-col"
              >
                <div className="aspect-[16/10] relative overflow-hidden bg-black">
                  <img
                    src={resolveMediaUrl(evt.posterUrl)}
                    alt={evt.title}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-[1.05] transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between gap-2 text-white">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-white/85 truncate">
                      {evt.category}
                    </span>
                    <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-sm tabular-nums">
                      {formatMoney(evt.price, evt.currency)}
                    </span>
                  </div>
                </div>
                <div className="p-4 space-y-1.5">
                  <h3 className="font-display text-base font-bold truncate">{evt.title}</h3>
                  <div className="text-xs text-[var(--text-secondary)] truncate">
                    {formatEventSchedule(evt.date, evt.time, evt.endDate, evt.endTime).rangeLabel}
                  </div>
                  <div className="text-xs text-[var(--text-muted)] flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1 truncate">
                      <MapPin className="w-3.5 h-3.5 de-text-accent shrink-0" />
                      <span className="truncate">{evt.venue}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] shrink-0">
                      <TrendingUp className="w-3 h-3 de-text-accent" />
                      {evt.soldTickets} going
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
        </RevealBlock>
      )}

      {/* Categories & Curated Discovery Grid */}
      {showSection('showCurated') && (
        <section className="space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              {curatedTitle && <h2 className="font-display text-2xl font-bold">{curatedTitle}</h2>}
              {curatedSubtitle && (
                <p className="text-sm text-[var(--text-secondary)]">{curatedSubtitle}</p>
              )}
            </div>

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {categories.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`relative min-h-[40px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                      active
                        ? 'border-transparent text-[var(--accent-foreground)]'
                        : 'de-surface text-[var(--text-secondary)] hover:border-[var(--accent)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="home-cat-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl de-bg-accent -z-0"
                      />
                    )}
                    <span className="relative z-10">{cat}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="de-grid-4k">
            {curatedEvents.map((evt) => {
              const left = Math.max(0, evt.totalTickets - evt.soldTickets - (evt.pendingTickets || 0));
              const isSaved = savedSet.has(evt.id);
              return (
                <article
                  key={evt.id}
                  onClick={() => onSelectEvent(evt)}
                  className="group cursor-pointer rounded-3xl overflow-hidden border de-surface-specular de-card-lift flex flex-col"
                >
                  <div className="aspect-[4/3] overflow-hidden bg-black relative">
                    <img
                      src={resolveMediaUrl(evt.posterUrl)}
                      alt={evt.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                    <div className="absolute top-3 right-3 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => handleToggleSave(evt.id, e)}
                        className={`w-8 h-8 rounded-lg backdrop-blur-sm border flex items-center justify-center ${
                          isSaved
                            ? 'bg-[var(--accent)] text-[var(--accent-foreground)] border-transparent'
                            : 'bg-black/60 text-white border-white/15'
                        }`}
                        aria-label="Save event"
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleShareEvent(evt, e)}
                        className="w-8 h-8 rounded-lg bg-black/60 text-white border border-white/15 backdrop-blur-sm flex items-center justify-center"
                        aria-label="Share event"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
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
                      </div>
                      <h3 className="font-display text-lg font-bold leading-snug">{evt.title}</h3>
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
                      <p className="text-xs text-[var(--text-muted)] flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{evt.venue}</span>
                      </p>
                    </div>
                    <div className="pt-3 border-t border-[var(--surface-border)] flex items-center justify-between">
                      <span className="text-xs font-mono text-[var(--text-muted)] tabular-nums">
                        {left === 0 ? 'Sold out' : left <= 15 ? `Only ${left} left` : `${left} left`}
                      </span>
                      <span className="text-xs font-semibold de-text-accent inline-flex items-center gap-1">
                        View Pass <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Community Memories Preview */}
      {showSection('showMemories') && memories.length > 0 && (
        <RevealBlock>
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              {memoriesTitle && <h2 className="font-display text-xl font-bold">{memoriesTitle}</h2>}
              {memoriesSubtitle && (
                <p className="text-xs text-[var(--text-secondary)]">{memoriesSubtitle}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('memories')}
              className="text-xs font-semibold de-text-accent hover:underline inline-flex items-center gap-1 whitespace-nowrap"
            >
              Open Gallery <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {memories.slice(0, 4).map((mem) => (
              <div
                key={mem.id}
                role="button"
                tabIndex={0}
                onClick={() => onNavigateTab('memories')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onNavigateTab('memories');
                  }
                }}
                className="group relative aspect-[4/5] rounded-2xl overflow-hidden border border-[var(--surface-border)] bg-black text-left de-card-lift cursor-pointer"
              >
                {mem.mediaType === 'video' ? (
                  <MemoryVideoPlayer
                    src={resolveMediaUrl(mem.mediaUrl)}
                    forceMuted={false}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                ) : (
                  <img
                    src={resolveMediaUrl(mem.mediaUrl)}
                    alt={mem.caption || mem.eventTitle}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                )}
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
                <div className="pointer-events-none absolute bottom-3 left-3 right-3 text-white space-y-1">
                  <div className="text-[11px] font-semibold truncate">{mem.userName}</div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-white/75">
                    <span className="truncate">{mem.eventTitle}</span>
                    <span className="inline-flex items-center gap-1 shrink-0">
                      <Heart className="w-3 h-3" /> {mem.likes.length}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
        </RevealBlock>
      )}

      {/* Recently Published & Orders Row */}
      {showSection('showRecent') && (
        <RevealBlock>
        <div className="grid lg:grid-cols-12 gap-6">
          {recentlyPublished.length > 0 && (
            <section className={`${orders.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-4`}>
              {recentTitle && <h2 className="font-display text-xl font-bold">{recentTitle}</h2>}
              <div className="divide-y divide-[var(--surface-border)] rounded-3xl border de-surface de-surface-specular overflow-hidden">
                {recentlyPublished.map((evt) => (
                  <button
                    key={evt.id}
                    type="button"
                    onClick={() => onSelectEvent(evt)}
                    className="w-full p-4 flex items-center justify-between gap-4 text-left hover:bg-[var(--surface-subtle)] transition-colors"
                  >
                    <div className="flex items-center gap-4 min-w-0">
                      <img
                        src={resolveMediaUrl(evt.posterUrl)}
                        alt={evt.title}
                        loading="lazy"
                        decoding="async"
                        className="w-14 h-14 rounded-2xl object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-bold truncate">{evt.title}</div>
                        <div className="text-xs text-[var(--text-secondary)] truncate">
                          {evt.category} ·{' '}
                          {formatEventSchedule(evt.date, evt.time, evt.endDate, evt.endTime).rangeLabel}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] truncate">{evt.venue}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-sm font-bold tabular-nums">
                        {formatMoney(evt.price, evt.currency)}
                      </span>
                      <ArrowRight className="w-4 h-4 text-[var(--text-muted)]" />
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {orders.length > 0 && (
            <section className="lg:col-span-5 space-y-4">
              <div className="flex items-center justify-between">
                {ordersTitle && <h2 className="font-display text-xl font-bold">{ordersTitle}</h2>}
                <button
                  type="button"
                  onClick={() => onNavigateTab('tickets', { ticketsSubTab: 'orders' })}
                  className="text-xs font-semibold de-text-accent hover:underline whitespace-nowrap"
                >
                  All Orders
                </button>
              </div>
              <div className="space-y-3">
                {orders.slice(0, 3).map((ord) => (
                  <button
                    key={ord.id}
                    type="button"
                    onClick={() => onNavigateTab('tickets', { ticketsSubTab: 'orders' })}
                    className="w-full text-left p-4 rounded-2xl border de-surface de-surface-specular space-y-2 de-card-lift"
                  >
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="text-[var(--text-muted)]">{ord.orderNumber}</span>
                      <span
                        className={`font-bold uppercase ${
                          ord.status === 'approved'
                            ? 'text-emerald-500'
                            : ord.status === 'rejected'
                              ? 'text-red-500'
                              : 'de-text-accent'
                        }`}
                      >
                        {ord.status}
                      </span>
                    </div>
                    <div className="font-bold text-sm truncate">{ord.eventTitle}</div>
                    <div className="text-xs text-[var(--text-secondary)] flex items-center justify-between">
                      <span>
                        {ord.quantity} ticket(s) · {ord.paymentMethodName}
                      </span>
                      <span className="font-mono font-bold text-[var(--text-primary)] tabular-nums">
                        {formatMoney(ord.totalAmount, ord.currency)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
        </RevealBlock>
      )}

      {/* Dedicated Partner Offers & Official Ticket Sponsors Showcase */}
      <AdSlot
        ads={ads}
        placement="offers_showcase"
        variant="banner"
        isAuthenticated={isAuthenticated}
        onNavigateEvent={handleNavigateEventById}
        onToast={onToast}
      />

      {activeSponsors.length > 0 && (
        <RevealBlock>
        <section className="rounded-3xl border de-surface de-surface-specular p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-mono uppercase tracking-[0.18em] de-text-accent">
                Official Event Partners
              </p>
              <h2 className="font-display text-lg font-bold">
                Ticket Pass Sponsors &amp; Perks
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('tickets', { ticketsSubTab: 'passes' })}
              className="text-xs font-semibold de-text-accent hover:underline"
            >
              View Collector Passes
            </button>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {activeSponsors.slice(0, 3).map((sp) => (
              <div
                key={sp.id}
                className="rounded-2xl border p-3.5 de-surface-subtle flex items-center gap-3"
                style={{ borderColor: sp.accentColor ? `${sp.accentColor}44` : undefined }}
              >
                {sp.logoUrl ? (
                  <img
                    src={resolveMediaUrl(sp.logoUrl)}
                    alt={sp.name}
                    className="w-10 h-10 rounded-xl object-contain bg-white p-1 border border-white/20 shrink-0"
                  />
                ) : (
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center font-display font-bold text-sm text-zinc-950 shrink-0"
                    style={{ backgroundColor: sp.accentColor || 'var(--accent)' }}
                  >
                    {sp.name.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    Sponsored by {sp.name} · {sp.tier}
                  </div>
                  <div className="text-xs font-bold truncate text-[var(--text-primary)]">
                    {sp.tagline || sp.promoOffer || 'Official Pass Partner'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
        </RevealBlock>
      )}
    </div>
  );
};
