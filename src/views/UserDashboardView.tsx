import React, { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Calendar,
  Camera,
  Clock,
  Heart,
  MapPin,
  Megaphone,
  Palette,
  Sparkles,
  Ticket,
  TrendingUp,
} from 'lucide-react';
import {
  Announcement,
  AppNotification,
  DigitalTicket,
  EventCategoryItem,
  EventItem,
  EventMemory,
  PlatformSettings,
  TicketOrder,
  User,
  UserTabId,
} from '../types';
import {
  formatEventSchedule,
  formatMoney,
  formatRelativeTime,
  resolveMediaUrl,
} from '../lib/media';
import { LiveCountdown } from '../components/LiveCountdown';
import { AnimatedCounter, EASE_SMOOTH } from '../components/MotionPrimitives';

interface UserDashboardViewProps {
  user: User;
  settings: PlatformSettings;
  events: EventItem[];
  categories?: EventCategoryItem[];
  orders: TicketOrder[];
  tickets: DigitalTicket[];
  memories: EventMemory[];
  notifications: AppNotification[];
  announcements: Announcement[];
  onSelectEvent: (event: EventItem) => void;
  onNavigateTab: (
    tab: UserTabId,
    opts?: { ticketsSubTab?: 'passes' | 'orders'; settingsSection?: 'all' | 'theme' | 'details' | 'password' }
  ) => void;
  onOpenAdmin?: () => void;
}

