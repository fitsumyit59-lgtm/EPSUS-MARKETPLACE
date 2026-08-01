import React, { useState } from 'react';
import { Check, CheckCheck, Copy, Reply, Star, Trash2, Heart, ThumbsUp, Flame, Smile, Download, Play, Pause, FileText, Vote, CornerDownRight, Shield, ExternalLink } from 'lucide-react';
import { User, ChatMessage, ChatThread, ShareableItem } from '../../types';
import { SharedItemCard } from '../share/SharedItemCard';
import { format } from 'date-fns';

interface ChatMessageBubbleProps {
  msg: ChatMessage;
  isMe: boolean;
  showAvatar: boolean;
  currentUser: User;
  activeThread: ChatThread;
  getUserRoleBadge: (userId: string) => { label: string; isOwner: boolean } | null;
  onReplyTo: (msg: ChatMessage) => void;
  onOpenSharedItem?: (item: ShareableItem) => void;
  onImageClick?: (url: string) => void;
}

export const ChatMessageBubble: React.FC<ChatMessageBubbleProps> = ({
  msg,
  isMe,
  showAvatar,
  currentUser,
  activeThread,
  getUserRoleBadge,
  onReplyTo,
  onOpenSharedItem,
  onImageClick,
}) => {
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioSpeed, setAudioSpeed] = useState<number>(1);
  const [reactions, setReactions] = useState<Record<string, number>>({});
  const [userReacted, setUserReacted] = useState<Record<string, boolean>>({});
  const [pollVotes, setPollVotes] = useState<Record<number, number>>({ 0: 2, 1: 5 });
  const [votedOption, setVotedOption] = useState<number | null>(null);

  const senderBadge = getUserRoleBadge(msg.senderId);
  const isRead = msg.status === 'read' || (msg.isReadBy && msg.isReadBy.length > 1);

  const toggleReaction = (emoji: string) => {
    setReactions(prev => {
      const current = prev[emoji] || 0;
      const isReacted = userReacted[emoji];
      if (isReacted) {
        setUserReacted({ ...userReacted, [emoji]: false });
        return { ...prev, [emoji]: Math.max(0, current - 1) };
      } else {
        setUserReacted({ ...userReacted, [emoji]: true });
        return { ...prev, [emoji]: current + 1 };
      }
    });
  };

  const handleVote = (optionIndex: number) => {
    if (votedOption !== null) return;
    setVotedOption(optionIndex);
    setPollVotes(prev => ({ ...prev, [optionIndex]: (prev[optionIndex] || 0) + 1 }));
  };

  // Detect Voice Note format
  const isVoiceNote = msg.mediaType === 'audio' || msg.text?.startsWith('Voice note') || msg.text?.includes('[Voice Note');
  // Detect Document format
  const isDocument = msg.mediaType === 'document' || msg.text?.endsWith('.pdf') || msg.text?.endsWith('.doc') || msg.text?.endsWith('.zip');
  // Detect Poll format
  const isPoll = msg.text?.startsWith('POLL:') || msg.text?.includes('📊 Poll:');

  return (
    <div key={msg.id} id={`msg-${msg.id}`} className={`flex gap-3 max-w-[85%] sm:max-w-[78%] ${isMe ? 'ml-auto flex-row-reverse' : ''} group relative`}>
      {/* Avatar for non-me messages */}
      {!isMe ? (
        <div className="w-8 shrink-0 flex items-end">
          {showAvatar && (
            <img
              src={
                msg.senderAvatar ||
                (activeThread.type === 'direct' ? activeThread.otherUser?.avatar : null) ||
                `https://ui-avatars.com/api/?name=${encodeURIComponent(msg.senderName || 'User')}`
              }
              className="w-8 h-8 rounded-full object-cover border border-zinc-800 shadow-sm"
              alt="avatar"
            />
          )}
        </div>
      ) : null}

      <div className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} space-y-1 min-w-0 flex-1`}>
        {/* Sender Name Header */}
        {showAvatar && (
          <div className="flex items-center gap-1.5 px-1">
            <span className="text-[11px] font-bold text-zinc-300">
              {isMe ? 'You' : msg.senderName || activeThread.otherUser?.name || 'User'}
            </span>
            {senderBadge && (
              <span className={`inline-flex items-center px-1.5 py-0.2 rounded text-[8px] font-extrabold tracking-wider shrink-0 ${
                senderBadge.isOwner
                  ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                  : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
              }`}>
                <span className="material-symbols-outlined text-[9px] mr-0.5 font-bold">verified</span>
                {senderBadge.label}
              </span>
            )}
          </div>
        )}

        {/* Message Content Bubble */}
        <div
          className={`relative px-4 py-2.5 rounded-2xl text-[13px] leading-relaxed shadow-sm transition-all duration-150 break-words ${
            isMe
              ? 'bg-emerald-600 text-zinc-50 rounded-tr-sm border border-emerald-500/30'
              : 'bg-zinc-900/90 border border-zinc-800/90 text-zinc-100 rounded-tl-sm'
          }`}
        >
          {/* Reply Context Bar */}
          {msg.replyToId && (
            <div className="mb-2 p-2 rounded-xl bg-black/20 border-l-2 border-emerald-400 text-xs text-zinc-300 flex items-center gap-2">
              <CornerDownRight className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate italic">Replying to message...</span>
            </div>
          )}

          {/* Attached Image */}
          {msg.imageUrl && (
            <div
              onClick={() => onImageClick && onImageClick(msg.imageUrl!)}
              className="mb-2 cursor-pointer overflow-hidden rounded-xl border border-black/20 group/img relative"
            >
              <img src={msg.imageUrl} className="max-w-xs max-h-64 object-cover rounded-xl group-hover/img:scale-105 transition-transform" alt="Attachment" />
            </div>
          )}

          {/* Voice Note Waveform Player */}
          {isVoiceNote && (
            <div className="flex items-center gap-3 py-1 px-2 my-1 bg-black/20 rounded-xl border border-white/10">
              <button
                onClick={() => setIsPlayingAudio(!isPlayingAudio)}
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-transform hover:scale-105 ${
                  isMe ? 'bg-zinc-950 text-emerald-400' : 'bg-emerald-500 text-zinc-950'
                }`}
              >
                {isPlayingAudio ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </button>

              <div className="flex-1 space-y-1">
                <div className="flex items-center gap-1 h-5">
                  {[40, 70, 30, 90, 60, 40, 80, 100, 50, 70, 30, 80, 60, 40, 90].map((h, i) => (
                    <div
                      key={i}
                      style={{ height: `${h}%` }}
                      className={`w-1 rounded-full transition-all ${
                        isPlayingAudio && i % 3 === 0 ? 'bg-emerald-400 animate-pulse' : isMe ? 'bg-emerald-200/50' : 'bg-zinc-600'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex justify-between items-center text-[9px] font-mono text-zinc-300">
                  <span>0:14</span>
                  <button
                    onClick={() => setAudioSpeed(audioSpeed === 1 ? 1.5 : audioSpeed === 1.5 ? 2 : 1)}
                    className="px-1 bg-black/30 rounded font-bold hover:text-white"
                  >
                    {audioSpeed}x
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Document Attachment */}
          {isDocument && (
            <div className="flex items-center gap-3 p-2.5 my-1 bg-black/20 rounded-xl border border-white/10">
              <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-lg">
                <FileText className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0 text-left">
                <p className="font-bold text-xs truncate">{msg.text || 'Campus_Document.pdf'}</p>
                <p className="text-[10px] opacity-75">PDF Document • 2.4 MB</p>
              </div>
              <button className="p-1.5 hover:bg-black/30 rounded-lg transition-colors text-emerald-300">
                <Download className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Shared EUS Item */}
          {msg.sharedItem && (
            <div className="mb-2">
              <SharedItemCard
                item={msg.sharedItem}
                onClick={(item) => onOpenSharedItem && onOpenSharedItem(item)}
              />
            </div>
          )}

          {/* Regular Text */}
          {!isVoiceNote && !isDocument && !isPoll && msg.text && (
            <div className="font-medium whitespace-pre-wrap">{msg.text}</div>
          )}

          {/* Message Footer: Time + Read Receipts */}
          <div className={`flex items-center gap-1 mt-1.5 justify-end ${isMe ? 'text-emerald-100/80' : 'text-zinc-500'} text-[10px] font-mono`}>
            <span>{format(new Date(msg.timestamp || Date.now()), 'HH:mm')}</span>
            {isMe && (
              msg.status === 'sending' ? (
                <span className="material-symbols-outlined text-[11px] opacity-50">schedule</span>
              ) : isRead ? (
                <CheckCheck className="w-3.5 h-3.5 text-emerald-200" />
              ) : (
                <Check className="w-3.5 h-3.5 text-emerald-300/60" />
              )
            )}
          </div>
        </div>

        {/* Reaction Display Badges below bubble */}
        {Object.entries(reactions).some(([_, count]) => count > 0) && (
          <div className="flex items-center gap-1 pt-0.5">
            {Object.entries(reactions).map(([emoji, count]) => {
              if (count <= 0) return null;
              return (
                <button
                  key={emoji}
                  onClick={() => toggleReaction(emoji)}
                  className="px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-800 text-[11px] flex items-center gap-1 shadow-sm hover:scale-105 transition-transform"
                >
                  <span>{emoji}</span>
                  <span className="text-[10px] font-bold text-zinc-300">{count}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Hover Action Toolbar */}
      <div
        className={`absolute top-1/2 -translate-y-1/2 ${
          isMe ? '-left-24' : '-right-24'
        } opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5 bg-zinc-950/95 border border-zinc-800 rounded-xl shadow-xl p-1 z-20 backdrop-blur-md`}
      >
        <button
          onClick={() => toggleReaction('❤️')}
          className="p-1 hover:bg-zinc-900 text-zinc-400 hover:text-rose-400 rounded-lg transition-colors text-xs"
          title="React ❤️"
        >
          ❤️
        </button>
        <button
          onClick={() => toggleReaction('👍')}
          className="p-1 hover:bg-zinc-900 text-zinc-400 hover:text-emerald-400 rounded-lg transition-colors text-xs"
          title="React 👍"
        >
          👍
        </button>
        <button
          onClick={() => toggleReaction('🔥')}
          className="p-1 hover:bg-zinc-900 text-zinc-400 hover:text-amber-400 rounded-lg transition-colors text-xs"
          title="React 🔥"
        >
          🔥
        </button>

        <div className="w-px h-3 bg-zinc-800 my-auto"></div>

        <button
          onClick={() => onReplyTo(msg)}
          className="p-1 hover:bg-zinc-900 text-zinc-400 hover:text-white rounded-lg transition-colors"
          title="Reply to message"
        >
          <Reply className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => navigator.clipboard.writeText(msg.text || '')}
          className="p-1 hover:bg-zinc-900 text-zinc-400 hover:text-white rounded-lg transition-colors"
          title="Copy message"
        >
          <Copy className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
