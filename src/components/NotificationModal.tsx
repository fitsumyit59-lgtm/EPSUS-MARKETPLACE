import React from 'react';
import { NotificationItem } from '../types';

interface NotificationModalProps {
  notifications: NotificationItem[];
  isOpen: boolean;
  onClose: () => void;
  onMarkRead: () => void;
}

export const NotificationModal: React.FC<NotificationModalProps> = ({
  notifications,
  isOpen,
  onClose,
  onMarkRead,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-sm bg-zinc-950 h-full shadow-2xl flex flex-col p-4 animate-slide-left border-l border-zinc-800 text-zinc-100">
        <div className="flex justify-between items-center pb-3 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-emerald-400">notifications</span>
            <h2 className="font-bold text-[18px] text-emerald-400">Notifications</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onMarkRead}
              className="text-[12px] text-emerald-400 hover:underline font-semibold"
            >
              Mark all read
            </button>
            <button
              onClick={onClose}
              className="p-1 hover:bg-zinc-800 rounded-full text-zinc-400 hover:text-white"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto py-3 space-y-3">
          {notifications.length === 0 ? (
            <div className="text-center py-10 text-zinc-500 text-[14px]">
              No notifications yet.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`p-3 rounded-xl border transition-colors ${
                  n.read
                    ? 'bg-zinc-900/50 border-zinc-800/80'
                    : 'bg-zinc-800/80 border-emerald-500/40 shadow-sm'
                }`}
              >
                <div className="flex justify-between items-start gap-2 mb-1">
                  <span className="font-bold text-[14px] text-emerald-400">{n.title}</span>
                  <span className="text-[10px] text-zinc-400">
                    {new Date(n.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="text-[13px] text-zinc-200">{n.message}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
