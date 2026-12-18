import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Bell,
  Calendar,
  CheckCheck,
  CreditCard,
  Megaphone,
  Ticket,
  X,
} from 'lucide-react';
import { AdCampaignItem, Announcement, AppNotification } from '../types';
import { api } from '../services/api';
import { formatRelativeTime } from '../lib/media';
import { useOverlayDismiss } from '../lib/navigation';
import { EASE_SMOOTH, PageStage, StaggerCard } from '../components/MotionPrimitives';
import { AdSlot } from '../components/AdSlot';

interface NotificationsViewProps {
  notifications: AppNotification[];
  announcements: Announcement[];
  ads?: AdCampaignItem[];
  isAuthenticated?: boolean;
  onNavigateEvent?: (eventId: string) => void;
  onNotificationsChange: React.Dispatch<React.SetStateAction<AppNotification[]>>;
  onOpenNotificationTarget?: (notification: AppNotification) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  notifications,
  announcements,
  ads = [],
  isAuthenticated = true,
  onNavigateEvent,
  onNotificationsChange,
  onOpenNotificationTarget,
  onToast,
}) => {
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<Announcement | null>(null);

  useOverlayDismiss(Boolean(selectedAnnouncement), () => setSelectedAnnouncement(null));

  const visibleNotifs =
    filter === 'unread' ? notifications.filter((n) => !n.read) : notifications;

  const markOneRead = async (id: string) => {
    const previous = notifications;
    onNotificationsChange((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    try {
      await api.markNotificationRead(id);
    } catch {
      onNotificationsChange(previous);
    }
  };

  const handleNotificationClick = async (n: AppNotification) => {
    if (!n.read) {
      await markOneRead(n.id);
    }
    onOpenNotificationTarget?.(n);
  };

  const markAllRead = async () => {
    const previous = notifications;
    onNotificationsChange((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      await api.markAllNotificationsRead();
      onToast('success', 'All notifications marked as read.');
    } catch (err: any) {
      onNotificationsChange(previous);
      onToast('error', err.message || 'Could not update notifications.');
    }
  };

  const renderCategoryIcon = (cat: AppNotification['category']) => {
    if (cat === 'ticket') return <Ticket className="w-4 h-4 text-emerald-500" />;
    if (cat === 'payment') return <CreditCard className="w-4 h-4 de-text-accent" />;
    if (cat === 'event') return <Calendar className="w-4 h-4 text-sky-500" />;
    if (cat === 'announcement') return <Megaphone className="w-4 h-4 de-text-accent" />;
    return <Bell className="w-4 h-4 text-[var(--text-muted)]" />;
  };

  return (
    <PageStage className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--surface-border)] pb-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.2em] de-text-accent">
            Updates &amp; Dispatches
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold mt-1">
            Notifications &amp; Announcements
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Click any alert to mark read and jump directly to your ticket, order, or event.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter(filter === 'all' ? 'unread' : 'all')}
            className="min-h-[40px] px-3.5 rounded-xl border de-surface text-xs font-semibold hover:border-[var(--accent)]"
          >
            {filter === 'all' ? 'Unread Only' : 'Show All'}
          </button>
          <button
            type="button"
            onClick={markAllRead}
            className="min-h-[40px] px-4 rounded-xl de-bg-accent text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <CheckCheck className="w-4 h-4" />
            Mark All Read
          </button>
        </div>
      </div>

      {announcements.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold">Official Announcements</h2>
          <div className="grid md:grid-cols-2 gap-4">
            {announcements.map((ann, idx) => (
              <StaggerCard key={ann.id} index={idx}>
                <button
                  type="button"
                  onClick={() => setSelectedAnnouncement(ann)}
                  className="w-full h-full text-left p-5 rounded-2xl border de-surface de-surface-specular de-card-lift de-spotlight-card space-y-2"
                >
                  <div className="flex items-center justify-between text-[11px] font-mono uppercase">
                    <span
                      className={`font-bold ${
                        ann.priority === 'urgent'
                          ? 'text-red-500'
                          : ann.priority === 'important'
                            ? 'de-text-accent'
                            : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {ann.priority} Priority
                    </span>
                    <span className="text-[var(--text-muted)]">
                      {formatRelativeTime(ann.createdAt)}
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold">{ann.title}</h3>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-2">
                    {ann.message}
                  </p>
                </button>
              </StaggerCard>
            ))}
          </div>
        </section>
      )}

      {/* Sponsored Partner Dispatch Inside Notifications Area */}
      <AdSlot
        ads={ads}
        placement="notifications_area"
        variant="banner"
        isAuthenticated={isAuthenticated}
        onNavigateEvent={onNavigateEvent}
        onToast={onToast}
      />

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold">Activity Alerts</h2>
        {visibleNotifs.length === 0 ? (
          <div className="rounded-3xl border de-surface de-surface-specular p-10 text-center space-y-2">
            <Bell className="w-7 h-7 de-text-accent mx-auto" />
            <p className="text-sm font-medium">You are all caught up</p>
            <p className="text-xs text-[var(--text-muted)]">
              Notifications appear here when events launch or payment proofs are reviewed.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[var(--surface-border)] rounded-3xl border de-surface de-surface-specular overflow-hidden">
            {visibleNotifs.map((n, idx) => (
              <motion.button
                key={n.id}
                type="button"
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{
                  duration: 0.22,
                  delay: Math.min(idx, 6) * 0.03,
                  ease: EASE_SMOOTH,
                }}
                onClick={() => handleNotificationClick(n)}
                className={`w-full text-left p-4 flex items-start justify-between gap-4 cursor-pointer transition-colors ${
                  n.read ? 'opacity-80 hover:opacity-100 hover:bg-[var(--surface-subtle)]' : 'de-bg-accent-soft'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl de-surface-subtle border flex items-center justify-center shrink-0 mt-0.5">
                    {renderCategoryIcon(n.category)}
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                        {n.title}
                      </h3>
                      {!n.read && (
                        <span className="text-[10px] font-mono uppercase de-text-accent font-bold">
                          New
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                      {n.message}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0 text-[11px] font-mono text-[var(--text-muted)]">
                  <span>{formatRelativeTime(n.createdAt)}</span>
                  {(n.category === 'event' ||
                    n.category === 'ticket' ||
                    n.category === 'payment') && (
                    <ArrowRight className="w-3.5 h-3.5 de-text-accent" />
                  )}
                </div>
              </motion.button>
            ))}
          </div>
        )}
      </section>

      <AnimatePresence>
        {selectedAnnouncement && (
          <motion.div
            key="announcement-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 de-modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setSelectedAnnouncement(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.22, ease: EASE_SMOOTH }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl border de-modal p-5 sm:p-6 pb-safe space-y-4 max-h-[90dvh] overflow-y-auto"
            >
              <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--surface-border)] mx-auto" />
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-wider de-text-accent">
                    {selectedAnnouncement.priority} Announcement ·{' '}
                    {formatRelativeTime(selectedAnnouncement.createdAt)}
                  </div>
                  <h3 className="font-display text-xl font-bold mt-1">
                    {selectedAnnouncement.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedAnnouncement(null)}
                  className="w-11 h-11 sm:w-9 sm:h-9 rounded-xl de-surface-subtle border hover:border-[var(--accent)] flex items-center justify-center shrink-0"
                  aria-label="Close announcement"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed whitespace-pre-line">
                {selectedAnnouncement.message}
              </p>
              <div className="pt-3 flex items-center justify-between text-xs text-[var(--text-muted)] border-t border-[var(--surface-border)]">
                <span>Published by {selectedAnnouncement.publishedByName}</span>
                <button
                  type="button"
                  onClick={() => setSelectedAnnouncement(null)}
                  className="min-h-[44px] px-4 rounded-xl de-bg-accent font-semibold"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageStage>
  );
};
