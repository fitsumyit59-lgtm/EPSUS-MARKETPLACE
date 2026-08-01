import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { User, ChatThread, ShareableItem } from '../../types';
import { api } from '../../services/api';
import { SharedItemCard } from './SharedItemCard';
import { 
  Search, X, Send, Check, Users, MessageCircle, 
  Sparkles, ShieldCheck, UserCheck, CheckSquare, Square
} from 'lucide-react';

interface ShareModalProps {
  isOpen: boolean;
  item: ShareableItem | null;
  currentUser: User | null;
  onClose: () => void;
  showToast?: (message: string, type?: 'success' | 'error' | 'info') => void;
  onShareComplete?: (count: number) => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  isOpen,
  item,
  currentUser,
  onClose,
  showToast,
  onShareComplete
}) => {
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [chats, setChats] = useState<ChatThread[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);
  const [personalNote, setPersonalNote] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'members' | 'chats'>('members');

  useEffect(() => {
    if (isOpen) {
      loadData();
      setSelectedUserIds([]);
      setSelectedGroupIds([]);
      setPersonalNote('');
      setSearchQuery('');
    }
  }, [isOpen]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [usersData, chatsData] = await Promise.all([
        api.getAllUsers().catch(() => []),
        api.getChats().catch(() => [])
      ]);

      // Filter out self from member list
      const filteredUsers = usersData.filter(u => u && u.id !== currentUser?.id);
      setAllUsers(filteredUsers);
      setChats(chatsData);
    } catch (err) {
      console.error('Failed to load members for share modal:', err);
    } finally {
      setLoading(false);
    }
  };

  // Recently contacted members from chat threads
  const recentUsers = useMemo(() => {
    if (!currentUser) return [];
    const userIds = new Set<string>();
    const recents: User[] = [];

    chats.forEach(chat => {
      if (chat.type === 'direct' || !chat.type) {
        const otherId = chat.buyerId === currentUser.id ? chat.sellerId : (chat.sellerId === currentUser.id ? chat.buyerId : null);
        if (otherId && otherId !== currentUser.id && !userIds.has(otherId)) {
          userIds.add(otherId);
          const found = allUsers.find(u => u && u.id === otherId);
          if (found) recents.push(found);
        }
      }
    });

    return recents.slice(0, 8);
  }, [chats, allUsers, currentUser]);

  // Filter members by search query
  const filteredMembers = useMemo(() => {
    if (!searchQuery.trim()) return allUsers;
    const q = searchQuery.toLowerCase();
    return allUsers.filter(u => 
      u.name.toLowerCase().includes(q) ||
      (u.department && u.department.toLowerCase().includes(q)) ||
      (u.email && u.email.toLowerCase().includes(q))
    );
  }, [allUsers, searchQuery]);

  // Filter group chats by search query
  const filteredGroupChats = useMemo(() => {
    const groups = chats.filter(c => c.type === 'group');
    if (!searchQuery.trim()) return groups;
    const q = searchQuery.toLowerCase();
    return groups.filter(g => 
      (g.name && g.name.toLowerCase().includes(q)) ||
      (g.description && g.description.toLowerCase().includes(q))
    );
  }, [chats, searchQuery]);

  const toggleUserSelection = (userId: string) => {
    setSelectedUserIds(prev => 
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  const toggleGroupSelection = (groupId: string) => {
    setSelectedGroupIds(prev => 
      prev.includes(groupId) ? prev.filter(id => id !== groupId) : [...prev, groupId]
    );
  };

  const handleSelectAll = () => {
    if (selectedUserIds.length === filteredMembers.length && filteredMembers.length > 0) {
      setSelectedUserIds([]);
    } else {
      setSelectedUserIds(filteredMembers.map(u => u.id));
    }
  };

  const totalSelectedCount = selectedUserIds.length + selectedGroupIds.length;

  const handleSendShare = async () => {
    if (!item || totalSelectedCount === 0 || sending) return;

    setSending(true);
    try {
      const res = await api.shareItemToRecipients({
        recipientUserIds: selectedUserIds,
        groupIds: selectedGroupIds,
        item,
        note: personalNote.trim() || undefined
      });

      if (res.success) {
        if (showToast) {
          showToast(`Shared "${item.title}" with ${res.count} recipient(s)!`, 'success');
        }
        if (onShareComplete) {
          onShareComplete(res.count);
        }
        onClose();
      }
    } catch (err: any) {
      console.error('Share failed:', err);
      if (showToast) {
        showToast(err?.message || 'Failed to share item. Please try again.', 'error');
      }
    } finally {
      setSending(false);
    }
  };

  if (!isOpen || !item) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[160] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="w-full max-w-lg bg-zinc-950 border border-zinc-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-900/60 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                <Send className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                  In-App Share
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    EUS Directory
                  </span>
                </h3>
                <p className="text-xs text-zinc-400">
                  Send directly to members or groups in chat
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Item Preview Banner */}
          <div className="px-4 py-3 bg-zinc-900/40 border-b border-zinc-800/60 shrink-0">
            <SharedItemCard item={item} compact={false} />
          </div>

          {/* Optional Message Input */}
          <div className="px-4 pt-3 pb-2 shrink-0">
            <input
              type="text"
              value={personalNote}
              onChange={e => setPersonalNote(e.target.value)}
              placeholder="Add an optional message (e.g. Check this out!)..."
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition-all"
            />
          </div>

          {/* Search & Tabs Header */}
          <div className="px-4 py-2 space-y-3 shrink-0">
            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search EUS members by name, username, department..."
                className="w-full bg-zinc-900/90 border border-zinc-800 rounded-xl pl-10 pr-9 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500/50"
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Quick Contact Chips */}
            {recentUsers.length > 0 && !searchQuery && (
              <div className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                  Recent Contacts
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
                  {recentUsers.map(user => {
                    const isSelected = selectedUserIds.includes(user.id);
                    return (
                      <button
                        key={user.id}
                        onClick={() => toggleUserSelection(user.id)}
                        className={`flex items-center gap-2 px-2.5 py-1.5 rounded-full text-xs font-semibold shrink-0 border transition-all ${
                          isSelected
                            ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                            : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:bg-zinc-800'
                        }`}
                      >
                        <img 
                          src={user.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100'} 
                          alt={user.name} 
                          className="w-5 h-5 rounded-full object-cover" 
                        />
                        <span className="truncate max-w-[90px]">{user.name.split(' ')[0]}</span>
                        {isSelected && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Tab Selection + Select All */}
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveTab('members')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                    activeTab === 'members'
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  Members ({filteredMembers.length})
                </button>
                {filteredGroupChats.length > 0 && (
                  <button
                    onClick={() => setActiveTab('chats')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                      activeTab === 'chats'
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Groups ({filteredGroupChats.length})
                  </button>
                )}
              </div>

              {activeTab === 'members' && filteredMembers.length > 0 && (
                <button
                  onClick={handleSelectAll}
                  className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
                >
                  {selectedUserIds.length === filteredMembers.length ? (
                    <>
                      <CheckSquare className="w-3.5 h-3.5" />
                      Deselect All
                    </>
                  ) : (
                    <>
                      <Square className="w-3.5 h-3.5" />
                      Select All
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Members / Groups Scrollable List */}
          <div className="flex-1 overflow-y-auto px-4 py-2 space-y-1 min-h-[220px]">
            {loading ? (
              <div className="py-12 text-center text-zinc-500 space-y-2">
                <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-xs font-medium">Loading EUS member directory...</p>
              </div>
            ) : activeTab === 'members' ? (
              filteredMembers.length === 0 ? (
                <div className="py-10 text-center text-zinc-500 space-y-1">
                  <Users className="w-8 h-8 mx-auto text-zinc-600" />
                  <p className="text-xs font-bold text-zinc-400">No members found</p>
                  <p className="text-[11px]">Try searching for a different name or department</p>
                </div>
              ) : (
                filteredMembers.map(member => {
                  const isSelected = selectedUserIds.includes(member.id);
                  return (
                    <div
                      key={member.id}
                      onClick={() => toggleUserSelection(member.id)}
                      className={`flex items-center justify-between p-2.5 rounded-2xl cursor-pointer transition-all border ${
                        isSelected 
                          ? 'bg-emerald-500/10 border-emerald-500/40' 
                          : 'bg-zinc-900/40 border-zinc-800/50 hover:bg-zinc-800/50'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative shrink-0">
                          <img
                            src={member.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100'}
                            alt={member.name}
                            className="w-10 h-10 rounded-full object-cover border border-zinc-800"
                          />
                          <div className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-zinc-950" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h4 className="text-xs font-bold text-white truncate">
                              {member.name}
                            </h4>
                            {member.role === 'admin' || member.role === 'owner' ? (
                              <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                                ADMIN
                              </span>
                            ) : null}
                          </div>
                          <p className="text-[11px] text-zinc-400 truncate">
                            @{member.name.toLowerCase().replace(/\s+/g, '')}
                            {member.department ? ` • ${member.department}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className={`w-6 h-6 rounded-lg border flex items-center justify-center transition-all ${
                        isSelected
                          ? 'bg-emerald-500 border-emerald-400 text-zinc-950'
                          : 'border-zinc-700 bg-zinc-900/80 text-transparent'
                      }`}>
                        <Check className="w-4 h-4 stroke-[3]" />
                      </div>
                    </div>
                  );
                })
              )
            ) : (
              filteredGroupChats.map(group => {
                const isSelected = selectedGroupIds.includes(group.id);
                return (
                  <div
                    key={group.id}
                    onClick={() => toggleGroupSelection(group.id)}
                    className={`flex items-center justify-between p-2.5 rounded-2xl cursor-pointer transition-all border ${
                      isSelected 
                        ? 'bg-emerald-500/10 border-emerald-500/40' 
                        : 'bg-zinc-900/40 border-zinc-800/50 hover:bg-zinc-800/50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
                        <Users className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-white truncate">
                          {group.name || 'Group Chat'}
                        </h4>
                        <p className="text-[11px] text-zinc-400 truncate">
                          {group.description || 'Community conversation'}
                        </p>
                      </div>
                    </div>

                    <div className={`w-6 h-6 rounded-lg border flex items-center justify-center transition-all ${
                      isSelected
                        ? 'bg-emerald-500 border-emerald-400 text-zinc-950'
                        : 'border-zinc-700 bg-zinc-900/80 text-transparent'
                    }`}>
                      <Check className="w-4 h-4 stroke-[3]" />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Action Footer */}
          <div className="p-4 border-t border-zinc-800 bg-zinc-900/80 flex items-center justify-between gap-3 shrink-0">
            <div className="text-xs text-zinc-400">
              {totalSelectedCount > 0 ? (
                <span className="text-emerald-400 font-bold">
                  {totalSelectedCount} recipient{totalSelectedCount > 1 ? 's' : ''} selected
                </span>
              ) : (
                'Select recipients above'
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold text-xs transition-colors"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={totalSelectedCount === 0 || sending}
                onClick={handleSendShare}
                className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 disabled:hover:bg-emerald-500 text-zinc-950 font-black text-xs transition-all flex items-center gap-2 shadow-lg shadow-emerald-500/20 cursor-pointer disabled:cursor-not-allowed"
              >
                {sending ? (
                  <>
                    <div className="w-4 h-4 border-2 border-zinc-950 border-t-transparent rounded-full animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Send ({totalSelectedCount})</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
