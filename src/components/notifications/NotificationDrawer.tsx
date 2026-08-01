import React, { useState } from 'react';
import { useNotifications } from '../../context/NotificationContext';
import { useModalScrollLock } from '../../hooks/useModalScrollLock';
import { resolveNotificationDestination } from '../../utils/notificationRouter';
import { NotificationCategory, NotificationItem } from '../../types';
import { NotificationSoundSelector } from './NotificationSoundSelector';

interface NotificationDrawerProps {
  onNavigate: (view: string, data?: any) => void;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({ onNavigate }) => {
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
    isDrawerOpen,
    setIsDrawerOpen,
    markAllRead,
    toggleReadStatus,
    deleteNotification,
    batchDelete,
    togglePinNotification,
    snoozeNotification,
    preferences,
    updatePreferences,
    handleNotificationClick,
  } = useNotifications();

  const [showSettings, setShowSettings] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBulkSelectMode, setIsBulkSelectMode] = useState(false);
  const [activeSnoozeNotifId, setActiveSnoozeNotifId] = useState<string | null>(null);

  useModalScrollLock(isDrawerOpen);

  if (!isDrawerOpen) return null;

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
      setIsBulkSelectMode(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-md animate-fade-in"
      onClick={() => setIsDrawerOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-zinc-950 h-full shadow-2xl flex flex-col animate-slide-left border-l border-zinc-800/80 text-zinc-100"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-zinc-800 bg-zinc-900/60 space-y-3">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <span className="material-symbols-outlined text-[20px]">notifications_active</span>
              </div>
              <div>
                <h2 className="font-extrabold text-[18px] text-white flex items-center gap-2">
                  <span>Notifications</span>
                  {unreadCount > 0 && (
                    <span className="px-2 py-0.5 bg-emerald-500 text-zinc-950 font-black text-xs rounded-full">
                      {unreadCount} new
                    </span>
                  )}
                </h2>
                <p className="text-[11px] text-zinc-400">Universal Enterprise Notification Hub</p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setShowSettings(!showSettings)}
                title="Notification Settings"
                className={`p-2 rounded-xl border transition-colors ${
                  showSettings
                    ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">tune</span>
              </button>

              <button
                onClick={markAllRead}
                title="Mark all as read"
                className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-emerald-400 text-xs font-bold rounded-xl transition-colors flex items-center gap-1"
              >
                <span className="material-symbols-outlined text-[16px]">done_all</span>
                <span className="hidden sm:inline">Mark read</span>
              </button>

              <button
                onClick={() => setIsDrawerOpen(false)}
                className="p-1.5 hover:bg-zinc-800 rounded-xl text-zinc-400 hover:text-white transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
          </div>

          {/* Settings Drawer Panel */}
          {showSettings && (
            <div className="p-3 bg-zinc-900/90 rounded-2xl border border-zinc-800 space-y-3 animate-fade-in text-xs">
              <div className="flex justify-between items-center pb-2 border-b border-zinc-800">
                <span className="font-bold text-emerald-400 uppercase tracking-wider text-[10px]">
                  Notification Delivery Preferences
                </span>
                <button
                  onClick={() => setShowSettings(false)}
                  className="text-zinc-500 hover:text-zinc-300"
                >
                  <span className="material-symbols-outlined text-sm">close</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => updatePreferences({ soundEnabled: !preferences.soundEnabled })}
                  className={`p-2 rounded-xl border flex items-center gap-2 font-bold ${
                    preferences.soundEnabled
                      ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-400'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-500'
                  }`}
                >
                  <span className="material-symbols-outlined text-base">
                    {preferences.soundEnabled ? 'volume_up' : 'volume_off'}
                  </span>
                  <span>Sound Chime</span>
                </button>

                <button
                  onClick={() => updatePreferences({ toastEnabled: !preferences.toastEnabled })}
                  className={`p-2 rounded-xl border flex items-center gap-2 font-bold ${
                    preferences.toastEnabled
                      ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-400'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-500'
                  }`}
                >
                  <span className="material-symbols-outlined text-base">web_asset</span>
                  <span>Pop-up Banners</span>
                </button>

                <button
                  onClick={() => updatePreferences({ dndEnabled: !preferences.dndEnabled })}
                  className={`p-2 rounded-xl border flex items-center gap-2 font-bold ${
                    preferences.dndEnabled
                      ? 'bg-rose-950/40 border-rose-500/40 text-rose-400'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                  }`}
                >
                  <span className="material-symbols-outlined text-base">do_not_disturb_on</span>
                  <span>Do Not Disturb</span>
                </button>

                <button
                  onClick={() => updatePreferences({ quietHoursEnabled: !preferences.quietHoursEnabled })}
                  className={`p-2 rounded-xl border flex items-center gap-2 font-bold ${
                    preferences.quietHoursEnabled
                      ? 'bg-amber-950/40 border-amber-500/40 text-amber-400'
                      : 'bg-zinc-950 border-zinc-800 text-zinc-400'
                  }`}
                >
                  <span className="material-symbols-outlined text-base">bedtime</span>
                  <span>Quiet Hours</span>
                </button>
              </div>

              {preferences.soundEnabled && (
                <div className="pt-1">
                  <NotificationSoundSelector
                    preferences={preferences}
                    onUpdatePreferences={updatePreferences}
                    compact={true}
                  />
                </div>
              )}
            </div>
          )}

          {/* Search Bar & Filter Controls */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <span className="material-symbols-outlined absolute left-3 top-2.5 text-zinc-500 text-lg">
                search
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notifications..."
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-2.5 text-zinc-500 hover:text-white"
                >
                  <span className="material-symbols-outlined text-xs">cancel</span>
                </button>
              )}
            </div>

            {/* Filter Toggle */}
            <div className="flex bg-zinc-900 border border-zinc-800 rounded-xl p-0.5">
              {(['all', 'unread', 'pinned'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setFilterStatus(st)}
                  className={`px-2.5 py-1 text-[11px] font-bold rounded-lg capitalize transition-colors ${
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

          {/* Category Horizontal Pills */}
          <div className="flex gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
            {categoriesList.map((cat) => {
              const count = categoryCounts[cat.id] || 0;
              const isActive = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  className={`px-3 py-1 rounded-xl text-xs font-bold shrink-0 flex items-center gap-1.5 transition-all ${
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

          {/* Bulk Select Bar */}
          <div className="flex items-center justify-between text-xs pt-1 border-t border-zinc-800/60">
            <button
              onClick={() => setIsBulkSelectMode(!isBulkSelectMode)}
              className="text-zinc-400 hover:text-emerald-400 font-bold flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-sm">checklist</span>
              <span>{isBulkSelectMode ? 'Cancel Selection' : 'Select Multiple'}</span>
            </button>

            {isBulkSelectMode && (
              <div className="flex items-center gap-2">
                <button
                  onClick={handleSelectAll}
                  className="text-emerald-400 font-bold hover:underline"
                >
                  {selectedIds.length === filteredNotifications.length ? 'Deselect All' : 'Select All'}
                </button>

                {selectedIds.length > 0 && (
                  <button
                    onClick={handleBulkDelete}
                    className="px-2.5 py-1 bg-rose-500/20 text-rose-400 border border-rose-500/30 font-bold rounded-lg hover:bg-rose-500/30 transition-colors flex items-center gap-1"
                  >
                    <span className="material-symbols-outlined text-xs">delete</span>
                    <span>Delete ({selectedIds.length})</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Notifications List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {filteredNotifications.length === 0 ? (
            <div className="text-center py-16 space-y-3">
              <div className="w-14 h-14 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-zinc-600">
                <span className="material-symbols-outlined text-3xl">notifications_off</span>
              </div>
              <p className="text-zinc-400 text-sm font-medium">No notifications match your filters.</p>
              <button
                onClick={() => {
                  setActiveCategory('all');
                  setSearchQuery('');
                  setFilterStatus('all');
                }}
                className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-emerald-400 text-xs font-bold rounded-xl border border-zinc-800"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            filteredNotifications.map((item) => {
              const destination = resolveNotificationDestination(item);
              const isSelected = selectedIds.includes(item.id);
              const isAnnouncement =
                item.type === 'announcement' || (item.type === 'system' && item.title.includes('📢'));
              const isEmergency = item.priority === 'Critical' || item.priority === 'Emergency';

              return (
                <div
                  key={item.id}
                  className={`p-4 rounded-2xl border transition-all relative group ${
                    isSelected
                      ? 'bg-emerald-950/30 border-emerald-500 shadow-lg'
                      : !item.read
                      ? isAnnouncement
                        ? 'bg-emerald-950/20 border-emerald-500/60 shadow-md'
                        : isEmergency
                        ? 'bg-rose-950/20 border-rose-500/60 shadow-md'
                        : 'bg-zinc-900/90 border-emerald-500/40 shadow-sm'
                      : 'bg-zinc-900/40 border-zinc-800/80 hover:bg-zinc-900/80 hover:border-zinc-700'
                  }`}
                >
                  {/* Snooze Options Sub-menu */}
                  {activeSnoozeNotifId === item.id && (
                    <div className="absolute right-4 top-12 z-20 bg-zinc-900 border border-zinc-700 rounded-xl p-2 shadow-2xl space-y-1 animate-fade-in text-xs">
                      <p className="text-[10px] font-bold text-zinc-400 px-2">Snooze for:</p>
                      <button
                        onClick={() => {
                          snoozeNotification(item.id, 15);
                          setActiveSnoozeNotifId(null);
                        }}
                        className="w-full text-left px-3 py-1 hover:bg-zinc-800 rounded-lg text-zinc-200"
                      >
                        15 minutes
                      </button>
                      <button
                        onClick={() => {
                          snoozeNotification(item.id, 60);
                          setActiveSnoozeNotifId(null);
                        }}
                        className="w-full text-left px-3 py-1 hover:bg-zinc-800 rounded-lg text-zinc-200"
                      >
                        1 hour
                      </button>
                      <button
                        onClick={() => {
                          snoozeNotification(item.id, 1440);
                          setActiveSnoozeNotifId(null);
                        }}
                        className="w-full text-left px-3 py-1 hover:bg-zinc-800 rounded-lg text-zinc-200"
                      >
                        24 hours
                      </button>
                    </div>
                  )}

                  <div className="flex items-start gap-3">
                    {/* Checkbox for bulk select */}
                    {isBulkSelectMode && (
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={(e) => {
                          e.stopPropagation();
                          setSelectedIds((prev) =>
                            prev.includes(item.id)
                              ? prev.filter((i) => i !== item.id)
                              : [...prev, item.id]
                          );
                        }}
                        className="mt-1 rounded border-zinc-700 text-emerald-500 focus:ring-emerald-500"
                      />
                    )}

                    {/* Sender Avatar or Category Icon */}
                    <div
                      onClick={() => handleNotificationClick(item, onNavigate)}
                      className="shrink-0 cursor-pointer pt-0.5"
                    >
                      {item.senderAvatar ? (
                        <img
                          src={item.senderAvatar}
                          alt="Avatar"
                          className="w-10 h-10 rounded-full object-cover border border-zinc-700"
                        />
                      ) : (
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold ${
                            isEmergency
                              ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                              : isAnnouncement
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                              : 'bg-zinc-800 text-zinc-300 border border-zinc-700'
                          }`}
                        >
                          <span className="material-symbols-outlined text-lg">
                            {item.icon || destination.icon || 'notifications'}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Notification Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <div
                          onClick={() => handleNotificationClick(item, onNavigate)}
                          className="cursor-pointer space-y-0.5"
                        >
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`font-bold text-sm ${
                                !item.read ? 'text-white' : 'text-zinc-300'
                              }`}
                            >
                              {item.title}
                            </span>

                            {item.isPinned && (
                              <span className="px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-300 text-[9px] font-black uppercase tracking-wider flex items-center gap-0.5">
                                <span className="material-symbols-outlined text-[10px]">push_pin</span>
                                Pinned
                              </span>
                            )}

                            {item.priority && item.priority !== 'Normal' && (
                              <span
                                className={`px-1.5 py-0.2 rounded text-[9px] font-black uppercase tracking-wider ${
                                  isEmergency
                                    ? 'bg-rose-500 text-white'
                                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                }`}
                              >
                                {item.priority}
                              </span>
                            )}
                          </div>
                          {item.senderName && (
                            <p className="text-[11px] text-zinc-400 font-medium">From {item.senderName}</p>
                          )}
                        </div>

                        {/* Top Right Controls */}
                        <div className="flex items-center gap-1 shrink-0">
                          <span className="text-[10px] text-zinc-500 font-mono">
                            {new Date(item.createdAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>

                          <button
                            onClick={() => togglePinNotification(item.id)}
                            title={item.isPinned ? 'Unpin notification' : 'Pin notification'}
                            className={`p-1 rounded hover:bg-zinc-800 transition-colors ${
                              item.isPinned ? 'text-amber-400' : 'text-zinc-600 hover:text-zinc-300'
                            }`}
                          >
                            <span className="material-symbols-outlined text-[16px]">push_pin</span>
                          </button>

                          <button
                            onClick={() =>
                              setActiveSnoozeNotifId(
                                activeSnoozeNotifId === item.id ? null : item.id
                              )
                            }
                            title="Snooze"
                            className="p-1 rounded text-zinc-600 hover:text-zinc-300 hover:bg-zinc-800 transition-colors"
                          >
                            <span className="material-symbols-outlined text-[16px]">snooze</span>
                          </button>

                          <button
                            onClick={() => deleteNotification(item.id)}
                            title="Delete"
                            className="p-1 rounded text-zinc-600 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                          >
                            <span className="material-symbols-outlined text-[16px]">delete</span>
                          </button>
                        </div>
                      </div>

                      <p
                        onClick={() => handleNotificationClick(item, onNavigate)}
                        className="text-xs text-zinc-300 line-clamp-3 leading-relaxed cursor-pointer"
                      >
                        {item.message}
                      </p>

                      {/* Universal Destination Button Link */}
                      <div className="mt-3 flex items-center justify-between pt-2 border-t border-zinc-800/80">
                        <span className="text-[10px] text-zinc-500 capitalize">
                          {item.category || item.type}
                        </span>

                        <button
                          onClick={() => handleNotificationClick(item, onNavigate)}
                          className="px-3 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 font-bold text-xs rounded-xl border border-emerald-500/30 transition-all flex items-center gap-1 group-hover:bg-emerald-500 group-hover:text-zinc-950"
                        >
                          <span className="material-symbols-outlined text-sm">
                            {destination.icon}
                          </span>
                          <span>{item.actionButtonLabel || destination.label}</span>
                          <span className="material-symbols-outlined text-sm">arrow_forward</span>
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
