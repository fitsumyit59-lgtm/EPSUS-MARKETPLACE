import React, { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Bell,
  Calendar,
  Camera,
  CreditCard,
  FolderOpen,
  HandCoins,
  HelpCircle,
  LayoutDashboard,
  Lock,
  Megaphone,
  Menu,
  Moon,
  Palette,
  Plus,
  Search,
  Settings,
  Send,
  Sun,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import {
  AdminPermission,
  getAdminRoleLabel,
  hasAdminPermission,
} from '../../lib/adminPermissions';
import { useOverlayDismiss } from '../../lib/navigation';
import {
  AdCampaignItem,
  AdReportItem,
  AdminOverviewData,
  AdminTabId,
  Announcement,
  DigitalTicket,
  EventAudienceItem,
  EventCategoryItem,
  EventItem,
  EventMemory,
  PasswordRecoveryRequest,
  PaymentMethod,
  PlatformSettings,
  RefundRecord,
  SponsorItem,
  ThemePresetId,
  TicketOrder,
  User,
} from '../../types';
import { api } from '../../services/api';
import { RealtimePacket, realtimeClient } from '../../services/realtime';
import { BrandMark } from '../../components/BrandMark';
import {
  AdminCommandPalette,
  AdminShortcutsModal,
  CommandNavEntry,
} from '../../components/admin/AdminCommandPalette';

const loadOverview = () => import('./AdminOverviewSection');
const loadUsers = () => import('./AdminUsersSection');
const loadEvents = () => import('./AdminEventsSection');
const loadPayments = () => import('./AdminPaymentsSection');
const loadSponsors = () => import('./AdminSponsorsSection');
const loadAds = () => import('./AdminAdsSection');
const loadMemories = () => import('./AdminMemoriesSection');
const loadNotifications = () => import('./AdminNotificationsSection');
const loadMedia = () => import('./AdminMediaSection');
const loadCustomization = () => import('./AdminCustomizationSection');
const loadAnalytics = () => import('./AdminAnalyticsSection');
const loadSecurity = () => import('./AdminSecuritySection');
const loadSystem = () => import('./AdminSystemSection');
const loadSettings = () => import('./AdminSettingsSection');

const AdminOverviewSection = lazy(() =>
  loadOverview().then((m) => ({ default: m.AdminOverviewSection }))
);
const AdminUsersSection = lazy(() =>
  loadUsers().then((m) => ({ default: m.AdminUsersSection }))
);
const AdminEventsSection = lazy(() =>
  loadEvents().then((m) => ({ default: m.AdminEventsSection }))
);
const AdminPaymentsSection = lazy(() =>
  loadPayments().then((m) => ({ default: m.AdminPaymentsSection }))
);
const AdminSponsorsSection = lazy(() =>
  loadSponsors().then((m) => ({ default: m.AdminSponsorsSection }))
);
const AdminAdsSection = lazy(() =>
  loadAds().then((m) => ({ default: m.AdminAdsSection }))
);
const AdminMemoriesSection = lazy(() =>
  loadMemories().then((m) => ({ default: m.AdminMemoriesSection }))
);
const AdminNotificationsSection = lazy(() =>
  loadNotifications().then((m) => ({ default: m.AdminNotificationsSection }))
);
const AdminMediaSection = lazy(() =>
  loadMedia().then((m) => ({ default: m.AdminMediaSection }))
);
const AdminCustomizationSection = lazy(() =>
  loadCustomization().then((m) => ({ default: m.AdminCustomizationSection }))
);
const AdminAnalyticsSection = lazy(() =>
  loadAnalytics().then((m) => ({ default: m.AdminAnalyticsSection }))
);
const AdminSecuritySection = lazy(() =>
  loadSecurity().then((m) => ({ default: m.AdminSecuritySection }))
);
const AdminSystemSection = lazy(() =>
  loadSystem().then((m) => ({ default: m.AdminSystemSection }))
);
const AdminSettingsSection = lazy(() =>
  loadSettings().then((m) => ({ default: m.AdminSettingsSection }))
);

interface AdminPortalProps {
  currentUser: User;
  settings: PlatformSettings;
  activeTab: AdminTabId;
  activePreset?: ThemePresetId;
  colorMode?: 'dark' | 'light';
  activeAccent?: string | null;
  activePresetName?: string;
  onToggleColorMode?: () => void;
  onPreviewTheme?: (
    preset: ThemePresetId,
    mode: 'dark' | 'light',
    accent: string | null
  ) => void;
  onClearPreview?: () => void;
  onSaveThemePreferences?: (
    preset: ThemePresetId | null,
    mode: 'dark' | 'light',
    accent: string | null,
    opts?: { followPlatformDefault?: boolean }
  ) => Promise<void>;
  onNavigateTab: (tab: AdminTabId) => void;
  onBackAdmin?: () => void;
  canGoBackAdmin?: boolean;
  backLabelAdmin?: string;
  onSettingsUpdated: (next: PlatformSettings) => void;
  onExitAdmin: () => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

interface SidebarNavItem extends CommandNavEntry {
  aliases?: AdminTabId[];
}

const ADMIN_NAV_ITEMS: SidebarNavItem[] = [
  // Operations
  { id: 'overview', label: 'Command Center', group: 'Operations', icon: LayoutDashboard, permissions: ['overview.view'] },
  { id: 'events', aliases: ['publish'], label: 'Event Management', group: 'Operations', icon: Calendar, permissions: ['events.view', 'events.manage'] },
  { id: 'tickets', label: 'Ticketing & Gate', group: 'Operations', icon: Ticket, permissions: ['tickets.view', 'tickets.checkin', 'tickets.manage'] },

  // Revenue & Growth
  { id: 'payments', aliases: ['payment-settings'], label: 'Payments & Finance', group: 'Revenue & Growth', icon: CreditCard, permissions: ['payments.view', 'payments.manage', 'payments.refund', 'payment_settings.manage'] },
  { id: 'sponsors', label: 'Sponsors', group: 'Revenue & Growth', icon: HandCoins, permissions: ['sponsors.view', 'sponsors.manage'] },
  { id: 'ads', label: 'Advertising', group: 'Revenue & Growth', icon: Megaphone, permissions: ['ads.view', 'ads.manage', 'ads.moderate'] },
  { id: 'analytics', label: 'Analytics & BI', group: 'Revenue & Growth', icon: BarChart3, permissions: ['analytics.view'] },

  // Community & Comms
  { id: 'users', label: 'User Management', group: 'Community & Comms', icon: Users, permissions: ['users.view', 'users.manage'] },
  { id: 'memories', label: 'Memories', group: 'Community & Comms', icon: Camera, permissions: ['memories.view', 'memories.manage'] },
  { id: 'announcements', label: 'Notifications', group: 'Community & Comms', icon: Send, permissions: ['notifications.view', 'notifications.manage'] },

  // Design & Content
  { id: 'media', label: 'Media Library', group: 'Design & Content', icon: FolderOpen, permissions: ['media.view', 'media.manage'] },
  { id: 'customization', label: 'Customization', group: 'Design & Content', icon: Palette, permissions: ['customization.view', 'customization.manage'] },

  // Security & Infrastructure
  { id: 'security', label: 'Security & Access', group: 'Security & Infrastructure', icon: Lock, permissions: ['security.view', 'security.manage'] },
  { id: 'system', aliases: ['backbone'], label: 'System Health', group: 'Security & Infrastructure', icon: Activity, permissions: ['system.view', 'system.manage'] },
  { id: 'settings', label: 'Settings & Policies', group: 'Security & Infrastructure', icon: Settings, permissions: ['settings.view', 'settings.manage'] },
];

const NAV_GROUPS = [
  'Operations',
  'Revenue & Growth',
  'Community & Comms',
  'Design & Content',
  'Security & Infrastructure',
];

function canonicalTab(tab: AdminTabId): AdminTabId {
  if (tab === 'publish') return 'events';
  if (tab === 'payment-settings') return 'payments';
  if (tab === 'backbone') return 'system';
  return tab;
}

function AdminSectionSkeleton() {
  return (
    <div className="space-y-6 animate-fade-in" aria-busy="true">
      <div className="h-9 w-56 rounded-xl de-skeleton" />
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="h-28 rounded-2xl de-skeleton border border-[var(--surface-border)]" />
        <div className="h-28 rounded-2xl de-skeleton border border-[var(--surface-border)]" />
        <div className="h-28 rounded-2xl de-skeleton border border-[var(--surface-border)] hidden sm:block" />
        <div className="h-28 rounded-2xl de-skeleton border border-[var(--surface-border)] hidden lg:block" />
      </div>
      <div className="h-64 rounded-2xl de-skeleton border border-[var(--surface-border)]" />
    </div>
  );
}

export const AdminPortal: React.FC<AdminPortalProps> = ({
  currentUser,
  settings,
  activeTab,
  activePreset = 'dynamic-original',
  colorMode = 'dark',
  activeAccent = null,
  activePresetName,
  onToggleColorMode,
  onPreviewTheme,
  onClearPreview,
  onSaveThemePreferences,
  onNavigateTab,
  onBackAdmin,
  canGoBackAdmin,
  backLabelAdmin,
  onSettingsUpdated,
  onExitAdmin,
  onToast,
}) => {
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [categories, setCategories] = useState<EventCategoryItem[]>([]);
  const [audiences, setAudiences] = useState<EventAudienceItem[]>([]);
  const [orders, setOrders] = useState<TicketOrder[]>([]);
  const [tickets, setTickets] = useState<DigitalTicket[]>([]);
  const [refunds, setRefunds] = useState<RefundRecord[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [users, setUsers] = useState<
    Array<User & { ordersCount: number; ticketsCount: number; totalSpent: number }>
  >([]);
  const [passwordRecoveryRequests, setPasswordRecoveryRequests] = useState<
    PasswordRecoveryRequest[]
  >([]);
  const [memories, setMemories] = useState<EventMemory[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [ads, setAds] = useState<AdCampaignItem[]>([]);
  const [sponsors, setSponsors] = useState<SponsorItem[]>([]);
  const [adReports, setAdReports] = useState<AdReportItem[]>([]);
  const [inspectOrderId, setInspectOrderId] = useState<string | null>(null);
  const [inspectUserId, setInspectUserId] = useState<string | null>(null);

  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isAlertsOpen, setIsAlertsOpen] = useState(false);
  const [isQuickCreateOpen, setIsQuickCreateOpen] = useState(false);

  useOverlayDismiss(isMobileSidebarOpen, () => setIsMobileSidebarOpen(false));
  useOverlayDismiss(isAlertsOpen, () => setIsAlertsOpen(false));
  useOverlayDismiss(isQuickCreateOpen, () => setIsQuickCreateOpen(false));

  const permittedNavItems = useMemo(
    () => ADMIN_NAV_ITEMS.filter((item) => hasAdminPermission(currentUser, item.permissions)),
    [currentUser]
  );

  // Enforce permission-aware active tab redirect
  const normalizedTab = canonicalTab(activeTab);
  const currentNavEntry = ADMIN_NAV_ITEMS.find((n) => n.id === normalizedTab);
  const hasCurrentAccess =
    currentNavEntry && hasAdminPermission(currentUser, currentNavEntry.permissions);

  useEffect(() => {
    if (!hasCurrentAccess && permittedNavItems.length > 0) {
      onNavigateTab(permittedNavItems[0].id);
    }
  }, [hasCurrentAccess, onNavigateTab, permittedNavItems]);

  // Global keyboard shortcuts: Ctrl/Cmd+K & ?
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
        return;
      }
      const target = e.target as HTMLElement | null;
      const inInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if (!inInput && e.key === '?') {
        e.preventDefault();
        setIsShortcutsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const loadAdminData = useCallback(async () => {
    try {
      const boot = await api.getAdminBootstrap();
      if (boot.stateVersion) {
        realtimeClient.setKnownVersion(boot.stateVersion);
      }
      if (boot.overview) setOverview(boot.overview);
      if (Array.isArray(boot.events)) setEvents(boot.events);
      if (Array.isArray(boot.categories)) setCategories(boot.categories);
      if (Array.isArray(boot.audiences)) setAudiences(boot.audiences);
      if (Array.isArray(boot.orders)) setOrders(boot.orders);
      if (Array.isArray(boot.tickets)) setTickets(boot.tickets);
      if (Array.isArray(boot.refunds)) setRefunds(boot.refunds);
      if (Array.isArray(boot.paymentMethods)) setPaymentMethods(boot.paymentMethods);
      if (Array.isArray(boot.users)) setUsers(boot.users);
      if (Array.isArray(boot.passwordRecoveryRequests)) {
        setPasswordRecoveryRequests(boot.passwordRecoveryRequests);
      }
      if (Array.isArray(boot.memories)) setMemories(boot.memories);
      if (Array.isArray(boot.announcements)) setAnnouncements(boot.announcements);
      if (Array.isArray(boot.ads)) setAds(boot.ads);
      if (Array.isArray(boot.sponsors)) setSponsors(boot.sponsors);
      if (Array.isArray(boot.adReports)) setAdReports(boot.adReports);
    } catch (err: any) {
      onToast('error', err.message || 'Failed to load admin console data.');
    }
  }, [onToast]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  // Real-time Admin WebSocket/SSE synchronization
  useEffect(() => {
    const unsubscribe = realtimeClient.subscribe((packet: RealtimePacket) => {
      switch (packet.type) {
        case 'connected': {
          if (packet.syncRequired) loadAdminData();
          break;
        }
        case 'admin:overview': {
          if (packet.overview) setOverview(packet.overview);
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
          const id = packet.eventId as string | undefined;
          if (!id) break;
          setEvents((prev) => prev.filter((item) => item.id !== id));
          break;
        }
        case 'order:created': {
          const ord = packet.order as TicketOrder | undefined;
          if (!ord) break;
          setOrders((prev) => (prev.some((o) => o.id === ord.id) ? prev : [ord, ...prev]));
          setUsers((prev) =>
            prev.map((u) => (u.id === ord.userId ? { ...u, ordersCount: u.ordersCount + 1 } : u))
          );
          if (ord.status === 'pending') {
            onToast('info', `New payment proof: ${ord.orderNumber} (${ord.userName})`);
          }
          break;
        }
        case 'order:updated': {
          const ord = packet.order as TicketOrder | undefined;
          if (!ord) break;
          setOrders((prev) => {
            const idx = prev.findIndex((o) => o.id === ord.id);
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
            const existing = new Set(prev.map((t) => t.id));
            const additions = issued.filter((t) => !existing.has(t.id));
            return additions.length > 0 ? [...additions, ...prev] : prev;
          });
          break;
        }
        case 'ticket:updated': {
          const tkt = packet.ticket as DigitalTicket | undefined;
          if (!tkt) break;
          setTickets((prev) => {
            const idx = prev.findIndex((t) => t.id === tkt.id);
            if (idx === -1) return [tkt, ...prev];
            const next = [...prev];
            next[idx] = tkt;
            return next;
          });
          break;
        }
        case 'payment_methods:updated': {
          if (Array.isArray(packet.paymentMethods)) setPaymentMethods(packet.paymentMethods);
          break;
        }
        case 'categories:updated': {
          if (Array.isArray(packet.categories)) setCategories(packet.categories);
          break;
        }
        case 'audiences:updated': {
          if (Array.isArray(packet.audiences)) setAudiences(packet.audiences);
          break;
        }
        case 'sponsors:updated': {
          if (Array.isArray(packet.sponsors)) setSponsors(packet.sponsors);
          break;
        }
        case 'ads:updated': {
          if (Array.isArray(packet.ads)) setAds(packet.ads);
          break;
        }
        case 'password_recovery:created': {
          const reqItem = packet.request as PasswordRecoveryRequest | undefined;
          if (!reqItem) break;
          setPasswordRecoveryRequests((prev) =>
            prev.some((r) => r.id === reqItem.id) ? prev : [reqItem, ...prev]
          );
          onToast('info', `Password reset requested by ${reqItem.userName} (@${reqItem.userUsername})`);
          break;
        }
        case 'password_recovery:updated': {
          const reqItem = packet.request as PasswordRecoveryRequest | undefined;
          if (!reqItem) break;
          setPasswordRecoveryRequests((prev) => {
            const idx = prev.findIndex((r) => r.id === reqItem.id);
            if (idx === -1) return [reqItem, ...prev];
            const next = [...prev];
            next[idx] = reqItem;
            return next;
          });
          break;
        }
        case 'user:registered': {
          const usr = packet.user as User | undefined;
          if (!usr) break;
          setUsers((prev) =>
            prev.some((u) => u.id === usr.id)
              ? prev
              : [{ ...usr, ordersCount: 0, ticketsCount: 0, totalSpent: 0 }, ...prev]
          );
          break;
        }
        case 'user:updated': {
          const usr = packet.user as User | undefined;
          if (!usr) break;
          setUsers((prev) => prev.map((u) => (u.id === usr.id ? { ...u, ...usr } : u)));
          break;
        }
        case 'user:deleted': {
          const id = packet.userId as string | undefined;
          if (id) setUsers((prev) => prev.filter((u) => u.id !== id));
          break;
        }
        case 'memory:created': {
          const mem = packet.memory as EventMemory | undefined;
          if (mem) {
            setMemories((prev) => (prev.some((m) => m.id === mem.id) ? prev : [mem, ...prev]));
          }
          break;
        }
        case 'memory:moderated': {
          const mem = packet.memory as EventMemory | undefined;
          if (mem) {
            setMemories((prev) => prev.map((m) => (m.id === mem.id ? { ...m, ...mem } : m)));
          }
          break;
        }
        case 'memory:deleted': {
          const id = packet.memoryId as string | undefined;
          if (id) setMemories((prev) => prev.filter((m) => m.id !== id));
          break;
        }
        case 'announcement:created': {
          const ann = packet.announcement as Announcement | undefined;
          if (ann) {
            setAnnouncements((prev) =>
              prev.some((a) => a.id === ann.id) ? prev : [ann, ...prev]
            );
          }
          break;
        }
        case 'announcement:deleted': {
          const id = packet.announcementId as string | undefined;
          if (id) setAnnouncements((prev) => prev.filter((a) => a.id !== id));
          break;
        }
        case 'ad-report:created': {
          const rep = packet.report as AdReportItem | undefined;
          if (!rep) break;
          setAdReports((prev) => [rep, ...prev]);
          onToast('info', `Ad report received: ${rep.adTitle}`);
          break;
        }
        case 'security:alert': {
          const alert = packet.alert as { title?: string } | undefined;
          if (alert?.title) {
            onToast('info', `Security alert: ${alert.title}`);
          }
          break;
        }
        default:
          break;
      }
    });
    return unsubscribe;
  }, [loadAdminData, onToast]);

  const prefetchSection = (id: AdminTabId) => {
    const c = canonicalTab(id);
    if (c === 'overview') loadOverview();
    else if (c === 'users') loadUsers();
    else if (c === 'events') loadEvents();
    else if (c === 'payments' || c === 'tickets') loadPayments();
    else if (c === 'sponsors') loadSponsors();
    else if (c === 'ads') loadAds();
    else if (c === 'memories') loadMemories();
    else if (c === 'announcements') loadNotifications();
    else if (c === 'media') loadMedia();
    else if (c === 'customization') loadCustomization();
    else if (c === 'analytics') loadAnalytics();
    else if (c === 'security') loadSecurity();
    else if (c === 'system') loadSystem();
    else if (c === 'settings') loadSettings();
  };

  const pendingPaymentsCount = orders.filter((o) => o.status === 'pending').length;
  const pendingRecoveriesCount = passwordRecoveryRequests.filter((r) => r.status === 'pending').length;
  const pendingAdReportsCount = adReports.filter((r) => r.status === 'pending').length;
  const reportedMemoriesCount = memories.filter((m) => (m.reports?.length || 0) > 0 && !m.isHidden).length;
  const totalAlertCount =
    pendingPaymentsCount + pendingRecoveriesCount + pendingAdReportsCount + reportedMemoriesCount;

  const quickCreateOptions = [
    { label: 'Create Event', tab: 'publish' as AdminTabId, permission: 'events.manage' as AdminPermission },
    { label: 'Launch Ad Campaign', tab: 'ads' as AdminTabId, permission: 'ads.manage' as AdminPermission },
    { label: 'Register Sponsor', tab: 'sponsors' as AdminTabId, permission: 'sponsors.manage' as AdminPermission },
    { label: 'Send Broadcast', tab: 'announcements' as AdminTabId, permission: 'notifications.manage' as AdminPermission },
    { label: 'Gate Scanner / Issue Pass', tab: 'tickets' as AdminTabId, permission: 'tickets.checkin' as AdminPermission },
  ].filter((o) => hasAdminPermission(currentUser, o.permission));

  const handleSelectNav = (id: AdminTabId) => {
    onNavigateTab(id);
    setIsMobileSidebarOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="p-4 border-b border-[var(--surface-border)] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => handleSelectNav(permittedNavItems[0]?.id || 'overview')}
          className="text-left min-w-0"
        >
          <BrandMark
            size="sm"
            showSubtext={false}
            logoUrl={settings.brandLogoUrl}
            platformName={settings.platformName}
          />
        </button>
        <span className="text-[10px] font-mono uppercase tracking-[0.16em] px-2 py-0.5 rounded-md de-bg-accent-soft de-text-accent font-bold shrink-0">
          {getAdminRoleLabel(currentUser)}
        </span>
      </div>

      <div className="p-3 border-b border-[var(--surface-border)]">
        <button
          type="button"
          onClick={() => {
            setIsMobileSidebarOpen(false);
            setIsCommandPaletteOpen(true);
          }}
          className="w-full min-h-[38px] px-3 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs text-[var(--text-secondary)] flex items-center justify-between gap-2 hover:border-[var(--accent)]"
        >
          <span className="inline-flex items-center gap-2 truncate">
            <Search className="w-3.5 h-3.5 de-text-accent shrink-0" />
            Quick Jump...
          </span>
          <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded de-surface border border-[var(--surface-border)] text-[var(--text-muted)]">
            ⌘K
          </kbd>
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto no-scrollbar p-2.5 space-y-4">
        {NAV_GROUPS.map((groupName) => {
          const items = permittedNavItems.filter((item) => item.group === groupName);
          if (items.length === 0) return null;
          return (
            <div key={groupName} className="space-y-1">
              <div className="px-2.5 text-[10px] font-mono uppercase tracking-[0.18em] text-[var(--text-muted)]">
                {groupName}
              </div>
              {items.map((item) => {
                const Icon = item.icon;
                const active = normalizedTab === item.id;
                const badgeCount =
                  item.id === 'payments'
                    ? pendingPaymentsCount
                    : item.id === 'users'
                      ? pendingRecoveriesCount
                      : item.id === 'ads'
                        ? pendingAdReportsCount
                        : item.id === 'memories'
                          ? reportedMemoriesCount
                          : 0;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => prefetchSection(item.id)}
                    onFocus={() => prefetchSection(item.id)}
                    onClick={() => handleSelectNav(item.id)}
                    className={`relative w-full min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 transition-colors ${
                      active
                        ? 'text-[var(--accent-foreground)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--surface-subtle)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="admin-nav-active"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-xl de-bg-accent shadow-sm"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-2.5 min-w-0 truncate">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {badgeCount > 0 && (
                      <span
                        className={`relative z-10 font-mono text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums ${
                          active
                            ? 'bg-black/25 text-current'
                            : 'de-bg-accent-soft de-text-accent'
                        }`}
                      >
                        {badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[var(--surface-border)] space-y-2">
        {hasAdminPermission(currentUser, ['customization.view', 'customization.manage']) && (
          <button
            type="button"
            onClick={() => handleSelectNav('customization')}
            className="w-full px-3 py-2 rounded-xl border border-[var(--surface-border)] de-surface-subtle flex items-center justify-between gap-2 text-[11px] hover:border-[var(--accent)]"
          >
            <span className="inline-flex items-center gap-1.5 font-mono truncate">
              <Palette className="w-3.5 h-3.5 de-text-accent shrink-0" />
              <span className="truncate">{activePresetName || 'Platform Theme'}</span>
            </span>
            <span className="font-mono uppercase text-[var(--text-muted)] shrink-0">
              {colorMode}
            </span>
          </button>
        )}
        <button
          type="button"
          onClick={onExitAdmin}
          className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--surface-border)] text-xs font-semibold flex items-center justify-center gap-2 hover:border-[var(--accent)] hover:bg-[var(--surface-subtle)]"
        >
          <ArrowLeft className="w-4 h-4" />
          Return to Member App
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-[100dvh] flex flex-col lg:flex-row de-ambient-stage text-[var(--text-primary)]">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:flex lg:w-68 xl:w-72 min-[2560px]:w-80 lg:shrink-0 lg:sticky lg:top-0 lg:h-[100dvh] border-r border-[var(--surface-border)] de-glass flex-col z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {isMobileSidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 de-modal-backdrop flex"
          onClick={() => setIsMobileSidebarOpen(false)}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-72 max-w-[85vw] h-full de-surface border-r border-[var(--surface-border)] flex flex-col shadow-2xl"
          >
            <div className="flex justify-end p-2 border-b border-[var(--surface-border)]">
              <button
                type="button"
                onClick={() => setIsMobileSidebarOpen(false)}
                className="w-10 h-10 rounded-xl de-surface-subtle flex items-center justify-center"
                aria-label="Close admin menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden">{sidebarContent}</div>
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="pt-safe px-3.5 sm:px-6 border-b border-[var(--surface-border)] de-glass sticky top-0 z-20">
          <div className="h-[54px] flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setIsMobileSidebarOpen(true)}
                className="lg:hidden w-10 h-10 rounded-xl border border-[var(--surface-border)] de-surface-subtle inline-flex items-center justify-center shrink-0"
                aria-label="Open admin navigation"
              >
                <Menu className="w-5 h-5" />
              </button>
              {canGoBackAdmin && onBackAdmin && (
                <button
                  type="button"
                  onClick={onBackAdmin}
                  className="min-h-[36px] px-2.5 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)] shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">
                    Back{backLabelAdmin ? ` to ${backLabelAdmin}` : ''}
                  </span>
                </button>
              )}
              <div className="text-xs font-mono text-[var(--text-muted)] truncate">
                <span className="hidden md:inline">{settings.platformName} ENTERPRISE / </span>
                <span className="text-[var(--text-primary)] font-semibold uppercase">
                  {currentNavEntry?.label || activeTab}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsCommandPaletteOpen(true)}
                className="hidden sm:inline-flex min-h-[36px] px-3 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs font-medium text-[var(--text-secondary)] items-center gap-2 hover:border-[var(--accent)]"
              >
                <Search className="w-3.5 h-3.5 de-text-accent" />
                <span>Search...</span>
                <kbd className="de-kbd">
                  ⌘K
                </kbd>
              </button>

              {quickCreateOptions.length > 0 && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setIsQuickCreateOpen((p) => !p);
                      setIsAlertsOpen(false);
                    }}
                    className="min-h-[36px] px-3 rounded-xl de-bg-accent text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Quick Create</span>
                  </button>
                  {isQuickCreateOpen && (
                    <div className="absolute right-0 mt-2 w-56 rounded-2xl border de-modal p-2 shadow-2xl z-40 space-y-1">
                      {quickCreateOptions.map((opt) => (
                        <button
                          key={opt.tab}
                          type="button"
                          onClick={() => {
                            setIsQuickCreateOpen(false);
                            onNavigateTab(opt.tab);
                          }}
                          className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold hover:bg-[var(--surface-subtle)]"
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Operational Alert Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setIsAlertsOpen((p) => !p);
                    setIsQuickCreateOpen(false);
                  }}
                  className="relative w-9 h-9 rounded-xl border border-[var(--surface-border)] de-surface-subtle inline-flex items-center justify-center hover:border-[var(--accent)]"
                  aria-label="Operational pending queue"
                >
                  <Bell className="w-4 h-4" />
                  {totalAlertCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full de-bg-accent font-mono text-[9px] font-bold flex items-center justify-center tabular-nums">
                      {totalAlertCount > 99 ? '99+' : totalAlertCount}
                    </span>
                  )}
                </button>
                {isAlertsOpen && (
                  <div className="absolute right-0 mt-2 w-72 rounded-2xl border de-modal p-3 shadow-2xl z-40 space-y-2 text-xs">
                    <div className="font-mono text-[10px] uppercase tracking-widest text-[var(--text-muted)] px-1">
                      Pending Actions Queue
                    </div>
                    {totalAlertCount === 0 ? (
                      <div className="p-3 rounded-xl de-surface-subtle text-[var(--text-muted)] text-center">
                        All operational queues are clear.
                      </div>
                    ) : (
                      <div className="space-y-1">
                        {pendingPaymentsCount > 0 && hasAdminPermission(currentUser, 'payments.view') && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsAlertsOpen(false);
                              onNavigateTab('payments');
                            }}
                            className="w-full p-2.5 rounded-xl de-surface-subtle hover:border-[var(--accent)] border border-transparent flex items-center justify-between"
                          >
                            <span className="font-semibold">Pending Payment Proofs</span>
                            <span className="font-mono font-bold de-text-accent tabular-nums">
                              {pendingPaymentsCount}
                            </span>
                          </button>
                        )}
                        {pendingRecoveriesCount > 0 && hasAdminPermission(currentUser, 'users.manage') && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsAlertsOpen(false);
                              onNavigateTab('users');
                            }}
                            className="w-full p-2.5 rounded-xl de-surface-subtle hover:border-[var(--accent)] border border-transparent flex items-center justify-between"
                          >
                            <span className="font-semibold">Password Recovery Requests</span>
                            <span className="font-mono font-bold de-text-accent tabular-nums">
                              {pendingRecoveriesCount}
                            </span>
                          </button>
                        )}
                        {reportedMemoriesCount > 0 && hasAdminPermission(currentUser, 'memories.manage') && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsAlertsOpen(false);
                              onNavigateTab('memories');
                            }}
                            className="w-full p-2.5 rounded-xl de-surface-subtle hover:border-[var(--accent)] border border-transparent flex items-center justify-between"
                          >
                            <span className="font-semibold">Reported Memories</span>
                            <span className="font-mono font-bold text-amber-400 tabular-nums">
                              {reportedMemoriesCount}
                            </span>
                          </button>
                        )}
                        {pendingAdReportsCount > 0 && hasAdminPermission(currentUser, 'ads.moderate') && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsAlertsOpen(false);
                              onNavigateTab('ads');
                            }}
                            className="w-full p-2.5 rounded-xl de-surface-subtle hover:border-[var(--accent)] border border-transparent flex items-center justify-between"
                          >
                            <span className="font-semibold">Reported Ad Campaigns</span>
                            <span className="font-mono font-bold text-amber-400 tabular-nums">
                              {pendingAdReportsCount}
                            </span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setIsShortcutsOpen(true)}
                className="hidden sm:inline-flex w-9 h-9 rounded-xl border border-[var(--surface-border)] de-surface-subtle items-center justify-center hover:border-[var(--accent)]"
                aria-label="Keyboard shortcuts"
                title="Keyboard shortcuts (?)"
              >
                <HelpCircle className="w-4 h-4 text-[var(--text-secondary)]" />
              </button>

              {onToggleColorMode && (
                <button
                  type="button"
                  onClick={onToggleColorMode}
                  className="w-9 h-9 rounded-xl border border-[var(--surface-border)] de-surface-subtle inline-flex items-center justify-center hover:border-[var(--accent)]"
                  aria-label="Toggle light or dark mode"
                >
                  {colorMode === 'dark' ? (
                    <Sun className="w-4 h-4 de-text-accent" />
                  ) : (
                    <Moon className="w-4 h-4 de-text-accent" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={onExitAdmin}
                className="lg:hidden min-h-[36px] px-3 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold whitespace-nowrap"
              >
                App
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 pb-10 sm:p-7 xl:p-9 min-[2560px]:p-12 pb-safe de-container-admin">
          <Suspense fallback={<AdminSectionSkeleton />}>
            {normalizedTab === 'overview' && (
              <AdminOverviewSection
                data={overview}
                currency={settings.currency}
                currentUser={currentUser}
                onRefresh={loadAdminData}
                onNavigateTab={onNavigateTab}
                onInspectOrder={(ord) => {
                  setInspectOrderId(ord.id);
                  onNavigateTab('payments');
                }}
                onInspectUser={(uid) => {
                  setInspectUserId(uid);
                  onNavigateTab('users');
                }}
              />
            )}

            {normalizedTab === 'users' && (
              <AdminUsersSection
                currentUser={currentUser}
                users={users}
                passwordRecoveryRequests={passwordRecoveryRequests}
                onPasswordRecoveriesChange={setPasswordRecoveryRequests}
                currency={settings.currency}
                initialInspectUserId={inspectUserId}
                onClearInspectUser={() => setInspectUserId(null)}
                onRefresh={loadAdminData}
                onToast={onToast}
              />
            )}

            {normalizedTab === 'events' && (
              <AdminEventsSection
                mode={activeTab === 'publish' ? 'publish' : 'manage'}
                currentUser={currentUser}
                events={events}
                categories={categories}
                audiences={audiences}
                onCategoriesChange={setCategories}
                onAudiencesChange={setAudiences}
                onEventsChanged={loadAdminData}
                onSwitchToPublish={() => onNavigateTab('publish')}
                onBackToManage={() => onNavigateTab('events')}
                onToast={onToast}
              />
            )}

            {(normalizedTab === 'payments' || normalizedTab === 'tickets') && (
              <AdminPaymentsSection
                mode={
                  activeTab === 'tickets'
                    ? 'tickets'
                    : activeTab === 'payment-settings'
                      ? 'gateways'
                      : 'payments'
                }
                currentUser={currentUser}
                orders={orders}
                tickets={tickets}
                refunds={refunds}
                events={events}
                users={users}
                paymentMethods={paymentMethods}
                currency={settings.currency}
                initialInspectOrderId={inspectOrderId}
                onClearInspectOrder={() => setInspectOrderId(null)}
                onRefresh={loadAdminData}
                onToast={onToast}
              />
            )}

            {normalizedTab === 'sponsors' && (
              <AdminSponsorsSection
                currentUser={currentUser}
                events={events}
                categories={categories}
                sponsors={sponsors}
                currency={settings.currency}
                onChanged={loadAdminData}
                onToast={onToast}
              />
            )}

            {normalizedTab === 'ads' && (
              <AdminAdsSection
                currentUser={currentUser}
                events={events}
                categories={categories}
                currency={settings.currency}
                initialAds={ads}
                initialSponsors={sponsors}
                initialReports={adReports}
                onChanged={loadAdminData}
                onToast={onToast}
              />
            )}

            {normalizedTab === 'memories' && (
              <AdminMemoriesSection
                currentUser={currentUser}
                memories={memories}
                onRefresh={loadAdminData}
                onNavigateTab={onNavigateTab}
                onToast={onToast}
              />
            )}

            {normalizedTab === 'announcements' && (
              <AdminNotificationsSection
                currentUser={currentUser}
                announcements={announcements}
                events={events}
                categories={categories}
                users={users}
                onRefresh={loadAdminData}
                onToast={onToast}
              />
            )}

            {normalizedTab === 'media' && (
              <AdminMediaSection currentUser={currentUser} onToast={onToast} />
            )}

            {normalizedTab === 'customization' && (
              <AdminCustomizationSection
                currentUser={currentUser}
                settings={settings}
                activePreset={activePreset}
                colorMode={colorMode}
                activeAccent={activeAccent}
                onPreviewTheme={onPreviewTheme}
                onClearPreview={onClearPreview}
                onSaveThemePreferences={onSaveThemePreferences}
                onSettingsUpdated={onSettingsUpdated}
                onToast={onToast}
              />
            )}

            {normalizedTab === 'analytics' && (
              <AdminAnalyticsSection
                overview={overview}
                events={events}
                orders={orders}
                tickets={tickets}
                sponsors={sponsors}
                currency={settings.currency}
                onToast={onToast}
              />
            )}

            {normalizedTab === 'security' && (
              <AdminSecuritySection
                currentUser={currentUser}
                users={users}
                onRefresh={loadAdminData}
                onToast={onToast}
              />
            )}

            {normalizedTab === 'system' && (
              <AdminSystemSection
                currentUser={currentUser}
                settings={settings}
                initialSubTab={activeTab === 'backbone' ? 'backbone' : 'telemetry'}
                onSettingsUpdated={onSettingsUpdated}
                onDatabaseRestored={loadAdminData}
                onToast={onToast}
              />
            )}

            {normalizedTab === 'settings' && (
              <AdminSettingsSection
                currentUser={currentUser}
                settings={settings}
                onSettingsUpdated={onSettingsUpdated}
                onToast={onToast}
              />
            )}
          </Suspense>
        </main>
      </div>

      <AdminCommandPalette
        open={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        currentUser={currentUser}
        navItems={ADMIN_NAV_ITEMS}
        onNavigateTab={onNavigateTab}
        onInspectUser={(uid) => setInspectUserId(uid)}
        onInspectOrder={(oid) => setInspectOrderId(oid)}
      />

      <AdminShortcutsModal
        open={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />
    </div>
  );
};
