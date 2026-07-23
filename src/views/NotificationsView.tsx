import React from 'react';
import { NotificationItem } from '../types';

interface NotificationsViewProps {
  notifications: NotificationItem[];
  onMarkRead: () => void;
}

export const NotificationsView: React.FC<NotificationsViewProps> = ({
  notifications,
  onMarkRead,
}) => {
  return (
    <div className="space-y-6 pb-20 md:pb-8 animate-fade-in max-w-2xl mx-auto text-zinc-100">
      <div className="bg-zinc-950 rounded-2xl p-6 shadow-level-1 border border-zinc-800 space-y-4">
        <div className="flex justify-between items-center pb-3 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-emerald-400 text-[24px]">notifications</span>
            <h2 className="font-bold text-[20px] text-emerald-400">Notifications</h2>
          </div>
          <button
            onClick={onMarkRead}
            className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold text-[12px] rounded-xl transition-colors"
          >
            Mark all read
          </button>
        </div>

        <div className="space-y-3">
          {notifications.length === 0 ? (
            <div className="text-center py-10 text-zinc-500 text-[14px]">
              No notifications yet.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 rounded-xl border transition-colors ${
                  n.read
                    ? 'bg-zinc-900/50 border-zinc-800/80'
                    : 'bg-zinc-800/80 border-emerald-500/40 shadow-sm'
                }`}
              >
                <div className="flex justify-between items-start gap-2 mb-1">
                  <span className="font-bold text-[15px] text-emerald-400">{n.title}</span>
                  <span className="text-[11px] text-zinc-400">
                    {new Date(n.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="text-[14px] text-zinc-200">{n.message}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
