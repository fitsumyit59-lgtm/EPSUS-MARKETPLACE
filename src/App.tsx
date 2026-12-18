import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  ArrowLeft,
  Bell,
  Camera,
  Compass,
  Home,
  LogOut,
  Settings as SettingsIcon,
  ShieldCheck,
  Ticket,
  User as UserIcon,
  WifiOff,
  Wrench,
} from 'lucide-react';
import {
  AdCampaignItem,
  AdminTabId,
  Announcement,
  AppNotification,
  DigitalTicket,
  EventCategoryItem,
  EventItem,
  EventMemory,
  PaymentMethod,
  PlatformSettings,
  SponsorItem,
  ThemePresetId,
  TicketOrder,
  User,
  UserTabId,
} from './types';
import { api, setSessionToken } from './services/api';
import { RealtimePacket, RealtimeStatus, realtimeClient } from './services/realtime';
import { resolveMediaUrl } from './lib/media';
import { BrandMark } from './components/BrandMark';
import { AuthGate } from './components/AuthGate';
import { ToastMessage, ToastStack } from './components/ToastBanner';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { muteAllMemoryVideos } from './components/MemoryVideoPlayer';
import { EASE_SMOOTH } from './components/MotionPrimitives';
import { UserDashboardView } from './views/UserDashboardView';
import {
  RouteState,
  SettingsSectionId,
  getRouteLabel,
  parseHashToRoute,
  routeKey,
  routeToHash,
  shouldIgnoreAppPopstate,
} from './lib/navigation';
import {
  ALL_THEME_IDS,
  StoredThemePreference,
  THEMES,
  applyThemeToDocument,
  readStoredThemePreference,
  resolveEffectiveTheme,
  writeStoredThemePreference,
} from './lib/themes';
import { canAccessAdminPortal } from './lib/adminPermissions';

const loadExploreView = () => import('./views/ExploreEventsView');
const loadTicketsView = () => import('./views/MyTicketsView');
const loadMemoriesView = () => import('./views/EventMemoriesView');
const loadNotificationsView = () => import('./views/NotificationsView');
const loadProfileView = () => import('./views/ProfileView');
const loadSettingsView = () => import('./views/SettingsView');
const loadAdminPortal = () => import('./views/admin/AdminPortal');

const ExploreEventsView = lazy(() =>
  loadExploreView().then((m) => ({ default: m.ExploreEventsView }))
);
const MyTicketsView = lazy(() =>
  loadTicketsView().then((m) => ({ default: m.MyTicketsView }))
);
const EventMemoriesView = lazy(() =>
  loadMemoriesView().then((m) => ({ default: m.EventMemoriesView }))
);
const NotificationsView = lazy(() =>
  loadNotificationsView().then((m) => ({ default: m.NotificationsView }))
);
const ProfileView = lazy(() =>
  loadProfileView().then((m) => ({ default: m.ProfileView }))
);
const SettingsView = lazy(() =>
  loadSettingsView().then((m) => ({ default: m.SettingsView }))
);
const AdminPortal = lazy(() =>
  loadAdminPortal().then((m) => ({ default: m.AdminPortal }))
);

const PUBLIC_CATALOG_CACHE_KEY = 'dynamic_events_public_cache_v1';

const DEFAULT_SETTINGS: PlatformSettings = {
  platformName: 'Dynamic Atelier',
  tagline: 'Curated Experiences. Verified Passes.',
  currency: 'ETB',
  supportEmail: 'support@dynamicatelier.com',
  supportPhone: '+251 911 000 000',
  allowMemoriesUploads: true,
  requireVerificationToBuy: false,
  maintenanceMode: false,
  maxTicketsPerOrder: 10,
  defaultThemePreset: 'dynamic-original',
  defaultColorMode: 'dark',
  enabledThemes: [...ALL_THEME_IDS],
  brandAccentColor: '',
  brandLogoUrl: '',
  heroBannerMessage: '',
  dashboardCopy: {},
  dashboardVideoConfig: {
    heightPreset: 'standard',
    customHeightPx: 300,
    fitMode: 'cover',
    scale: 1,
    focusX: 50,
    focusY: 50,
    opacity: 0.72,
    clipStartSec: 0,
    clipEndSec: 0,
  },
  updatedAt: new Date().toISOString(),
};

