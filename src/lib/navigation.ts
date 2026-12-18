import { useEffect, useRef } from 'react';
import { AdminTabId, UserTabId } from '../types';

export type SettingsSectionId = 'all' | 'theme' | 'details' | 'password';

export interface RouteState {
  mode: 'user' | 'admin';
  tab: UserTabId | AdminTabId;
  eventId?: string;
  ticketId?: string;
  ticketsSubTab?: 'passes' | 'orders';
  settingsSection?: SettingsSectionId;
}

const VALID_USER_TABS: ReadonlySet<string> = new Set([
  'home',
  'explore',
  'tickets',
  'memories',
  'notifications',
  'profile',
  'settings',
]);

const VALID_SETTINGS_SECTIONS: ReadonlySet<string> = new Set([
  'all',
  'theme',
  'details',
  'password',
]);

const VALID_ADMIN_TABS: ReadonlySet<string> = new Set([
  'overview',
  'users',
  'events',
  'publish',
  'tickets',
  'payments',
  'payment-settings',
  'sponsors',
  'ads',
  'memories',
  'announcements',
  'media',
  'customization',
  'analytics',
  'security',
  'system',
  'backbone',
  'settings',
]);

export function routeKey(route: RouteState): string {
  return `${route.mode}:${route.tab}:${route.eventId || ''}:${route.ticketId || ''}:${route.ticketsSubTab || ''}:${route.settingsSection || ''}`;
}

export function routeToHash(route: RouteState): string {
  if (route.mode === 'admin') {
    const tab = VALID_ADMIN_TABS.has(route.tab) ? route.tab : 'overview';
    return `#/admin/${tab}`;
  }
  const tab = VALID_USER_TABS.has(route.tab) ? route.tab : 'home';
  if (tab === 'explore' && route.eventId) {
    return `#/explore/event/${encodeURIComponent(route.eventId)}`;
  }
  if (tab === 'tickets') {
    if (route.ticketId) {
      return `#/tickets/${encodeURIComponent(route.ticketId)}`;
    }
    if (route.ticketsSubTab === 'orders') {
      return '#/tickets/orders';
    }
  }
  if (tab === 'settings' && route.settingsSection && route.settingsSection !== 'all') {
    return `#/settings/${route.settingsSection}`;
  }
  return `#/${tab}`;
}

