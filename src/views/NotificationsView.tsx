import React, { useState } from 'react';
import { useNotifications } from '../context/NotificationContext';
import { resolveNotificationDestination } from '../utils/notificationRouter';
import { NotificationCategory, NotificationItem } from '../types';
import { NotificationSoundSelector } from '../components/notifications/NotificationSoundSelector';

interface NotificationsViewProps {
  onNavigate: (view: string, data?: any) => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({ onNavigate }) => {
  const {
    filteredNotifications,
    unreadCount,
    categoryCounts,
    activeCategory,
    setActiveCategory,
    searchQuery,
    setSearchQuery,
    filterStatus,
    setFilterStatus,
    markAllRead,
    toggleReadStatus,
    deleteNotification,
    batchDelete,
    togglePinNotification,
    handleNotificationClick,
    preferences,
    updatePreferences,
  } = useNotifications();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBulkMode, setIsBulkMode] = useState<boolean>(false);
  const [showSoundSettings, setShowSoundSettings] = useState<boolean>(false);

  const categoriesList: { id: NotificationCategory; label: string; icon: string }[] = [
    { id: 'all', label: 'All', icon: 'apps' },
    { id: 'messaging', label: 'Messages', icon: 'chat' },
    { id: 'marketplace', label: 'Trade & Orders', icon: 'shopping_bag' },
    { id: 'wallet', label: 'Wallet', icon: 'account_balance_wallet' },
    { id: 'social', label: 'Social', icon: 'favorite' },
    { id: 'community', label: 'Community', icon: 'groups' },
    { id: 'creator', label: 'Creator Studio', icon: 'video_library' },
    { id: 'security', label: 'Security', icon: 'shield_locked' },
    { id: 'admin', label: 'Admin', icon: 'admin_panel_settings' },
    { id: 'system', label: 'System', icon: 'info' },
  ];

