import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Search, X, Calendar, FileText, Image, Link as LinkIcon, Mic, User, ArrowRight } from 'lucide-react';
import { ChatMessage } from '../../types';
import { format } from 'date-fns';

interface ChatSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  messages: ChatMessage[];
  onSelectMessage: (msgId: string) => void;
}

export const ChatSearchModal: React.FC<ChatSearchModalProps> = ({
  isOpen,
  onClose,
  messages,
  onSelectMessage,
}) => {
  const [query, setQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'media' | 'docs' | 'links' | 'voice'>('all');

  if (!isOpen) return null;

  const filteredMessages = messages.filter((msg) => {
    const textMatch = msg.text?.toLowerCase().includes(query.toLowerCase()) || 
                      msg.senderName?.toLowerCase().includes(query.toLowerCase());
    if (!textMatch && query) return false;

    if (filterType === 'media') return Boolean(msg.imageUrl || msg.mediaUrl || msg.mediaType === 'image' || msg.mediaType === 'video');
    if (filterType === 'docs') return Boolean(msg.mediaType === 'document' || msg.text?.includes('.pdf') || msg.text?.includes('.doc'));
    if (filterType === 'links') return Boolean(msg.text?.includes('http://') || msg.text?.includes('https://') || msg.sharedItem);
    if (filterType === 'voice') return Boolean(msg.mediaType === 'audio' || msg.text?.includes('Voice note'));
    
    return true;
  });

  return (
    <AnimatePresence>
      <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 10 }}
          className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-xl overflow-hidden flex flex-col max-h-[85vh] shadow-2xl"
        >
          {/* Header & Input */}
          <div className="p-5 border-b border-zinc-800/80 space-y-3 bg-zinc-900/30">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20">
                  <Search className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-white tracking-wide">Search in Conversation</h3>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 text-zinc-400 hover:text-white rounded-xl hover:bg-zinc-900 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search messages, links, media, files..."
                autoFocus
                className="w-full bg-zinc-900/90 border border-zinc-800 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition-colors"
              />
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pt-1 no-scrollbar">
              {[
                { id: 'all', label: 'All Results', icon: Search },
                { id: 'media', label: 'Photos & Videos', icon: Image },
                { id: 'docs', label: 'Documents', icon: FileText },
                { id: 'links', label: 'Links & Items', icon: LinkIcon },
                { id: 'voice', label: 'Voice Notes', icon: Mic },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = filterType === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setFilterType(tab.id as any)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap flex items-center gap-1.5 transition-all ${
                      active
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 shadow-sm'
                        : 'bg-zinc-900/80 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Results List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2.5 scrollbar-thin scrollbar-thumb-zinc-800">
            {filteredMessages.length === 0 ? (
              <div className="py-12 text-center text-zinc-500 space-y-2">
                <Search className="w-8 h-8 mx-auto text-zinc-700 stroke-[1.5]" />
                <p className="text-xs font-medium">No matching messages found.</p>
                <p className="text-[10px] text-zinc-600">Try searching for keywords, dates, or file names.</p>
              </div>
            ) : (
              filteredMessages.map((msg) => (
                <div
                  key={msg.id}
                  onClick={() => {
                    onSelectMessage(msg.id);
                    onClose();
                  }}
                  className="p-3 bg-zinc-900/50 hover:bg-zinc-800/80 border border-zinc-800/80 rounded-2xl cursor-pointer transition-all flex items-start justify-between gap-3 group"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-emerald-400 flex items-center gap-1">
                        <User className="w-3 h-3 text-zinc-500" />
                        {msg.senderName || 'User'}
                      </span>
                      <span className="text-[10px] text-zinc-500 font-mono">
                        {format(new Date(msg.timestamp || Date.now()), 'MMM d, HH:mm')}
                      </span>
                    </div>

                    {msg.text && (
                      <p className="text-xs text-zinc-200 line-clamp-2 break-words font-medium">
                        {msg.text}
                      </p>
                    )}

                    {msg.imageUrl && (
                      <div className="flex items-center gap-2 text-[10px] text-zinc-400 mt-1">
                        <Image className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Attached Image</span>
                      </div>
                    )}

                    {msg.sharedItem && (
                      <div className="flex items-center gap-2 text-[10px] text-amber-400 mt-1">
                        <LinkIcon className="w-3.5 h-3.5" />
                        <span>Shared {msg.sharedItem.title}</span>
                      </div>
                    )}
                  </div>

                  <ArrowRight className="w-4 h-4 text-zinc-600 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-all shrink-0 mt-1" />
                </div>
              ))
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
