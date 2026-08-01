import React, { useState } from 'react';
import { Sparkles, X, Send, Bot, ArrowRight, ShoppingBag, Users, Wrench, ShieldCheck, Zap } from 'lucide-react';
import { api } from '../services/api';

interface EusAiCoreAssistantProps {
  onNavigate: (view: string, query?: string) => void;
  isOpenExternal?: boolean;
  onCloseExternal?: () => void;
}

export const EusAiCoreAssistant: React.FC<EusAiCoreAssistantProps> = ({
  onNavigate,
  isOpenExternal = false,
  onCloseExternal,
}) => {
  const [isOpenInternal, setIsOpenInternal] = useState(false);
  const isOpen = isOpenExternal || isOpenInternal;

  const handleClose = () => {
    setIsOpenInternal(false);
    if (onCloseExternal) onCloseExternal();
  };

  const [inputMsg, setInputMsg] = useState('');
  const [messages, setMessages] = useState<Array<{
    sender: 'user' | 'ai';
    text: string;
    actions?: Array<{ label: string; view: string; query?: string }>;
    products?: any[];
    groups?: any[];
    providers?: any[];
    highlights?: string;
  }>>([
    {
      sender: 'ai',
      text: "👋 Welcome to EUS AI Core! I am your intelligent campus assistant. How can I assist your trading, dorm delivery, or community search today?",
      actions: [
        { label: '🔍 Find a calculator or book', view: 'marketplace', query: 'calculator' },
        { label: '🚀 Need dorm delivery or runner', view: 'services' },
        { label: '🏷️ Help me sell an item', view: 'sell' },
        { label: '👥 Find study guilds', view: 'community' }
      ]
    }
  ]);
  const [loading, setLoading] = useState(false);

  const quickPrompts = [
    "Find me a calculator for exams",
    "Who sells laptops under ETB 20,000?",
    "I need someone to deliver something to my dorm",
    "Help me sell my textbook fast",
    "Find an engineering study group",
    "How do I become a verified seller?"
  ];

  const handleSend = async (textToSend?: string) => {
    const query = textToSend || inputMsg;
    if (!query?.trim() || loading) return;

    const userText = query?.trim();
    setInputMsg('');
    setMessages(prev => [...prev, { sender: 'user', text: userText }]);
    setLoading(true);

    try {
      const res = await api.queryAiAssistant(userText);
      setMessages(prev => [
        ...prev,
        {
          sender: 'ai',
          text: res.reply || "I searched EUS Nexus platform for your request.",
          actions: res.suggestedActions || [],
          products: res.products || [],
          groups: res.groups || [],
          providers: res.providers || [],
          highlights: res.highlights || ''
        }
      ]);
    } catch (err) {
      console.error('AI Assistant Error:', err);
      setMessages(prev => [
        ...prev,
        {
          sender: 'ai',
          text: "I experienced a minor delay connecting to EUS AI Core. I've routed your request to our campus marketplace search.",
          actions: [{ label: 'Browse Marketplace', view: 'marketplace', query: userText }]
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating Trigger Button */}
      {!isOpen && (
        <button
          onClick={() => setIsOpenInternal(true)}
          className="fixed bottom-20 md:bottom-8 right-4 md:right-8 z-50 p-3.5 bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 text-white rounded-2xl shadow-2xl hover:scale-105 active:scale-95 transition-all duration-300 flex items-center gap-2.5 border border-emerald-400/40 group"
          title="Open EUS AI Core Assistant"
        >
          <div className="relative">
            <Sparkles className="w-5 h-5 text-emerald-200 animate-pulse" />
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-emerald-400 rounded-full animate-ping" />
          </div>
          <span className="font-extrabold text-xs tracking-wider uppercase hidden sm:inline-block">EUS AI</span>
        </button>
      )}

      {/* Main Assistant Modal / Drawer */}
      {isOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-[110] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-zinc-950 border border-zinc-800/90 w-full max-w-2xl h-[85vh] sm:h-[650px] rounded-t-3xl sm:rounded-3xl flex flex-col shadow-2xl overflow-hidden animate-fade-in relative">
            
            {/* Modal Header */}
            <div className="p-4 sm:p-5 bg-gradient-to-r from-emerald-950/90 via-zinc-950 to-teal-950/80 border-b border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-zinc-950 shadow-lg shadow-emerald-500/20">
                  <Bot className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-black text-white text-base">EUS AI Core</h3>
                    <span className="px-2 py-0.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-extrabold text-[10px] uppercase tracking-wider rounded-full">
                      v2.5 Intelligence Layer
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400">Campus Marketplace • Services • Community Neural Assistant</p>
                </div>
              </div>
              <button
                onClick={handleClose}
                className="w-9 h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Suggestions Chips */}
            <div className="px-4 py-2 bg-zinc-900/60 border-b border-zinc-800/60 flex items-center gap-2 overflow-x-auto scrollbar-none text-xs">
              <span className="text-emerald-400 font-extrabold flex items-center gap-1 shrink-0 text-[11px] uppercase tracking-wider">
                <Zap className="w-3.5 h-3.5" /> Ask AI:
              </span>
              {quickPrompts.map((prompt, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSend(prompt)}
                  className="px-3 py-1 bg-zinc-800/80 hover:bg-emerald-600/20 text-zinc-300 hover:text-emerald-300 border border-zinc-700/60 hover:border-emerald-500/40 rounded-full shrink-0 transition-colors text-[11px] font-medium"
                >
                  {prompt}
                </button>
              ))}
            </div>

            {/* Message Thread */}
            <div className="flex-1 p-4 overflow-y-auto space-y-4">
              {messages.map((msg, i) => (
                <div
                  key={i}
                  className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'} space-y-2`}
                >
                  <div
                    className={`max-w-[88%] sm:max-w-[80%] p-4 rounded-2xl text-sm leading-relaxed ${
                      msg.sender === 'user'
                        ? 'bg-emerald-600 text-white rounded-br-none shadow-md font-medium'
                        : 'bg-zinc-900 border border-zinc-800 text-zinc-200 rounded-bl-none shadow-inner'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.text}</p>

                    {msg.highlights && (
                      <div className="mt-3 pt-3 border-t border-zinc-800 text-xs text-emerald-400 flex items-center gap-1.5 font-semibold">
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>{msg.highlights}</span>
                      </div>
                    )}

                    {/* Action buttons */}
                    {msg.actions && msg.actions.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2 pt-2 border-t border-zinc-800/80">
                        {msg.actions.map((act, actIdx) => (
                          <button
                            key={actIdx}
                            onClick={() => {
                              handleClose();
                              onNavigate(act.view, act.query);
                            }}
                            className="px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all"
                          >
                            <span>{act.label}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Render inline match cards */}
                  {msg.products && msg.products.length > 0 && (
                    <div className="w-full max-w-[88%] sm:max-w-[80%] bg-zinc-900/90 border border-zinc-800 rounded-2xl p-3 space-y-2">
                      <div className="text-[11px] font-black uppercase text-emerald-400 flex items-center gap-1">
                        <ShoppingBag className="w-3.5 h-3.5" /> Matching Marketplace Listings
                      </div>
                      <div className="grid grid-cols-1 gap-2">
                        {msg.products.map(p => (
                          <div
                            key={p.id}
                            onClick={() => {
                              handleClose();
                              onNavigate('marketplace', p.title);
                            }}
                            className="p-2.5 bg-zinc-950 border border-zinc-800/80 hover:border-emerald-500/50 rounded-xl flex items-center justify-between cursor-pointer transition-all hover:scale-[1.01]"
                          >
                            <div className="truncate pr-2">
                              <p className="text-xs font-bold text-white truncate">{p.title}</p>
                              <p className="text-[10px] text-zinc-400">Seller: {p.sellerName || 'Verified Student'}</p>
                            </div>
                            <span className="text-xs font-black text-emerald-400 shrink-0">ETB {p.price}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {msg.groups && msg.groups.length > 0 && (
                    <div className="w-full max-w-[88%] sm:max-w-[80%] bg-zinc-900/90 border border-zinc-800 rounded-2xl p-3 space-y-2">
                      <div className="text-[11px] font-black uppercase text-teal-400 flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" /> Matching Community Guilds
                      </div>
                      <div className="grid grid-cols-1 gap-2">
                        {msg.groups.map(g => (
                          <div
                            key={g.id}
                            onClick={() => {
                              handleClose();
                              onNavigate('community', g.name);
                            }}
                            className="p-2.5 bg-zinc-950 border border-zinc-800/80 hover:border-teal-500/50 rounded-xl flex items-center justify-between cursor-pointer transition-all hover:scale-[1.01]"
                          >
                            <div>
                              <p className="text-xs font-bold text-white">{g.name}</p>
                              <p className="text-[10px] text-zinc-400">{g.memberCount || g.membersCount || 10}+ Campus Members</p>
                            </div>
                            <span className="text-[11px] font-bold text-teal-400 flex items-center gap-1">
                              Follow Guild <ArrowRight className="w-3 h-3" />
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {msg.providers && msg.providers.length > 0 && (
                    <div className="w-full max-w-[88%] sm:max-w-[80%] bg-zinc-900/90 border border-zinc-800 rounded-2xl p-3 space-y-2">
                      <div className="text-[11px] font-black uppercase text-cyan-400 flex items-center gap-1">
                        <Wrench className="w-3.5 h-3.5" /> Verified Campus Service Runners
                      </div>
                      <div className="grid grid-cols-1 gap-2">
                        {msg.providers.map(sp => (
                          <div
                            key={sp.id}
                            onClick={() => {
                              handleClose();
                              onNavigate('services');
                            }}
                            className="p-2.5 bg-zinc-950 border border-zinc-800/80 hover:border-cyan-500/50 rounded-xl flex items-center justify-between cursor-pointer transition-all hover:scale-[1.01]"
                          >
                            <div>
                              <p className="text-xs font-bold text-white">{sp.title}</p>
                              <p className="text-[10px] text-zinc-400">Type: {sp.serviceType}</p>
                            </div>
                            <span className="text-xs font-black text-cyan-400">ETB {sp.rate}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {loading && (
                <div className="flex items-center gap-2 p-3 bg-zinc-900 border border-zinc-800 text-emerald-400 rounded-2xl w-fit text-xs animate-pulse">
                  <Sparkles className="w-4 h-4 animate-spin" />
                  <span>EUS AI Core is processing your campus request...</span>
                </div>
              )}
            </div>

            {/* Input Bar */}
            <div className="p-3 sm:p-4 bg-zinc-900/80 border-t border-zinc-800 flex items-center gap-2">
              <input
                type="text"
                value={inputMsg}
                onChange={e => setInputMsg(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSend()}
                placeholder="Ask EUS AI anything (e.g., 'Find laptops', 'Deliver food')..."
                className="flex-1 bg-zinc-950 border border-zinc-800 focus:border-emerald-500 rounded-2xl px-4 py-3 text-sm text-white placeholder-zinc-500 focus:outline-none transition-colors"
              />
              <button
                onClick={() => handleSend()}
                disabled={!inputMsg?.trim() || loading}
                className="p-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-2xl font-bold transition-all flex items-center justify-center shrink-0 shadow-lg"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