export function parseHashToRoute(hash: string, canAccessAdmin: boolean): RouteState {
  const cleaned = String(hash || '')
    .replace(/^#\/?/, '')
    .trim();
  if (!cleaned) {
    if (typeof window !== 'undefined' && window.location.search) {
      const searchParams = new URLSearchParams(window.location.search);
      const tabParam = searchParams.get('tab');
      if (tabParam && VALID_USER_TABS.has(tabParam)) {
        if (tabParam === 'explore' && searchParams.get('event')) {
          return { mode: 'user', tab: 'explore', eventId: String(searchParams.get('event')) };
        }
        if (tabParam === 'tickets' && searchParams.get('sub')) {
          return { mode: 'user', tab: 'tickets', ticketsSubTab: searchParams.get('sub') === 'orders' ? 'orders' : 'passes' };
        }
        return { mode: 'user', tab: tabParam as UserTabId };
      }
    }
    return { mode: 'user', tab: 'home' };
  }

  const parts = cleaned.split('/').filter(Boolean);
  if (parts[0] === 'admin') {
    if (!canAccessAdmin) {
      return { mode: 'user', tab: 'home' };
    }
    const adminTab = parts[1] && VALID_ADMIN_TABS.has(parts[1]) ? (parts[1] as AdminTabId) : 'overview';
    return { mode: 'admin', tab: adminTab };
  }

  const tab = parts[0] && VALID_USER_TABS.has(parts[0]) ? (parts[0] as UserTabId) : 'home';
  if (tab === 'explore' && parts[1] === 'event' && parts[2]) {
    return { mode: 'user', tab: 'explore', eventId: decodeURIComponent(parts[2]) };
  }
  if (tab === 'tickets') {
    if (parts[1] === 'orders') {
      return { mode: 'user', tab: 'tickets', ticketsSubTab: 'orders' };
    }
    if (parts[1]) {
      return { mode: 'user', tab: 'tickets', ticketId: decodeURIComponent(parts[1]) };
    }
    return { mode: 'user', tab: 'tickets', ticketsSubTab: 'passes' };
  }

  if (tab === 'settings') {
    const sec =
      parts[1] && VALID_SETTINGS_SECTIONS.has(parts[1])
        ? (parts[1] as SettingsSectionId)
        : 'all';
    return { mode: 'user', tab: 'settings', settingsSection: sec };
  }

  return { mode: 'user', tab };
}

export function getRouteLabel(route: RouteState): string {
  if (route.mode === 'admin') {
    const map: Record<string, string> = {
      overview: 'Command Center',
      users: 'User Management',
      events: 'Event Management',
      publish: 'Create Event',
      tickets: 'Ticketing & Bookings',
      payments: 'Payments & Finance',
      'payment-settings': 'Payment Gateways',
      sponsors: 'Sponsors & Partnerships',
      ads: 'Advertising Center',
      memories: 'Memories & Community',
      announcements: 'Notifications & Comms',
      media: 'Media & Content Library',
      customization: 'Website & Customization',
      analytics: 'Analytics & BI',
      security: 'Security & Access Control',
      system: 'System Health & Ops',
      backbone: 'System Health & Ops',
      settings: 'Platform Settings',
    };
    return map[route.tab] || 'Admin Control Center';
  }
  if (route.tab === 'explore' && route.eventId) return 'Event Details';
  if (route.tab === 'tickets' && route.ticketId) return 'Digital Pass';
  if (route.tab === 'tickets' && route.ticketsSubTab === 'orders') return 'Payment History';
  if (route.tab === 'settings') {
    if (route.settingsSection === 'theme') return 'Theme Studio';
    if (route.settingsSection === 'details') return 'Personal Details';
    if (route.settingsSection === 'password') return 'Update Password';
    return 'Settings';
  }
  const map: Record<string, string> = {
    home: 'Home Dashboard',
    explore: 'Explore Events',
    tickets: 'My Tickets',
    memories: 'Event Memories',
    notifications: 'Notifications',
    profile: 'My Profile',
    settings: 'Settings',
  };
  return map[route.tab] || 'Home';
}

// ---------------------------------------------------------------------------
// Global Overlay / Modal Back-Button & Escape Key Stack
// ---------------------------------------------------------------------------
interface OverlayEntry {
  token: string;
  onClose: () => void;
}

const activeOverlays: OverlayEntry[] = [];
let overlaySeq = 0;
let suppressPopForToken: string | null = null;
let keyListenerBound = false;

function ensureEscapeListener() {
  if (keyListenerBound || typeof window === 'undefined') return;
  keyListenerBound = true;
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && activeOverlays.length > 0) {
      e.preventDefault();
      const top = activeOverlays[activeOverlays.length - 1];
      top.onClose();
    }
  });
}

/**
 * Intercepts Android hardware back / browser back (`popstate`) and desktop `Escape`
 * to close the topmost open modal/drawer cleanly without navigating away from the screen.
 */
export function useOverlayDismiss(isOpen: boolean, onClose: () => void) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const tokenRef = useRef<string | null>(null);
  const closedByPopRef = useRef(false);

  useEffect(() => {
    ensureEscapeListener();
  }, []);

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;

    const token = `ovl-${++overlaySeq}`;
    tokenRef.current = token;
    closedByPopRef.current = false;

    const entry: OverlayEntry = {
      token,
      onClose: () => onCloseRef.current(),
    };
    activeOverlays.push(entry);

    const prevState = window.history.state || {};
    window.history.pushState(
      { ...prevState, __overlayToken: token },
      '',
      window.location.hash || '#/'
    );

    const handlePop = () => {
      const idx = activeOverlays.findIndex((o) => o.token === token);
      if (idx === -1) return;

      if (suppressPopForToken === token) {
        suppressPopForToken = null;
        return;
      }

      // Only the topmost active overlay intercepts this back press
      if (idx === activeOverlays.length - 1) {
        activeOverlays.splice(idx, 1);
        closedByPopRef.current = true;
        onCloseRef.current();
      }
    };

    window.addEventListener('popstate', handlePop);

    return () => {
      window.removeEventListener('popstate', handlePop);
      const idx = activeOverlays.findIndex((o) => o.token === token);
      if (idx !== -1) {
        activeOverlays.splice(idx, 1);
      }
      if (!closedByPopRef.current && window.history.state?.__overlayToken === token) {
        suppressPopForToken = token;
        suppressAppPopUntil = Date.now() + 250;
        window.history.back();
      }
      tokenRef.current = null;
    };
  }, [isOpen]);
}

let suppressAppPopUntil = 0;

export function shouldIgnoreAppPopstate(): boolean {
  if (activeOverlays.length > 0) return true;
  if (Date.now() < suppressAppPopUntil) return true;
  return false;
}

export function hasActiveOverlay(): boolean {
  return activeOverlays.length > 0;
}
