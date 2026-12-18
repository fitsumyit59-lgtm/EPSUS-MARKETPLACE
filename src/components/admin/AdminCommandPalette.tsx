import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CreditCard,
  HandCoins,
  Keyboard,
  Loader2,
  Megaphone,
  Search,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { AdminPermission, hasAdminPermission } from '../../lib/adminPermissions';
import { AdminTabId, User } from '../../types';
import { api } from '../../services/api';
import { useOverlayDismiss } from '../../lib/navigation';

export interface CommandNavEntry {
  id: AdminTabId;
  label: string;
  group: string;
  permissions: AdminPermission[];
  icon: React.ComponentType<{ className?: string }>;
}

interface AdminCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  currentUser: User;
  navItems: CommandNavEntry[];
  onNavigateTab: (tab: AdminTabId) => void;
  onInspectUser: (userId: string) => void;
  onInspectOrder: (orderId: string) => void;
}

export const AdminCommandPalette: React.FC<AdminCommandPaletteProps> = ({
  open,
  onClose,
  currentUser,
  navItems,
  onNavigateTab,
  onInspectUser,
  onInspectOrder,
}) => {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<{
    users: Array<{ id: string; label: string; sub: string; tab: 'users' }>;
    events: Array<{ id: string; label: string; sub: string; tab: 'events' }>;
    orders: Array<{ id: string; label: string; sub: string; tab: 'payments' }>;
    tickets: Array<{ id: string; label: string; sub: string; tab: 'tickets' }>;
    sponsors: Array<{ id: string; label: string; sub: string; tab: 'sponsors' }>;
    ads: Array<{ id: string; label: string; sub: string; tab: 'ads' }>;
  } | null>(null);

  useOverlayDismiss(open, onClose);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults(null);
      return;
    }
    const clean = query.trim();
    if (clean.length < 2) {
      setResults(null);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    const timer = setTimeout(() => {
      api
        .adminGlobalSearch(clean)
        .then((res) => {
          if (!active) return;
          setResults({
            users: (res.users || []).map((u) => ({
              id: u.id,
              label: u.fullName,
              sub: `@${u.username} · ${u.status}`,
              tab: 'users' as const,
            })),
            events: (res.events || []).map((e) => ({
              id: e.id,
              label: e.title,
              sub: `${e.category} · ${e.status}`,
              tab: 'events' as const,
            })),
            orders: (res.orders || []).map((o) => ({
              id: o.id,
              label: o.orderNumber,
              sub: `${o.userName} · ${o.status}`,
              tab: 'payments' as const,
            })),
            tickets: (res.tickets || []).map((t) => ({
              id: t.id,
              label: t.ticketCode,
              sub: `${t.holderName} · ${t.eventTitle}`,
              tab: 'tickets' as const,
            })),
            sponsors: (res.sponsors || []).map((s) => ({
              id: s.id,
              label: s.name,
              sub: `${s.tier} · ${s.isActive ? 'active' : 'paused'}`,
              tab: 'sponsors' as const,
            })),
            ads: (res.ads || []).map((a) => ({
              id: a.id,
              label: a.title,
              sub: `${a.advertiserName} · ${a.status}`,
              tab: 'ads' as const,
            })),
          });
        })
        .catch(() => {
          if (active) setResults(null);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, query]);

  if (!open) return null;

  const qLower = query.trim().toLowerCase();
  const matchedNav = navItems.filter(
    (n) =>
      hasAdminPermission(currentUser, n.permissions) &&
      (!qLower ||
        n.label.toLowerCase().includes(qLower) ||
        n.group.toLowerCase().includes(qLower))
  );

  const quickActionItems: Array<{
    id: string;
    label: string;
    tab: AdminTabId;
    permission: AdminPermission;
  }> = [
    { id: 'new-event', label: 'Create / Publish New Event', tab: 'publish', permission: 'events.manage' },
    { id: 'scan-gate', label: 'Open QR Gate Verification Terminal', tab: 'tickets', permission: 'tickets.checkin' },
    { id: 'new-ad', label: 'Launch New Ad Campaign', tab: 'ads', permission: 'ads.manage' },
    { id: 'new-ann', label: 'Send Platform Announcement', tab: 'announcements', permission: 'notifications.manage' },
  ];
  const quickActions = quickActionItems.filter((a) => hasAdminPermission(currentUser, a.permission));

  const go = (tab: AdminTabId) => {
    onNavigateTab(tab);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 de-modal-backdrop flex items-start justify-center p-4 sm:p-16"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-3xl border de-modal p-5 space-y-4 shadow-2xl animate-modal-reveal overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-label="Global Admin Command Center"
      >
        <div className="relative">
          <Search className="w-5 h-5 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            autoFocus
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search events, users, orders, tickets, sponsors, ads, or jump sections..."
            className="w-full h-12 pl-11 pr-10 rounded-2xl de-input text-sm font-medium border border-[var(--surface-border)]"
          />
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin de-text-accent absolute right-3.5 top-1/2 -translate-y-1/2" />
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] absolute right-2 top-1/2 -translate-y-1/2"
              aria-label="Close search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="max-h-[420px] overflow-y-auto space-y-4 text-xs pr-1">
          {!qLower && quickActions.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)] px-1">
                Quick Actions
              </div>
              <div className="grid sm:grid-cols-2 gap-1.5">
                {quickActions.map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => go(act.tab)}
                    className="text-left px-3 py-2.5 rounded-xl border border-[var(--surface-border)] de-surface-subtle hover:border-[var(--accent)] flex items-center justify-between gap-2 font-semibold"
                  >
                    <span className="truncate">{act.label}</span>
                    <ArrowRight className="w-3.5 h-3.5 de-text-accent shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedNav.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)] px-1">
                Sections
              </div>
              <div className="grid sm:grid-cols-2 gap-1">
                {matchedNav.slice(0, 8).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => go(item.id)}
                      className="w-full text-left p-2.5 rounded-xl hover:bg-[var(--surface-subtle)] flex items-center justify-between gap-2 font-medium"
                    >
                      <span className="inline-flex items-center gap-2.5 min-w-0">
                        <Icon className="w-4 h-4 de-text-accent shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      <span className="text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                        {item.group}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {results && (
            <>
              {results.users.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)] px-1 flex items-center gap-1.5">
                    <Users className="w-3 h-3" /> Users
                  </div>
                  {results.users.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        onInspectUser(u.id);
                        go('users');
                      }}
                      className="w-full text-left p-2.5 rounded-xl hover:bg-[var(--surface-subtle)] flex items-center justify-between gap-2"
                    >
                      <span className="font-semibold truncate">{u.label}</span>
                      <span className="font-mono text-[11px] text-[var(--text-muted)] shrink-0">
                        {u.sub}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {results.events.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)] px-1 flex items-center gap-1.5">
                    <Calendar className="w-3 h-3" /> Events
                  </div>
                  {results.events.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => go('events')}
                      className="w-full text-left p-2.5 rounded-xl hover:bg-[var(--surface-subtle)] flex items-center justify-between gap-2"
                    >
                      <span className="font-semibold truncate">{e.label}</span>
                      <span className="font-mono text-[11px] de-text-accent shrink-0">{e.sub}</span>
                    </button>
                  ))}
                </div>
              )}

              {results.orders.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)] px-1 flex items-center gap-1.5">
                    <CreditCard className="w-3 h-3" /> Payment Orders
                  </div>
                  {results.orders.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => {
                        onInspectOrder(o.id);
                        go('payments');
                      }}
                      className="w-full text-left p-2.5 rounded-xl hover:bg-[var(--surface-subtle)] flex items-center justify-between gap-2"
                    >
                      <span className="font-semibold font-mono truncate">{o.label}</span>
                      <span className="font-mono text-[11px] text-[var(--text-muted)] shrink-0">
                        {o.sub}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {results.tickets.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)] px-1 flex items-center gap-1.5">
                    <Ticket className="w-3 h-3" /> Digital Tickets
                  </div>
                  {results.tickets.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => go('tickets')}
                      className="w-full text-left p-2.5 rounded-xl hover:bg-[var(--surface-subtle)] flex items-center justify-between gap-2"
                    >
                      <span className="font-semibold font-mono truncate">{t.label}</span>
                      <span className="font-mono text-[11px] text-[var(--text-muted)] shrink-0">
                        {t.sub}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {results.sponsors.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)] px-1 flex items-center gap-1.5">
                    <HandCoins className="w-3 h-3" /> Sponsors
                  </div>
                  {results.sponsors.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => go('sponsors')}
                      className="w-full text-left p-2.5 rounded-xl hover:bg-[var(--surface-subtle)] flex items-center justify-between gap-2"
                    >
                      <span className="font-semibold truncate">{s.label}</span>
                      <span className="font-mono text-[11px] uppercase de-text-accent shrink-0">
                        {s.sub}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {results.ads.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)] px-1 flex items-center gap-1.5">
                    <Megaphone className="w-3 h-3" /> Ad Campaigns
                  </div>
                  {results.ads.map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => go('ads')}
                      className="w-full text-left p-2.5 rounded-xl hover:bg-[var(--surface-subtle)] flex items-center justify-between gap-2"
                    >
                      <span className="font-semibold truncate">{a.label}</span>
                      <span className="font-mono text-[11px] uppercase text-[var(--text-muted)] shrink-0">
                        {a.sub}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <div className="pt-3 border-t border-[var(--surface-border)] flex items-center justify-between text-[11px] text-[var(--text-muted)] font-mono">
          <span>ESC to close · Type 2+ chars for cross-platform lookup</span>
          <kbd className="de-kbd">Ctrl+K / ⌘K</kbd>
        </div>
      </div>
    </div>
  );
};

interface KeyboardShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

export const AdminShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({ open, onClose }) => {
  useOverlayDismiss(open, onClose);
  if (!open) return null;

  const shortcuts = [
    { keys: 'Ctrl + K / ⌘ + K', desc: 'Open Global Command & Search Palette' },
    { keys: '?', desc: 'Open Keyboard Shortcuts Reference' },
    { keys: 'Esc', desc: 'Close active modal, drawer, or palette' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 de-modal-backdrop flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl border de-modal p-6 space-y-4 shadow-2xl animate-modal-reveal"
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Keyboard className="w-5 h-5 de-text-accent" />
            <h3 className="font-display font-bold text-base">Keyboard Shortcuts</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-[var(--surface-border)] de-surface-subtle flex items-center justify-center"
            aria-label="Close shortcuts"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          {shortcuts.map((s) => (
            <div
              key={s.keys}
              className="p-3 rounded-xl border border-[var(--surface-border)] de-surface-subtle flex items-center justify-between gap-3 text-xs"
            >
              <span className="text-[var(--text-secondary)]">{s.desc}</span>
              <kbd className="de-kbd font-bold shrink-0">
                {s.keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
