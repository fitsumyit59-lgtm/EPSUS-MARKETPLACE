import React, { useState, useEffect } from 'react';
import { Clip } from '../../types';
import { RobustVideoPlayer } from '../../components/social/RobustVideoPlayer';
import { api } from '../../services/api';

export const ClipsAdminManagement: React.FC = () => {
  const [clips, setClips] = useState<Clip[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [selectedClipPreview, setSelectedClipPreview] = useState<Clip | null>(null);

  useEffect(() => {
    loadAdminClips();
  }, []);

  const loadAdminClips = async () => {
    setLoading(true);
    try {
      const res = await api.getAdminClips();
      setClips(res || []);
    } catch (err) {
      console.error('Failed to load admin clips', err);
    } finally {
      setLoading(false);
    }
  };

  const handleModerateAction = async (id: string, action: 'approve' | 'reject' | 'feature' | 'pin' | 'delete') => {
    try {
      await api.moderateClip(id, action);
      loadAdminClips();
    } catch (err) {
      console.error('Moderate error', err);
    }
  };

  const filteredClips = clips.filter(r => {
    if (!r) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const matchCaption = r.caption?.toLowerCase().includes(q);
      const matchUser = r.userName?.toLowerCase().includes(q);
      const matchId = r.id?.toLowerCase().includes(q);
      if (!matchCaption && !matchUser && !matchId) return false;
    }
    if (statusFilter !== 'all') {
      if (statusFilter === 'featured' && !r.featured) return false;
      if (statusFilter === 'pinned' && !r.pinned) return false;
      if (statusFilter === 'active' && r.status !== 'active') return false;
      if (statusFilter === 'rejected' && r.status !== 'rejected') return false;
    }
    if (categoryFilter !== 'all') {
      if (r.category?.toLowerCase() !== categoryFilter.toLowerCase()) return false;
    }
    return true;
  });

  const totalViews = clips.reduce((acc, r) => acc + (r.viewsCount || 0), 0);
  const totalLikes = clips.reduce((acc, r) => acc + (r.likesCount || 0), 0);

  return (
    <div className="space-y-6 text-white font-sans">
      {/* Admin Clips Overview Banner */}
      <div className="bg-gradient-to-r from-zinc-900 via-zinc-900 to-zinc-950 border border-zinc-800 rounded-3xl p-6 shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-rose-500/20 text-rose-400">
              <span className="material-symbols-outlined text-xl">smart_display</span>
            </span>
            <h2 className="text-xl font-black tracking-tight text-white">Clips Platform Moderation & Analytics</h2>
          </div>
          <p className="text-zinc-400 text-xs">Inspect short videos, moderate flagged content, feature top clips & view storage logs</p>
        </div>

        <button 
          onClick={loadAdminClips}
          className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-xs font-bold rounded-xl flex items-center gap-2 transition-colors border border-zinc-700"
        >
          <span className="material-symbols-outlined text-sm">refresh</span>
          <span>Refresh Data</span>
        </button>
      </div>

      {/* Admin Metrics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-2xl">
          <p className="text-zinc-400 text-xs font-bold uppercase tracking-wider mb-1">Total System Clips</p>
          <p className="text-white font-black text-2xl">{clips.length}</p>
          <p className="text-emerald-400 text-[10px] font-bold mt-1">100% active storage</p>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-2xl">
          <p className="text-zinc-400 text-xs font-bold uppercase tracking-wider mb-1">Total Platform Views</p>
          <p className="text-emerald-400 font-black text-2xl">{totalViews.toLocaleString()}</p>
          <p className="text-zinc-500 text-[10px] font-bold mt-1">Stream views</p>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-2xl">
          <p className="text-zinc-400 text-xs font-bold uppercase tracking-wider mb-1">Total Clip Likes</p>
          <p className="text-rose-400 font-black text-2xl">{totalLikes.toLocaleString()}</p>
          <p className="text-zinc-500 text-[10px] font-bold mt-1">Social reactions</p>
        </div>

        <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-2xl">
          <p className="text-zinc-400 text-xs font-bold uppercase tracking-wider mb-1">Featured / Pinned</p>
          <p className="text-amber-400 font-black text-2xl">{clips.filter(r => r.featured || r.pinned).length}</p>
          <p className="text-amber-400 text-[10px] font-bold mt-1">Promoted on feed</p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-zinc-900 border border-zinc-800 p-4 rounded-2xl flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <span className="material-symbols-outlined absolute left-3 top-2.5 text-zinc-500 text-sm">search</span>
          <input 
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search clip ID, caption, or creator..."
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-500"
          />
        </div>

        <select 
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active Only</option>
          <option value="featured">Featured Only</option>
          <option value="pinned">Pinned Only</option>
          <option value="rejected">Rejected / Hidden</option>
        </select>

        <select 
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none"
        >
          <option value="all">All Categories</option>
          <option value="Entertainment">Entertainment</option>
          <option value="Tech">Tech</option>
          <option value="Campus Life">Campus Life</option>
          <option value="Lifestyle">Lifestyle</option>
        </select>
      </div>

      {/* Clips Table */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="p-4 border-b border-zinc-800 bg-zinc-950/40 flex justify-between items-center">
          <h3 className="font-black text-sm text-white">Clips List ({filteredClips.length})</h3>
          <span className="text-zinc-500 text-xs">Real-time moderation</span>
        </div>

        {loading ? (
          <div className="py-12 text-center text-zinc-500 text-xs font-bold">Loading admin clips...</div>
        ) : filteredClips.length === 0 ? (
          <div className="py-12 text-center text-zinc-500 text-xs font-bold">No clips found.</div>
        ) : (
          <div>
            {/* Mobile Stacked Cards Layout */}
            <div className="p-3 space-y-3 md:hidden">
              {filteredClips.map(clip => (
                <div key={clip.id} className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-3 shadow-md">
                  <div className="flex gap-3">
                    <img src={clip.thumbnailUrl} className="w-16 h-24 rounded-xl object-cover bg-black shrink-0 border border-zinc-800" alt={clip.caption || 'Clip'} />
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-white text-sm line-clamp-2">{clip.caption || 'No Caption'}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <img src={clip.userAvatar} className="w-5 h-5 rounded-full object-cover" alt={clip.userName} />
                        <span className="text-xs text-zinc-300 font-medium truncate">{clip.userName}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-2 text-[11px] text-zinc-400 font-mono">
                        <span>{clip.viewsCount || 0} views</span>
                        <span>•</span>
                        <span className="text-rose-400">{clip.likesCount || 0} likes</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-zinc-850">
                    <div className="flex gap-1.5 flex-wrap">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${clip.status === 'rejected' ? 'bg-rose-500/20 text-rose-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                        {clip.status || 'active'}
                      </span>
                      {clip.featured && <span className="text-[10px] bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded-full font-bold">★ Featured</span>}
                    </div>

                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => setSelectedClipPreview(clip)}
                        className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs min-h-[44px]"
                      >
                        Preview
                      </button>
                      <button 
                        onClick={() => handleModerateAction(clip.id, 'feature')}
                        className={`px-3 py-2 rounded-xl font-bold text-xs min-h-[44px] ${clip.featured ? 'bg-amber-500 text-black' : 'bg-zinc-800 text-amber-400'}`}
                      >
                        {clip.featured ? 'Unfeature' : 'Feature'}
                      </button>
                      <button 
                        onClick={() => handleModerateAction(clip.id, clip.status === 'rejected' ? 'approve' : 'reject')}
                        className={`px-3 py-2 rounded-xl font-bold text-xs min-h-[44px] ${clip.status === 'rejected' ? 'bg-emerald-500 text-black' : 'bg-rose-950/80 text-rose-300'}`}
                      >
                        {clip.status === 'rejected' ? 'Approve' : 'Reject'}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table Layout */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-950 text-zinc-400 font-bold uppercase tracking-wider border-b border-zinc-800">
                  <tr>
                    <th className="p-3.5">Clip</th>
                    <th className="p-3.5">Creator</th>
                    <th className="p-3.5">Category</th>
                    <th className="p-3.5">Views / Likes</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Moderation Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {filteredClips.map(clip => (
                    <tr key={clip.id} className="hover:bg-zinc-800/40 transition-colors">
                      <td className="p-3.5">
                        <div className="flex items-center gap-3">
                          <img src={clip.thumbnailUrl} className="w-10 h-14 rounded-lg object-cover bg-black shrink-0" />
                          <div className="max-w-[200px] min-w-0">
                            <p className="font-bold text-white truncate">{clip.caption || 'No Caption'}</p>
                            <p className="text-[10px] text-zinc-500 font-mono mt-0.5">{clip.id}</p>
                          </div>
                        </div>
                      </td>

                      <td className="p-3.5">
                        <div className="flex items-center gap-2">
                          <img src={clip.userAvatar} className="w-6 h-6 rounded-full object-cover" />
                          <span className="font-bold text-zinc-300">{clip.userName}</span>
                        </div>
                      </td>

                      <td className="p-3.5">
                        <span className="px-2 py-0.5 rounded bg-zinc-800 text-emerald-400 font-bold text-[10px]">
                          {clip.category || 'Entertainment'}
                        </span>
                      </td>

                      <td className="p-3.5 font-mono">
                        <div className="flex flex-col">
                          <span className="text-white font-bold">{clip.viewsCount || 0} views</span>
                          <span className="text-rose-400 text-[10px]">{clip.likesCount || 0} likes</span>
                        </div>
                      </td>

                      <td className="p-3.5">
                        <div className="flex flex-col gap-1">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold w-fit ${clip.status === 'rejected' ? 'bg-rose-500/20 text-rose-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                            {clip.status || 'active'}
                          </span>
                          {clip.featured && <span className="text-[9px] text-amber-400 font-bold">★ Featured</span>}
                          {clip.pinned && <span className="text-[9px] text-teal-400 font-bold">📌 Pinned</span>}
                        </div>
                      </td>

                      <td className="p-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button 
                            onClick={() => setSelectedClipPreview(clip)}
                            className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-[11px]"
                            title="Preview Video"
                          >
                            Preview
                          </button>
                          
                          <button 
                            onClick={() => handleModerateAction(clip.id, 'feature')}
                            className={`px-2.5 py-1 rounded-lg font-bold text-[11px] ${clip.featured ? 'bg-amber-500 text-black' : 'bg-zinc-800 text-amber-400 hover:bg-zinc-700'}`}
                          >
                            {clip.featured ? 'Unfeature' : 'Feature'}
                          </button>

                          <button 
                            onClick={() => handleModerateAction(clip.id, clip.status === 'rejected' ? 'approve' : 'reject')}
                            className={`px-2.5 py-1 rounded-lg font-bold text-[11px] ${clip.status === 'rejected' ? 'bg-emerald-500 text-black' : 'bg-rose-950/60 text-rose-400 hover:bg-rose-900'}`}
                          >
                            {clip.status === 'rejected' ? 'Approve' : 'Reject'}
                          </button>

                          <button 
                            onClick={() => {
                              if (confirm('Permanently delete clip?')) {
                                handleModerateAction(clip.id, 'delete');
                              }
                            }}
                            className="p-1 rounded-lg bg-zinc-800 hover:bg-rose-900 text-zinc-400 hover:text-rose-300"
                            title="Delete"
                          >
                            <span className="material-symbols-outlined text-sm">delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Video Preview Modal */}
      {selectedClipPreview && (
        <div 
          className="fixed inset-0 z-[200] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto animate-fade-in"
          onClick={() => setSelectedClipPreview(null)}
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="bg-zinc-950 border border-zinc-800 rounded-3xl p-5 max-w-sm w-full space-y-4 my-auto max-h-[90vh] flex flex-col"
          >
            <div className="flex justify-between items-center shrink-0">
              <h4 className="font-black text-sm text-white">Admin Clip Preview</h4>
              <button onClick={() => setSelectedClipPreview(null)} className="text-zinc-400 hover:text-white p-1 rounded-lg hover:bg-zinc-800 transition-colors">
                <span className="material-symbols-outlined text-xl">close</span>
              </button>
            </div>

            <div className="relative aspect-[9/16] bg-black rounded-2xl overflow-hidden flex items-center justify-center flex-1 min-h-0 border border-zinc-800 shadow-xl">
              <RobustVideoPlayer
                src={selectedClipPreview.videoUrl}
                poster={selectedClipPreview.thumbnailUrl}
                autoPlay={true}
                controls={true}
                aspectRatio={selectedClipPreview.aspectRatio || '9:16'}
                rotation={selectedClipPreview.rotation || 0}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="shrink-0 p-3 bg-zinc-900 rounded-xl border border-zinc-800">
              <p className="text-xs text-zinc-300 font-medium">{selectedClipPreview.caption || 'No Caption Provided'}</p>
              <div className="flex flex-wrap gap-1 mt-2">
                 {selectedClipPreview.hashtags?.map(t => (
                   <span key={t} className="text-[10px] text-emerald-400 font-mono bg-emerald-500/10 px-1.5 py-0.5 rounded">#{t}</span>
                 ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const ReelsAdminManagement = ClipsAdminManagement;
