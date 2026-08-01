import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import { NotificationItem, User } from '../types';

interface Props {
  announcements: NotificationItem[];
  onNavigate: (view: string) => void;
  currentUser: User | null;
}

export const AnnouncementChannelView: React.FC<Props> = ({ announcements, onNavigate, currentUser }) => {
  const [filter, setFilter] = useState<'all' | 'important'>('all');

  const filteredAnnouncements = announcements.filter(a => {
    if (filter === 'important') return a.priority === 'Critical' || a.priority === 'Emergency' || a.isPinned;
    return true;
  }).sort((a, b) => {
    if (a.isPinned && !b.isPinned) return -1;
    if (!a.isPinned && b.isPinned) return 1;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const getPriorityColor = (priority?: string) => {
    switch (priority) {
      case 'Emergency': return 'bg-rose-500 text-white border-rose-600 shadow-rose-900/50';
      case 'Critical': return 'bg-orange-500 text-white border-orange-600 shadow-orange-900/50';
      case 'Important': return 'bg-amber-500/10 text-amber-500 border-amber-500/20';
      default: return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
    }
  };

  const getPriorityIcon = (priority?: string) => {
    switch (priority) {
      case 'Emergency': return 'warning';
      case 'Critical': return 'error';
      case 'Important': return 'priority_high';
      default: return 'info';
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20 md:pb-8 animate-fade-in text-zinc-100">
      <div className="flex flex-col md:flex-row md:justify-between md:items-end gap-4 pb-4 border-b border-zinc-800">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="material-symbols-outlined text-emerald-400 text-[28px]">campaign</span>
            <h1 className="font-black text-[24px] text-emerald-400 tracking-tight">Official Announcements</h1>
          </div>
          <p className="text-[14px] text-zinc-400">Important updates, news, and critical alerts from the EUS team.</p>
        </div>
        <div className="flex bg-zinc-900 p-1 rounded-xl border border-zinc-800">
          <button
            onClick={() => setFilter('all')}
            className={`px-4 py-1.5 rounded-lg text-[13px] font-bold transition-colors ${filter === 'all' ? 'bg-zinc-800 text-emerald-400' : 'text-zinc-500 hover:text-zinc-300'}`}
          >
            All Updates
          </button>
          <button
            onClick={() => setFilter('important')}
            className={`px-4 py-1.5 rounded-lg text-[13px] font-bold transition-colors ${filter === 'important' ? 'bg-zinc-800 text-emerald-400' : 'text-zinc-500 hover:text-zinc-300'}`}
          >
            Important
          </button>
        </div>
      </div>

      <div className="space-y-6">
        {filteredAnnouncements.length === 0 ? (
          <div className="bg-zinc-950 rounded-2xl p-10 text-center text-zinc-400 border border-zinc-800/80 shadow-inner">
            <span className="material-symbols-outlined text-[48px] text-zinc-700 mb-2">inbox</span>
            <p className="font-bold text-[16px]">No announcements found.</p>
            <p className="text-[13px] mt-1">You're all caught up with official communications!</p>
          </div>
        ) : (
          filteredAnnouncements.map((announcement) => (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              key={announcement.id}
              className={`relative bg-zinc-950 rounded-2xl border ${announcement.isPinned ? 'border-emerald-500/40 shadow-lg shadow-emerald-900/20' : 'border-zinc-800'} overflow-hidden transition-all`}
            >
              {/* Pinned Badge */}
              {announcement.isPinned && (
                <div className="absolute top-0 right-0 bg-emerald-500 text-zinc-950 text-[10px] font-black uppercase px-3 py-1 rounded-bl-xl flex items-center gap-1 z-10">
                  <span className="material-symbols-outlined text-[14px]">push_pin</span>
                  Pinned
                </div>
              )}

              {/* Banner Image */}
              {announcement.bannerUrl && (
                <div className="w-full h-32 md:h-48 overflow-hidden relative border-b border-zinc-800">
                  <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 to-transparent z-0" />
                  <img src={announcement.bannerUrl} alt="Announcement Banner" className="w-full h-full object-cover" />
                </div>
              )}

              <div className="p-5 md:p-6 space-y-4 relative z-10">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:justify-between md:items-start gap-3">
                  <div className="flex gap-3 items-center">
                    <img
                      src={announcement.senderAvatar || 'https://ui-avatars.com/api/?name=EUS+Admin&background=10b981&color=fff'}
                      alt="Sender"
                      className="w-10 h-10 rounded-xl object-cover border border-zinc-800"
                    />
                    <div>
                      <h3 className="font-bold text-[14px] text-zinc-100 flex items-center gap-1.5">
                        {announcement.senderName || 'EUS System Admin'}
                        <span className="material-symbols-outlined text-emerald-400 text-[14px]" title="Verified Official">verified</span>
                      </h3>
                      <div className="text-[11px] text-zinc-500 flex items-center gap-2">
                        <span>{new Date(announcement.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</span>
                        {announcement.category && (
                          <>
                            <span className="w-1 h-1 rounded-full bg-zinc-700" />
                            <span className="uppercase font-bold tracking-wider">{announcement.category}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  {/* Priority Badge */}
                  {announcement.priority && announcement.priority !== 'Normal' && (
                    <div className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider flex items-center gap-1 border shadow-sm ${getPriorityColor(announcement.priority)}`}>
                      <span className="material-symbols-outlined text-[14px]">{getPriorityIcon(announcement.priority)}</span>
                      {announcement.priority}
                    </div>
                  )}
                </div>

                {/* Title & Content */}
                <div className="space-y-3">
                  <h2 className="text-[20px] md:text-[22px] font-black text-white leading-tight">{announcement.title.replace('📢 ', '')}</h2>
                  <div className="prose prose-invert prose-emerald max-w-none text-[14px] leading-relaxed prose-p:text-zinc-300 prose-a:text-emerald-400 prose-strong:text-zinc-100">
                    <ReactMarkdown>{announcement.message}</ReactMarkdown>
                  </div>
                </div>

                {/* Action Button */}
                {(announcement.actionUrl || announcement.actionButtonLabel) && (
                  <div className="pt-3">
                    <button
                      onClick={() => announcement.actionUrl ? onNavigate(announcement.actionUrl) : null}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-[13px] transition-all shadow-md active:scale-95"
                    >
                      {announcement.actionButtonLabel || 'View Details'}
                      <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
};
