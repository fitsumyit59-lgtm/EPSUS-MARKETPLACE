import React, { useState } from 'react';
import { X, User, Phone, Video, Search, Image, FileText, Link as LinkIcon, Pin, BellOff, Shield, Hash, Wrench, Download, ExternalLink, Users, Calendar, ArrowRight } from 'lucide-react';
import { ChatThread, ChatMessage, ShareableItem } from '../../types';
import { SharedItemCard } from '../share/SharedItemCard';
import { format } from 'date-fns';

interface ChatInfoPanelProps {
  activeThread: ChatThread;
  messages: ChatMessage[];
  onClose: () => void;
  onViewUserProfile: (id: string) => void;
  onOpenSharedItem?: (item: ShareableItem) => void;
  getUserRoleBadge: (userId: string) => { label: string; isOwner: boolean } | null;
  serviceRequest?: any;
}

export const ChatInfoPanel: React.FC<ChatInfoPanelProps> = ({
  activeThread,
  messages,
  onClose,
  onViewUserProfile,
  onOpenSharedItem,
  getUserRoleBadge,
  serviceRequest,
}) => {
  const [activeTab, setActiveTab] = useState<'media' | 'docs' | 'links' | 'members'>('media');

  const isGroup = activeThread.type === 'group' || activeThread.type === 'channel';
  const isOfficial =
    activeThread.name?.includes('EUS Nexus Official') ||
    activeThread.name?.includes('Services Escrow & Payout Alerts') ||
    activeThread.otherUser?.id === 'u-official';

  const name = isOfficial
    ? 'EUS Nexus Official'
    : isGroup
    ? activeThread.name
    : activeThread.otherUser?.name || 'User Profile';

  const avatar = isOfficial
    ? 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop'
    : isGroup
    ? activeThread.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(name!)}`
    : activeThread.otherUser?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}`;

  const badge = !isGroup && activeThread.otherUser?.id ? getUserRoleBadge(activeThread.otherUser.id) : null;

  // Filter media from conversation
  const mediaMessages = messages.filter((m) => m.imageUrl || m.mediaUrl || m.mediaType === 'image' || m.mediaType === 'video');
  const docMessages = messages.filter((m) => m.mediaType === 'document' || m.text?.includes('.pdf') || m.text?.includes('.doc'));
  const linkMessages = messages.filter((m) => m.sharedItem || m.text?.includes('http://') || m.text?.includes('https://'));

  return (
    <div className="w-full md:w-[320px] lg:w-[350px] border-l border-zinc-800/80 bg-zinc-950/95 backdrop-blur-xl flex flex-col h-full shrink-0 z-30 shadow-2xl">
      {/* Header */}
      <div className="p-4 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-900/30">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <User className="w-4 h-4 text-emerald-400" /> Details & Content Hub
        </h3>
        <button
          onClick={onClose}
          className="p-1.5 text-zinc-400 hover:text-white rounded-xl hover:bg-zinc-900 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6 scrollbar-thin scrollbar-thumb-zinc-800">
        {/* Profile Header */}
        <div className="flex flex-col items-center text-center space-y-3 p-4 bg-zinc-900/50 border border-zinc-800/80 rounded-2xl">
          <div className={`relative w-20 h-20 ${isGroup ? 'rounded-3xl' : 'rounded-full'} overflow-hidden bg-zinc-900 border-2 border-emerald-500/30 shadow-lg`}>
            <img src={avatar} className="w-full h-full object-cover" alt="" />
            {isOfficial && (
              <div className="absolute inset-0 bg-emerald-950/40 flex items-center justify-center">
                <Shield className="w-8 h-8 text-emerald-400" />
              </div>
            )}
          </div>

          <div>
            <h4 className="font-extrabold text-base text-white flex items-center justify-center gap-1.5">
              <span>{name}</span>
              {badge && (
                <span className={`inline-flex items-center px-1.5 py-0.2 rounded text-[8px] font-extrabold tracking-wider ${
                  badge.isOwner
                    ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                    : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                }`}>
                  {badge.label}
                </span>
              )}
            </h4>
            {!isGroup && activeThread.otherUser?.department && (
              <p className="text-xs text-zinc-400 mt-0.5">{activeThread.otherUser.department}</p>
            )}
            {isGroup && (
              <p className="text-xs text-zinc-400 mt-0.5">{activeThread.description || `${activeThread.participants?.length || 1} members`}</p>
            )}
          </div>

          {!isGroup && activeThread.otherUser?.id && (
            <button
              onClick={() => onViewUserProfile(activeThread.otherUser!.id)}
              className="w-full py-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5"
            >
              <User className="w-3.5 h-3.5" /> View Campus Profile
            </button>
          )}
        </div>

        {/* Linked Escrow Service Contract Card */}
        {activeThread.requestId && (
          <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-2xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold text-amber-400 flex items-center gap-1">
                <Wrench className="w-3.5 h-3.5" /> Escrow Service Contract
              </span>
              <span className="text-[9px] px-1.5 py-0.5 rounded font-bold bg-amber-500/20 text-amber-300">
                Active
              </span>
            </div>
            <p className="text-xs font-bold text-white">{activeThread.serviceTitle || serviceRequest?.title || 'Campus Service Request'}</p>
            <p className="text-[11px] text-zinc-300">
              Contract Value: <span className="text-emerald-400 font-bold">{activeThread.servicePrice || serviceRequest?.budget || 0} ETB</span>
            </p>
          </div>
        )}

        {/* Shared Content Tabs */}
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
            <h4 className="text-xs font-extrabold text-white tracking-wide">Shared Content Hub</h4>
          </div>

          {/* Navigation Pills */}
          <div className="grid grid-cols-4 gap-1 bg-zinc-900/60 p-1 rounded-xl">
            {[
              { id: 'media', label: 'Photos', icon: Image, count: mediaMessages.length },
              { id: 'docs', label: 'Files', icon: FileText, count: docMessages.length },
              { id: 'links', label: 'Items', icon: LinkIcon, count: linkMessages.length },
              { id: 'members', label: 'People', icon: Users, count: activeThread.participants?.length || 1 },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`py-1.5 rounded-lg text-[10px] font-bold transition-all flex flex-col items-center gap-0.5 ${
                    active
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Tab 1: Photos & Media Grid */}
          {activeTab === 'media' && (
            <div>
              {mediaMessages.length === 0 ? (
                <p className="py-6 text-center text-xs text-zinc-500">No shared photos or videos in this chat.</p>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {mediaMessages.map((m) => (
                    <div key={m.id} className="aspect-square rounded-xl overflow-hidden bg-zinc-900 border border-zinc-800 relative group">
                      <img src={m.imageUrl || m.mediaUrl} className="w-full h-full object-cover group-hover:scale-110 transition-transform" alt="" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Files & Docs */}
          {activeTab === 'docs' && (
            <div className="space-y-2">
              {docMessages.length === 0 ? (
                <p className="py-6 text-center text-xs text-zinc-500">No shared documents found.</p>
              ) : (
                docMessages.map((m) => (
                  <div key={m.id} className="p-2.5 bg-zinc-900/60 border border-zinc-800 rounded-xl flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="truncate text-zinc-200 font-medium">{m.text}</span>
                    </div>
                    <Download className="w-4 h-4 text-zinc-500 shrink-0 hover:text-white cursor-pointer" />
                  </div>
                ))
              )}
            </div>
          )}

          {/* Tab 3: Shared Items & Links */}
          {activeTab === 'links' && (
            <div className="space-y-2">
              {linkMessages.length === 0 ? (
                <p className="py-6 text-center text-xs text-zinc-500">No shared marketplace products or posts.</p>
              ) : (
                linkMessages.map((m) => (
                  <div key={m.id}>
                    {m.sharedItem ? (
                      <SharedItemCard item={m.sharedItem} onClick={(item) => onOpenSharedItem && onOpenSharedItem(item)} />
                    ) : (
                      <div className="p-2.5 bg-zinc-900/60 border border-zinc-800 rounded-xl text-xs text-emerald-400 underline truncate">
                        {m.text}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* Tab 4: Members */}
          {activeTab === 'members' && (
            <div className="space-y-2">
              <p className="text-[11px] font-bold text-zinc-400">Chat Participants ({activeThread.participants?.length || 1})</p>
              <div className="p-2 bg-zinc-900/60 border border-zinc-800 rounded-xl flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <img src={avatar} className="w-7 h-7 rounded-full object-cover" alt="" />
                  <span className="font-bold text-white">{name}</span>
                </div>
                <span className="text-[10px] text-emerald-400 font-bold">Member</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
