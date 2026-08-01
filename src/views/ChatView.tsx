import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { saveViewState, getViewState, saveFormDraft, getFormDraft, syncUrlParams } from '../services/navigationState';
import { User, ChatThread, ChatMessage, ShareableItem } from '../types';
import { api } from '../services/api';
import { ChatSidebar } from '../components/chat/ChatSidebar';
import { ChatHeader } from '../components/chat/ChatHeader';
import { ChatMessageBubble } from '../components/chat/ChatMessageBubble';
import { ChatMessageComposer } from '../components/chat/ChatMessageComposer';
import { ChatInfoPanel } from '../components/chat/ChatInfoPanel';
import { ChatSearchModal } from '../components/chat/ChatSearchModal';
import { ChatPollModal } from '../components/chat/ChatPollModal';
import { ChatAiModal } from '../components/chat/ChatAiModal';
import { X, Phone, Video, Mic, Plus, Users, Hash, Shield, Search, Wrench, CheckCircle2, Megaphone } from 'lucide-react';

interface ChatViewProps {
  currentUser: User;
  onViewOrder: () => void;
  onViewUserProfile: (id: string) => void;
  onMobileThreadChange?: (isOpen: boolean) => void;
  initialThread?: ChatThread | null;
  onOpenSharedItem?: (item: ShareableItem) => void;
}

