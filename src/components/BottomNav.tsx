import React, { useState } from 'react';
import { User } from '../types';
import { AnimatePresence, motion } from 'motion/react';

interface BottomNavProps {
  currentUser: User | null;
  activeView: string;
  onNavigate: (view: string) => void;
  unreadChatsCount?: number;
  onOpenClipUpload?: () => void;
  anonymousAdmin?: boolean;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  currentUser,
  activeView,
  onNavigate,
  unreadChatsCount = 0,
  onOpenClipUpload,
  anonymousAdmin = false,
}) => {
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  const triggerHaptic = () => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(8);
      } catch {
        // Ignore
      }
    }
  };

  const handleNav = (view: string) => {
    triggerHaptic();
    setIsSheetOpen(false);
    onNavigate(view);
  };

  const handleProfileNav = () => {
    triggerHaptic();
    setIsSheetOpen(false);
    if (!currentUser) {
      onNavigate('profile');
      return;
    }
    const isRealAdmin = (currentUser.role === 'admin' || currentUser.role === 'owner') && !anonymousAdmin;
    onNavigate(isRealAdmin ? 'admin' : 'profile');
  };

  return (
    <>
      <nav
        className="md:hidden fixed bottom-0 left-0 w-full flex justify-between items-center px-2 pt-2 pb-1 glass-panel shadow-[0_-8px_32px_rgba(0,0,0,0.4)] border-t border-zinc-800/80 z-50"
        style={{ paddingBottom: 'calc(8px + env(safe-area-inset-bottom, 0px))' }}
      >
        {/* 🏠 Home */}
        <button
          onClick={() => handleNav('home')}
          className={`flex flex-col items-center justify-center min-w-[56px] min-h-[44px] px-2 py-1 rounded-xl transition-all active-press premium-hover ${
            activeView === 'home'
              ? 'text-emerald-400'
              : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <div className={`relative p-1 rounded-xl ${activeView === 'home' ? 'bg-emerald-500/15 border border-emerald-500/20 shadow-level-1' : ''}`}>
            <span
              className={`material-symbols-outlined text-[24px] ${activeView === 'home' ? 'fill' : ''}`}
            >
              home
            </span>
          </div>
          <span className="text-[10px] font-bold mt-0.5 tracking-tight">Home</span>
        </button>

        {/* 👥 Community */}
        <button
          onClick={() => handleNav('community')}
          className={`flex flex-col items-center justify-center min-w-[48px] min-h-[44px] px-1 py-1 rounded-xl transition-all active-press premium-hover ${
            activeView === 'community'
              ? 'text-emerald-400'
              : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
           <div className={`relative p-1 rounded-xl ${activeView === 'community' ? 'bg-emerald-500/15 border border-emerald-500/20 shadow-level-1' : ''}`}>
            <span
              className={`material-symbols-outlined text-[24px] ${activeView === 'community' ? 'fill' : ''}`}
            >
              groups
            </span>
          </div>
          <span className="text-[10px] font-bold mt-0.5 tracking-tight">Community</span>
        </button>

        {/* ➕ Floating Quick Create Action Button */}
        <button
          onClick={() => {
            triggerHaptic();
            setIsSheetOpen(true);
          }}
          className="relative flex flex-col items-center justify-center -mt-6 w-14 h-14 bg-emerald-500 text-zinc-950 rounded-[22px] shadow-level-2 border-[3px] border-zinc-950 active-press transition-all hover:scale-105 premium-hover z-10 before:absolute before:-inset-1.5 before:bg-emerald-500/20 before:rounded-[26px] before:-z-10 before:animate-pulse"
          title="Create"
        >
          <span className={`material-symbols-outlined text-[28px] transition-transform duration-300 ${isSheetOpen ? 'rotate-45' : ''}`}>add</span>
        </button>

        {/* 🛒 Nexus */}
        <button
          onClick={() => handleNav('search')}
          className={`flex flex-col items-center justify-center min-w-[56px] min-h-[44px] px-2 py-1 rounded-xl transition-all active-press premium-hover ${
            activeView === 'search' || activeView === 'explore'
               ? 'text-emerald-400'
              : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <div className={`relative p-1 rounded-xl ${(activeView === 'search' || activeView === 'explore') ? 'bg-emerald-500/15 border border-emerald-500/20 shadow-level-1' : ''}`}>
            <span
              className={`material-symbols-outlined text-[24px] ${(activeView === 'search' || activeView === 'explore') ? 'fill' : ''}`}
            >
              storefront
            </span>
          </div>
          <span className="text-[10px] font-bold mt-0.5 tracking-tight">Nexus</span>
        </button>

        {/* 💬 Chats */}
        <button
          onClick={() => handleNav('chats')}
          className={`flex flex-col items-center justify-center min-w-[56px] min-h-[44px] px-2 py-1 rounded-xl transition-all active-press premium-hover ${
            activeView === 'chats'
               ? 'text-emerald-400'
              : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
           <div className={`relative p-1 rounded-xl ${activeView === 'chats' ? 'bg-emerald-500/15 border border-emerald-500/20 shadow-level-1' : ''}`}>
            <span
              className={`material-symbols-outlined text-[24px] ${activeView === 'chats' ? 'fill' : ''}`}
            >
              chat_bubble
            </span>
            {unreadChatsCount > 0 && (
              <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full animate-pulse border border-zinc-950 shadow-md shadow-red-500/30" />
            )}
          </div>
          <span className="text-[10px] font-bold mt-0.5 tracking-tight">Chats</span>
        </button>

        {/* 👤 Profile */}
        <button
          onClick={handleProfileNav}
          className={`flex flex-col items-center justify-center min-w-[56px] min-h-[44px] px-2 py-1 rounded-xl transition-all active-press premium-hover ${
            activeView === 'profile' || (activeView === 'admin' && !anonymousAdmin)
               ? 'text-emerald-400'
              : 'text-zinc-500 hover:text-zinc-300'
          }`}
        >
          <div className={`relative p-1 rounded-xl ${(activeView === 'profile' || (activeView === 'admin' && !anonymousAdmin)) ? 'bg-emerald-500/15 border border-emerald-500/20 shadow-level-1' : ''}`}>
            <span
              className={`material-symbols-outlined text-[24px] ${(activeView === 'profile' || (activeView === 'admin' && !anonymousAdmin)) ? 'fill' : ''}`}
            >
              {(currentUser?.role === 'admin' || currentUser?.role === 'owner') && !anonymousAdmin ? 'admin_panel_settings' : 'account_circle'}
            </span>
          </div>
          <span className="text-[10px] font-bold mt-0.5 tracking-tight">
            {(currentUser?.role === 'admin' || currentUser?.role === 'owner') && !anonymousAdmin 
               ? (currentUser.role === 'owner' ? 'Nexus HQ' : 'Admin') 
               : 'Profile'}
          </span>
        </button>
      </nav>
      {/* Creation Action Sheet */}
      <AnimatePresence>
        {isSheetOpen && (
          <div className="fixed inset-0 z-[120] md:hidden">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setIsSheetOpen(false)}
            />
            
            {/* Sheet */}
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="absolute bottom-0 left-0 w-full bg-zinc-950 border-t border-zinc-800 rounded-t-3xl pb-8"
              style={{ paddingBottom: 'calc(32px + env(safe-area-inset-bottom, 0px))' }}
            >
              <div className="p-4 flex flex-col items-center">
                <div className="w-12 h-1.5 bg-zinc-800 rounded-full mb-6" />
                
                <h3 className="text-white font-bold text-lg mb-6 w-full text-left px-2">Create New</h3>
                
                <div className="flex flex-col gap-3 w-full">
                  <button
                    onClick={() => handleNav('sell')}
                    className="flex items-center gap-4 p-4 rounded-2xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 transition-colors text-left"
                  >
                    <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400">
                      <span className="material-symbols-outlined text-2xl">storefront</span>
                    </div>
                    <div>
                      <h4 className="text-white font-bold">Sell an Item</h4>
                      <p className="text-xs text-zinc-400">List a product on the EUS marketplace</p>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      console.log('Upload a clip button clicked in BottomNav, calling onOpenClipUpload');
                      setIsSheetOpen(false);
                      if (onOpenClipUpload) onOpenClipUpload();
                    }}
                    className="flex items-center gap-4 p-4 rounded-2xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 transition-colors text-left"
                  >
                    <div className="w-12 h-12 rounded-full bg-purple-500/20 flex items-center justify-center text-purple-400">
                      <span className="material-symbols-outlined text-2xl">movie_filter</span>
                    </div>
                    <div>
                      <h4 className="text-white font-bold">Upload a Clip</h4>
                      <p className="text-xs text-zinc-400">Share a vertical video with the community</p>
                    </div>
                  </button>

                  <button
                    onClick={() => handleNav('community')}
                    className="flex items-center gap-4 p-4 rounded-2xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 transition-colors text-left"
                  >
                    <div className="w-12 h-12 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400">
                      <span className="material-symbols-outlined text-2xl">forum</span>
                    </div>
                    <div>
                      <h4 className="text-white font-bold">Community Post</h4>
                      <p className="text-xs text-zinc-400">Share updates, ask questions, or start a discussion</p>
                    </div>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
