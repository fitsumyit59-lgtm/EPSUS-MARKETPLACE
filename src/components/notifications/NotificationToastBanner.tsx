import React from 'react';
import { useNotifications } from '../../context/NotificationContext';
import { resolveNotificationDestination } from '../../utils/notificationRouter';

interface NotificationToastBannerProps {
  onNavigate: (view: string, data?: any) => void;
}

export const NotificationToastBanner: React.FC<NotificationToastBannerProps> = ({ onNavigate }) => {
  const { activeToast, dismissToast, handleNotificationClick } = useNotifications();

  if (!activeToast) return null;

  const destination = resolveNotificationDestination(activeToast);
  const isEmergency = activeToast.priority === 'Critical' || activeToast.priority === 'Emergency';
  const isAnnouncement = activeToast.type === 'announcement' || (activeToast.type === 'system' && activeToast.title.includes('📢'));

  return (
    <div className="fixed top-4 right-4 z-50 max-w-sm w-[calc(100vw-2rem)] sm:w-96 animate-slide-down">
      <div
        onClick={() => handleNotificationClick(activeToast, onNavigate)}
        className={`p-4 rounded-2xl shadow-2xl border backdrop-blur-xl transition-all cursor-pointer relative overflow-hidden group ${
          isEmergency
            ? 'bg-rose-950/90 border-rose-500 text-rose-100 shadow-rose-900/30'
            : isAnnouncement
            ? 'bg-emerald-950/90 border-emerald-500 text-emerald-100 shadow-emerald-900/30'
            : 'bg-zinc-900/95 border-zinc-700/80 text-zinc-100 shadow-zinc-950/80'
        }`}
      >
        {/* Animated Glow Bar */}
        <div
          className={`absolute top-0 left-0 right-0 h-1 ${
            isEmergency
              ? 'bg-rose-500 animate-pulse'
              : isAnnouncement
              ? 'bg-emerald-400'
              : 'bg-gradient-to-r from-emerald-500 via-amber-400 to-emerald-500'
          }`}
        />

        <div className="flex items-start gap-3">
          {/* Avatar / Icon */}
          <div className="shrink-0 pt-0.5">
            {activeToast.senderAvatar ? (
              <img
                src={activeToast.senderAvatar}
                alt="Sender"
                className="w-10 h-10 rounded-full object-cover border border-white/20"
              />
            ) : (
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold ${
                  isEmergency
                    ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                    : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                }`}
              >
                <span className="material-symbols-outlined text-xl">
                  {destination.icon || 'notifications'}
                </span>
              </div>
            )}
          </div>

          {/* Body */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-bold text-sm truncate text-white">
                  {activeToast.title}
                </span>
                {activeToast.priority && activeToast.priority !== 'Normal' && (
                  <span
                    className={`px-1.5 py-0.2 rounded text-[9px] font-black uppercase tracking-wider ${
                      isEmergency
                        ? 'bg-rose-500 text-white'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {activeToast.priority}
                  </span>
                )}
              </div>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  dismissToast();
                }}
                className="p-1 hover:bg-white/10 rounded-lg text-zinc-400 hover:text-white transition-colors"
                title="Dismiss"
              >
                <span className="material-symbols-outlined text-[16px]">close</span>
              </button>
            </div>

            <p className="text-xs text-zinc-300 line-clamp-2 leading-relaxed">
              {activeToast.message}
            </p>

            {/* Destination Action Link */}
            <div className="mt-2.5 flex items-center justify-between pt-2 border-t border-white/10">
              <span className="text-[10px] text-zinc-400 font-medium">Just now</span>
              <div className="flex items-center gap-1 text-[11px] font-black text-emerald-400 group-hover:text-emerald-300 group-hover:translate-x-0.5 transition-all">
                <span>{activeToast.actionButtonLabel || destination.label}</span>
                <span className="material-symbols-outlined text-[14px]">
                  arrow_forward
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
