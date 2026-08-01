import React from 'react';
import { User, ThemeId } from '../types';
import { Logo } from './Logo';

interface SidebarProps {
  currentUser: User | null;
  activeView: string;
  onNavigate: (view: string) => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
  accentColor?: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentUser,
  activeView,
  onNavigate,
  onOpenAuth,
  onSignOut,
  accentColor,
}) => {
  const menuItems = [
    { name: 'Home', view: 'home', icon: 'home' },
    { name: 'Community', view: 'community', icon: 'groups' },
    { name: 'Services', view: 'services', icon: 'room_service' },
    { name: 'Marketplace', view: 'search', icon: 'storefront' },
    { name: 'Sell Item', view: 'sell', icon: 'add_circle' },
    { name: 'My Chats', view: 'chats', icon: 'chat_bubble' },
    { name: 'Dorm Orders', view: 'orders', icon: 'local_shipping' },
    { name: 'Workspace', view: 'workspace', icon: 'work' },
    { name: 'Profile', view: 'profile', icon: 'account_circle' },
  ];

  return (
    <div className="hidden md:flex flex-col w-[260px] glass-panel border-r border-zinc-800/80 h-screen fixed top-0 left-0 pt-8 pb-6 px-5 gap-10 z-40">
      <div className="px-2">
        <Logo size="md" accentColor={accentColor} />
      </div>

      <nav className="flex flex-col gap-2 flex-1 overflow-y-auto hide-scrollbar">
        {menuItems.map((item) => (
          <button
            key={item.view}
            onClick={() => {
              if (['sell', 'chats', 'profile', 'orders', 'workspace'].includes(item.view) && !currentUser) {
                onOpenAuth();
                return;
              }
              onNavigate(item.view);
            }}
            className={`flex items-center gap-4 px-4 py-3 rounded-2xl text-[13px] font-bold transition-all premium-hover group relative overflow-hidden ${
              activeView === item.view
                ? 'text-zinc-950 bg-emerald-400 shadow-level-1'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/50'
            }`}
          >
            {activeView === item.view && (
              <div className="absolute inset-0 bg-white/20 animate-pulse pointer-events-none" />
            )}
            <span className={`material-symbols-outlined text-[20px] transition-transform group-hover:scale-110 ${activeView === item.view ? 'fill' : 'text-zinc-500'}`}>
              {item.icon}
            </span>
            <span className="relative z-10 tracking-tight">{item.name}</span>
          </button>
        ))}
      </nav>

      {currentUser && (
        <div className="mt-auto px-2">
          <div className="flex flex-col gap-4 p-4 rounded-3xl bg-zinc-900/80 border border-zinc-800/50 shadow-level-1 backdrop-blur-md">
            <div className="flex items-center gap-3">
              <img
                src={currentUser.avatar}
                alt={currentUser.name}
                className="w-10 h-10 rounded-full object-cover ring-2 ring-emerald-500/20"
              />
              <div className="flex flex-col items-start min-w-0">
                <span className="text-[13px] font-bold text-zinc-100 truncate w-full">
                  {currentUser.name}
                </span>
                <span className="text-[11px] text-zinc-500 font-medium truncate w-full">
                  {currentUser.role?.toUpperCase() || 'MEMBER'}
                </span>
              </div>
            </div>
            <button
              onClick={onSignOut}
              className="w-full py-2 rounded-xl text-[12px] font-bold text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-[16px]">logout</span>
              Disconnect
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
