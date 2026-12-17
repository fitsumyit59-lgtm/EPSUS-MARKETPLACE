import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  Camera,
  CreditCard,
  Database,
  LayoutDashboard,
  Megaphone,
  Moon,
  Palette,
  PlusCircle,
  Settings,
  ShieldCheck,
  Sun,
  Ticket,
  Users,
} from 'lucide-react';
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
  SponsorItem,
  ThemePresetId,
  TicketOrder,
  User,
} from '../../types';
import { api } from '../../services/api';
import { RealtimePacket, realtimeClient } from '../../services/realtime';
import { BrandMark } from '../../components/BrandMark';

const loadOverview = () => import('./AdminOverviewSection');
const loadEvents = () => import('./AdminEventsSection');
const loadPayments = () => import('./AdminPaymentsSection');
const loadPaymentSettings = () => import('./AdminPaymentSettingsSection');
const loadOperations = () => import('./AdminOperationsSection');
const loadAds = () => import('./AdminAdsSection');
const loadBackbone = () => import('./AdminBackboneSection');

const AdminOverviewSection = lazy(() =>
  loadOverview().then((m) => ({ default: m.AdminOverviewSection }))
);
const AdminEventsSection = lazy(() =>
  loadEvents().then((m) => ({ default: m.AdminEventsSection }))
);
const AdminPaymentsSection = lazy(() =>
  loadPayments().then((m) => ({ default: m.AdminPaymentsSection }))
);
const AdminPaymentSettingsSection = lazy(() =>
  loadPaymentSettings().then((m) => ({ default: m.AdminPaymentSettingsSection }))
);
const AdminOperationsSection = lazy(() =>
  loadOperations().then((m) => ({ default: m.AdminOperationsSection }))
);
const AdminAdsSection = lazy(() =>
  loadAds().then((m) => ({ default: m.AdminAdsSection }))
);
const AdminBackboneSection = lazy(() =>
  loadBackbone().then((m) => ({ default: m.AdminBackboneSection }))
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

const ADMIN_NAV: Array<{
  id: AdminTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Admin Overview', icon: LayoutDashboard },
  { id: 'events', label: 'Event Management', icon: Calendar },
  { id: 'publish', label: 'Create / Publish Event', icon: PlusCircle },
  { id: 'tickets', label: 'Ticket Management', icon: Ticket },
  { id: 'payments', label: 'Payment Verification', icon: ShieldCheck },
  { id: 'payment-settings', label: 'Payment Settings', icon: CreditCard },
  { id: 'users', label: 'User Management', icon: Users },
  { id: 'memories', label: 'Memories Moderation', icon: Camera },
  { id: 'announcements', label: 'Announcements', icon: Megaphone },
  { id: 'ads', label: 'Advertising Center', icon: Megaphone },
  { id: 'analytics', label: 'Reports & Analytics', icon: BarChart3 },
  { id: 'settings', label: 'General Settings', icon: Settings },
  { id: 'backbone', label: 'Data Backbone & Backups', icon: Database },
];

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

  const loadAdminData = useCallback(async () => {
    try {
      const boot = await api.getAdminBootstrap();
      if (boot.stateVersion) {
        realtimeClient.setKnownVersion(boot.stateVersion);
      }
      setOverview(boot.overview);
      setEvents(boot.events);
      if (Array.isArray(boot.categories)) setCategories(boot.categories);
      if (Array.isArray(boot.audiences)) setAudiences(boot.audiences);
      setOrders(boot.orders);
      setTickets(boot.tickets);
      setPaymentMethods(boot.paymentMethods);
      setUsers(boot.users);
      if (Array.isArray(boot.passwordRecoveryRequests)) {
        setPasswordRecoveryRequests(boot.passwordRecoveryRequests);
      }
      setMemories(boot.memories);
      setAnnouncements(boot.announcements);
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
          if (packet.syncRequired) {
            loadAdminData();
          }
          break;
        }

        case 'admin:overview': {
          if (packet.overview) {
            setOverview(packet.overview);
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
          const id = packet.eventId as string | undefined;
          if (!id) break;
          setEvents((prev) => prev.filter((item) => item.id !== id));
          break;
        }

        case 'order:created': {
          const ord = packet.order as TicketOrder | undefined;
          if (!ord) break;
          setOrders((prev) => {
            if (prev.some((o) => o.id === ord.id)) return prev;
            return [ord, ...prev];
          });
          setUsers((prev) =>
            prev.map((u) =>
              u.id === ord.userId ? { ...u, ordersCount: u.ordersCount + 1 } : u
            )
          );
          if (ord.status === 'pending') {
            onToast('info', `New payment proof: ${ord.orderNumber} (${ord.userName})`);
          }
          break;
        }

        case 'order:updated': {
          const ord = packet.order as TicketOrder | undefined;
          if (!ord) break;
          let transitionedToApproved = false;
          setOrders((prev) => {
            const idx = prev.findIndex((o) => o.id === ord.id);
            if (idx === -1) {
              transitionedToApproved = ord.status === 'approved';
              return [ord, ...prev];
            }
            transitionedToApproved = prev[idx].status !== 'approved' && ord.status === 'approved';
            const next = [...prev];
            next[idx] = ord;
            return next;
          });
          if (transitionedToApproved) {
            setUsers((prev) =>
              prev.map((u) =>
                u.id === ord.userId
                  ? {
                      ...u,
                      ticketsCount: u.ticketsCount + ord.quantity,
                      totalSpent: u.totalSpent + ord.totalAmount,
                    }
                  : u
              )
            );
          }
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

        case 'audiences:updated': {
          if (Array.isArray(packet.audiences)) {
            setAudiences(packet.audiences);
          }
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
          setUsers((prev) =>
            prev.map((u) => (u.id === usr.id ? { ...u, ...usr } : u))
          );
          break;
        }

        case 'user:deleted': {
          const id = packet.userId as string | undefined;
          if (!id) break;
          setUsers((prev) => prev.filter((u) => u.id !== id));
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
              const current = m.comments || [];
              if (current.some((c) => c.id === comment.id)) return { ...m, commentsCount };
              return { ...m, commentsCount, comments: [...current, comment] };
            })
          );
          break;
        }

        case 'memory:moderated': {
          const mem = packet.memory as EventMemory | undefined;
          if (!mem) break;
          setMemories((prev) =>
            prev.map((m) => (m.id === mem.id ? { ...m, ...mem } : m))
          );
          break;
        }

        case 'memory:deleted': {
          const id = packet.memoryId as string | undefined;
          if (!id) break;
          setMemories((prev) => prev.filter((m) => m.id !== id));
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

        case 'ad-report:created': {
          const rep = packet.report as AdReportItem | undefined;
          if (!rep) break;
          setAdReports((prev) => [rep, ...prev]);
          onToast('info', `Ad report received: ${rep.adTitle}`);
          break;
        }

        default:
          break;
      }
    });

    return unsubscribe;
  }, [loadAdminData, onToast]);

  const prefetchSection = (id: AdminTabId) => {
    if (id === 'overview') loadOverview();
    else if (id === 'events' || id === 'publish') loadEvents();
    else if (id === 'payments' || id === 'tickets') loadPayments();
    else if (id === 'payment-settings') loadPaymentSettings();
    else if (id === 'ads') loadAds();
    else if (id === 'backbone') loadBackbone();
    else loadOperations();
  };

  const handleLiveMutation = useCallback(() => {
    loadAdminData();
  }, [loadAdminData]);

  const pendingCount = orders.filter((o) => o.status === 'pending').length;
  const pendingRecoveriesCount = passwordRecoveryRequests.filter((r) => r.status === 'pending').length;
  const pendingAdReportsCount = adReports.filter((r) => r.status === 'pending').length;

  return (
    <div className="min-h-[100dvh] flex flex-col lg:flex-row de-ambient-stage text-[var(--text-primary)]">
      {/* Admin Architectural Sidebar */}
      <aside className="lg:w-68 xl:w-72 lg:shrink-0 lg:sticky lg:top-0 lg:h-[100dvh] border-b lg:border-b-0 lg:border-r border-[var(--surface-border)] de-surface flex flex-col z-30">
        <div className="p-4 lg:p-5 border-b border-[var(--surface-border)] flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onNavigateTab('overview')}
            className="text-left min-w-0"
          >
            <BrandMark
              size="sm"
              showSubtext={false}
              logoUrl={settings.brandLogoUrl}
              platformName={settings.platformName}
            />
          </button>
          <span className="text-[10px] font-mono uppercase tracking-[0.2em] px-2 py-0.5 rounded-md de-bg-accent-soft de-text-accent font-bold shrink-0">
            ADMIN
          </span>
        </div>

        <nav className="flex lg:flex-col overflow-x-auto lg:overflow-x-visible lg:overflow-y-auto no-scrollbar p-2 lg:p-3 gap-1 snap-x">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const badgeCount =
              item.id === 'payments'
                ? pendingCount
                : item.id === 'users'
                  ? pendingRecoveriesCount
                  : item.id === 'ads'
                    ? pendingAdReportsCount
                    : 0;
            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => prefetchSection(item.id)}
                onFocus={() => prefetchSection(item.id)}
                onClick={() => onNavigateTab(item.id)}
                className={`relative min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 whitespace-nowrap shrink-0 snap-start transition-colors ${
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
                <span className="relative z-10 inline-flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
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
        </nav>

        <div className="hidden lg:block mt-auto p-3 border-t border-[var(--surface-border)] space-y-2">
          <button
            type="button"
            onClick={() => onNavigateTab('settings')}
            className="w-full px-3 py-2 rounded-xl border border-[var(--surface-border)] de-surface-subtle flex items-center justify-between gap-2 text-[11px] hover:border-[var(--accent)] transition-colors"
          >
            <span className="inline-flex items-center gap-1.5 font-mono truncate">
              <Palette className="w-3.5 h-3.5 de-text-accent shrink-0" />
              <span className="truncate">{activePresetName || 'Platform Theme'}</span>
            </span>
            <span className="font-mono uppercase text-[var(--text-muted)] shrink-0">
              {colorMode}
            </span>
          </button>
          <button
            type="button"
            onClick={onExitAdmin}
            className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--surface-border)] text-xs font-semibold flex items-center justify-center gap-2 hover:border-[var(--accent)] hover:bg-[var(--surface-subtle)] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Return to User App
          </button>
        </div>
      </aside>

      {/* Main Admin Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="pt-safe px-3.5 sm:px-8 border-b border-[var(--surface-border)] de-glass sticky top-0 z-20">
          <div className="h-[52px] sm:h-14 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {canGoBackAdmin && onBackAdmin && (
                <button
                  type="button"
                  onClick={onBackAdmin}
                  className="min-h-[44px] sm:min-h-[34px] px-3 sm:px-2.5 rounded-xl sm:rounded-lg border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)] shrink-0 whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">
                    Back{backLabelAdmin ? ` to ${backLabelAdmin}` : ''}
                  </span>
                </button>
              )}
              <div className="text-xs font-mono text-[var(--text-muted)] truncate">
                <span className="hidden sm:inline">{settings.platformName} ADMIN / </span>
                <span className="text-[var(--text-primary)] font-semibold uppercase">
                  {ADMIN_NAV.find((n) => n.id === activeTab)?.label}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {onToggleColorMode && (
                <button
                  type="button"
                  onClick={onToggleColorMode}
                  title={`Switch to ${colorMode === 'dark' ? 'light' : 'dark'} mode`}
                  className="w-11 h-11 sm:w-9 sm:h-9 rounded-xl border border-[var(--surface-border)] de-surface-subtle inline-flex items-center justify-center hover:border-[var(--accent)] transition-colors"
                  aria-label="Toggle light or dark mode"
                >
                  {colorMode === 'dark' ? (
                    <Sun className="w-4 h-4 de-text-accent" />
                  ) : (
                    <Moon className="w-4 h-4 de-text-accent" />
                  )}
                </button>
              )}
              <span className="hidden sm:inline text-xs text-[var(--text-muted)]">
                {currentUser.email}
              </span>
              <button
                type="button"
                onClick={onExitAdmin}
                className="lg:hidden min-h-[44px] sm:min-h-[36px] px-3.5 rounded-xl sm:rounded-lg border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold whitespace-nowrap"
              >
                User View
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 pb-8 sm:p-8 pb-safe max-w-7xl w-full mx-auto">
          <Suspense fallback={<AdminSectionSkeleton />}>
            {activeTab === 'overview' && (
              <AdminOverviewSection
                data={overview}
                currency={settings.currency}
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

            {(activeTab === 'events' || activeTab === 'publish') && (
              <AdminEventsSection
                mode={activeTab === 'publish' ? 'publish' : 'manage'}
                events={events}
                categories={categories}
                audiences={audiences}
                onCategoriesChange={setCategories}
                onAudiencesChange={setAudiences}
                onEventsChanged={handleLiveMutation}
                onSwitchToPublish={() => onNavigateTab('publish')}
                onBackToManage={() => onNavigateTab('events')}
                onToast={onToast}
              />
            )}

            {(activeTab === 'payments' || activeTab === 'tickets') && (
              <AdminPaymentsSection
                mode={activeTab === 'tickets' ? 'tickets' : 'payments'}
                orders={orders}
                tickets={tickets}
                events={events}
                initialInspectOrderId={inspectOrderId}
                onClearInspectOrder={() => setInspectOrderId(null)}
                onRefresh={handleLiveMutation}
                onToast={onToast}
              />
            )}

            {activeTab === 'payment-settings' && (
              <AdminPaymentSettingsSection
                methods={paymentMethods}
                onChanged={handleLiveMutation}
                onToast={onToast}
              />
            )}

            {(activeTab === 'users' ||
              activeTab === 'memories' ||
              activeTab === 'announcements' ||
              activeTab === 'analytics' ||
              activeTab === 'settings') && (
              <AdminOperationsSection
                section={activeTab}
                currentAdminId={currentUser.id}
                users={users}
                events={events}
                passwordRecoveryRequests={passwordRecoveryRequests}
                onPasswordRecoveriesChange={setPasswordRecoveryRequests}
                memories={memories}
                announcements={announcements}
                overview={overview}
                settings={settings}
                activePreset={activePreset}
                colorMode={colorMode}
                activeAccent={activeAccent}
                onPreviewTheme={onPreviewTheme}
                onClearPreview={onClearPreview}
                onSaveThemePreferences={onSaveThemePreferences}
                initialInspectUserId={inspectUserId}
                onClearInspectUser={() => setInspectUserId(null)}
                onRefresh={activeTab === 'users' ? loadAdminData : handleLiveMutation}
                onSettingsUpdated={(next) => {
                  onSettingsUpdated(next);
                }}
                onToast={onToast}
              />
            )}

            {activeTab === 'ads' && (
              <AdminAdsSection
                events={events}
                categories={categories}
                currency={settings.currency}
                initialAds={ads}
                initialSponsors={sponsors}
                initialReports={adReports}
                onChanged={handleLiveMutation}
                onToast={onToast}
              />
            )}

            {activeTab === 'backbone' && (
              <AdminBackboneSection
                onDatabaseRestored={loadAdminData}
                onToast={onToast}
              />
            )}
          </Suspense>
        </main>
      </div>
    </div>
  );
};
