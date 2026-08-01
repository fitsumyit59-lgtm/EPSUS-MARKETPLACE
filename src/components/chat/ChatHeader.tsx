import React, { useState } from 'react';
import { ArrowLeft, Phone, Video, Search, Info, MoreVertical, Shield, Hash, Sparkles, Pin, Star, BellOff, Trash2, FileText } from 'lucide-react';
import { User, ChatThread } from '../../types';

interface ChatHeaderProps {
  activeThread: ChatThread;
  currentUser: User;
  onBackMobile: () => void;
  onStartCall: (type: 'audio' | 'video') => void;
  onOpenSearch: () => void;
  onToggleInfoPanel: () => void;
  onOpenAiModal: () => void;
  getUserRoleBadge: (userId: string) => { label: string; isOwner: boolean } | null;
  onViewUserProfile: (userId: string) => void;
  isTyping: boolean;
}

export const ChatHeader: React.FC<ChatHeaderProps> = ({
  activeThread,
  currentUser,
  onBackMobile,
  onStartCall,
  onOpenSearch,
  onToggleInfoPanel,
  onOpenAiModal,
  getUserRoleBadge,
  onViewUserProfile,
  isTyping,
}) => {
  const [showMenu, setShowMenu] = useState(false);

  const isGroup = activeThread.type === 'group' || activeThread.type === 'channel';
  const isOfficial =
    activeThread.name?.includes('EUS Nexus Official') ||
    activeThread.name?.includes('Services Escrow & Payout Alerts') ||
    activeThread.otherUser?.id === 'u-official' ||
    activeThread.otherUser?.name === 'EUS Nexus Official';

  const name = isOfficial
    ? 'EUS Nexus Official'
    : isGroup
    ? activeThread.name
    : activeThread.otherUser?.name || 'Contact';

  const avatar = isOfficial
    ? 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop'
    : isGroup
    ? activeThread.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(name!)}`
    : activeThread.otherUser?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}`;

  const badge = !isGroup && activeThread.otherUser?.id ? getUserRoleBadge(activeThread.otherUser.id) : null;

  return (
    <div className="h-[68px] px-4 md:px-6 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-950/90 backdrop-blur-xl sticky top-0 z-20 shrink-0">
      {/* Left User/Group Profile */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onBackMobile}
          className="md:hidden p-2 -ml-1 text-zinc-400 hover:text-white rounded-xl hover:bg-zinc-900 transition-colors"
          title="Back to conversations"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div
          onClick={() => {
            if (!isGroup && activeThread.otherUser?.id) {
              onViewUserProfile(activeThread.otherUser.id);
            } else {
              onToggleInfoPanel();
            }
          }}
          className="flex items-center gap-3 cursor-pointer group min-w-0"
        >
          <div className={`relative flex-shrink-0 w-10 h-10 ${isGroup ? 'rounded-2xl' : 'rounded-full'} overflow-hidden bg-zinc-900 border border-zinc-700/60 flex items-center justify-center shadow-md`}>
            <img
              src={avatar}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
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

            {!isOfficial && !isGroup && activeThread.otherUser?.isOnline && (
              <div className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-zinc-950 rounded-full z-10 shadow-sm">
                <span className="w-full h-full bg-emerald-400 rounded-full animate-ping absolute inset-0 opacity-75"></span>
              </div>
            )}
          </div>

          <div className="min-w-0">
            <h3 className="font-bold text-sm text-white group-hover:text-emerald-400 transition-colors flex items-center gap-1.5 truncate">
              <span className="truncate">{name}</span>

              {isOfficial && (
                <span className="material-symbols-outlined text-emerald-400 text-sm shrink-0">verified</span>
              )}

              {!isOfficial && badge && (
                <span className={`inline-flex items-center px-1.5 py-0.2 rounded text-[8px] font-extrabold tracking-wider shrink-0 ${
                  badge.isOwner
                    ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                    : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                }`}>
                  <span className="material-symbols-outlined text-[9px] mr-0.5 font-bold">verified</span>
                  {badge.label}
                </span>
              )}
            </h3>

            <p className="text-[11px] text-zinc-400 font-medium truncate flex items-center gap-1.5">
              {isOfficial ? (
                <span className="text-emerald-400 font-semibold flex items-center gap-1">
                  <Shield className="w-3 h-3" /> Official Announcement Channel
                </span>
              ) : isTyping ? (
                <span className="text-emerald-400 font-bold animate-pulse">Typing...</span>
              ) : !isGroup && activeThread.otherUser?.isOnline ? (
                <span className="text-emerald-400 font-semibold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></span> Online Now
                </span>
              ) : isGroup ? (
                <span>{activeThread.participants?.length || 1} members</span>
              ) : (
                <span>Campus Member</span>
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Right Action Controls */}
      <div className="flex items-center gap-1 sm:gap-1.5 text-zinc-400 relative">
        {/* AI Summarizer Button */}
        <button
          onClick={onOpenAiModal}
          className="p-2 hover:bg-emerald-500/10 hover:text-emerald-400 rounded-xl transition-colors border border-transparent hover:border-emerald-500/20"
          title="AI Thread Assistant & Summary"
        >
          <Sparkles className="w-4 h-4 text-emerald-400" />
        </button>

        {/* Voice Call */}
        {!isOfficial && (
          <button
            onClick={() => onStartCall('audio')}
            className="p-2 hover:bg-zinc-800 hover:text-white rounded-xl transition-colors"
            title="Voice Call"
          >
            <Phone className="w-4 h-4" />
          </button>
        )}

        {/* Video Call */}
        {!isOfficial && (
          <button
            onClick={() => onStartCall('video')}
            className="p-2 hover:bg-zinc-800 hover:text-white rounded-xl transition-colors hidden sm:flex"
            title="Video Call"
          >
            <Video className="w-4 h-4" />
          </button>
        )}

        {/* Search */}
        <button
          onClick={onOpenSearch}
          className="p-2 hover:bg-zinc-800 hover:text-white rounded-xl transition-colors"
          title="Search Messages"
        >
          <Search className="w-4 h-4" />
        </button>

        {/* Info Side-Panel Toggle */}
        <button
          onClick={onToggleInfoPanel}
          className="p-2 hover:bg-zinc-800 hover:text-white rounded-xl transition-colors"
          title="Shared Media & Info Panel"
        >
          <Info className="w-4 h-4" />
        </button>

        {/* Context Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowMenu(!showMenu)}
            className="p-2 hover:bg-zinc-800 hover:text-white rounded-xl transition-colors"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {showMenu && (
            <div className="absolute right-0 top-11 bg-zinc-950 border border-zinc-800 rounded-2xl p-1.5 shadow-2xl z-30 min-w-[160px] text-xs space-y-1">
              <button
                onClick={() => {
                  onOpenAiModal();
                  setShowMenu(false);
                }}
                className="w-full text-left px-3 py-2 hover:bg-zinc-900 rounded-xl text-emerald-400 flex items-center gap-2 font-semibold"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>AI Summarize</span>
              </button>

              <button
                onClick={() => {
                  onToggleInfoPanel();
                  setShowMenu(false);
                }}
                className="w-full text-left px-3 py-2 hover:bg-zinc-900 rounded-xl text-zinc-300 flex items-center gap-2"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Shared Media Hub</span>
              </button>

              <button
                onClick={() => {
                  onOpenSearch();
                  setShowMenu(false);
                }}
                className="w-full text-left px-3 py-2 hover:bg-zinc-900 rounded-xl text-zinc-300 flex items-center gap-2"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Search Messages</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
