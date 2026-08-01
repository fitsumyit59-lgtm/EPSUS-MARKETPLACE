import React, { useState } from 'react';
import { Search, Plus, Users, Hash, Shield, Pin, Star, BellOff, Archive, CheckCheck, Check, MessageSquare, Wrench, Sparkles, Filter, MoreVertical, Radio } from 'lucide-react';
import { User, ChatThread } from '../../types';
import { formatDistanceToNow } from 'date-fns';

interface ChatSidebarProps {
  currentUser: User;
  threads: ChatThread[];
  activeThread: ChatThread | null;
  onSelectThread: (thread: ChatThread) => void;
  onOpenNewChatModal: (tab?: 'direct' | 'group') => void;
  allUsers: User[];
  loading: boolean;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  getUserRoleBadge: (userId: string) => { label: string; isOwner: boolean } | null;
}

export const ChatSidebar: React.FC<ChatSidebarProps> = ({
  currentUser,
  threads,
  activeThread,
  onSelectThread,
  onOpenNewChatModal,
  loading,
  searchQuery,
  setSearchQuery,
  getUserRoleBadge,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'direct' | 'groups' | 'pinned' | 'services'>('all');
  const [contextMenuThread, setContextMenuThread] = useState<string | null>(null);

  // Local state for pinned, muted, starred, archived threads
  const [pinnedIds, setPinnedIds] = useState<string[]>(['u-official-thread']);
  const [starredIds, setStarredIds] = useState<string[]>([]);
  const [mutedIds, setMutedIds] = useState<string[]>([]);
  const [archivedIds, setArchivedIds] = useState<string[]>([]);

  const togglePin = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setPinnedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
    setContextMenuThread(null);
  };

  const toggleStar = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setStarredIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
    setContextMenuThread(null);
  };

  const toggleMute = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setMutedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
    setContextMenuThread(null);
  };

  const toggleArchive = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setArchivedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
    setContextMenuThread(null);
  };

  const filteredThreads = threads.filter(t => {
    if (!t) return false;
    const isArchived = archivedIds.includes(t.id);
    if (categoryFilter !== 'all' && categoryFilter !== 'pinned' && isArchived) return false;

    const name = t.type === 'group' || t.type === 'channel' ? t.name : t.otherUser?.name;
    const lastMsg = t.lastMessage || '';
    const matchSearch = (name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                        lastMsg.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchSearch) return false;

    if (categoryFilter === 'direct') return t.type === 'direct' || !t.type;
    if (categoryFilter === 'groups') return t.type === 'group' || t.type === 'channel';
    if (categoryFilter === 'pinned') return pinnedIds.includes(t.id) || t.isPinned;
    if (categoryFilter === 'services') return Boolean(t.requestId || t.productId);
    
    return true;
  });

  const pinnedThreadsList = filteredThreads.filter(t => pinnedIds.includes(t.id) || t.isPinned);
  const unpinnedThreadsList = filteredThreads.filter(t => !pinnedIds.includes(t.id) && !t.isPinned);

  return (
    <div className={`w-full md:w-[350px] lg:w-[390px] xl:w-[410px] flex-shrink-0 flex flex-col border-r border-zinc-800/80 bg-zinc-950/95 backdrop-blur-xl transition-all ${activeThread ? 'hidden md:flex' : 'flex'}`}>
      
      {/* Sidebar Header */}
      <div className="p-4 border-b border-zinc-800/80 space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-zinc-950 font-black shadow-md shadow-emerald-500/20">
              <MessageSquare className="w-4 h-4 fill-current" />
            </div>
            <div>
              <h2 className="text-base font-black text-white tracking-tight flex items-center gap-1.5">
                Nexus Messenger
              </h2>
              <p className="text-[10px] font-medium text-zinc-400">Campus Communication Hub</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onOpenNewChatModal('direct')}
              className="p-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 rounded-xl border border-emerald-500/30 transition-all shadow-sm"
              title="New Direct Chat"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              onClick={() => onOpenNewChatModal('group')}
              className="p-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-xl border border-zinc-800 transition-all"
              title="Create Group / Channel"
            >
              <Users className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
          <input
            type="text"
            placeholder="Search messages, students, groups..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-zinc-900/90 border border-zinc-800 rounded-2xl pl-10 pr-4 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500/60 focus:ring-1 focus:ring-emerald-500/30 transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-zinc-500 hover:text-white"
            >
              ✕
            </button>
          )}
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
          {[
            { id: 'all', label: 'All', count: threads.length },
            { id: 'direct', label: 'Direct', count: threads.filter(t => t?.type === 'direct').length },
            { id: 'groups', label: 'Groups', count: threads.filter(t => t?.type === 'group' || t?.type === 'channel').length },
            { id: 'pinned', label: 'Pinned', count: pinnedThreadsList.length },
            { id: 'services', label: 'Escrow', count: threads.filter(t => t?.requestId).length },
          ].map((cat) => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setCategoryFilter(cat.id as any)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all whitespace-nowrap flex items-center gap-1 ${
                  active
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-sm'
                    : 'bg-zinc-900/60 text-zinc-400 border border-zinc-800/80 hover:text-zinc-200'
                }`}
              >
                <span>{cat.label}</span>
                {cat.count > 0 && (
                  <span className={`px-1.5 py-0.2 text-[9px] rounded-full font-mono ${active ? 'bg-emerald-500/30 text-emerald-300' : 'bg-zinc-800 text-zinc-400'}`}>
                    {cat.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Threads Scroll Area */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5 scrollbar-thin scrollbar-thumb-zinc-800 scrollbar-track-transparent">
        {loading ? (
          <div className="p-8 text-center text-zinc-500 text-xs flex items-center justify-center gap-2">
            <span className="material-symbols-outlined animate-spin text-emerald-400 text-base">sync</span>
            <span>Loading messages...</span>
          </div>
        ) : filteredThreads.length === 0 ? (
          <div className="p-8 flex flex-col items-center justify-center text-center text-zinc-500 space-y-3">
            <div className="w-14 h-14 bg-zinc-900 rounded-2xl flex items-center justify-center border border-zinc-800">
              <Search className="w-6 h-6 text-zinc-600" />
            </div>
            <div>
              <p className="text-xs font-semibold text-zinc-300">No conversations found</p>
              <p className="text-[10px] text-zinc-500 mt-0.5">Start a new chat or adjust your filters.</p>
            </div>
            <button
              onClick={() => onOpenNewChatModal('direct')}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-lg transition-colors flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Start Conversation
            </button>
          </div>
        ) : (
          <>
            {/* Pinned Section Header */}
            {pinnedThreadsList.length > 0 && categoryFilter === 'all' && (
              <div className="px-2 pt-1 pb-1 flex items-center justify-between text-[10px] uppercase font-bold tracking-widest text-zinc-500">
                <span className="flex items-center gap-1 text-emerald-400">
                  <Pin className="w-3 h-3" /> Pinned Chats ({pinnedThreadsList.length})
                </span>
              </div>
            )}

            {/* Render Threads List */}
            {filteredThreads.map((thread) => {
              const isGroup = thread.type === 'group' || thread.type === 'channel';
              const isOfficial = thread.name?.includes('Official') || thread.name?.includes('Alerts') || thread.otherUser?.id === 'u-official';
              const name = isOfficial ? 'EUS Nexus Official' : (isGroup ? thread.name : (thread.otherUser?.name || 'Unknown User'));
              const avatar = isGroup
                ? thread.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(name!)}`
                : (thread.otherUser?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}`);
              const badge = !isGroup && thread.otherUser?.id ? getUserRoleBadge(thread.otherUser.id) : null;
              const isSelected = activeThread?.id === thread.id;
              const isPinned = pinnedIds.includes(thread.id) || thread.isPinned;
              const isStarred = starredIds.includes(thread.id);
              const isMuted = mutedIds.includes(thread.id);

              return (
                <div key={thread.id} className="relative group">
                  <button
                    onClick={() => onSelectThread(thread)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setContextMenuThread(contextMenuThread === thread.id ? null : thread.id);
                    }}
                    className={`w-full p-3 flex items-center gap-3 transition-all rounded-2xl text-left relative ${
                      isSelected
                        ? 'bg-zinc-900 border border-emerald-500/30 shadow-md shadow-emerald-950/20'
                        : 'hover:bg-zinc-900/60 border border-transparent'
                    }`}
                  >
                    {/* Avatar Container */}
                    <div className={`relative flex-shrink-0 w-11 h-11 ${isGroup ? 'rounded-2xl' : 'rounded-full'} overflow-hidden bg-zinc-900 border border-zinc-800 flex items-center justify-center shadow-inner`}>
                      <img
                        src={avatar}
                        className="w-full h-full object-cover"
                        alt=""
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.opacity = '0';
                        }}
                      />
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        {isOfficial ? (
                          <Shield className="w-5 h-5 text-emerald-400 opacity-80" />
                        ) : isGroup ? (
                          <Hash className="w-5 h-5 text-zinc-500 opacity-40" />
                        ) : null}
                      </div>

                      {/* Online Pulse */}
                      {!isGroup && thread.otherUser?.isOnline && (
                        <div className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-zinc-950 rounded-full z-10 shadow-sm">
                          <span className="w-full h-full bg-emerald-400 rounded-full animate-ping absolute inset-0 opacity-75"></span>
                        </div>
                      )}
                    </div>

                    {/* Content Details */}
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-center mb-1">
                        <h4 className="font-bold text-xs text-white truncate flex items-center gap-1.5 min-w-0">
                          {isGroup && <Hash className="w-3 h-3 text-emerald-400 shrink-0" />}
                          <span className="truncate">{name}</span>

                          {/* Role / Verified Badge */}
                          {badge && (
                            <span className={`inline-flex items-center px-1.5 py-0.2 rounded text-[8px] font-extrabold tracking-wider shrink-0 ${
                              badge.isOwner
                                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                                : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                            }`}>
                              <span className="material-symbols-outlined text-[9px] mr-0.5 font-bold">verified</span>
                              {badge.label}
                            </span>
                          )}

                          {thread.requestId && (
                            <span className="px-1.5 py-0.2 bg-amber-500/10 text-amber-400 border border-amber-500/30 rounded text-[8px] font-bold shrink-0">
                              Escrow
                            </span>
                          )}
                        </h4>

                        <span className="text-[10px] text-zinc-500 font-mono shrink-0 ml-1">
                          {formatDistanceToNow(new Date(thread.updatedAt || Date.now()), { addSuffix: false })
                            .replace('about ', '')
                            .replace('minutes', 'm')
                            .replace('minute', 'm')
                            .replace('hours', 'h')
                            .replace('hour', 'h')
                            .replace('days', 'd')}
                        </span>
                      </div>

                      {/* Last Message Preview */}
                      <div className="flex justify-between items-center gap-2">
                        <p className={`text-[11px] truncate flex items-center gap-1 ${
                          thread.unreadCount && thread.unreadCount > 0 ? 'text-zinc-100 font-bold' : 'text-zinc-400'
                        }`}>
                          {isMuted && <BellOff className="w-3 h-3 text-zinc-500 shrink-0" />}
                          <span className="truncate">{thread.lastMessage || 'Start messaging...'}</span>
                        </p>

                        <div className="flex items-center gap-1 shrink-0">
                          {isPinned && <Pin className="w-3 h-3 text-emerald-400 fill-emerald-400/20" />}
                          {isStarred && <Star className="w-3 h-3 text-amber-400 fill-amber-400" />}
                          {thread.unreadCount && thread.unreadCount > 0 ? (
                            <span className="min-w-[18px] h-4 rounded-full bg-emerald-500 text-zinc-950 text-[10px] font-black flex items-center justify-center px-1 shadow-sm shadow-emerald-500/40">
                              {thread.unreadCount}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    {/* Quick Menu Button */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setContextMenuThread(contextMenuThread === thread.id ? null : thread.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 text-zinc-500 hover:text-white rounded-lg hover:bg-zinc-800 transition-opacity"
                    >
                      <MoreVertical className="w-3.5 h-3.5" />
                    </button>
                  </button>

                  {/* Context Menu Dropdown */}
                  {contextMenuThread === thread.id && (
                    <div className="absolute right-3 top-10 bg-zinc-950 border border-zinc-800 rounded-xl p-1.5 shadow-2xl z-30 min-w-[140px] text-xs space-y-1">
                      <button
                        onClick={(e) => togglePin(thread.id, e)}
                        className="w-full text-left px-3 py-1.5 hover:bg-zinc-900 rounded-lg text-zinc-300 flex items-center gap-2"
                      >
                        <Pin className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{isPinned ? 'Unpin Chat' : 'Pin Chat'}</span>
                      </button>
                      <button
                        onClick={(e) => toggleStar(thread.id, e)}
                        className="w-full text-left px-3 py-1.5 hover:bg-zinc-900 rounded-lg text-zinc-300 flex items-center gap-2"
                      >
                        <Star className="w-3.5 h-3.5 text-amber-400" />
                        <span>{isStarred ? 'Unstar' : 'Star Chat'}</span>
                      </button>
                      <button
                        onClick={(e) => toggleMute(thread.id, e)}
                        className="w-full text-left px-3 py-1.5 hover:bg-zinc-900 rounded-lg text-zinc-300 flex items-center gap-2"
                      >
                        <BellOff className="w-3.5 h-3.5 text-zinc-400" />
                        <span>{isMuted ? 'Unmute' : 'Mute Notifications'}</span>
                      </button>
                      <button
                        onClick={(e) => toggleArchive(thread.id, e)}
                        className="w-full text-left px-3 py-1.5 hover:bg-zinc-900 rounded-lg text-rose-400 flex items-center gap-2"
                      >
                        <Archive className="w-3.5 h-3.5" />
                        <span>Archive</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
};
