import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { VerifiedBadge } from '../VerifiedBadge';
import { api } from '../../services/api';

interface InteractionUser {
  id: string;
  name: string;
  avatar: string;
  role?: string;
  verified?: boolean;
  followedByMe?: boolean;
  followersCount?: number;
  timestamp?: string;
}

interface ClipInteractionsModalProps {
  isOpen: boolean;
  clipId: string;
  initialTab?: 'likes' | 'saves' | 'shares' | 'reposts' | 'comments';
  onClose: () => void;
  onNavigateToProfile?: (userId: string) => void;
}

export const ClipInteractionsModal: React.FC<ClipInteractionsModalProps> = ({
  isOpen,
  clipId,
  initialTab = 'likes',
  onClose,
  onNavigateToProfile,
}) => {
  const [activeTab, setActiveTab] = useState<'likes' | 'saves' | 'shares' | 'reposts' | 'comments'>(initialTab);
  const [users, setUsers] = useState<InteractionUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (isOpen && clipId) {
      loadInteractions();
    }
  }, [isOpen, clipId, activeTab]);

  const loadInteractions = async () => {
    setLoading(true);
    try {
      const res = await api.getClipInteractions(clipId, activeTab, searchQuery);
      setUsers(res || []);
    } catch (err) {
      console.error('Failed to load clip interactions', err);
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  const handleFollowToggle = async (userId: string) => {
    setUsers(prev => prev.map(u => u && u.id === userId ? { ...u, followedByMe: !u.followedByMe } : u));
    try {
      await api.toggleFollow(userId);
    } catch {
      // rollback
      setUsers(prev => prev.map(u => u && u.id === userId ? { ...u, followedByMe: !u.followedByMe } : u));
    }
  };

  const filteredUsers = users.filter(u => 
    u.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-[160] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 font-sans text-white animate-fade-in"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0, y: 10 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0, y: 10 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col max-h-[85vh]"
      >
        {/* Header */}
        <div className="p-4 border-b border-zinc-800 bg-zinc-900/60 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-emerald-400">group</span>
            <h3 className="font-bold text-base text-white">Clip Activity & People</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition-colors"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {/* Tab Selection */}
        <div className="flex items-center border-b border-zinc-800 bg-zinc-900/30 px-2 pt-2 gap-1 overflow-x-auto scrollbar-none">
          {[
            { id: 'likes', label: 'Likes', icon: 'favorite' },
            { id: 'saves', label: 'Saves', icon: 'bookmark' },
            { id: 'shares', label: 'Shares', icon: 'share' },
            { id: 'reposts', label: 'Reposts', icon: 'repeat' },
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

        {/* Search Bar */}
        <div className="p-3 border-b border-zinc-800 bg-zinc-900/40">
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3 top-2.5 text-zinc-500 text-sm">search</span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${activeTab}...`}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {/* User List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading ? (
            <div className="py-12 text-center text-zinc-400 space-y-2">
              <div className="w-6 h-6 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs">Loading people...</p>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="py-12 text-center text-zinc-500 text-xs font-medium">
              No users found for this activity.
            </div>
          ) : (
            filteredUsers.map(user => (
              <div
                key={user.id}
                className="flex items-center justify-between bg-zinc-900/50 hover:bg-zinc-900 border border-zinc-800/80 p-3 rounded-2xl transition-all"
              >
                <div
                  className="flex items-center gap-3 cursor-pointer flex-1"
                  onClick={() => {
                    if (onNavigateToProfile) {
                      onNavigateToProfile(user.id);
                      onClose();
                    }
                  }}
                >
                  <img
                    src={user.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150'}
                    alt={user.name}
                    className="w-10 h-10 rounded-full object-cover border border-zinc-700"
                  />
                  <div>
                    <div className="flex items-center gap-1 font-bold text-xs text-white">
                      <span>{user.name}</span>
                      {user.verified && <VerifiedBadge size="sm" />}
                    </div>
                    <p className="text-[10px] text-zinc-400">
                      {user.followersCount !== undefined ? `${user.followersCount} followers` : 'Campus Member'}
                      {user.timestamp && ` • ${new Date(user.timestamp).toLocaleDateString()}`}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => handleFollowToggle(user.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 ${
                    user.followedByMe
                      ? 'bg-zinc-800 text-zinc-300 border border-zinc-700 hover:bg-zinc-700'
                      : 'bg-emerald-500 text-black hover:bg-emerald-400'
                  }`}
                >
                  {user.followedByMe ? 'Following' : '+ Follow'}
                </button>
              </div>
            ))
          )}
        </div>
      </motion.div>
    </div>
  );
};