export const ChatView: React.FC<ChatViewProps> = ({ 
  currentUser, 
  onViewOrder, 
  onViewUserProfile, 
  onMobileThreadChange, 
  initialThread,
  onOpenSharedItem 
}) => {
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeThread, setActiveThread] = useState<ChatThread | null>(initialThread || null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState<string>('');
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isTyping, setIsTyping] = useState<boolean>(false);
  const [showInfoPanel, setShowInfoPanel] = useState<boolean>(false);
  const [replyingToMsg, setReplyingToMsg] = useState<ChatMessage | null>(null);

  // Modals state
  const [showNewChatModal, setShowNewChatModal] = useState<boolean>(false);
  const [newChatTab, setNewChatTab] = useState<'direct' | 'group'>('direct');
  const [allUsers, setAllUsers] = useState<User[]>([]);

  // Modals state: Search, Poll, AI
  const [showSearchModal, setShowSearchModal] = useState<boolean>(false);
  const [showPollModal, setShowPollModal] = useState<boolean>(false);
  const [showAiModal, setShowAiModal] = useState<boolean>(false);

  // Lightbox
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // Call Modal state
  const [activeCall, setActiveCall] = useState<{ type: 'audio' | 'video'; peerName: string; peerAvatar: string } | null>(null);

  // Group creation state
  const [groupName, setGroupName] = useState('');
  const [selectedGroupMembers, setSelectedGroupMembers] = useState<string[]>([]);
  const [createGroupLoading, setCreateGroupLoading] = useState(false);

  // Service Escrow Payout Modal state
  const [showPayoutModal, setShowPayoutModal] = useState(false);
  const [serviceRequest, setServiceRequest] = useState<any>(null);
  const [ownerAccounts, setOwnerAccounts] = useState<any[]>([]);
  const [selectedAccount, setSelectedAccount] = useState<string>('');
  const [txnReference, setTxnReference] = useState('');
  const [submittingPayout, setSubmittingPayout] = useState(false);
  const [payoutError, setPayoutError] = useState('');
  const [successPayoutMessage, setSuccessPayoutMessage] = useState('');

  // Service Complaints Modal state
  const [showComplaintModal, setShowComplaintModal] = useState(false);
  const [complaintReason, setComplaintReason] = useState('');
  const [complaintDesc, setComplaintDesc] = useState('');
  const [submittingComplaint, setSubmittingComplaint] = useState(false);
  const [complaintError, setComplaintError] = useState('');
  const [complaintSuccess, setComplaintSuccess] = useState('');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialThread) {
      setActiveThread(initialThread);
    }
  }, [initialThread]);

  // Sync active thread ID to URL search params
  useEffect(() => {
    if (activeThread?.id) {
      syncUrlParams({ threadId: activeThread.id }, true);
      saveViewState('chats_view_state', { activeThreadId: activeThread.id });
    }
  }, [activeThread?.id]);

  // Notify parent component about mobile thread state
  useEffect(() => {
    if (onMobileThreadChange) {
      onMobileThreadChange(Boolean(activeThread));
    }
  }, [activeThread, onMobileThreadChange]);

  // Auto-scroll to bottom of messages
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Load chat threads
  const loadThreads = async () => {
    try {
      setLoading(true);
      const res = await api.getChats();
      setThreads(res || []);

      if (res && res.length > 0 && !activeThread) {
        const savedState = getViewState<{ activeThreadId: string }>('chats_view_state');
        if (savedState?.activeThreadId) {
          const matched = res.find((t: ChatThread) => t.id === savedState.activeThreadId);
          if (matched) setActiveThread(matched);
        }
      }
    } catch (err) {
      console.error('Failed to load chats:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadThreads();
  }, []);

  // Fetch messages when activeThread changes
  const loadMessages = async () => {
    if (!activeThread?.id) return;
    try {
      const res = await api.getChatMessages(activeThread.id);
      setMessages(res || []);
    } catch (err) {
      console.error('Failed to load messages:', err);
    }
  };

  useEffect(() => {
    if (activeThread?.id) {
      loadMessages();
    }
  }, [activeThread?.id]);

  // Real-time SSE Stream & Polling
  useEffect(() => {
    let unsubscribeStream: (() => void) | undefined;
    if (activeThread?.id) {
      unsubscribeStream = api.startMessageStream((event: string, data: any) => {
        if (event === 'new_message' && data && data.chatId === activeThread.id) {
          setMessages((prev) => {
            if (prev.some((m) => m.id === data.id)) return prev;
            return [...prev, data];
          });
        }
      });
    }

    const intervalId = setInterval(() => {
      if (activeThread?.id) {
        loadMessages();
      }
      loadThreads();
    }, 4000);

    return () => {
      if (unsubscribeStream) unsubscribeStream();
      clearInterval(intervalId);
    };
  }, [activeThread?.id]);

  // Fetch linked service request & bank accounts when payout/complaint opens
  useEffect(() => {
    if (activeThread?.requestId && (showPayoutModal || showComplaintModal)) {
      loadServiceDetails(activeThread.requestId);
      fetchOwnerAccounts();
    }
  }, [activeThread?.requestId, showPayoutModal, showComplaintModal]);

  const loadServiceDetails = async (reqId: string) => {
    try {
      const s = await api.getServiceRequestById(reqId);
      setServiceRequest(s);
    } catch (err) {
      console.error('Failed to fetch service request:', err);
    }
  };

  const fetchOwnerAccounts = async () => {
    try {
      const accs = await api.getOwnerAccounts();
      setOwnerAccounts(accs || []);
      if (accs && accs.length > 0) {
        setSelectedAccount(accs[0].id);
      }
    } catch (err) {
      console.error('Failed to fetch bank accounts:', err);
    }
  };

  // Helper role badge
  const getUserRoleBadge = (userId: string) => {
    if (userId === 'u-owner' || userId === 'user_owner') return { label: 'Campus Owner', isOwner: true };
    if (userId === 'u-admin' || userId === 'user_admin') return { label: 'Campus Admin', isOwner: false };
    return null;
  };

  // Handlers
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread?.id || (!inputMessage.trim() && !selectedImage)) return;

    const textToSend = inputMessage.trim();
    const imgToSend = selectedImage;

    // Reset composer state
    setInputMessage('');
    setSelectedImage(null);
    const replyTarget = replyingToMsg;
    setReplyingToMsg(null);

    // Optimistic UI update
    const tempMsg: ChatMessage = {
      id: `temp-${Date.now()}`,
      chatId: activeThread.id,
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderAvatar: currentUser.avatar,
      text: textToSend,
      imageUrl: imgToSend || undefined,
      replyToId: replyTarget?.id,
      timestamp: new Date().toISOString(),
      status: 'sending',
    };

    setMessages((prev) => [...prev, tempMsg]);

    try {
      const realMsg = await api.sendMessage(activeThread.id, {
        text: textToSend,
        imageUrl: imgToSend || undefined,
      });

      setMessages((prev) => prev.map((m) => (m.id === tempMsg.id ? realMsg : m)));
      loadThreads();
    } catch (err) {
      console.error('Failed to send message:', err);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCreateGroup = async () => {
    if (!groupName.trim()) return;
    setCreateGroupLoading(true);
    try {
      const newThread = await api.startChat({
        type: 'group',
        name: groupName.trim(),
        participantIds: selectedGroupMembers,
      });
      setThreads((prev) => [newThread, ...prev]);
      setActiveThread(newThread);
      setShowNewChatModal(false);
      setGroupName('');
      setSelectedGroupMembers([]);
    } catch (err) {
      console.error('Failed to create group:', err);
    } finally {
      setCreateGroupLoading(false);
    }
  };

  const handleManualPayoutSubmit = async () => {
    if (!txnReference.trim()) {
      setPayoutError('Please provide a valid transaction reference number.');
      return;
    }

    setSubmittingPayout(true);
    setPayoutError('');
    try {
      const res = await api.submitCompletionPayment(activeThread?.requestId || '', {
        paymentMethodId: selectedAccount,
        transactionReference: txnReference.trim(),
      });

      setSuccessPayoutMessage(res.message || 'Payment confirmation submitted successfully for admin review!');
      loadServiceDetails(activeThread?.requestId || '');

      // Send automated system notification message in chat
      if (activeThread?.id) {
        api.sendMessage(activeThread.id, {
          text: `✅ Completed Service Payout & Submitted Bank Ref: ${txnReference.trim()}`,
        });
      }
    } catch (err: any) {
      setPayoutError(err.message || 'Failed to submit payment confirmation. Please try again.');
    } finally {
      setSubmittingPayout(false);
    }
  };

  const handleLodgeComplaint = async () => {
    if (!complaintReason || !complaintDesc.trim()) {
      setComplaintError('Please select a reason and describe your complaint in detail.');
      return;
    }

    setSubmittingComplaint(true);
    setComplaintError('');
    try {
      const res = await api.lodgeServiceComplaint(activeThread?.requestId || '', {
        reason: complaintReason,
        description: complaintDesc.trim(),
      });

      setComplaintSuccess('Your complaint has been logged and sent to campus admins for investigation.');
      loadServiceDetails(activeThread?.requestId || '');

      if (activeThread?.id) {
        api.sendMessage(activeThread.id, {
          text: `⚠️ Service Complaint Lodged: ${complaintReason}`,
        });
      }
    } catch (err: any) {
      setComplaintError(err.message || 'Failed to submit complaint. Please try again.');
    } finally {
      setSubmittingComplaint(false);
    }
  };

  // Base price & fee calculations
  const basePrice = activeThread?.servicePrice
    ? Number(activeThread.servicePrice)
    : serviceRequest?.budget
    ? Number(serviceRequest.budget)
    : 100;
  const platformFee = Math.round(basePrice * 0.15);
  const totalAmountToPay = basePrice + platformFee;

  return (
    <div className="flex-1 flex h-[calc(100vh-64px)] overflow-hidden bg-zinc-950 font-sans text-zinc-100 relative">
      
      {/* 1. LEFT SIDEBAR: Messaging Hub Conversation List */}
      <ChatSidebar
        currentUser={currentUser}
        threads={threads}
        activeThread={activeThread}
        onSelectThread={(t) => setActiveThread(t)}
        onOpenNewChatModal={async (tab) => {
          setNewChatTab(tab || 'direct');
          setShowNewChatModal(true);
          try {
            const users = await api.getAllUsers();
            setAllUsers(users.filter((u: User) => u.id !== currentUser.id));
          } catch (err) {
            console.error(err);
          }
        }}
        allUsers={allUsers}
        loading={loading}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        getUserRoleBadge={getUserRoleBadge}
      />

      {/* 2. MIDDLE MAIN PANE: Active Chat Conversation */}
      <div className={`flex-1 flex flex-col min-w-0 bg-zinc-950 ${activeThread ? 'flex' : 'hidden md:flex'}`}>
        {activeThread ? (
          <>
            {/* Header */}
            <ChatHeader
              activeThread={activeThread}
              currentUser={currentUser}
              onBackMobile={() => setActiveThread(null)}
              onStartCall={(type) =>
                setActiveCall({
                  type,
                  peerName: activeThread.type === 'direct' ? activeThread.otherUser?.name || 'User' : activeThread.name || 'Group',
                  peerAvatar: activeThread.type === 'direct' ? activeThread.otherUser?.avatar || '' : activeThread.avatar || '',
                })
              }
              onOpenSearch={() => setShowSearchModal(true)}
              onToggleInfoPanel={() => setShowInfoPanel(!showInfoPanel)}
              onOpenAiModal={() => setShowAiModal(true)}
              getUserRoleBadge={getUserRoleBadge}
              onViewUserProfile={onViewUserProfile}
              isTyping={isTyping}
            />

            {/* Service Escrow Floating Header Bar (If Service Request Attached) */}
            {activeThread.requestId && (
              <div className="bg-gradient-to-r from-zinc-900 via-amber-950/20 to-zinc-900 border-b border-amber-500/20 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-amber-500/10 text-amber-400 rounded-xl border border-amber-500/20 shrink-0">
                    <Wrench className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] uppercase font-extrabold tracking-widest text-amber-400">Linked Service Escrow</span>
                      <span className="text-[9px] px-2 py-0.5 rounded-full font-bold bg-amber-500/20 text-amber-300">
                        {serviceRequest?.status === 'completed' ? 'Completed' : 'Active Contract'}
                      </span>
                    </div>
                    <h4 className="text-xs font-bold text-white mt-0.5">
                      {activeThread.serviceTitle || serviceRequest?.title || 'Campus Service Contract'}
                    </h4>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => {
                      setSuccessPayoutMessage('');
                      setPayoutError('');
                      setTxnReference('');
                      setShowPayoutModal(true);
                    }}
                    className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs rounded-xl transition-all shadow-md flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Pay Escrow ({totalAmountToPay} ETB)</span>
                  </button>

                  <button
                    onClick={() => {
                      setComplaintSuccess('');
                      setComplaintError('');
                      setComplaintReason('');
                      setComplaintDesc('');
                      setShowComplaintModal(true);
                    }}
                    className="px-3 py-1.5 bg-rose-950/80 hover:bg-rose-900 text-rose-400 border border-rose-800/60 font-bold text-xs rounded-xl transition-all flex items-center gap-1.5"
                  >
                    <Megaphone className="w-3.5 h-3.5" />
                    <span>Lodge Dispute</span>
                  </button>
                </div>
              </div>
            )}

            {/* Messages Scroll Area */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 scrollbar-thin scrollbar-thumb-zinc-800">
              {messages.length === 0 ? (
                <div className="py-16 text-center text-zinc-500 space-y-2">
                  <div className="w-16 h-16 rounded-full bg-zinc-900/80 border border-zinc-800 flex items-center justify-center mx-auto text-emerald-400">
                    <CheckCircle2 className="w-8 h-8 opacity-60" />
                  </div>
                  <h4 className="text-sm font-bold text-zinc-300">Encrypted Campus Conversation</h4>
                  <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                    Messages are protected end-to-end within the EUS Nexus ecosystem. Send a greeting to begin.
                  </p>
                </div>
              ) : (
                messages.map((msg, index) => {
                  const isMe = msg.senderId === currentUser.id;
                  const showAvatar = index === 0 || messages[index - 1]?.senderId !== msg.senderId;

                  return (
                    <ChatMessageBubble
                      key={msg.id}
                      msg={msg}
                      isMe={isMe}
                      showAvatar={showAvatar}
                      currentUser={currentUser}
                      activeThread={activeThread}
                      getUserRoleBadge={getUserRoleBadge}
                      onReplyTo={(m) => setReplyingToMsg(m)}
                      onOpenSharedItem={onOpenSharedItem}
                      onImageClick={(url) => setLightboxImage(url)}
                    />
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Composer */}
            <ChatMessageComposer
              inputMessage={inputMessage}
              setInputMessage={(val) => {
                setInputMessage(val);
                saveFormDraft(`chat_msg_draft_${activeThread.id}`, val);
              }}
              onSendMessage={handleSendMessage}
              selectedImage={selectedImage}
              setSelectedImage={setSelectedImage}
              onImageUpload={handleImageUpload}
              fileInputRef={fileInputRef}
              isTyping={isTyping}
              onTyping={(e) => {
                setInputMessage(e.target.value);
                saveFormDraft(`chat_msg_draft_${activeThread.id}`, e.target.value);
                if (activeThread?.id) {
                  api.sendTypingStatus(activeThread.id);
                }
              }}
              replyingToMsg={replyingToMsg}
              onCancelReply={() => setReplyingToMsg(null)}
              onOpenPollModal={() => setShowPollModal(true)}
              onOpenAiModal={() => setShowAiModal(true)}
            />
          </>
        ) : (
          /* Empty State when no conversation selected on desktop */
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-zinc-500 space-y-4">
            <div className="w-20 h-20 rounded-3xl bg-zinc-900/90 border border-zinc-800/80 flex items-center justify-center text-emerald-400 shadow-2xl">
              <Shield className="w-10 h-10 opacity-70" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white">Select a Conversation</h3>
              <p className="text-xs text-zinc-400 max-w-sm mt-1">
                Choose a direct message, group, or official channel from the left panel to start messaging.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* 3. RIGHT SIDEBAR / DRAWER: Shared Content Hub & Info Panel */}
      {activeThread && showInfoPanel && (
        <ChatInfoPanel
          activeThread={activeThread}
          messages={messages}
          onClose={() => setShowInfoPanel(false)}
          onViewUserProfile={onViewUserProfile}
          onOpenSharedItem={onOpenSharedItem}
          getUserRoleBadge={getUserRoleBadge}
          serviceRequest={serviceRequest}
        />
      )}

      {/* MODALS */}

      {/* SEARCH IN CONVERSATION MODAL */}
      <ChatSearchModal
        isOpen={showSearchModal}
        onClose={() => setShowSearchModal(false)}
        messages={messages}
        onSelectMessage={(msgId) => {
          const el = document.getElementById(`msg-${msgId}`);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }}
      />

      {/* GROUP POLL CREATION MODAL */}
      <ChatPollModal
        isOpen={showPollModal}
        onClose={() => setShowPollModal(false)}
        onCreatePoll={(question, options) => {
          if (activeThread?.id) {
            api.sendMessage(activeThread.id, {
              text: `📊 Poll: ${question}\nOptions:\n${options.map((o, i) => `${i + 1}. ${o}`).join('\n')}`,
            });
          }
        }}
      />

      {/* AI THREAD ASSISTANT MODAL */}
      <ChatAiModal
        isOpen={showAiModal}
        onClose={() => setShowAiModal(false)}
        messages={messages}
        threadName={activeThread?.name || activeThread?.otherUser?.name || 'Chat'}
      />

      {/* IMAGE LIGHTBOX MODAL */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 bg-black/95 backdrop-blur-xl z-50 flex items-center justify-center p-4 cursor-zoom-out"
        >
          <img src={lightboxImage} className="max-w-full max-h-[90vh] object-contain rounded-2xl shadow-2xl" alt="Full view" />
          <button
            onClick={() => setLightboxImage(null)}
            className="absolute top-6 right-6 p-3 bg-zinc-900/80 hover:bg-zinc-800 text-white rounded-full border border-zinc-700 shadow-xl"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
      )}

      {/* AUDIO / VIDEO CALL MODAL */}
      {activeCall && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-xl z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-8 max-w-sm w-full text-center space-y-6 shadow-2xl">
            <div className="relative w-24 h-24 mx-auto rounded-full overflow-hidden border-4 border-emerald-500/40 shadow-xl">
              <img src={activeCall.peerAvatar || 'https://ui-avatars.com/api/?name=User'} className="w-full h-full object-cover" alt="" />
              <div className="absolute inset-0 bg-emerald-500/10 animate-pulse"></div>
            </div>

            <div>
              <h3 className="text-lg font-black text-white">{activeCall.peerName}</h3>
              <p className="text-xs text-emerald-400 font-bold animate-pulse mt-1">
                Calling ({activeCall.type === 'video' ? 'HD Video' : 'Encrypted Voice'})...
              </p>
            </div>

            <div className="flex items-center justify-center gap-4 pt-4">
              <button
                onClick={() => setActiveCall(null)}
                className="p-4 bg-rose-600 hover:bg-rose-500 text-white rounded-full shadow-lg hover:scale-110 transition-transform"
              >
                <Phone className="w-6 h-6 rotate-[135deg]" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* NEW CHAT MODAL */}
      <AnimatePresence>
        {showNewChatModal && (
          <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-md overflow-hidden flex flex-col max-h-[85vh] shadow-2xl"
            >
              <div className="p-5 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/40">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20">
                    <Users className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-bold text-white">Start New Conversation</h3>
                </div>
                <button onClick={() => setShowNewChatModal(false)} className="p-1.5 text-zinc-400 hover:text-white rounded-xl hover:bg-zinc-900">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Tabs */}
              <div className="p-3 border-b border-zinc-800/80 flex gap-2 bg-zinc-900/20">
                <button
                  onClick={() => setNewChatTab('direct')}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
                    newChatTab === 'direct' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Direct Message
                </button>
                <button
                  onClick={() => setNewChatTab('group')}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${
                    newChatTab === 'group' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  New Group / Channel
                </button>
              </div>

              {/* Body */}
              <div className="p-4 flex-1 overflow-y-auto space-y-3">
                {newChatTab === 'direct' ? (
                  <div className="space-y-2">
                    {allUsers.map((u) => (
                      <div
                        key={u.id}
                        onClick={async () => {
                          setShowNewChatModal(false);
                          const t = await api.startDirectChat(u.id);
                          setThreads((prev) => [t, ...prev.filter((x) => x.id !== t.id)]);
                          setActiveThread(t);
                        }}
                        className="p-3 bg-zinc-900/60 hover:bg-zinc-800 border border-zinc-800/80 rounded-2xl cursor-pointer flex items-center gap-3 transition-all"
                      >
                        <img src={u.avatar} className="w-10 h-10 rounded-full object-cover border border-zinc-700" alt="" />
                        <div>
                          <h4 className="text-xs font-bold text-white">{u.name}</h4>
                          <p className="text-[10px] text-zinc-400">{u.department || 'Campus Student'}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-zinc-300 mb-1">Group Name</label>
                      <input
                        type="text"
                        value={groupName}
                        onChange={(e) => setGroupName(e.target.value)}
                        placeholder="e.g. Computer Science Guild 2027"
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-zinc-300 mb-1.5">Select Initial Members</label>
                      <div className="space-y-1.5 max-h-48 overflow-y-auto">
                        {allUsers.map((u) => {
                          const isSel = selectedGroupMembers.includes(u.id);
                          return (
                            <div
                              key={u.id}
                              onClick={() => {
                                setSelectedGroupMembers((prev) =>
                                  isSel ? prev.filter((i) => i !== u.id) : [...prev, u.id]
                                );
                              }}
                              className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                                isSel ? 'bg-emerald-500/10 border-emerald-500/40 text-white' : 'bg-zinc-900/60 border-zinc-800/80 text-zinc-300'
                              }`}
                            >
                              <div className="flex items-center gap-2">
                                <img src={u.avatar} className="w-7 h-7 rounded-full object-cover" alt="" />
                                <span className="text-xs font-bold">{u.name}</span>
                              </div>
                              {isSel && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      onClick={handleCreateGroup}
                      disabled={!groupName.trim() || createGroupLoading}
                      className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-lg transition-all"
                    >
                      {createGroupLoading ? 'Creating Group...' : 'Create Group Chat'}
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SERVICE PAYOUT MODAL */}
      <AnimatePresence>
        {showPayoutModal && (
          <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh] shadow-2xl"
            >
              <div className="p-5 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/30">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20">
                    <Wrench className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Service Escrow & Manual Deposit</h3>
                    <p className="text-[10px] text-zinc-400">Complete service contract payment via bank deposit</p>
                  </div>
                </div>
                <button onClick={() => setShowPayoutModal(false)} className="p-1.5 text-zinc-400 hover:text-white rounded-xl hover:bg-zinc-900">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-4">
                <div className="bg-zinc-900/60 p-4 rounded-2xl border border-zinc-800 space-y-2">
                  <span className="text-[10px] uppercase font-bold text-zinc-500">Service Fee Breakdown</span>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-zinc-400">Base Cost:</span>
                    <span className="text-white font-bold">{basePrice} ETB</span>
                  </div>
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-zinc-400">Platform Fee (15%):</span>
                    <span className="text-amber-400 font-bold">+{platformFee} ETB</span>
                  </div>
                  <div className="h-px bg-zinc-800 my-1"></div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-zinc-300 font-bold">Total Deposit Due:</span>
                    <span className="text-emerald-400 font-extrabold">{totalAmountToPay} ETB</span>
                  </div>
                </div>

                {successPayoutMessage ? (
                  <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs rounded-2xl flex items-start gap-2">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <div>
                      <span className="font-bold">Deposit Submitted!</span>
                      <p className="text-[11px] text-zinc-300 mt-1">{successPayoutMessage}</p>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-zinc-300">Destination Bank Account</label>
                      <select
                        value={selectedAccount}
                        onChange={(e) => setSelectedAccount(e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                      >
                        {ownerAccounts.map((acc) => (
                          <option key={acc.id} value={acc.id}>
                            {acc.providerName} — {acc.accountNumber} ({acc.accountHolder})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-zinc-300">Transaction Reference / Ref Number</label>
                      <input
                        type="text"
                        value={txnReference}
                        onChange={(e) => setTxnReference(e.target.value)}
                        placeholder="e.g. CBE-TXN-987654 or Telebirr ID"
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    {payoutError && (
                      <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 p-2.5 rounded-xl">{payoutError}</p>
                    )}
                  </>
                )}
              </div>

              <div className="p-4 border-t border-zinc-800 flex justify-end gap-2 bg-zinc-900/20">
                <button
                  onClick={() => setShowPayoutModal(false)}
                  className="px-4 py-2 bg-zinc-900 text-zinc-400 hover:text-white text-xs font-bold rounded-xl"
                >
                  {successPayoutMessage ? 'Close' : 'Cancel'}
                </button>
                {!successPayoutMessage && (
                  <button
                    onClick={handleManualPayoutSubmit}
                    disabled={submittingPayout || ownerAccounts.length === 0}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-lg transition-colors flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Confirm & Send
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* SERVICE COMPLAINT MODAL */}
      <AnimatePresence>
        {showComplaintModal && (
          <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-md overflow-hidden flex flex-col max-h-[90vh] shadow-2xl"
            >
              <div className="p-5 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/30">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-rose-500/10 text-rose-400 rounded-xl border border-rose-500/20">
                    <Megaphone className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Lodge Service Dispute</h3>
                    <p className="text-[10px] text-zinc-400">Report service contract issues to admins</p>
                  </div>
                </div>
                <button onClick={() => setShowComplaintModal(false)} className="p-1.5 text-zinc-400 hover:text-white rounded-xl hover:bg-zinc-900">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                {complaintSuccess ? (
                  <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs rounded-2xl flex items-start gap-2">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <div>
                      <span className="font-bold">Dispute Filed</span>
                      <p className="text-[11px] text-zinc-300 mt-1">{complaintSuccess}</p>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-zinc-300">Reason for Dispute</label>
                      <select
                        value={complaintReason}
                        onChange={(e) => setComplaintReason(e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-rose-500"
                      >
                        <option value="">Select a reason...</option>
                        <option value="Incomplete Work">Incomplete Work</option>
                        <option value="Poor Quality">Poor Quality / Substandard</option>
                        <option value="Late Delivery">Late Delivery / Missed Deadline</option>
                        <option value="Non-Payment">Non-Payment / Escrow Issue</option>
                        <option value="Other">Other Issues</option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-zinc-300">Description of Issue</label>
                      <textarea
                        rows={3}
                        value={complaintDesc}
                        onChange={(e) => setComplaintDesc(e.target.value)}
                        placeholder="Provide relevant details for campus admins to review..."
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-rose-500 resize-none"
                      />
                    </div>

                    {complaintError && (
                      <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 p-2.5 rounded-xl">{complaintError}</p>
                    )}
                  </>
                )}
              </div>

              <div className="p-4 border-t border-zinc-800 flex justify-end gap-2 bg-zinc-900/20">
                <button
                  onClick={() => setShowComplaintModal(false)}
                  className="px-4 py-2 bg-zinc-900 text-zinc-400 hover:text-white text-xs font-bold rounded-xl"
                >
                  {complaintSuccess ? 'Close' : 'Cancel'}
                </button>
                {!complaintSuccess && (
                  <button
                    onClick={handleLodgeComplaint}
                    disabled={submittingComplaint}
                    className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl shadow-lg transition-colors flex items-center gap-1.5"
                  >
                    <Megaphone className="w-4 h-4" /> Submit Complaint
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
};
