import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Clip } from '../../types';
import { api } from '../../services/api';

interface ClipHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectClip: (clip: Clip) => void;
}

export const ClipHistoryModal: React.FC<ClipHistoryModalProps> = ({
  isOpen,
  onClose,
  onSelectClip,
}) => {
  const [activeTab, setActiveTab] = useState<'liked' | 'saved' | 'shared' | 'viewed' | 'comments'>('viewed');
  const [historyData, setHistoryData] = useState<{
    likedClips: Clip[];
    savedClips: Clip[];
    sharedClips: Clip[];
    recentlyViewedClips: Clip[];
    commentsHistory: { clip: Clip; commentText: string; createdAt: string }[];
  }>({
    likedClips: [],
    savedClips: [],
    sharedClips: [],
    recentlyViewedClips: [],
    commentsHistory: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isOpen) {
      loadHistory();
    }
  }, [isOpen]);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const res = await api.getUserClipHistory();
      if (res) {
        setHistoryData(res);
      }
    } catch (err) {
      console.error('Failed to load clip history', err);
    } finally {
      setLoading(false);
    }
  };

  const handleClearItem = async (type: string, clipId: string) => {
    try {
      await api.clearClipHistoryItem(type, clipId);
      loadHistory();
    } catch (err) {
      console.error('Failed to clear history item', err);
    }
  };

  if (!isOpen) return null;

  const currentClips = 
    activeTab === 'liked' ? historyData.likedClips :
    activeTab === 'saved' ? historyData.savedClips :
    activeTab === 'shared' ? historyData.sharedClips :
    activeTab === 'viewed' ? historyData.recentlyViewedClips : [];

  return (
    <div 
      className="fixed inset-0 z-[160] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto font-sans text-white animate-fade-in"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl my-auto flex flex-col max-h-[88vh]"
      >
        {/* Header */}
        <div className="p-5 border-b border-zinc-800 bg-zinc-900/60 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-emerald-400 text-2xl">history</span>
            <div>
              <h2 className="font-bold text-base text-white">Clips Interaction History</h2>
              <p className="text-zinc-400 text-xs">Review your recently viewed, liked, saved, and shared clips</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-zinc-400 hover:text-white rounded-xl hover:bg-zinc-800 transition-colors"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center border-b border-zinc-800 bg-zinc-900/30 px-3 pt-2 gap-1 overflow-x-auto scrollbar-none">
          {[
            { id: 'viewed', label: 'Watch History', icon: 'visibility' },
            { id: 'liked', label: 'Liked Clips', icon: 'favorite' },
            { id: 'saved', label: 'Saved Clips', icon: 'bookmark' },
            { id: 'shared', label: 'Shared', icon: 'share' },
            { id: 'comments', label: 'Comments', icon: 'chat' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-t-xl transition-all whitespace-nowrap border-b-2 ${
                activeTab === tab.id
                  ? 'border-emerald-500 text-emerald-400 bg-zinc-900'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <span className="material-symbols-outlined text-sm">{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Content Grid */}
        <div className="p-6 overflow-y-auto flex-1">
          {loading ? (
            <div className="py-16 text-center space-y-2">
              <div className="w-8 h-8 border-3 border-emerald-400 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-zinc-400 text-xs font-bold">Loading your history...</p>
            </div>
          ) : activeTab === 'comments' ? (
            historyData.commentsHistory.length === 0 ? (
              <div className="py-16 text-center text-zinc-500 text-xs">No comment history found.</div>
            ) : (
              <div className="space-y-3">
                {historyData.commentsHistory.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-start justify-between bg-zinc-900 border border-zinc-800 p-3 rounded-2xl gap-3 hover:border-zinc-700 transition-all cursor-pointer"
                    onClick={() => {
                      onSelectClip(item.clip);
                      onClose();
                    }}
                  >
                    <img src={item.clip.thumbnailUrl} alt="" className="w-12 h-16 object-cover rounded-xl border border-zinc-800 shrink-0" />
                    <div className="flex-1 space-y-1">
                      <div className="flex justify-between items-center text-[10px] text-zinc-400">
                        <span className="font-bold text-zinc-300">Commented on @{item.clip.userName}'s clip</span>
                        <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                      </div>
                      <p className="text-xs text-emerald-300 font-medium line-clamp-2">"{item.commentText}"</p>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : currentClips.length === 0 ? (
            <div className="py-16 text-center text-zinc-500 text-xs">No clips found in this history category.</div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {currentClips.map((clip) => (
                <div
                  key={clip.id}
                  className="group relative bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden hover:border-emerald-500/50 transition-all cursor-pointer flex flex-col"
                  onClick={() => {
                    onSelectClip(clip);
                    onClose();
                  }}
                >
                  <div className="relative aspect-[9/16] bg-black overflow-hidden">
                    <img src={clip.thumbnailUrl} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent p-2 flex flex-col justify-between">
                      <div className="flex justify-end">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleClearItem(activeTab, clip.id);
                          }}
                          className="p-1 bg-black/60 hover:bg-rose-500 text-white rounded-lg backdrop-blur-md transition-colors"
                          title="Remove from history"
                        >
                          <span className="material-symbols-outlined text-xs">close</span>
                        </button>
                      </div>
                      <p className="text-[10px] text-white font-medium line-clamp-2">{clip.caption}</p>
                    </div>
                  </div>
                  <div className="p-2 bg-zinc-950 flex justify-between items-center text-[10px] text-zinc-400">
                    <span>@{clip.userName}</span>
                    <span className="flex items-center gap-0.5 text-emerald-400">
                      <span className="material-symbols-outlined text-[12px]">visibility</span>
                      {clip.viewsCount || 0}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