export const UserDashboardView: React.FC<UserDashboardViewProps> = ({
  user,
  settings,
  events,
  categories: configuredCategories,
  orders,
  tickets,
  memories,
  notifications,
  announcements,
  onSelectEvent,
  onNavigateTab,
  onOpenAdmin,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const railRef = useRef<HTMLDivElement | null>(null);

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

  const featuredEvent = useMemo(
    () => publishedEvents.find((e) => e.isFeatured) || publishedEvents[0] || null,
    [publishedEvents]
  );

  const trendingEvents = useMemo(() => {
    return [...publishedEvents]
      .sort((a, b) => (b.soldTickets || 0) - (a.soldTickets || 0))
      .slice(0, 8);
  }, [publishedEvents]);

  const recentlyPublished = useMemo(
    () =>
      [...publishedEvents]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 4),
    [publishedEvents]
  );

  const recommendedEvents = useMemo(() => {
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

  const scrollRail = (dir: 'left' | 'right') => {
    if (!railRef.current) return;
    railRef.current.scrollBy({
      left: dir === 'left' ? -340 : 340,
      behavior: 'smooth',
    });
  };

  return (
    <div className="space-y-10">
      {/* Global Promotional Announcement Banner (if configured) */}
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

      {/* Cinematic Dashboard Video Banner */}
      {settings.dashboardVideoEnabled && settings.dashboardVideoUrl && (
        <section className="relative rounded-3xl overflow-hidden border de-surface min-h-[320px] sm:min-h-[420px] lg:min-h-[480px] flex flex-col justify-end p-6 sm:p-10 shadow-2xl bg-black">
          <video
            src={resolveMediaUrl(settings.dashboardVideoUrl)}
            poster={settings.dashboardVideoPosterUrl ? resolveMediaUrl(settings.dashboardVideoPosterUrl) : undefined}
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            className="absolute inset-0 w-full h-full object-cover pointer-events-none opacity-65"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent pointer-events-none" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-transparent to-transparent pointer-events-none" />

          <div className="relative z-10 max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-[11px] font-mono uppercase tracking-[0.2em] de-text-accent">
              <Sparkles className="w-3.5 h-3.5" />
              Cinematic Experience Stage
            </span>
            <h2 className="font-display text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-tight">
              {settings.platformName} 2026
            </h2>
            <p className="text-sm sm:text-base text-zinc-200 max-w-lg leading-relaxed">
              {settings.tagline || 'Curated concerts, summits, and immersive live cultural gatherings.'}
            </p>
          </div>
        </section>
      )}

      {/* Personalized Welcome Strip */}
      <section className="rounded-3xl border de-surface de-hero-mesh p-4 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6">
        <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
          <button
            type="button"
            onClick={() => onNavigateTab('profile')}
            className="shrink-0 rounded-2xl overflow-hidden border-2 border-[var(--accent)]/60 w-14 h-14 sm:w-16 sm:h-16 de-surface-subtle flex items-center justify-center hover:scale-[1.03] active:scale-95 transition-transform"
            aria-label="Open profile"
          >
            {user.avatar ? (
              <img
                src={resolveMediaUrl(user.avatar)}
                alt={user.fullName}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="font-display text-xl sm:text-2xl font-extrabold de-text-accent">
                {user.fullName.charAt(0).toUpperCase()}
              </span>
            )}
          </button>
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] font-mono truncate">
              <span>@{user.username}</span>
              {user.city && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{user.city}</span>
                </>
              )}
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight truncate">
              Hello, {user.fullName.split(' ')[0]}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-xl">
              {settings.tagline ||
                'Explore upcoming live events, manage your verified QR passes, and share moments.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {user.role === 'admin' && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="min-h-[44px] px-4 rounded-xl border de-border-accent de-bg-accent-soft text-xs font-bold whitespace-nowrap shrink-0"
            >
              Admin Console
            </button>
          )}

          <button
            type="button"
            onClick={() => onNavigateTab('explore')}
            className="min-h-[44px] px-5 rounded-xl de-bg-accent text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 shadow-sm flex-1 sm:flex-initial justify-center"
          >
            Discover Events
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Featured Hero Stage */}
      {featuredEvent && (
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: EASE_SMOOTH }}
          className="rounded-3xl overflow-hidden border de-surface grid lg:grid-cols-12 items-stretch shadow-xl"
        >
          <div
            onClick={() => onSelectEvent(featuredEvent)}
            className="lg:col-span-7 relative min-h-[290px] sm:min-h-[380px] cursor-pointer overflow-hidden group bg-black"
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
                  Featured Experience · {featuredEvent.category}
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
              <button
                type="button"
                onClick={() => onSelectEvent(featuredEvent)}
                className="min-h-[46px] px-6 rounded-xl de-bg-accent font-semibold text-sm inline-flex items-center gap-2 whitespace-nowrap shrink-0 shadow-sm"
              >
                Reserve Tickets
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </motion.section>
      )}

      {/* Personal Activity Counters */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('tickets', { ticketsSubTab: 'passes' })}
          className="text-left p-5 rounded-3xl border de-surface de-card-lift"
        >
          <div className="flex items-center justify-between text-[var(--text-secondary)] text-xs font-medium">
            <span>Active Passes</span>
            <Ticket className="w-4 h-4 de-text-accent" />
          </div>
          <div className="mt-3 text-3xl font-display font-extrabold">
            <AnimatedCounter value={validTicketsCount} />
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            {tickets.length} issued total
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('tickets', { ticketsSubTab: 'orders' })}
          className="text-left p-5 rounded-3xl border de-surface de-card-lift"
        >
          <div className="flex items-center justify-between text-[var(--text-secondary)] text-xs font-medium">
            <span>Pending Proofs</span>
            <Clock className="w-4 h-4 de-text-accent" />
          </div>
          <div className="mt-3 text-3xl font-display font-extrabold">
            <AnimatedCounter value={pendingOrders.length} />
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            {orders.filter((o) => o.status === 'approved').length} approved
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('memories')}
          className="text-left p-5 rounded-3xl border de-surface de-card-lift"
        >
          <div className="flex items-center justify-between text-[var(--text-secondary)] text-xs font-medium">
            <span>My Memories</span>
            <Camera className="w-4 h-4 de-text-accent" />
          </div>
          <div className="mt-3 text-3xl font-display font-extrabold">
            <AnimatedCounter value={myMemories.length} />
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            {memories.length} community clips
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('notifications')}
          className="text-left p-5 rounded-3xl border de-surface de-card-lift"
        >
          <div className="flex items-center justify-between text-[var(--text-secondary)] text-xs font-medium">
            <span>Unread Alerts</span>
            <Bell className="w-4 h-4 de-text-accent" />
          </div>
          <div className="mt-3 text-3xl font-display font-extrabold">
            <AnimatedCounter value={unreadNotifs.length} />
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            Updates &amp; announcements
          </p>
        </button>
      </section>

      {/* Latest Announcement Strip */}
      {announcements.length > 0 && (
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

      {/* Horizontal Trending Discovery Shelf */}
      {trendingEvents.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <TrendingUp className="w-5 h-5 de-text-accent" />
              <div>
                <h2 className="font-display text-2xl font-bold">Trending Now</h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Popular upcoming experiences across the city.
                </p>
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
                  <div className="text-xs text-[var(--text-muted)] flex items-center gap-1 truncate">
                    <MapPin className="w-3.5 h-3.5 de-text-accent shrink-0" />
                    <span className="truncate">{evt.venue}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Categories & Curated Discovery Grid */}
      <section className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold">Curated For You</h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Select a category or browse all live events.
            </p>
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

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {recommendedEvents.map((evt) => {
            const left = Math.max(0, evt.totalTickets - evt.soldTickets - (evt.pendingTickets || 0));
            return (
              <article
                key={evt.id}
                onClick={() => onSelectEvent(evt)}
                className="group cursor-pointer rounded-3xl overflow-hidden border de-surface de-card-lift flex flex-col"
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
                      {left > 0 ? `${left} left` : 'Sold out'}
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

      {/* Community Memories Preview */}
      {memories.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-bold">Community Memories</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Highlights shared by attendees from recent events.
              </p>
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
              <button
                key={mem.id}
                type="button"
                onClick={() => onNavigateTab('memories')}
                className="group relative aspect-[4/5] rounded-2xl overflow-hidden border border-[var(--surface-border)] bg-black text-left de-card-lift"
              >
                {mem.mediaType === 'video' ? (
                  <video
                    src={resolveMediaUrl(mem.mediaUrl)}
                    muted
                    playsInline
                    preload="metadata"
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
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
                <div className="absolute bottom-3 left-3 right-3 text-white space-y-1">
                  <div className="text-[11px] font-semibold truncate">{mem.userName}</div>
                  <div className="flex items-center justify-between text-[10px] font-mono text-white/75">
                    <span className="truncate">{mem.eventTitle}</span>
                    <span className="inline-flex items-center gap-1 shrink-0">
                      <Heart className="w-3 h-3" /> {mem.likes.length}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Recently Published & Orders Row */}
      <div className="grid lg:grid-cols-12 gap-6">
        {recentlyPublished.length > 0 && (
          <section className={`${orders.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'} space-y-4`}>
            <h2 className="font-display text-xl font-bold">Recently Added</h2>
            <div className="divide-y divide-[var(--surface-border)] rounded-3xl border de-surface overflow-hidden">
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
              <h2 className="font-display text-xl font-bold">Recent Orders</h2>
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
                  className="w-full text-left p-4 rounded-2xl border de-surface space-y-2 de-card-lift"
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
    </div>
  );
};
