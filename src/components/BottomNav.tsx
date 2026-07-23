import React from 'react';
import { User } from '../types';

interface BottomNavProps {
  currentUser: User;
  activeView: string;
  onNavigate: (view: string) => void;
  unreadChatsCount?: number;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  currentUser,
  activeView,
  onNavigate,
  unreadChatsCount = 0,
}) => {
  return (
    <nav className="md:hidden fixed bottom-0 left-0 w-full flex justify-around items-center py-2 px-2 bg-zinc-950/95 backdrop-blur-xl z-50 shadow-2xl border-t border-zinc-800">
      {/* Home */}
      <button
        onClick={() => onNavigate('home')}
        className={`flex flex-col items-center justify-center px-3 py-1 rounded-xl transition-all ${
          activeView === 'home'
            ? 'bg-emerald-600 text-white font-bold scale-105 shadow-md shadow-emerald-950'
            : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'
        }`}
      >
        <span
          className="material-symbols-outlined text-[22px]"
          style={activeView === 'home' ? { fontVariationSettings: "'FILL' 1" } : {}}
        >
          home
        </span>
        <span className="text-[11px] font-semibold mt-0.5">Home</span>
      </button>

      {/* Search / Explore */}
      <button
        onClick={() => onNavigate('search')}
        className={`flex flex-col items-center justify-center px-3 py-1 rounded-xl transition-all ${
          activeView === 'search'
            ? 'bg-emerald-600 text-white font-bold scale-105 shadow-md shadow-emerald-950'
            : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'
        }`}
      >
        <span className="material-symbols-outlined text-[22px]">search</span>
        <span className="text-[11px] font-semibold mt-0.5">Explore</span>
      </button>

      {/* Sell Camera */}
      <button
        onClick={() => onNavigate('sell')}
        className={`flex flex-col items-center justify-center px-3 py-1 rounded-xl transition-all ${
          activeView === 'sell'
            ? 'bg-emerald-500 text-zinc-950 font-bold scale-105 shadow-md shadow-emerald-950'
            : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'
        }`}
      >
        <span className="material-symbols-outlined text-[22px]">photo_camera</span>
        <span className="text-[11px] font-semibold mt-0.5">Sell</span>
      </button>

      {/* Messages */}
      <button
        onClick={() => onNavigate('chats')}
        className={`relative flex flex-col items-center justify-center px-3 py-1 rounded-xl transition-all ${
          activeView === 'chats'
            ? 'bg-emerald-600 text-white font-bold scale-105 shadow-md shadow-emerald-950'
            : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'
        }`}
      >
        <span className="material-symbols-outlined text-[22px]">chat_bubble</span>
        <span className="text-[11px] font-semibold mt-0.5">Messages</span>
        {unreadChatsCount > 0 && (
          <span className="absolute top-1 right-3 w-2 h-2 bg-red-500 rounded-full" />
        )}
      </button>

      {/* Profile or Admin */}
      <button
        onClick={() => onNavigate(currentUser.role === 'admin' ? 'admin' : 'profile')}
        className={`flex flex-col items-center justify-center px-3 py-1 rounded-xl transition-all ${
          activeView === 'profile' || activeView === 'admin'
            ? 'bg-emerald-600 text-white font-bold scale-105 shadow-md shadow-emerald-950'
            : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'
        }`}
      >
        <span className="material-symbols-outlined text-[22px]">
          {currentUser.role === 'admin' ? 'admin_panel_settings' : 'person'}
        </span>
        <span className="text-[11px] font-semibold mt-0.5">
          {currentUser.role === 'admin' ? 'Admin' : 'Profile'}
        </span>
      </button>
    </nav>
  );
};
