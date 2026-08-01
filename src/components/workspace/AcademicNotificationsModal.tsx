import React from 'react';
import { AcademicNotification } from './types';
import { 
  Bell, 
  X, 
  AlertCircle, 
  Calendar, 
  Sparkles, 
  Flame, 
  CheckCircle2, 
  Check 
} from 'lucide-react';

interface AcademicNotificationsModalProps {
  notifications: AcademicNotification[];
  isOpen: boolean;
  onClose: () => void;
  onMarkAllRead: () => void;
}

export const AcademicNotificationsModal: React.FC<AcademicNotificationsModalProps> = ({
  notifications,
  isOpen,
  onClose,
  onMarkAllRead,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
      <div className="bg-zinc-900 border border-zinc-800 rounded-3xl w-full max-w-md p-6 space-y-4 shadow-level-1 relative animate-scale-up">
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <Bell className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-sm text-zinc-100">Academic Notifications</h2>
              <p className="text-[10px] text-zinc-400">Workspace HQ Smart Alerts</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl bg-zinc-800 text-zinc-400 hover:text-zinc-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 max-h-[360px] overflow-y-auto no-scrollbar pr-1">
          {notifications.map((notif) => (
            <div key={notif.id} className="p-3.5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-1">
              <div className="flex items-center justify-between font-bold text-xs text-emerald-400">
                <span>{notif.title}</span>
                <span className="text-[10px] text-zinc-500 font-normal">{notif.timestamp}</span>
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed">{notif.message}</p>
            </div>
          ))}
        </div>

        <div className="pt-2 flex items-center justify-between">
          <button
            onClick={onMarkAllRead}
            className="text-xs font-bold text-emerald-400 hover:underline flex items-center gap-1"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Mark all read</span>
          </button>

          <button
            onClick={onClose}
            className="px-4 py-2 bg-zinc-800 text-zinc-200 font-bold text-xs rounded-xl"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
