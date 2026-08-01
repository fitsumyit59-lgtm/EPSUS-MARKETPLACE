import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { NotificationItem, NotificationCategory, NotificationPreferences } from '../types';
import { api } from '../services/api';
import { notificationSound } from '../utils/notificationSound';
import { resolveNotificationDestination, navigateToNotificationDestination } from '../utils/notificationRouter';

const DEFAULT_PREFERENCES: NotificationPreferences = {
  soundEnabled: true,
  toastEnabled: true,
  emailEnabled: true,
  pushEnabled: true,
  dndEnabled: false,
  quietHoursEnabled: false,
  quietHoursStart: '22:00',
  quietHoursEnd: '08:00',
  categories: {
    marketplace: true,
    messaging: true,
    social: true,
    wallet: true,
    security: true,
    community: true,
    creator: true,
    system: true,
    admin: true,
    achievement: true,
    reminder: true,
  },
};

interface NotificationContextType {
  notifications: NotificationItem[];
  filteredNotifications: NotificationItem[];
  unreadCount: number;
  categoryCounts: Record<string, number>;
  activeCategory: NotificationCategory;
  setActiveCategory: (cat: NotificationCategory) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  filterStatus: 'all' | 'unread' | 'pinned';
  setFilterStatus: (status: 'all' | 'unread' | 'pinned') => void;
  activeToast: NotificationItem | null;
  preferences: NotificationPreferences;
  isDrawerOpen: boolean;
  setIsDrawerOpen: (open: boolean) => void;
  fetchNotifications: () => Promise<void>;
  markAllRead: () => Promise<void>;
  toggleReadStatus: (id: string) => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  batchDelete: (ids: string[]) => Promise<void>;
  togglePinNotification: (id: string) => void;
  snoozeNotification: (id: string, minutes: number) => void;
  updatePreferences: (newPrefs: Partial<NotificationPreferences>) => void;
  dispatchNotification: (notification: Partial<NotificationItem>) => Promise<void>;
  dismissToast: () => void;
  handleNotificationClick: (notification: NotificationItem, onNavigate: (view: string, data?: any) => void) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export const NotificationProvider: React.FC<{ children: ReactNode; currentUser?: any }> = ({ children, currentUser }) => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [activeCategory, setActiveCategory] = useState<NotificationCategory>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'unread' | 'pinned'>('all');
  const [activeToast, setActiveToast] = useState<NotificationItem | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('eus_pinned_notifs') || '[]');
    } catch {
      return [];
    }
  });
  const [snoozedMap, setSnoozedMap] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem('eus_snoozed_notifs') || '{}');
    } catch {
      return {};
    }
  });

  const [preferences, setPreferences] = useState<NotificationPreferences>(() => {
    try {
      const saved = localStorage.getItem('eus_notif_preferences');
      return saved ? { ...DEFAULT_PREFERENCES, ...JSON.parse(saved) } : DEFAULT_PREFERENCES;
    } catch {
      return DEFAULT_PREFERENCES;
    }
  });

  // Save pinned IDs
  useEffect(() => {
    localStorage.setItem('eus_pinned_notifs', JSON.stringify(pinnedIds));
  }, [pinnedIds]);

  // Save snoozed map
  useEffect(() => {
    localStorage.setItem('eus_snoozed_notifs', JSON.stringify(snoozedMap));
  }, [snoozedMap]);

  // Save preferences
  useEffect(() => {
    localStorage.setItem('eus_notif_preferences', JSON.stringify(preferences));
  }, [preferences]);

  // Fetch Notifications
  const fetchNotifications = useCallback(async () => {
    if (!currentUser) {
      setNotifications([]);
      return;
    }
    try {
      const data = await api.getNotifications();
      if (Array.isArray(data)) {
        setNotifications(data);
      }
    } catch (err) {
      console.warn('Failed to fetch notifications:', err);
    }
  }, [currentUser]);

  // Initial fetch and poll every 12 seconds for real-time delivery
  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 12000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  // Auto-hide toast after 6 seconds
  useEffect(() => {
    if (activeToast) {
      const timer = setTimeout(() => {
        setActiveToast(null);
      }, 6000);
      return () => clearTimeout(timer);
    }
  }, [activeToast]);

  const dismissToast = () => setActiveToast(null);

  // Check if quiet hours currently active
  const isQuietHours = useCallback(() => {
    if (!preferences.quietHoursEnabled) return false;
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    const [startH, startM] = preferences.quietHoursStart.split(':').map(Number);
    const [endH, endM] = preferences.quietHoursEnd.split(':').map(Number);

    const startMinutes = startH * 60 + startM;
    const endMinutes = endH * 60 + endM;

    if (startMinutes <= endMinutes) {
      return currentMinutes >= startMinutes && currentMinutes <= endMinutes;
    } else {
      // Overnight e.g. 22:00 to 08:00
      return currentMinutes >= startMinutes || currentMinutes <= endMinutes;
    }
  }, [preferences]);

  // Dispatch Notification (Client or Server trigger)
  const dispatchNotification = async (notifData: Partial<NotificationItem>) => {
    const newNotif: NotificationItem = {
      id: notifData.id || `notif_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      userId: notifData.userId || currentUser?.id || 'all',
      title: notifData.title || 'Notification',
      message: notifData.message || '',
      type: notifData.type || 'system',
      category: notifData.category || 'system',
      read: false,
      createdAt: new Date().toISOString(),
      actionUrl: notifData.actionUrl,
      targetId: notifData.targetId,
      senderId: notifData.senderId,
      senderName: notifData.senderName,
      senderAvatar: notifData.senderAvatar,
      priority: notifData.priority || 'Normal',
      actionButtonLabel: notifData.actionButtonLabel,
      icon: notifData.icon,
    };

    setNotifications((prev) => [newNotif, ...prev]);

    // Play Sound & Toast if not in DND or quiet hours
    const isDnd = preferences.dndEnabled || isQuietHours();
    const isCritical = newNotif.priority === 'Critical' || newNotif.priority === 'Emergency';

    if (preferences.toastEnabled && (!isDnd || isCritical)) {
      setActiveToast(newNotif);
    }

    if (preferences.soundEnabled && (!isDnd || isCritical)) {
      const categorySound = newNotif.category ? preferences.categorySounds?.[newNotif.category] : undefined;
      const chosenSound = categorySound || preferences.selectedSound || 'emerald_sparkle';
      notificationSound.playTone(chosenSound, newNotif.priority);
    }
  };

  // Mark all read
  const markAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      await api.markNotificationsRead();
    } catch (e) {
      console.warn('Failed to mark all read:', e);
    }
  };

  // Toggle single read status
  const toggleReadStatus = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: !n.read } : n))
    );
    try {
      await fetch(`/api/notifications/${id}/toggle-read`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token') || ''}`,
        },
      });
    } catch (e) {
      console.warn('Toggle read error:', e);
    }
  };

  // Delete single notification
  const deleteNotification = async (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    try {
      await fetch(`/api/notifications/${id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token') || ''}`,
        },
      });
    } catch (e) {
      console.warn('Delete notification error:', e);
    }
  };

  // Batch delete notifications
  const batchDelete = async (ids: string[]) => {
    setNotifications((prev) => prev.filter((n) => !ids.includes(n.id)));
    try {
      await fetch('/api/notifications/batch-delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token') || ''}`,
        },
        body: JSON.stringify({ notificationIds: ids }),
      });
    } catch (e) {
      console.warn('Batch delete error:', e);
    }
  };

  // Toggle pin
  const togglePinNotification = (id: string) => {
    setPinnedIds((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  // Snooze notification
  const snoozeNotification = (id: string, minutes: number) => {
    const until = new Date(Date.now() + minutes * 60000).toISOString();
    setSnoozedMap((prev) => ({ ...prev, [id]: until }));
  };

  // Update preferences
  const updatePreferences = (newPrefs: Partial<NotificationPreferences>) => {
    setPreferences((prev) => ({
      ...prev,
      ...newPrefs,
      categories: { ...prev.categories, ...(newPrefs.categories || {}) },
    }));
  };

  // Handle click to destination
  const handleNotificationClick = (
    notification: NotificationItem,
    onNavigate: (view: string, data?: any) => void
  ) => {
    // Mark as read locally
    if (!notification.read) {
      toggleReadStatus(notification.id);
    }
    // Navigate to explicit destination
    navigateToNotificationDestination(notification, onNavigate);
    dismissToast();
    setIsDrawerOpen(false);
  };

  // Compute Unread Count & Category Counts
  const nowIso = new Date().toISOString();
  const unreadCount = notifications.filter(
    (n) => !n.read && (!snoozedMap[n.id] || snoozedMap[n.id] < nowIso)
  ).length;

  const categoryCounts: Record<string, number> = {
    all: notifications.length,
    marketplace: 0,
    messaging: 0,
    social: 0,
    wallet: 0,
    security: 0,
    community: 0,
    creator: 0,
    system: 0,
    admin: 0,
    achievement: 0,
    reminder: 0,
  };

  notifications.forEach((n) => {
    const cat = n.category || 'system';
    if (categoryCounts[cat] !== undefined) {
      categoryCounts[cat]++;
    }
    if (n.type === 'order') categoryCounts.marketplace++;
    if (n.type === 'chat' || n.type === 'message') categoryCounts.messaging++;
    if (n.type === 'like' || n.type === 'comment' || n.type === 'follow') categoryCounts.social++;
    if (n.type === 'wallet' || n.type === 'transfer' || n.type === 'escrow') categoryCounts.wallet++;
  });

  // Filtered Notifications list based on Category, Search, FilterStatus, Snooze & Pinning
  const filteredNotifications = notifications
    .filter((n) => {
      // Hide snoozed notifications
      if (snoozedMap[n.id] && snoozedMap[n.id] > nowIso) return false;

      // Filter Status
      const isPinned = pinnedIds.includes(n.id);
      if (filterStatus === 'unread' && n.read) return false;
      if (filterStatus === 'pinned' && !isPinned) return false;

      // Category filter
      if (activeCategory !== 'all') {
        const cat = n.category || 'system';
        if (activeCategory === 'messaging' && (n.type === 'chat' || n.type === 'message')) return true;
        if (activeCategory === 'marketplace' && n.type === 'order') return true;
        if (activeCategory === 'social' && (n.type === 'like' || n.type === 'comment' || n.type === 'follow' || n.type === 'mention')) return true;
        if (activeCategory === 'wallet' && (n.type === 'wallet' || n.type === 'transfer' || n.type === 'escrow')) return true;
        if (cat !== activeCategory) return false;
      }

      // Search Query
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase().trim();
        const titleMatch = n.title.toLowerCase().includes(q);
        const msgMatch = n.message.toLowerCase().includes(q);
        const senderMatch = (n.senderName || '').toLowerCase().includes(q);
        if (!titleMatch && !msgMatch && !senderMatch) return false;
      }

      return true;
    })
    .map((n) => ({
      ...n,
      isPinned: pinnedIds.includes(n.id),
    }))
    .sort((a, b) => {
      // Pinned first, then date descending
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        filteredNotifications,
        unreadCount,
        categoryCounts,
        activeCategory,
        setActiveCategory,
        searchQuery,
        setSearchQuery,
        filterStatus,
        setFilterStatus,
        activeToast,
        preferences,
        isDrawerOpen,
        setIsDrawerOpen,
        fetchNotifications,
        markAllRead,
        toggleReadStatus,
        deleteNotification,
        batchDelete,
        togglePinNotification,
        snoozeNotification,
        updatePreferences,
        dispatchNotification,
        dismissToast,
        handleNotificationClick,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
};