  const handleSelectAll = () => {
    if (selectedIds.length === filteredNotifications.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredNotifications.map((n) => n.id));
    }
  };

  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    if (confirm(`Delete ${selectedIds.length} selected notification(s)?`)) {
      batchDelete(selectedIds);
      setSelectedIds([]);
      setIsBulkMode(false);
    }
  };

  return (
    <div className="space-y-6 pb-24 md:pb-12 animate-fade-in max-w-4xl mx-auto text-zinc-100">
      <div className="bg-zinc-950 rounded-2xl p-4 sm:p-6 shadow-level-1 border border-zinc-800 space-y-5">
        {/* Header */}
        <div className="flex justify-between items-center pb-4 border-b border-zinc-800 flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <span className="material-symbols-outlined text-[24px]">notifications_active</span>
            </div>
            <div>
              <h1 className="font-extrabold text-2xl text-white flex items-center gap-2">
                <span>Enterprise Notification Hub</span>
                {unreadCount > 0 && (
                  <span className="px-2.5 py-0.5 bg-emerald-500 text-zinc-950 font-black text-xs rounded-full">
                    {unreadCount} Unread
                  </span>
                )}
              </h1>
              <p className="text-xs text-zinc-400">Centralized notification stream with direct destination links</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowSoundSettings(!showSoundSettings)}
              className={`px-3.5 py-2 font-bold text-xs rounded-xl border transition-all flex items-center gap-1.5 ${
                showSoundSettings
                  ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                  : 'bg-zinc-900 hover:bg-zinc-800 text-zinc-300 border-zinc-800'
              }`}
            >
              <span className="material-symbols-outlined text-base">volume_up</span>
              <span>Sound Settings</span>
            </button>

            <button
              onClick={() => setIsBulkMode(!isBulkMode)}
              className="px-3.5 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 font-bold text-xs rounded-xl border border-zinc-800 transition-colors flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-base">checklist</span>
              <span>{isBulkMode ? 'Done' : 'Select'}</span>
            </button>

            <button
              onClick={markAllRead}
              className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs rounded-xl transition-all shadow-md shadow-emerald-500/20 flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-base">done_all</span>
              <span>Mark All Read</span>
            </button>
          </div>
        </div>

        {/* Sound Settings Panel */}
        {showSoundSettings && (
          <div className="animate-fade-in pb-2">
            <NotificationSoundSelector
              preferences={preferences}
              onUpdatePreferences={updatePreferences}
              compact={false}
            />
          </div>
        )}

        {/* Search & Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative sm:col-span-2">
            <span className="material-symbols-outlined absolute left-3 top-2.5 text-zinc-500 text-lg">
              search
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notifications by title, content, or sender..."
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-2.5 text-zinc-500 hover:text-white"
              >
                <span className="material-symbols-outlined text-xs">cancel</span>
              </button>
            )}
          </div>

          <div className="flex bg-zinc-900 border border-zinc-800 rounded-xl p-1">
            {(['all', 'unread', 'pinned'] as const).map((st) => (
              <button
                key={st}
                onClick={() => setFilterStatus(st)}
                className={`flex-1 py-1 text-xs font-bold rounded-lg capitalize transition-colors ${
                  filterStatus === st
                    ? 'bg-emerald-500 text-zinc-950 shadow-sm'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {/* Categories Bar */}
        <div className="flex gap-2 overflow-x-auto pb-1 hide-scrollbar">
          {categoriesList.map((cat) => {
            const count = categoryCounts[cat.id] || 0;
            const isActive = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold shrink-0 flex items-center gap-1.5 transition-all ${
                  isActive
                    ? 'bg-emerald-500 text-zinc-950 shadow-md shadow-emerald-500/20'
                    : 'bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 border border-zinc-800'
                }`}
              >
                <span className="material-symbols-outlined text-sm">{cat.icon}</span>
                <span>{cat.label}</span>
                {count > 0 && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                      isActive ? 'bg-zinc-950 text-emerald-400' : 'bg-zinc-800 text-zinc-300'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Bulk Action Bar */}
        {isBulkMode && (
          <div className="p-3 bg-emerald-950/20 border border-emerald-500/40 rounded-xl flex items-center justify-between text-xs animate-fade-in">
            <div className="flex items-center gap-2">
              <button
                onClick={handleSelectAll}
                className="text-emerald-400 font-bold hover:underline"
              >
                {selectedIds.length === filteredNotifications.length ? 'Deselect All' : 'Select All'}
              </button>
              <span className="text-zinc-400">({selectedIds.length} selected)</span>
            </div>

            {selectedIds.length > 0 && (
              <button
                onClick={handleBulkDelete}
                className="px-3 py-1 bg-rose-500/20 text-rose-400 border border-rose-500/30 font-bold rounded-lg hover:bg-rose-500/30 transition-colors flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-xs">delete</span>
                <span>Delete Selected</span>
              </button>
            )}
          </div>
        )}

        {/* Notifications Grid / Feed */}
        <div className="space-y-3 pt-2">
          {filteredNotifications.length === 0 ? (
            <div className="text-center py-20 space-y-3">
              <div className="w-16 h-16 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-zinc-600">
                <span className="material-symbols-outlined text-4xl">notifications_off</span>
              </div>
              <p className="text-zinc-400 text-base font-medium">No notifications found.</p>
              <button
                onClick={() => {
                  setActiveCategory('all');
                  setSearchQuery('');
                  setFilterStatus('all');
                }}
                className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-emerald-400 text-xs font-bold rounded-xl border border-zinc-800"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            filteredNotifications.map((n) => {
              const destination = resolveNotificationDestination(n);
              const isSelected = selectedIds.includes(n.id);
              const isAnnouncement =
                n.type === 'announcement' || (n.type === 'system' && n.title.includes('📢'));
              const isEmergency = n.priority === 'Critical' || n.priority === 'Emergency';

              return (
                <div
                  key={n.id}
                  className={`p-4 sm:p-5 rounded-2xl border transition-all relative group ${
                    isSelected
                      ? 'bg-emerald-950/40 border-emerald-500 shadow-lg'
                      : !n.read
                      ? isAnnouncement
                        ? 'bg-emerald-950/20 border-emerald-500/60 shadow-md'
                        : isEmergency
                        ? 'bg-rose-950/20 border-rose-500/60 shadow-md'
                        : 'bg-zinc-900/90 border-emerald-500/40 shadow-sm'
                      : 'bg-zinc-900/40 border-zinc-800/80 hover:bg-zinc-900/80 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-start gap-4">
                    {/* Checkbox for Bulk Mode */}
                    {isBulkMode && (
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={(e) => {
                          e.stopPropagation();
                          setSelectedIds((prev) =>
                            prev.includes(n.id)
                              ? prev.filter((i) => i !== n.id)
                              : [...prev, n.id]
                          );
                        }}
                        className="mt-1 rounded border-zinc-700 text-emerald-500 focus:ring-emerald-500"
                      />
                    )}

                    {/* Sender Avatar or Icon */}
                    <div
                      onClick={() => handleNotificationClick(n, onNavigate)}
                      className="shrink-0 cursor-pointer pt-0.5"
                    >
                      {n.senderAvatar ? (
                        <img
                          src={n.senderAvatar}
                          alt="Sender"
                          className="w-12 h-12 rounded-full object-cover border border-zinc-700"
                        />
                      ) : (
                        <div
                          className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold ${
                            isEmergency
                              ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                              : isAnnouncement
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                              : 'bg-zinc-800 text-zinc-300 border border-zinc-700'
                          }`}
                        >
                          <span className="material-symbols-outlined text-2xl">
                            {n.icon || destination.icon || 'notifications'}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Body */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <div
                          onClick={() => handleNotificationClick(n, onNavigate)}
                          className="cursor-pointer space-y-0.5"
                        >
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3
                              className={`font-extrabold text-base ${
                                !n.read ? 'text-white' : 'text-zinc-300'
                              }`}
                            >
                              {n.title}
                            </h3>

                            {n.isPinned && (
                              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-black uppercase tracking-wider flex items-center gap-0.5">
                                <span className="material-symbols-outlined text-xs">push_pin</span>
                                Pinned
                              </span>
                            )}

                            {n.priority && n.priority !== 'Normal' && (
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                                  isEmergency
                                    ? 'bg-rose-500 text-white'
                                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                }`}
                              >
                                {n.priority}
                              </span>
                            )}
                          </div>

                          {n.senderName && (
                            <p className="text-xs text-zinc-400 font-medium">
                              Sent by <span className="text-zinc-200">{n.senderName}</span>
                            </p>
                          )}
                        </div>

                        {/* Top Action Controls */}
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-xs text-zinc-500 font-mono">
                            {new Date(n.createdAt).toLocaleDateString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>

                          <button
                            onClick={() => togglePinNotification(n.id)}
                            title={n.isPinned ? 'Unpin' : 'Pin'}
                            className={`p-1.5 rounded-lg hover:bg-zinc-800 transition-colors ${
                              n.isPinned ? 'text-amber-400' : 'text-zinc-500 hover:text-zinc-300'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[18px]">push_pin</span>
                          </button>

                          <button
                            onClick={() => toggleReadStatus(n.id)}
                            title={n.read ? 'Mark unread' : 'Mark read'}
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-emerald-400 hover:bg-zinc-800 transition-colors"
                          >
                            <span className="material-symbols-outlined text-[18px]">
                              {n.read ? 'mark_email_unread' : 'mark_email_read'}
                            </span>
                          </button>

                          <button
                            onClick={() => deleteNotification(n.id)}
                            title="Delete"
                            className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                          >
                            <span className="material-symbols-outlined text-[18px]">delete</span>
                          </button>
                        </div>
                      </div>

                      <p
                        onClick={() => handleNotificationClick(n, onNavigate)}
                        className="text-sm text-zinc-300 leading-relaxed cursor-pointer"
                      >
                        {n.message}
                      </p>

                      {/* Universal Destination Button Link */}
                      <div className="mt-4 flex items-center justify-between pt-3 border-t border-zinc-800/80">
                        <span className="text-xs text-zinc-500 font-medium uppercase tracking-wider">
                          Category: {n.category || n.type}
                        </span>

                        <button
                          onClick={() => handleNotificationClick(n, onNavigate)}
                          className="px-4 py-1.5 bg-emerald-500/10 hover:bg-emerald-500 text-emerald-400 hover:text-zinc-950 font-black text-xs rounded-xl border border-emerald-500/30 transition-all flex items-center gap-1.5 shadow-sm"
                        >
                          <span className="material-symbols-outlined text-base">
                            {destination.icon}
                          </span>
                          <span>{n.actionButtonLabel || destination.label}</span>
                          <span className="material-symbols-outlined text-base">arrow_forward</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
