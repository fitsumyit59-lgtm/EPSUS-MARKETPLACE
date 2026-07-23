import React, { useState, useEffect, useRef } from 'react';
import { ChatThread, ChatMessage, User } from '../types';
import { api } from '../services/api';

interface ChatViewProps {
  currentUser: User;
  onViewOrder?: (orderId: string) => void;
}

export const ChatView: React.FC<ChatViewProps> = ({ currentUser, onViewOrder }) => {
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeThread, setActiveThread] = useState<ChatThread | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessageText, setNewMessageText] = useState('');
  const [isSending, setIsSending] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const loadThreads = async () => {
    try {
      const data = await api.getChats();
      setThreads(data);
      if (data.length > 0 && !activeThread) {
        setActiveThread(data[0]);
      }
    } catch (err) {
      console.error('Error loading chat threads:', err);
    }
  };

  const loadMessages = async (chatId: string) => {
    try {
      const data = await api.getChatMessages(chatId);
      setMessages(data);
      scrollToBottom();
    } catch (err) {
      console.error('Error loading messages:', err);
    }
  };

  useEffect(() => {
    loadThreads();
  }, []);

  useEffect(() => {
    if (activeThread) {
      loadMessages(activeThread.id);
    }
  }, [activeThread?.id]);

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessageText.trim() || !activeThread) return;

    setIsSending(true);
    try {
      const sent = await api.sendMessage(activeThread.id, { text: newMessageText });
      setMessages((prev) => [...prev, sent]);
      setNewMessageText('');
      scrollToBottom();
      loadThreads();
    } catch (err) {
      console.error('Error sending message:', err);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="bg-zinc-950 rounded-2xl shadow-level-1 border border-zinc-800 overflow-hidden h-[78vh] flex flex-col md:flex-row pb-16 md:pb-0 animate-fade-in text-zinc-100">
      {/* Threads Sidebar */}
      <div className="w-full md:w-80 border-r border-zinc-800 flex flex-col h-full bg-zinc-950">
        <div className="p-4 border-b border-zinc-800 bg-zinc-900">
          <h2 className="font-bold text-[18px] text-emerald-400">Campus Messages</h2>
          <p className="text-[12px] text-zinc-400">Real-time buyer & seller chats</p>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-zinc-800/60">
          {threads.length === 0 ? (
            <div className="p-6 text-center text-[13px] text-zinc-400">
              No message threads yet. Start a chat from any product listing.
            </div>
          ) : (
            threads.map((t) => (
              <div
                key={t.id}
                onClick={() => setActiveThread(t)}
                className={`p-3.5 flex items-center gap-3 cursor-pointer transition-colors ${
                  activeThread?.id === t.id ? 'bg-zinc-800/80 border-l-4 border-emerald-500' : 'hover:bg-zinc-800/40'
                }`}
              >
                <img
                  src={t.productPhoto}
                  alt={t.productName}
                  className="w-12 h-12 rounded-lg object-cover"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-baseline">
                    <h3 className="font-bold text-[13px] text-zinc-100 truncate">
                      {currentUser.id === t.buyerId ? t.sellerName : t.buyerName}
                    </h3>
                  </div>
                  <p className="text-[12px] text-emerald-400 font-semibold truncate">
                    {t.productName}
                  </p>
                  <p className="text-[11px] text-zinc-400 truncate mt-0.5">{t.lastMessage}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Active Conversation Area */}
      {activeThread ? (
        <div className="flex-1 flex flex-col h-full bg-zinc-950">
          {/* Header */}
          <div className="p-4 border-b border-zinc-800 flex justify-between items-center bg-zinc-900">
            <div className="flex items-center gap-3">
              <img
                src={activeThread.productPhoto}
                alt={activeThread.productName}
                className="w-10 h-10 rounded-lg object-cover"
              />
              <div>
                <h3 className="font-bold text-[15px] text-zinc-100">
                  {currentUser.id === activeThread.buyerId
                    ? activeThread.sellerName
                    : activeThread.buyerName}
                </h3>
                <p className="text-[12px] text-emerald-400 font-semibold">
                  {activeThread.productName} ({activeThread.productPrice} ETB)
                </p>
              </div>
            </div>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-[#0A0A0C]">
            {messages.map((m) => {
              const isMe = m.senderId === currentUser.id;
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[75%] p-3 rounded-2xl text-[14px] shadow-sm ${
                      isMe
                        ? 'bg-emerald-600 text-white rounded-br-none'
                        : 'bg-zinc-900 text-zinc-100 border border-zinc-800 rounded-bl-none'
                    }`}
                  >
                    <p>{m.text}</p>
                    {m.orderId && (
                      <button
                        onClick={() => onViewOrder && onViewOrder(m.orderId!)}
                        className="mt-2 block px-2.5 py-1 bg-amber-400 text-zinc-950 rounded-lg text-[11px] font-bold"
                      >
                        View Order #{m.orderId}
                      </button>
                    )}
                  </div>
                  <span className="text-[10px] text-zinc-500 mt-1 px-1">
                    {new Date(m.timestamp).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Box */}
          <form
            onSubmit={handleSendMessage}
            className="p-3 border-t border-zinc-800 flex items-center gap-2 bg-zinc-950"
          >
            <input
              type="text"
              value={newMessageText}
              onChange={(e) => setNewMessageText(e.target.value)}
              placeholder="Type your message to seller..."
              className="flex-1 p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-[14px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={isSending || !newMessageText.trim()}
              className="p-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl disabled:opacity-50 transition-transform active:scale-95 shadow-md emerald-glow"
            >
              <span className="material-symbols-outlined text-[20px]">send</span>
            </button>
          </form>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-zinc-400 text-[14px]">
          Select a conversation from the left to start messaging.
        </div>
      )}
    </div>
  );
};
