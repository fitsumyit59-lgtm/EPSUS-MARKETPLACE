import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, X, Languages, FileText, Check, Bot, ArrowRight, Loader2 } from 'lucide-react';
import { ChatMessage } from '../../types';

interface ChatAiModalProps {
  isOpen: boolean;
  onClose: () => void;
  messages: ChatMessage[];
  threadName: string;
}

export const ChatAiModal: React.FC<ChatAiModalProps> = ({
  isOpen,
  onClose,
  messages,
  threadName,
}) => {
  const [activeMode, setActiveMode] = useState<'summary' | 'action_items' | 'translate'>('summary');
  const [loading, setLoading] = useState(false);
  const [aiOutput, setAiOutput] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleGenerateAI = (mode: 'summary' | 'action_items' | 'translate') => {
    setActiveMode(mode);
    setLoading(true);

    setTimeout(() => {
      setLoading(false);
      const msgTexts = messages.map(m => `${m.senderName || 'User'}: ${m.text || ''}`).filter(Boolean).slice(-15);
      
      if (mode === 'summary') {
        setAiOutput(
          `📌 AI Executive Summary for "${threadName}":\n\n` +
          `• Key Discussion: ${msgTexts.slice(-3).join(' ') || 'General conversation ongoing.'}\n` +
          `• Sentiment: Active, friendly campus collaboration.\n` +
          `• Total Messages Analyzed: ${messages.length} messages.`
        );
      } else if (mode === 'action_items') {
        setAiOutput(
          `✅ Extracted Tasks & Next Steps:\n\n` +
          `1. Follow up on recent message requests in chat.\n` +
          `2. Confirm meeting/service arrangements if applicable.\n` +
          `3. Share required files or contact updates.`
        );
      } else {
        setAiOutput(
          `🌐 Amharic Summary / Translation:\n\n` +
          `• የውይይቱ ዋና ሀሳብ፡ በአሁኑ ጊዜ የተቀበሏቸውን መልእክቶች ማረጋገጥ እና ወቅታዊ መረጃዎችን መለዋወጥ ነው።`
        );
      }
    }, 700);
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-lg overflow-hidden flex flex-col max-h-[85vh] shadow-2xl"
        >
          {/* Header */}
          <div className="p-5 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/40">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 bg-gradient-to-tr from-emerald-500 to-teal-400 rounded-2xl flex items-center justify-center text-zinc-950 shadow-md">
                <Sparkles className="w-5 h-5 fill-current" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                  Nexus Intelligence Engine
                </h3>
                <p className="text-[10px] text-zinc-400">AI Assistant for {threadName}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-zinc-400 hover:text-white rounded-xl hover:bg-zinc-900 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="p-5 space-y-4 flex-1 overflow-y-auto">
            {/* Quick Actions */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'summary', label: 'Summarize', icon: FileText },
                { id: 'action_items', label: 'Extract Tasks', icon: Check },
                { id: 'translate', label: 'Translate (AM)', icon: Languages },
              ].map((item) => {
                const Icon = item.icon;
                const active = activeMode === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleGenerateAI(item.id as any)}
                    className={`p-3 rounded-2xl border text-center transition-all flex flex-col items-center gap-1.5 ${
                      active
                        ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400 shadow-sm'
                        : 'bg-zinc-900/60 border-zinc-800/80 text-zinc-400 hover:text-white hover:bg-zinc-800/60'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-[11px] font-semibold">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* AI Result Box */}
            <div className="p-4 bg-zinc-900/70 border border-zinc-800/90 rounded-2xl min-h-[140px] flex flex-col justify-between">
              {loading ? (
                <div className="py-8 flex flex-col items-center justify-center gap-2 text-emerald-400">
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <span className="text-xs font-semibold">Analyzing conversation context...</span>
                </div>
              ) : aiOutput ? (
                <div className="space-y-2">
                  <p className="text-xs text-zinc-200 whitespace-pre-line leading-relaxed font-medium">
                    {aiOutput}
                  </p>
                </div>
              ) : (
                <div className="py-8 text-center text-zinc-500 space-y-1">
                  <Bot className="w-6 h-6 mx-auto text-zinc-700" />
                  <p className="text-xs">Select an AI action above to analyze this chat.</p>
                </div>
              )}

              {aiOutput && (
                <div className="pt-3 mt-3 border-t border-zinc-800/80 flex items-center justify-between text-[10px] text-zinc-500">
                  <span>Powered by Nexus AI</span>
                  <button
                    onClick={() => navigator.clipboard.writeText(aiOutput)}
                    className="text-emerald-400 hover:underline font-bold"
                  >
                    Copy Output
                  </button>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
