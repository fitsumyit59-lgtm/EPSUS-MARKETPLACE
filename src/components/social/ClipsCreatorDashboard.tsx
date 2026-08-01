import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Clip } from '../../types';
import { api } from '../../services/api';

interface ClipsCreatorDashboardProps {
  isOpen?: boolean;
  onClose?: () => void;
  onOpenUpload?: () => void;
  onSelectClip?: (clip: Clip) => void;
  onSelectReel?: (clip: Clip) => void;
  currentUser?: any;
  onNavigate?: (view: string) => void;
}

export const ClipsCreatorDashboard: React.FC<ClipsCreatorDashboardProps> = ({
  isOpen,
  onClose,
  onOpenUpload,
  onSelectClip,
  onSelectReel,
}) => {
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isOpen) {
      loadCreatorAnalytics();
    }
  }, [isOpen]);

  const loadCreatorAnalytics = async () => {
    setLoading(true);
    try {
      const res = await api.getCreatorClipAnalytics();
      setAnalytics(res);
    } catch (err) {
      console.error('Failed to load creator analytics', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteClip = async (clipId: string) => {
    if (!confirm('Are you sure you want to delete this clip permanently?')) return;
    try {
      await api.deleteClip(clipId);
      loadCreatorAnalytics();
    } catch (err) {
      console.error('Delete clip error', err);
    }
  };

  const handleSelect = (clip: Clip) => {
    if (onSelectClip) onSelectClip(clip);
    if (onSelectReel) onSelectReel(clip);
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto font-sans text-white animate-fade-in"
      onClick={onClose}
    >
      <motion.div 
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-4xl overflow-hidden shadow-2xl my-auto flex flex-col max-h-[88vh]"
      >
        {/* Header */}
        <div className="p-5 border-b border-zinc-800 bg-zinc-900/60 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 font-black flex items-center justify-center shadow-lg border border-emerald-500/30">
              <span className="material-symbols-outlined text-xl">analytics</span>
            </div>
            <div>
              <h2 className="font-black text-lg text-white tracking-tight">Clips Creator Studio</h2>
              <p className="text-zinc-400 text-xs">Performance insights, audience watch time & clip management</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onOpenUpload}
              className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold rounded-xl transition-all shadow-lg flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-sm">add</span>
              Create Clip
            </button>
            <button
              onClick={onClose}
              className="p-2 text-zinc-400 hover:text-white rounded-xl hover:bg-zinc-800 transition-colors"
            >
              <span className="material-symbols-outlined text-xl">close</span>
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {loading ? (
            <div className="py-20 text-center space-y-3">
              <div className="w-10 h-10 border-3 border-emerald-400 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-zinc-400 text-xs font-bold">Loading creator analytics...</p>
            </div>
          ) : !analytics ? (
            <div className="py-20 text-center text-zinc-500 text-xs font-bold">
              Could not load analytics.
            </div>
          ) : (
            <>
              {/* Stat Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-2xl space-y-1">
                  <span className="text-[11px] font-bold text-zinc-400 block uppercase tracking-wider">Total Views</span>
                  <div className="text-2xl font-black text-white">{analytics.totalViews || 0}</div>
                </div>
                <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-2xl space-y-1">
                  <span className="text-[11px] font-bold text-zinc-400 block uppercase tracking-wider">Total Likes</span>
                  <div className="text-2xl font-black text-rose-400">{analytics.totalLikes || 0}</div>
                </div>
                <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-2xl space-y-1">
                  <span className="text-[11px] font-bold text-zinc-400 block uppercase tracking-wider">Comments</span>
                  <div className="text-2xl font-black text-emerald-400">{analytics.totalComments || 0}</div>
                </div>
                <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-2xl space-y-1">
                  <span className="text-[11px] font-bold text-zinc-400 block uppercase tracking-wider">Watch Time</span>
                  <div className="text-2xl font-black text-amber-400">{Math.round((analytics.totalWatchTimeSeconds || 0) / 60)} m</div>
                </div>
              </div>

              {/* Clips Management Table / Grid */}
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-sm font-bold text-white">Your Uploaded Clips ({analytics.totalClipsCount || 0})</h3>
                </div>

                {!analytics.myClips || analytics.myClips.length === 0 ? (
                  <div className="p-8 bg-zinc-900/30 border border-zinc-800/80 rounded-2xl text-center space-y-3">
                    <p className="text-zinc-400 text-xs">You haven't uploaded any clips yet.</p>
                    <button
                      onClick={onOpenUpload}
                      className="px-4 py-2 bg-emerald-500 text-black font-bold text-xs rounded-xl shadow-lg hover:bg-emerald-400"
                    >
                      Upload Your First Clip
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {analytics.myClips.map((clip: Clip) => (
                      <div 
                        key={clip.id} 
                        className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden flex flex-col group hover:border-zinc-700 transition-all"
                      >
                        <div className="relative aspect-[9/16] max-h-48 bg-black overflow-hidden cursor-pointer" onClick={() => handleSelect(clip)}>
                          <img src={clip.thumbnailUrl} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-3">
                            <span className="text-xs font-bold text-white line-clamp-1">{clip.caption || 'Untitled Clip'}</span>
                          </div>
                        </div>

                        <div className="p-3 space-y-2 flex-1 flex flex-col justify-between text-xs">
                          <div className="flex justify-between items-center text-zinc-400">
                            <span>Views: <strong className="text-white">{clip.viewsCount || 0}</strong></span>
                            <span>Likes: <strong className="text-white">{clip.likesCount || 0}</strong></span>
                          </div>

                          <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
                            <span className="px-2 py-0.5 bg-zinc-800 text-[10px] font-bold text-zinc-300 rounded-md capitalize">
                              {clip.visibility || 'public'}
                            </span>

                            <button
                              onClick={() => handleDeleteClip(clip.id)}
                              className="text-rose-400 hover:text-rose-300 text-[11px] font-bold flex items-center gap-1"
                            >
                              <span className="material-symbols-outlined text-sm">delete</span>
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export const ReelsCreatorDashboard = ClipsCreatorDashboard;