function readPublicCache(): {
  events?: EventItem[];
  paymentMethods?: PaymentMethod[];
  settings?: PlatformSettings;
} {
  try {
    const raw = localStorage.getItem(PUBLIC_CATALOG_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writePublicCache(
  events: EventItem[],
  paymentMethods: PaymentMethod[],
  settings: PlatformSettings
) {
  try {
    localStorage.setItem(
      PUBLIC_CATALOG_CACHE_KEY,
      JSON.stringify({ events, paymentMethods, settings })
    );
  } catch {
    // ignore storage quota errors
  }
}

function ViewSkeleton() {
  return (
    <div className="space-y-6 animate-fade-in" aria-busy="true" aria-label="Loading view">
      <div className="h-10 w-64 rounded-2xl de-skeleton" />
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="h-64 rounded-3xl de-skeleton border border-[var(--surface-border)]" />
        <div className="h-64 rounded-3xl de-skeleton border border-[var(--surface-border)] hidden sm:block" />
        <div className="h-64 rounded-3xl de-skeleton border border-[var(--surface-border)] hidden lg:block" />
      </div>
    </div>
  );
}

export function App() {
  const initialPublic = useRef(readPublicCache());

  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [events, setEvents] = useState<EventItem[]>(initialPublic.current.events || []);
  const [categories, setCategories] = useState<EventCategoryItem[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>(
    initialPublic.current.paymentMethods || []
  );
  const [memories, setMemories] = useState<EventMemory[]>([]);
  const [ads, setAds] = useState<AdCampaignItem[]>([]);
  const [sponsors, setSponsors] = useState<SponsorItem[]>([]);
  const [hasMoreMemories, setHasMoreMemories] = useState(false);
  const [orders, setOrders] = useState<TicketOrder[]>([]);
  const [tickets, setTickets] = useState<DigitalTicket[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [settings, setSettings] = useState<PlatformSettings>(
    initialPublic.current.settings || DEFAULT_SETTINGS
  );

  // Centralized hash & history routing
  const initialRoute = useRef<RouteState>(
    typeof window !== 'undefined'
      ? parseHashToRoute(window.location.hash, true)
      : { mode: 'user', tab: 'home' }
  );
  const [route, setRoute] = useState<RouteState>(initialRoute.current);
  const historyStackRef = useRef<RouteState[]>([initialRoute.current]);
  const [historyCount, setHistoryCount] = useState(1);
  const nativeHistoryDepthRef = useRef(0);
  const scrollPositionsRef = useRef<Map<string, number>>(new Map());
  const routeRef = useRef<RouteState>(initialRoute.current);

  useEffect(() => {
    routeRef.current = route;
  }, [route]);

  // Preserved Explore filter state across forward/back navigation
  const [exploreSearch, setExploreSearch] = useState('');
  const [exploreCategory, setExploreCategory] = useState('All');
  const [exploreSortBy, setExploreSortBy] = useState<'date' | 'price-asc' | 'price-desc'>('date');

  // Centralized Theme Engine state (restored immediately from localStorage, synced to server profile)
  const [localThemePref, setLocalThemePref] = useState<StoredThemePreference>(() =>
    readStoredThemePreference()
  );
  const [themePreview, setThemePreview] = useState<{
    preset: ThemePresetId;
    mode: 'dark' | 'light';
    accent: string | null;
  } | null>(null);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [realtimeStatus, setRealtimeStatus] = useState<RealtimeStatus>('connecting');

  const stateVersionRef = useRef<number>(0);
  const currentUserRef = useRef<User | null>(null);
  const seenNotificationIdsRef = useRef<Set<string>>(new Set());
  const themeSaveSeqRef = useRef<number>(0);

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  const effectiveTheme = resolveEffectiveTheme(currentUser, settings, localThemePref);
  const activeDisplayTheme = themePreview
    ? {
        preset: themePreview.preset,
        colorMode: themePreview.mode,
        accentColor: themePreview.accent,
      }
    : effectiveTheme;

  // Apply CSS design tokens whenever theme changes + keep local cache warm when authenticated
  useEffect(() => {
    applyThemeToDocument(
      activeDisplayTheme.preset,
      activeDisplayTheme.colorMode,
      activeDisplayTheme.accentColor
    );
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.typographyScale = settings.typographyScale || 'balanced';
      document.documentElement.dataset.headingStyle = settings.headingFontStyle || 'display';
    }
    if (!themePreview && currentUser) {
      writeStoredThemePreference({
        preset: currentUser.preferences?.followPlatformDefault
          ? null
          : effectiveTheme.preset,
        colorMode: effectiveTheme.colorMode,
        accentColor: effectiveTheme.accentColor,
        followPlatformDefault: Boolean(currentUser.preferences?.followPlatformDefault),
      });
    }
  }, [
    activeDisplayTheme.preset,
    activeDisplayTheme.colorMode,
    activeDisplayTheme.accentColor,
    settings.typographyScale,
    settings.headingFontStyle,
    themePreview,
    currentUser,
    effectiveTheme.preset,
    effectiveTheme.colorMode,
    effectiveTheme.accentColor,
  ]);

  const pushToast = useCallback((type: 'success' | 'error' | 'info', text: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const restoreScrollFor = useCallback((target: RouteState, scrollToTop = false) => {
    requestAnimationFrame(() => {
      if (scrollToTop) {
        window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }
      const saved = scrollPositionsRef.current.get(routeKey(target)) ?? 0;
      window.scrollTo({ top: saved, behavior: 'auto' });
    });
  }, []);

  const navigateTo = useCallback(
    (nextRaw: RouteState, opts?: { replace?: boolean; resetScroll?: boolean }) => {
      const isAdmin = canAccessAdminPortal(currentUserRef.current);
      const next: RouteState =
        nextRaw.mode === 'admin' && !isAdmin ? { mode: 'user', tab: 'home' } : nextRaw;

      const cur = routeRef.current;
      if (routeKey(cur) === routeKey(next)) return;

      scrollPositionsRef.current.set(routeKey(cur), window.scrollY);
      const nextHash = routeToHash(next);

      if (opts?.replace) {
        const stack = [...historyStackRef.current];
        stack[stack.length - 1] = next;
        historyStackRef.current = stack;
        setHistoryCount(stack.length);
        try {
          window.history.replaceState({ route: next }, '', nextHash);
        } catch {
          window.location.hash = nextHash;
        }
      } else {
        const stack = [...historyStackRef.current, next].slice(-40);
        historyStackRef.current = stack;
        setHistoryCount(stack.length);
        nativeHistoryDepthRef.current += 1;
        try {
          window.history.pushState({ route: next }, '', nextHash);
        } catch {
          window.location.hash = nextHash;
        }
      }

      setRoute(next);
      restoreScrollFor(next, opts?.resetScroll ?? true);
    },
    [restoreScrollFor]
  );

  const goBack = useCallback(() => {
    if (nativeHistoryDepthRef.current > 0) {
      window.history.back();
      return;
    }

    if (historyStackRef.current.length > 1) {
      scrollPositionsRef.current.set(routeKey(routeRef.current), window.scrollY);
      const stack = historyStackRef.current.slice(0, -1);
      const prev = stack[stack.length - 1];
      historyStackRef.current = stack;
      setHistoryCount(stack.length);
      try {
        window.history.replaceState({ route: prev }, '', routeToHash(prev));
      } catch {
        window.location.hash = routeToHash(prev);
      }
      setRoute(prev);
      restoreScrollFor(prev, false);
      return;
    }

    const cur = routeRef.current;
    if (cur.mode === 'user' && cur.tab === 'explore' && cur.eventId) {
      navigateTo({ mode: 'user', tab: 'explore' }, { replace: true, resetScroll: false });
    } else if (cur.mode === 'user' && cur.tab === 'tickets' && (cur.ticketId || cur.ticketsSubTab === 'orders')) {
      navigateTo({ mode: 'user', tab: 'tickets', ticketsSubTab: 'passes' }, { replace: true, resetScroll: false });
    } else if (cur.mode === 'admin' && cur.tab !== 'overview') {
      navigateTo({ mode: 'admin', tab: 'overview' }, { replace: true });
    } else {
      navigateTo({ mode: 'user', tab: 'home' }, { replace: true });
    }
  }, [navigateTo, restoreScrollFor]);

  useEffect(() => {
    try {
      window.history.replaceState({ route: routeRef.current }, '', routeToHash(routeRef.current));
    } catch {
      // ignore sandbox history error
    }

    const handlePopState = (event: PopStateEvent) => {
      if (shouldIgnoreAppPopstate()) {
        return;
      }

      scrollPositionsRef.current.set(routeKey(routeRef.current), window.scrollY);
      if (nativeHistoryDepthRef.current > 0) {
        nativeHistoryDepthRef.current -= 1;
      }

      const isAdmin = canAccessAdminPortal(currentUserRef.current);
      const stateRoute = event.state?.route as RouteState | undefined;
      let target =
        stateRoute && typeof stateRoute === 'object'
          ? stateRoute.mode === 'admin' && !isAdmin
            ? ({ mode: 'user', tab: 'home' } as RouteState)
            : stateRoute
          : parseHashToRoute(window.location.hash, isAdmin);

      if (target.mode === 'admin' && !isAdmin) {
        target = { mode: 'user', tab: 'home' };
        try {
          window.history.replaceState({ route: target }, '', routeToHash(target));
        } catch {
          // ignore
        }
      }

      const stack = historyStackRef.current;
      const targetK = routeKey(target);
      if (stack.length >= 2 && routeKey(stack[stack.length - 2]) === targetK) {
        historyStackRef.current = stack.slice(0, -1);
      } else {
        historyStackRef.current = [...stack, target].slice(-40);
      }
      setHistoryCount(historyStackRef.current.length);
      setRoute(target);
      restoreScrollFor(target, false);
    };

    const handleHashChange = () => {
      const isAdmin = canAccessAdminPortal(currentUserRef.current);
      const parsed = parseHashToRoute(window.location.hash, isAdmin);
      if (routeKey(parsed) !== routeKey(routeRef.current)) {
        setRoute(parsed);
        restoreScrollFor(parsed, false);
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handleHashChange);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, [restoreScrollFor]);

  useEffect(() => {
    if (!loading && route.mode === 'admin' && !canAccessAdminPortal(currentUser)) {
      navigateTo({ mode: 'user', tab: 'home' }, { replace: true });
    }
  }, [loading, currentUser, route.mode, navigateTo]);

  const refreshData = useCallback(
    async (showSpinner = false, forceFull = true) => {
      if (showSpinner) setLoading(true);
      try {
        const data = await api.bootstrap(forceFull ? undefined : stateVersionRef.current);
        if (data.token) {
          setSessionToken(data.token);
          realtimeClient.refreshAuth();
        }
        if (data.stateVersion) {
          stateVersionRef.current = data.stateVersion;
          realtimeClient.setKnownVersion(data.stateVersion);
        }
        if (data.upToDate) {
          if (data.user) setCurrentUser(data.user);
          return;
        }
        setCurrentUser(data.user);
        setEvents(data.events);
        if (Array.isArray(data.categories)) setCategories(data.categories);
        setPaymentMethods(data.paymentMethods);
        setMemories(data.memories);
        if (Array.isArray(data.ads)) setAds(data.ads);
        if (Array.isArray(data.sponsors)) setSponsors(data.sponsors);
        setHasMoreMemories(Boolean(data.hasMoreMemories));
        setOrders(data.orders);
        setTickets(data.tickets);
        setNotifications(data.notifications);
        seenNotificationIdsRef.current = new Set(data.notifications.map((n) => n.id));
        setAnnouncements(data.announcements);
        setSettings(data.settings);
        writePublicCache(data.events, data.paymentMethods, data.settings);

        if (!canAccessAdminPortal(data.user) && routeRef.current.mode === 'admin') {
          navigateTo({ mode: 'user', tab: 'home' }, { replace: true });
        }
      } catch (err: any) {
        // Never clear existing login session on transient restart/network errors during republish
        if (showSpinner) {
          pushToast('error', err.message || 'Unable to connect to server. Retrying shortly...');
        }
      } finally {
        if (showSpinner) setLoading(false);
      }
    },
    [navigateTo, pushToast]
  );

  useEffect(() => {
    refreshData(true, true);
  }, [refreshData]);

  // Keep session seamlessly restored when returning to an existing tab after updates or sleep
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) {
        api.refreshSession().then((res) => {
          if (res?.user) {
            setCurrentUser(res.user);
          }
        });
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  useEffect(() => {
    const unsubscribe = realtimeClient.subscribe((packet: RealtimePacket) => {
      if (typeof packet.stateVersion === 'number' && packet.stateVersion > stateVersionRef.current) {
        stateVersionRef.current = packet.stateVersion;
      }

      switch (packet.type) {
        case 'connected': {
          if (packet.syncRequired) {
            refreshData(false, true);
          }
          break;
        }

        case 'event:created':
        case 'event:updated': {
          const ev = packet.event as EventItem | undefined;
          if (!ev) break;
          setEvents((prev) => {
            const idx = prev.findIndex((item) => item.id === ev.id);
            if (idx === -1) return [ev, ...prev];
            const next = [...prev];
            next[idx] = ev;
            return next;
          });
          break;
        }

        case 'event:deleted': {
          const eventId = packet.eventId as string | undefined;
          if (!eventId) break;
          setEvents((prev) => prev.filter((item) => item.id !== eventId));
          const cur = routeRef.current;
          if (cur.mode === 'user' && cur.tab === 'explore' && cur.eventId === eventId) {
            navigateTo({ mode: 'user', tab: 'explore' }, { replace: true });
            pushToast('info', 'This event was removed or unpublished.');
          }
          break;
        }

        case 'order:created':
        case 'order:updated': {
          const ord = packet.order as TicketOrder | undefined;
          if (!ord) break;
          setOrders((prev) => {
            const idx = prev.findIndex((item) => item.id === ord.id);
            if (idx === -1) return [ord, ...prev];
            const next = [...prev];
            next[idx] = ord;
            return next;
          });
          break;
        }

        case 'tickets:issued': {
          const issued = (packet.tickets || []) as DigitalTicket[];
          if (issued.length === 0) break;
          setTickets((prev) => {
            const existingIds = new Set(prev.map((t) => t.id));
            const additions = issued.filter((t) => !existingIds.has(t.id));
            return additions.length > 0 ? [...additions, ...prev] : prev;
          });
          break;
        }

        case 'ticket:updated': {
          const tkt = packet.ticket as DigitalTicket | undefined;
          if (!tkt) break;
          setTickets((prev) => {
            const idx = prev.findIndex((item) => item.id === tkt.id);
            if (idx === -1) return [tkt, ...prev];
            const next = [...prev];
            next[idx] = tkt;
            return next;
          });
          break;
        }

        case 'notification:created': {
          const notif = packet.notification as AppNotification | undefined;
          if (!notif) break;
          setNotifications((prev) =>
            prev.some((n) => n.id === notif.id) ? prev : [notif, ...prev]
          );
          if (!seenNotificationIdsRef.current.has(notif.id)) {
            seenNotificationIdsRef.current.add(notif.id);
            if (
              notif.category === 'payment' ||
              notif.category === 'ticket' ||
              notif.category === 'announcement'
            ) {
              pushToast('info', notif.title);
            }
          }
          break;
        }

        case 'notifications:read': {
          const id = packet.notificationId as string | undefined;
          if (!id) break;
          setNotifications((prev) =>
            prev.map((n) => (n.id === id ? { ...n, read: true } : n))
          );
          break;
        }

        case 'notifications:read_all': {
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
          break;
        }

        case 'announcement:created': {
          const ann = packet.announcement as Announcement | undefined;
          if (!ann) break;
          setAnnouncements((prev) =>
            prev.some((a) => a.id === ann.id) ? prev : [ann, ...prev]
          );
          break;
        }

        case 'announcement:deleted': {
          const id = packet.announcementId as string | undefined;
          if (!id) break;
          setAnnouncements((prev) => prev.filter((a) => a.id !== id));
          break;
        }

        case 'memory:created': {
          const mem = packet.memory as EventMemory | undefined;
          if (!mem) break;
          setMemories((prev) =>
            prev.some((m) => m.id === mem.id) ? prev : [mem, ...prev]
          );
          break;
        }

        case 'memory:liked': {
          const { memoryId, likes } = packet;
          if (!memoryId || !Array.isArray(likes)) break;
          setMemories((prev) =>
            prev.map((m) => (m.id === memoryId ? { ...m, likes } : m))
          );
          break;
        }

        case 'memory:commented': {
          const { memoryId, comment, commentsCount } = packet;
          if (!memoryId || !comment) break;
          setMemories((prev) =>
            prev.map((m) => {
              if (m.id !== memoryId) return m;
              const currentComments = m.comments || [];
              if (currentComments.some((c) => c.id === comment.id)) {
                return { ...m, commentsCount };
              }
              const tempIdx = currentComments.findIndex(
                (c) => c.id.startsWith('temp-') && c.userId === comment.userId && c.text === comment.text
              );
              let nextComments = currentComments;
              if (tempIdx !== -1) {
                nextComments = [...currentComments];
                nextComments[tempIdx] = comment;
              } else {
                nextComments = [...currentComments, comment];
              }
              return { ...m, commentsCount, comments: nextComments };
            })
          );
          break;
        }

        case 'memory:moderated': {
          const mem = packet.memory as EventMemory | undefined;
          if (!mem) break;
          if (mem.isHidden && !canAccessAdminPortal(currentUserRef.current)) {
            setMemories((prev) => prev.filter((m) => m.id !== mem.id));
          } else {
            setMemories((prev) => {
              const exists = prev.some((m) => m.id === mem.id);
              return exists ? prev.map((m) => (m.id === mem.id ? { ...m, ...mem } : m)) : [mem, ...prev];
            });
          }
          break;
        }

        case 'memory:deleted': {
          const id = packet.memoryId as string | undefined;
          if (!id) break;
          setMemories((prev) => prev.filter((m) => m.id !== id));
          break;
        }

        case 'ads:updated': {
          if (Array.isArray(packet.ads)) {
            setAds(packet.ads);
          } else {
            api
              .getPublicAds()
              .then((res) => setAds(res.ads || []))
              .catch(() => {});
          }
          break;
        }

        case 'sponsors:updated': {
          if (Array.isArray(packet.sponsors)) {
            setSponsors(packet.sponsors);
          } else {
            api
              .getPublicSponsors()
              .then((res) => setSponsors(res.sponsors || []))
              .catch(() => {});
          }
          break;
        }

        case 'payment_methods:updated': {
          if (Array.isArray(packet.paymentMethods)) {
            setPaymentMethods(packet.paymentMethods);
          }
          break;
        }

        case 'categories:updated': {
          if (Array.isArray(packet.categories)) {
            setCategories(packet.categories);
          }
          break;
        }

        case 'settings:updated': {
          if (packet.settings) {
            setSettings(packet.settings);
          }
          break;
        }

        case 'user:updated': {
          const updated = packet.user as User | undefined;
          if (updated && currentUserRef.current?.id === updated.id) {
            if (updated.status === 'suspended' || updated.status === 'deactivated') {
              setSessionToken(null);
              setCurrentUser(null);
              navigateTo({ mode: 'user', tab: 'home' }, { replace: true });
              realtimeClient.refreshAuth();
              pushToast(
                'error',
                updated.status === 'deactivated'
                  ? 'Your account has been deactivated by an administrator.'
                  : 'Your account has been suspended by an administrator.'
              );
            } else {
              setCurrentUser(updated);
              if (!canAccessAdminPortal(updated) && routeRef.current.mode === 'admin') {
                navigateTo({ mode: 'user', tab: 'home' }, { replace: true });
              }
            }
          }
          break;
        }

        case 'user:deleted': {
          const deletedId = packet.userId as string | undefined;
          if (deletedId && currentUserRef.current?.id === deletedId) {
            setSessionToken(null);
            setCurrentUser(null);
            navigateTo({ mode: 'user', tab: 'home' }, { replace: true });
            realtimeClient.refreshAuth();
            pushToast('error', 'Your account session is no longer active.');
          }
          break;
        }

        default:
          break;
      }
    }, setRealtimeStatus);

    return unsubscribe;
  }, [navigateTo, pushToast, refreshData]);

  const handleLoadMoreMemories = useCallback(async () => {
    try {
      const res = await api.getMemories({ limit: 40, offset: memories.length });
      setHasMoreMemories(res.hasMore);
      setMemories((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const extra = res.memories.filter((m) => !seen.has(m.id));
        return extra.length > 0 ? [...prev, ...extra] : prev;
      });
    } catch (err: any) {
      pushToast('error', err.message || 'Could not load older memories.');
    }
  }, [memories.length, pushToast]);

  const handlePreviewTheme = useCallback(
    (preset: ThemePresetId, mode: 'dark' | 'light', accent: string | null) => {
      setThemePreview({ preset, mode, accent });
    },
    []
  );

  const handleClearPreview = useCallback(() => {
    setThemePreview(null);
  }, []);

  const handleSaveThemePreferences = useCallback(
    async (
      preset: ThemePresetId | null,
      mode: 'dark' | 'light',
      accent: string | null,
      opts?: { followPlatformDefault?: boolean }
    ) => {
      const seq = ++themeSaveSeqRef.current;
      const followDefault = opts?.followPlatformDefault ?? false;
      setThemePreview(null);
      const nextStored: StoredThemePreference = {
        preset,
        colorMode: mode,
        accentColor: accent,
        followPlatformDefault: followDefault,
      };
      setLocalThemePref(nextStored);
      writeStoredThemePreference(nextStored);

      const userNow = currentUserRef.current;
      if (!userNow) return;

      const optimisticUser: User = {
        ...userNow,
        preferences: {
          ...userNow.preferences,
          theme: mode,
          themePreset: preset,
          accentColor: accent,
          followPlatformDefault: followDefault,
        },
      };
      setCurrentUser(optimisticUser);

      try {
        const res = await api.updateProfile({
          preferences: optimisticUser.preferences,
        });
        if (seq === themeSaveSeqRef.current) {
          setCurrentUser(res.user);
        }
      } catch (err) {
        if (seq === themeSaveSeqRef.current) {
          setCurrentUser(userNow);
        }
        throw err;
      }
    },
    []
  );

  const handleQuickToggleMode = useCallback(() => {
    const nextMode: 'dark' | 'light' =
      activeDisplayTheme.colorMode === 'dark' ? 'light' : 'dark';
    const userNow = currentUserRef.current;
    let safePreset: ThemePresetId | null = null;
    if (themePreview) {
      safePreset = effectiveTheme.enabledThemes.includes(themePreview.preset)
        ? themePreview.preset
        : null;
    } else if (userNow) {
      const savedPreset = userNow.preferences?.themePreset;
      safePreset =
        savedPreset && effectiveTheme.enabledThemes.includes(savedPreset)
          ? savedPreset
          : null;
    } else {
      safePreset = effectiveTheme.preset;
    }

    const currentAccent = themePreview
      ? themePreview.accent
      : userNow
        ? (userNow.preferences?.accentColor ?? null)
        : effectiveTheme.accentColor;

    handleSaveThemePreferences(safePreset, nextMode, currentAccent, {
      followPlatformDefault: false,
    }).catch((err: any) => {
      pushToast('error', err?.message || 'Could not update color mode.');
    });
  }, [activeDisplayTheme.colorMode, effectiveTheme.accentColor, effectiveTheme.enabledThemes, effectiveTheme.preset, handleSaveThemePreferences, pushToast, themePreview]);

  const handleQuickGuestThemeChange = (preset: ThemePresetId, mode: 'dark' | 'light') => {
    const nextStored: StoredThemePreference = {
      preset,
      colorMode: mode,
      accentColor: null,
      followPlatformDefault: false,
    };
    setLocalThemePref(nextStored);
    writeStoredThemePreference(nextStored);
  };

  const handleLogout = async () => {
    try {
      await api.logout();
    } catch {
      // clear local state regardless
    }
    setSessionToken(null);
    setCurrentUser(null);
    setThemePreview(null);
    setOrders([]);
    setTickets([]);
    setNotifications([]);
    seenNotificationIdsRef.current.clear();
    navigateTo({ mode: 'user', tab: 'home' }, { replace: true });
    realtimeClient.refreshAuth();
    pushToast('info', 'Signed out cleanly.');
  };

  const handleSelectEvent = (ev: EventItem | null) => {
    if (!ev) {
      if (
        routeRef.current.mode === 'user' &&
        routeRef.current.tab === 'explore' &&
        routeRef.current.eventId
      ) {
        goBack();
      } else {
        navigateTo({ mode: 'user', tab: 'explore' });
      }
      return;
    }
    loadExploreView();
    navigateTo({ mode: 'user', tab: 'explore', eventId: ev.id });
  };

  const handleNavigateTab = (
    tab: UserTabId,
    opts?: { ticketsSubTab?: 'passes' | 'orders'; settingsSection?: SettingsSectionId }
  ) => {
    if (tab === 'tickets') {
      navigateTo({
        mode: 'user',
        tab: 'tickets',
        ticketsSubTab: opts?.ticketsSubTab || 'passes',
      });
      return;
    }
    if (tab === 'settings') {
      navigateTo({
        mode: 'user',
        tab: 'settings',
        settingsSection: opts?.settingsSection || 'all',
      });
      return;
    }
    navigateTo({ mode: 'user', tab });
  };

  const handleOpenNotificationTarget = (notif: AppNotification) => {
    if (notif.category === 'event' && notif.relatedId) {
      navigateTo({ mode: 'user', tab: 'explore', eventId: notif.relatedId });
      return;
    }
    if (notif.category === 'ticket') {
      navigateTo({
        mode: 'user',
        tab: 'tickets',
        ticketsSubTab: 'passes',
        ticketId: notif.relatedId,
      });
      return;
    }
    if (notif.category === 'payment') {
      navigateTo({ mode: 'user', tab: 'tickets', ticketsSubTab: 'orders' });
      return;
    }
  };

  const prefetchTab = (tab: UserTabId) => {
    if (tab === 'explore') loadExploreView();
    else if (tab === 'tickets') loadTicketsView();
    else if (tab === 'memories') loadMemoriesView();
    else if (tab === 'notifications') loadNotificationsView();
    else if (tab === 'profile') loadProfileView();
    else if (tab === 'settings') loadSettingsView();
  };

  const isAdminMode = route.mode === 'admin' && canAccessAdminPortal(currentUser);
  const activeTab: UserTabId =
    route.mode === 'user' ? (route.tab as UserTabId) : 'home';
  const selectedEvent: EventItem | null =
    route.mode === 'user' && route.tab === 'explore' && route.eventId
      ? events.find((e) => e.id === route.eventId) || null
      : null;

  useEffect(() => {
    muteAllMemoryVideos();
  }, [route.mode, route.tab, activeTab, selectedEvent?.id]);

  const previousStackRoute =
    historyCount > 1 ? historyStackRef.current[historyCount - 2] : undefined;
  const backLabel = previousStackRoute ? getRouteLabel(previousStackRoute) : undefined;

  const canShowUserBackBar =
    !selectedEvent &&
    ((historyCount > 1 && activeTab !== 'home') ||
      (route.mode === 'user' &&
        route.tab === 'tickets' &&
        (Boolean(route.ticketId) || route.ticketsSubTab === 'orders')));

  const unreadCount = notifications.filter((n) => !n.read).length;

  const navItems: Array<{
    id: UserTabId;
    label: string;
    mobileLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'home', label: 'Home', mobileLabel: 'Home', icon: Home },
    { id: 'explore', label: 'Explore Events', mobileLabel: 'Explore', icon: Compass },
    { id: 'tickets', label: 'My Tickets', mobileLabel: 'Tickets', icon: Ticket },
    { id: 'memories', label: 'Memories', mobileLabel: 'Memories', icon: Camera },
    { id: 'notifications', label: 'Alerts', mobileLabel: 'Alerts', icon: Bell, badge: unreadCount },
    { id: 'profile', label: 'Profile', mobileLabel: 'Profile', icon: UserIcon },
    { id: 'settings', label: 'Settings', mobileLabel: 'Settings', icon: SettingsIcon },
  ];

  const mobileBottomItems = navItems.filter(
    (item) => item.id !== 'notifications' && item.id !== 'settings'
  );

  const showConnectivityBanner =
    realtimeStatus === 'offline' || realtimeStatus === 'reconnecting';

  const currentThemeDef = THEMES[activeDisplayTheme.preset] || THEMES['dynamic-original'];

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-[100dvh] de-canvas flex flex-col relative">
        <a href="#main-content" className="de-skip-link">
          Skip to main content
        </a>
        <AmbientBackdrop />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />

        {showConnectivityBanner && (
          <div
            role="status"
            className="de-bg-accent text-xs font-semibold px-4 py-2 flex items-center justify-center gap-2 z-50"
          >
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>
              {realtimeStatus === 'offline'
                ? 'You are currently offline. Live sync resumes automatically when internet returns.'
                : 'Reconnecting to live updates...'}
            </span>
          </div>
        )}

        {loading ? (
          <div className="min-h-[100dvh] de-hero-mesh flex flex-col items-center justify-center gap-4 p-6">
            <BrandMark
              size="lg"
              logoUrl={settings.brandLogoUrl}
              platformName={settings.platformName}
            />
            <div className="w-40 h-1 rounded-full de-surface-subtle overflow-hidden">
              <motion.div
                initial={{ x: '-100%' }}
                animate={{ x: '100%' }}
                transition={{ repeat: Infinity, duration: 1.1, ease: 'easeInOut' }}
                className="h-full w-1/2 de-bg-accent rounded-full"
              />
            </div>
          </div>
        ) : !currentUser ? (
          <AuthGate
            settings={settings}
            activePreset={activeDisplayTheme.preset}
            colorMode={activeDisplayTheme.colorMode}
            onQuickThemeChange={handleQuickGuestThemeChange}
            onAuthenticated={(user) => {
              setCurrentUser(user);
              navigateTo({ mode: 'user', tab: 'home' }, { replace: true });
              realtimeClient.refreshAuth();
              refreshData(false, true);
            }}
            onToast={pushToast}
          />
        ) : settings.maintenanceMode && !canAccessAdminPortal(currentUser) ? (
          <div className="min-h-[100dvh] de-hero-mesh flex items-center justify-center p-6">
            <div className="max-w-md w-full rounded-3xl border de-surface p-8 text-center space-y-5 shadow-2xl">
              <div className="flex justify-center">
                <BrandMark
                  size="md"
                  logoUrl={settings.brandLogoUrl}
                  platformName={settings.platformName}
                />
              </div>
              <div className="w-12 h-12 rounded-2xl de-bg-accent-soft de-text-accent flex items-center justify-center mx-auto">
                <Wrench className="w-6 h-6" />
              </div>
              <div className="space-y-2">
                <h1 className="text-2xl font-display font-bold">Scheduled Platform Maintenance</h1>
                <p className="text-sm text-[var(--text-secondary)]">
                  {settings.platformName} is temporarily paused for updates. Contact{' '}
                  <span className="font-medium text-[var(--text-primary)]">
                    {settings.supportEmail}
                  </span>
                  .
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full min-h-[44px] rounded-xl border de-surface-subtle text-sm font-semibold inline-flex items-center justify-center gap-2 hover:border-[var(--accent)]"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          </div>
        ) : isAdminMode ? (
          <Suspense
            fallback={
              <div className="min-h-[100dvh] de-hero-mesh flex flex-col items-center justify-center gap-4 p-6">
                <BrandMark
                  size="lg"
                  logoUrl={settings.brandLogoUrl}
                  platformName={settings.platformName}
                />
                <p className="text-xs font-mono uppercase tracking-[0.22em] text-[var(--text-muted)]">
                  Opening Admin Console...
                </p>
              </div>
            }
          >
            <AdminPortal
              currentUser={currentUser}
              settings={settings}
              activeTab={route.mode === 'admin' ? (route.tab as AdminTabId) : 'overview'}
              activePreset={activeDisplayTheme.preset}
              colorMode={activeDisplayTheme.colorMode}
              activeAccent={activeDisplayTheme.accentColor}
              activePresetName={THEMES[activeDisplayTheme.preset].name}
              onToggleColorMode={handleQuickToggleMode}
              onPreviewTheme={handlePreviewTheme}
              onClearPreview={handleClearPreview}
              onSaveThemePreferences={handleSaveThemePreferences}
              onNavigateTab={(adminTab: AdminTabId) =>
                navigateTo({ mode: 'admin', tab: adminTab })
              }
              onBackAdmin={goBack}
              canGoBackAdmin={historyCount > 1}
              backLabelAdmin={backLabel}
              onSettingsUpdated={(next) => setSettings(next)}
              onExitAdmin={() => {
                navigateTo({ mode: 'user', tab: 'home' });
                refreshData(false, true);
              }}
              onToast={pushToast}
            />
          </Suspense>
        ) : (
          <div className="min-h-[100dvh] flex flex-col md:flex-row de-ambient-stage">
            {/* Desktop Architectural Sidebar */}
            <aside className="hidden md:flex md:w-64 xl:w-72 min-[2560px]:w-80 md:shrink-0 sticky top-0 h-[100dvh] border-r border-[var(--surface-border)] de-glass flex-col justify-between z-30">
              <div className="p-5 space-y-6 overflow-y-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => handleNavigateTab('home')}
                  className="text-left block w-full"
                  aria-label="Go to home dashboard"
                >
                  <BrandMark
                    size="sm"
                    showSubtext
                    logoUrl={settings.brandLogoUrl}
                    platformName={settings.platformName}
                  />
                </button>

                <nav aria-label="Main navigation" className="space-y-1.5">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => prefetchTab(item.id)}
                        onFocus={() => prefetchTab(item.id)}
                        onClick={() => handleNavigateTab(item.id)}
                        className={`relative w-full min-h-[44px] px-3.5 rounded-2xl text-sm font-semibold flex items-center justify-between gap-2.5 whitespace-nowrap transition-colors ${
                          active
                            ? 'text-[var(--accent-foreground)]'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-subtle)]'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="desktop-nav-active"
                            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                            className="absolute inset-0 rounded-2xl de-bg-accent -z-0 shadow-sm"
                          />
                        )}
                        <span className="relative z-10 inline-flex items-center gap-3">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{item.label}</span>
                        </span>
                        {item.badge !== undefined && item.badge > 0 && (
                          <span
                            className={`relative z-10 font-mono text-[10px] font-bold px-2 py-0.5 rounded-md tabular-nums ${
                              active ? 'bg-black/20 text-current' : 'de-bg-accent-soft'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>

                {canAccessAdminPortal(currentUser) && (
                  <div className="pt-4 border-t border-[var(--surface-border)]">
                    <button
                      type="button"
                      onMouseEnter={() => loadAdminPortal()}
                      onFocus={() => loadAdminPortal()}
                      onClick={() => navigateTo({ mode: 'admin', tab: 'overview' })}
                      className="w-full min-h-[44px] px-3.5 rounded-2xl border de-border-accent de-bg-accent-soft text-xs font-bold flex items-center justify-between gap-2 hover:opacity-90"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <ShieldCheck className="w-4 h-4" />
                        Admin Console
                      </span>
                      <span className="font-mono text-[10px] uppercase">Manage</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Sidebar Footer: Profile Card */}
              <div className="p-4 border-t border-[var(--surface-border)] space-y-2.5">
                <button
                  type="button"
                  onMouseEnter={() => loadProfileView()}
                  onClick={() => handleNavigateTab('profile')}
                  className="w-full p-2.5 rounded-2xl de-surface-subtle border hover:border-[var(--accent)] flex items-center gap-3 text-left"
                >
                  {currentUser.avatar ? (
                    <img
                      src={resolveMediaUrl(currentUser.avatar)}
                      alt={currentUser.fullName}
                      decoding="async"
                      className="w-9 h-9 rounded-xl object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-xl de-bg-accent-soft flex items-center justify-center text-xs font-bold shrink-0">
                      {currentUser.fullName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold truncate">{currentUser.fullName}</div>
                    <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                      @{currentUser.username}
                    </div>
                  </div>
                </button>
              </div>
            </aside>

            {/* Right Main Viewport */}
            <div className="flex-1 min-w-0 flex flex-col">
              {/* Mobile Sticky Compact App Header */}
              <header className="md:hidden sticky top-0 z-30 pt-safe border-b border-[var(--surface-border)] de-glass">
                <div className="h-[52px] px-3.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    {canShowUserBackBar ? (
                      <button
                        type="button"
                        onClick={goBack}
                        className="w-11 h-11 -ml-1.5 rounded-xl flex items-center justify-center text-[var(--text-primary)] active:bg-[var(--surface-subtle)] shrink-0"
                        aria-label="Go back"
                      >
                        <ArrowLeft className="w-5 h-5" />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => handleNavigateTab('home')}
                      className="text-left min-w-0 truncate"
                      aria-label="Go to home"
                    >
                      <BrandMark
                        size="sm"
                        showSubtext={false}
                        logoUrl={settings.brandLogoUrl}
                        platformName={settings.platformName}
                      />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {canAccessAdminPortal(currentUser) && (
                      <button
                        type="button"
                        onClick={() => navigateTo({ mode: 'admin', tab: 'overview' })}
                        className="min-h-[44px] px-2.5 rounded-xl de-bg-accent-soft text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap active:scale-95"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Admin
                      </button>
                    )}



                    <button
                      type="button"
                      onClick={() => handleNavigateTab('settings')}
                      className={`w-11 h-11 rounded-xl border flex items-center justify-center active:scale-95 ${
                        activeTab === 'settings'
                          ? 'de-bg-accent border-transparent'
                          : 'de-surface text-[var(--text-secondary)]'
                      }`}
                      aria-label="Open settings"
                    >
                      <SettingsIcon className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleNavigateTab('notifications')}
                      className={`relative w-11 h-11 rounded-xl border flex items-center justify-center active:scale-95 ${
                        activeTab === 'notifications'
                          ? 'de-bg-accent border-transparent'
                          : 'de-surface text-[var(--text-secondary)]'
                      }`}
                      aria-label="Notifications"
                    >
                      <Bell className="w-4 h-4" />
                      {unreadCount > 0 && (
                        <span className="absolute top-1.5 right-1.5 min-w-[16px] h-[16px] px-1 rounded-full de-bg-accent font-mono text-[9px] font-bold flex items-center justify-center">
                          {unreadCount > 9 ? '9+' : unreadCount}
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              </header>

              {/* Main Content Area */}
              <main
                id="main-content"
                tabIndex={-1}
                className="flex-1 de-container-user px-4 sm:px-6 lg:px-8 xl:px-10 min-[2560px]:px-14 pt-5 pb-24 sm:py-8 md:pb-10 outline-none"
              >
                {canShowUserBackBar && (
                  <div className="hidden md:block mb-5">
                    <button
                      type="button"
                      onClick={goBack}
                      className="min-h-[38px] px-3.5 rounded-xl border de-surface text-xs font-semibold inline-flex items-center gap-2 hover:border-[var(--accent)]"
                    >
                      <ArrowLeft className="w-3.5 h-3.5 de-text-accent" />
                      <span>Back{backLabel ? ` to ${backLabel}` : ''}</span>
                    </button>
                  </div>
                )}

                <Suspense fallback={<ViewSkeleton />}>
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`${activeTab}:${selectedEvent?.id || ''}`}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2, ease: EASE_SMOOTH }}
                    >
                      {activeTab === 'home' && (
                        <UserDashboardView
                          user={currentUser}
                          settings={settings}
                          events={events}
                          categories={categories}
                          orders={orders}
                          tickets={tickets}
                          memories={memories}
                          ads={ads}
                          sponsors={sponsors}
                          notifications={notifications}
                          announcements={announcements}
                          isAuthenticated={Boolean(currentUser)}
                          onSelectEvent={handleSelectEvent}
                          onNavigateTab={handleNavigateTab}
                          onOpenAdmin={
                            canAccessAdminPortal(currentUser)
                              ? () => navigateTo({ mode: 'admin', tab: 'overview' })
                              : undefined
                          }
                          onUserUpdated={(updated) => setCurrentUser(updated)}
                          onToast={pushToast}
                        />
                      )}

                      {activeTab === 'explore' && (
                        <ExploreEventsView
                          user={currentUser}
                          events={events}
                          categories={categories}
                          paymentMethods={paymentMethods}
                          settings={settings}
                          ads={ads}
                          isAuthenticated={Boolean(currentUser)}
                          selectedEvent={selectedEvent}
                          search={exploreSearch}
                          category={exploreCategory}
                          sortBy={exploreSortBy}
                          onSearchChange={setExploreSearch}
                          onCategoryChange={setExploreCategory}
                          onSortByChange={setExploreSortBy}
                          onSelectEvent={handleSelectEvent}
                          onBackFromDetail={goBack}
                          backLabel={backLabel || 'Explore Events'}
                          onOrderSubmitted={(order) => {
                            setOrders((prev) =>
                              prev.some((o) => o.id === order.id) ? prev : [order, ...prev]
                            );
                          }}
                          onGoToTickets={(subTab) =>
                            handleNavigateTab('tickets', { ticketsSubTab: subTab || 'orders' })
                          }
                          onUserUpdated={(updated) => setCurrentUser(updated)}
                          onToast={pushToast}
                        />
                      )}

                      {activeTab === 'tickets' && (
                        <MyTicketsView
                          tickets={tickets}
                          orders={orders}
                          settings={settings}
                          userAvatar={currentUser.avatar}
                          subTab={
                            route.mode === 'user' && route.tab === 'tickets'
                              ? route.ticketsSubTab
                              : undefined
                          }
                          selectedTicketId={
                            route.mode === 'user' && route.tab === 'tickets'
                              ? route.ticketId
                              : undefined
                          }
                          onSubTabChange={(nextSub) =>
                            navigateTo({ mode: 'user', tab: 'tickets', ticketsSubTab: nextSub })
                          }
                          onSelectTicketId={(tid) =>
                            navigateTo({
                              mode: 'user',
                              tab: 'tickets',
                              ticketsSubTab: 'passes',
                              ticketId: tid,
                            })
                          }
                          onExploreEvents={() => handleNavigateTab('explore')}
                          onToast={pushToast}
                        />
                      )}

                      {activeTab === 'memories' && (
                        <EventMemoriesView
                          user={currentUser}
                          events={events}
                          memories={memories}
                          settings={settings}
                          ads={ads}
                          isAuthenticated={Boolean(currentUser)}
                          hasMoreMemories={hasMoreMemories}
                          onLoadMoreMemories={handleLoadMoreMemories}
                          onMemoriesChange={setMemories}
                          onSelectEvent={(ev) => handleSelectEvent(ev)}
                          onToast={pushToast}
                        />
                      )}

                      {activeTab === 'notifications' && (
                        <NotificationsView
                          notifications={notifications}
                          announcements={announcements}
                          ads={ads}
                          isAuthenticated={Boolean(currentUser)}
                          onNavigateEvent={(eventId) => {
                            const found = events.find((e) => e.id === eventId);
                            if (found) handleSelectEvent(found);
                          }}
                          onNotificationsChange={setNotifications}
                          onOpenNotificationTarget={handleOpenNotificationTarget}
                          onToast={pushToast}
                        />
                      )}

                      {activeTab === 'profile' && (
                        <ProfileView
                          user={currentUser}
                          onUserUpdated={(updated) => setCurrentUser(updated)}
                          onOpenSettings={(sec) =>
                            handleNavigateTab('settings', { settingsSection: sec || 'all' })
                          }
                          onLogout={handleLogout}
                          onToast={pushToast}
                        />
                      )}

                      {activeTab === 'settings' && (
                        <SettingsView
                          user={currentUser}
                          settings={settings}
                          activePreset={activeDisplayTheme.preset}
                          colorMode={activeDisplayTheme.colorMode}
                          activeAccent={activeDisplayTheme.accentColor}
                          activeSection={
                            route.mode === 'user' && route.tab === 'settings'
                              ? route.settingsSection || 'all'
                              : 'all'
                          }
                          onSectionChange={(sec) =>
                            navigateTo({
                              mode: 'user',
                              tab: 'settings',
                              settingsSection: sec,
                            })
                          }
                          onUserUpdated={(updated) => setCurrentUser(updated)}
                          onPreviewTheme={handlePreviewTheme}
                          onClearPreview={handleClearPreview}
                          onSaveThemePreferences={handleSaveThemePreferences}
                          onOpenProfile={() => handleNavigateTab('profile')}
                          onLogout={handleLogout}
                          onToast={pushToast}
                        />
                      )}
                    </motion.div>
                  </AnimatePresence>
                </Suspense>
              </main>

              {/* Clean Quiet Brand Footer */}
              <footer className="border-t border-[var(--surface-border)] pb-24 md:pb-6 pt-5 px-4 sm:px-6 lg:px-8">
                <div className="de-container-user flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-bold text-[var(--text-primary)]">
                      {settings.platformName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>TEAM DYNAMIC</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span>{settings.supportEmail}</span>
                    <span aria-hidden="true">·</span>
                    <span>© 2026 TEAM DYNAMIC</span>
                  </div>
                </div>
              </footer>
            </div>

            {/* Mobile Docked Bottom Navigation */}
            <nav
              aria-label="Mobile navigation"
              className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--surface-border)] de-dock pb-safe"
            >
              <div className="grid grid-cols-5 h-[62px] px-1.5 items-center">
                {mobileBottomItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigateTab(item.id)}
                      className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-semibold transition-colors ${
                        active
                          ? 'text-[var(--accent-foreground)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="mobile-nav-pill"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          className="absolute inset-x-1.5 inset-y-1 rounded-2xl de-bg-accent -z-0 shadow-sm"
                        />
                      )}
                      <Icon className="relative z-10 w-5 h-5" />
                      <span className="relative z-10 whitespace-nowrap">{item.mobileLabel}</span>
                    </button>
                  );
                })}
              </div>
            </nav>
          </div>
        )}
      </div>
    </MotionConfig>
  );
}

export default App;
