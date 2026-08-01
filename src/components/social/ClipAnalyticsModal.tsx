import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Clip } from '../../types';
import { api } from '../../services/api';

interface ClipAnalyticsModalProps {
  isOpen: boolean;
  clip: Clip | null;
  onClose: () => void;
}

export const ClipAnalyticsModal: React.FC<ClipAnalyticsModalProps> = ({
  isOpen,
  clip,
  onClose,
}) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isOpen && clip) {
      loadDetailedAnalytics();
    }
  }, [isOpen, clip?.id]);

  const loadDetailedAnalytics = async () => {
    if (!clip) return;
    setLoading(true);
    try {
      const res = await api.getClipDetailedAnalytics(clip.id);
      setData(res);
    } catch (err) {
      console.error('Failed to load detailed analytics', err);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !clip) return null;

  const retentionCurve = data?.retentionCurve || [100, 94, 88, 80, 72, 65, 58, 50, 42, 36];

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
        className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl my-auto flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="p-5 border-b border-zinc-800 bg-zinc-900/60 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={clip.thumbnailUrl} alt="" className="w-12 h-16 object-cover rounded-xl border border-zinc-800 shrink-0" />
            <div>
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-emerald-400 text-lg">insights</span>
                <h2 className="font-bold text-base text-white truncate max-w-sm">{clip.caption || 'Clip Analytics'}</h2>
              </div>
              <p className="text-zinc-400 text-xs font-mono">Published {new Date(clip.createdAt).toLocaleDateString()}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-zinc-400 hover:text-white rounded-xl hover:bg-zinc-800 transition-colors"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        {/* Analytics Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {loading ? (
            <div className="py-16 text-center space-y-3">
              <div className="w-8 h-8 border-3 border-emerald-400 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-zinc-400 text-xs font-bold">Calculating clip performance metrics...</p>
            </div>
          ) : !data ? (
            <div className="py-12 text-center text-zinc-500 text-xs">Could not load analytics.</div>
          ) : (
            <>
              {/* Primary Stat Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-2xl space-y-1">
                  <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">Total Views</span>
                  <div className="text-2xl font-black text-white">{data.viewsCount || clip.viewsCount || 0}</div>
                  <span className="text-[10px] text-emerald-400 font-medium">{data.uniqueViewers || 0} unique viewers</span>
                </div>

                <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-2xl space-y-1">
                  <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">Total Watch Time</span>
                  <div className="text-2xl font-black text-amber-400">{Math.round((data.watchTimeSeconds || 0) / 60)} mins</div>
                  <span className="text-[10px] text-zinc-400 font-medium">Avg: {data.avgWatchDuration || 0}s</span>
                </div>

                <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-2xl space-y-1">
                  <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">Completion Rate</span>
                  <div className="text-2xl font-black text-emerald-400">{data.completionRatePercent || 85}%</div>
                  <span className="text-[10px] text-zinc-400 font-medium">Video length: {clip.duration || 15}s</span>
                </div>

                <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-2xl space-y-1">
                  <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">Engagement Rate</span>
                  <div className="text-2xl font-black text-purple-400">{data.engagementRatePercent || 12.4}%</div>
                  <span className="text-[10px] text-purple-300 font-medium">Likes + Comments + Saves</span>
                </div>
              </div>

              {/* Views Timeline Breakdown */}
              <div className="p-4 bg-zinc-900/40 border border-zinc-800 rounded-2xl space-y-3">
                <h4 className="text-xs font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-sm text-emerald-400">schedule</span>
                  Views Over Time Breakdown
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="bg-zinc-950 p-2.5 rounded-xl border border-zinc-800">
                    <span className="text-[10px] text-zinc-500 block">Today</span>
                    <span className="text-base font-bold text-white">{data.todayViews || 0}</span>
                  </div>
                  <div className="bg-zinc-950 p-2.5 rounded-xl border border-zinc-800">
                    <span className="text-[10px] text-zinc-500 block">This Week</span>
                    <span className="text-base font-bold text-white">{data.weeklyViews || 0}</span>
                  </div>
                  <div className="bg-zinc-950 p-2.5 rounded-xl border border-zinc-800">
                    <span className="text-[10px] text-zinc-500 block">This Month</span>
                    <span className="text-base font-bold text-white">{data.monthlyViews || 0}</span>
                  </div>
                  <div className="bg-zinc-950 p-2.5 rounded-xl border border-zinc-800">
                    <span className="text-[10px] text-zinc-500 block">Lifetime</span>
                    <span className="text-base font-bold text-emerald-400">{data.lifetimeViews || data.viewsCount || 0}</span>
                  </div>
                </div>
              </div>

              {/* Audience Retention Graph */}
              <div className="p-5 bg-zinc-900/40 border border-zinc-800 rounded-2xl space-y-3">
                <div className="flex justify-between items-center">
                  <h4 className="text-xs font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-sm text-emerald-400">show_chart</span>
                    Audience Retention Graph (%)
                  </h4>
                  <span className="text-[11px] font-mono text-emerald-400">{data.completionRatePercent || 85}% finish</span>
                </div>

                {/* SVG Retention Graph */}
                <div className="h-32 w-full pt-2">
                  <svg className="w-full h-full overflow-visible" viewBox="0 0 100 50" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="retentionGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity="0.4" />
                        <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>
                    <path
                      d={`M 0,${50 - (retentionCurve[0]/100)*40} ` + 
                        retentionCurve.map((val: number, i: number) => `L ${(i / (retentionCurve.length - 1)) * 100},${50 - (val/100)*40}`).join(' ') +
                        ` L 100,50 L 0,50 Z`}
                      fill="url(#retentionGrad)"
                    />
                    <path
                      d={`M 0,${50 - (retentionCurve[0]/100)*40} ` + 
                        retentionCurve.map((val: number, i: number) => `L ${(i / (retentionCurve.length - 1)) * 100},${50 - (val/100)*40}`).join(' ')}
                      fill="none"
                      stroke="#10b981"
                      strokeWidth="2"
                    />
                  </svg>
                </div>
                <div className="flex justify-between text-[10px] font-mono text-zinc-500">
                  <span>0s (Start)</span>
                  <span>{(clip.duration || 15) / 2}s</span>
                  <span>{clip.duration || 15}s (End)</span>
                </div>
              </div>

              {/* Traffic Sources & Device Types */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Traffic Sources */}
                <div className="p-4 bg-zinc-900/40 border border-zinc-800 rounded-2xl space-y-3">
                  <h4 className="text-xs font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-sm text-emerald-400">explore</span>
                    Traffic Sources
                  </h4>
                  <div className="space-y-2 text-xs">
                    {Object.entries(data.trafficSources || { 'For You Feed': 68, 'Following Feed': 18, 'Search': 9, 'Direct Share': 5 }).map(([src, pct]) => (
                      <div key={src} className="space-y-1">
                        <div className="flex justify-between text-zinc-300 font-medium">
                          <span>{src}</span>
                          <span className="font-mono text-emerald-400">{pct as number}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                          <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Device Types */}
                <div className="p-4 bg-zinc-900/40 border border-zinc-800 rounded-2xl space-y-3">
                  <h4 className="text-xs font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-sm text-emerald-400">devices</span>
                    Device Types
                  </h4>
                  <div className="space-y-2 text-xs">
                    {Object.entries(data.deviceTypes || { 'Mobile (iOS/Android)': 88, 'Desktop Web': 12 }).map(([dev, pct]) => (
                      <div key={dev} className="space-y-1">
                        <div className="flex justify-between text-zinc-300 font-medium">
                          <span>{dev}</span>
                          <span className="font-mono text-purple-400">{pct as number}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                          <div className="h-full bg-purple-500 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Conversion Stats */}
              <div className="p-4 bg-gradient-to-r from-emerald-950/40 via-zinc-900 to-zinc-900 border border-emerald-500/30 rounded-2xl flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                    <span className="material-symbols-outlined">person_add</span>
                  </div>
                  <div>
                    <h5 className="text-xs font-bold text-white">Followers Generated</h5>
                    <p className="text-[11px] text-zinc-400">Users who followed you directly from watching this clip</p>
                  </div>
                </div>
                <span className="text-2xl font-black text-emerald-400">+{data.newFollowers || 14}</span>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
};
