import React, { useState } from 'react';
import { User, NotificationItem, ThemeId } from '../types';
import { Logo } from './Logo';
import { useNotifications } from '../context/NotificationContext';

interface HeaderProps {
  currentUser: User | null;
  unreadNotifsCount?: number;
  activeView: string;
  currentTheme: ThemeId;
  onNavigate: (view: string) => void;
  onToggleNotifs: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onOpenThemeModal: () => void;
  onToggleDayNight: () => void;
  onOpenAiAssistant?: () => void;
  anonymousAdmin?: boolean;
  accentColor?: string;
}

export const Header: React.FC<HeaderProps> = ({
  currentUser,
  unreadNotifsCount: propUnreadCount,
  activeView,
  currentTheme,
  onNavigate,
  onToggleNotifs,
  onOpenAuth,
  onSignOut,
  onOpenThemeModal,
  onToggleDayNight,
  onOpenAiAssistant,
  anonymousAdmin = false,
  accentColor,
}) => {
  const { unreadCount: contextUnreadCount } = useNotifications();
  const unreadNotifsCount = contextUnreadCount !== undefined ? contextUnreadCount : (propUnreadCount || 0);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const userMenuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isDayMode = currentTheme.startsWith('light-');

  return (
    <header className="fixed top-0 w-full md:w-[calc(100%-260px)] md:left-[260px] z-30 glass-panel shadow-sm border-b border-zinc-800/80 h-[60px] flex items-center">
      <div className="flex justify-between items-center px-4 md:px-8 w-full max-w-7xl mx-auto">
        {/* Logo & Brand (Mobile Only) */}
        <div
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2 cursor-pointer hover:opacity-90 transition-opacity md:hidden"
          title="EUS NEXUS — Where Smart Students Connect & Thrive."
        >
          <Logo size="md" isDayMode={isDayMode} accentColor={accentColor} />
        </div>

        <div className="hidden md:block flex-1">
          {/* Brand/Slogan or Search could go here if needed in the future */}
        </div>

        {/* Right Actions: Auth, Notifications & Profile Menu */}
        <div className="flex items-center gap-2 md:gap-4">
          {/* Glowing Services Quick Button */}
          {activeView !== 'services' && (
            <button
              onClick={() => onNavigate('services')}
              className="relative px-4 py-2 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold text-[13px] flex items-center gap-2 transition-all premium-hover shadow-level-1 group"
              title="Explore Campus Services & Hire Student Experts"
            >
              <div className="absolute inset-0 bg-white/5 opacity-0 group-hover:opacity-100 transition-opacity rounded-2xl" />
              <span className="material-symbols-outlined text-[18px] group-hover:rotate-12 transition-transform">room_service</span>
              <span className="tracking-tight">Services</span>
            </button>
          )}

          {currentUser ? (
            <>
              {/* Announcements Button */}
              <button
                onClick={() => onNavigate('announcements')}
                aria-label="View Official Announcements"
                className="relative p-2 text-zinc-400 hover:text-zinc-100 bg-zinc-900/50 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 rounded-full transition-all hidden sm:flex items-center justify-center premium-hover"
                title="Official Announcements"
              >
                <span className="material-symbols-outlined text-[20px]">campaign</span>
              </button>

              {/* Notifications Button */}
              <button
                onClick={onToggleNotifs}
                aria-label="View notifications"
                className="relative p-2 text-zinc-400 hover:text-zinc-100 bg-zinc-900/50 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 rounded-full transition-all flex items-center justify-center premium-hover"
              >
                <span className="material-symbols-outlined text-[20px]">notifications</span>
                {unreadNotifsCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-emerald-500 text-zinc-950 text-[10px] font-black rounded-full flex items-center justify-center shadow-md shadow-emerald-500/20 border border-emerald-400 animate-pulse">
                    {unreadNotifsCount > 99 ? '99+' : unreadNotifsCount}
                  </span>
                )}
              </button>

              {/* User Avatar Menu */}
              <div className="relative" ref={userMenuRef}>
                <button
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="flex items-center gap-2 p-0.5 rounded-full bg-zinc-900 border border-zinc-800 hover:border-emerald-500/50 transition-all cursor-pointer relative shadow-level-1 premium-hover ml-1"
                  title="Profile & Account Settings"
                >
                  <img
                    src={currentUser?.avatar || ''}
                    alt={currentUser?.name || ''}
                    className="w-9 h-9 rounded-full object-cover ring-2 ring-transparent group-hover:ring-emerald-500/30 transition-all"
                  />
                </button>

                {showUserMenu && (
                  <div className="absolute right-0 mt-3 w-64 glass-panel rounded-3xl shadow-level-2 border border-zinc-800/80 p-2 z-50 overflow-hidden animate-fadeIn">
                    <div className="px-4 py-3 border-b border-zinc-800/50 mb-2 bg-zinc-900/50 rounded-2xl">
                      <p className="text-[14px] font-bold text-zinc-100 truncate tracking-tight">{currentUser?.name || ''}</p>
                      <p className="text-[12px] text-zinc-400 font-medium truncate mb-2">{currentUser?.email || ''}</p>
                      <span className="inline-block px-2.5 py-1 bg-emerald-500/10 text-emerald-400 rounded-xl text-[10px] font-bold border border-emerald-500/20 uppercase tracking-widest">
                        {currentUser?.role === 'owner' ? 'CHIEF OWNER' : (currentUser?.role ? currentUser.role.toUpperCase() : 'MEMBER')}
                      </span>
                    </div>

                    <div className="px-1 space-y-1">
                      <button
                        onClick={() => {
                          onNavigate('profile');
                          setShowUserMenu(false);
                        }}
                        className="w-full text-left px-3 py-2.5 hover:bg-zinc-800/60 rounded-xl flex items-center gap-3 text-zinc-300 transition-colors premium-hover"
                      >
                        <span className="material-symbols-outlined text-[18px] text-zinc-400">account_circle</span>
                        <span className="text-[13px] font-bold">My Identity</span>
                      </button>

                      <button
                        onClick={() => {
                          onNavigate('orders');
                          setShowUserMenu(false);
                        }}
                        className="w-full text-left px-3 py-2.5 hover:bg-zinc-800/60 rounded-xl flex items-center gap-3 text-zinc-300 transition-colors premium-hover"
                      >
                        <span className="material-symbols-outlined text-[18px] text-zinc-400">local_shipping</span>
                        <span className="text-[13px] font-bold">Orders & History</span>
                      </button>

                      <button
                        onClick={() => {
                          onNavigate('workspace');
                          setShowUserMenu(false);
                        }}
                        className="w-full text-left px-3 py-2.5 hover:bg-zinc-800/60 rounded-xl flex items-center gap-3 text-zinc-300 transition-colors premium-hover"
                      >
                        <span className="material-symbols-outlined text-[18px] text-zinc-400">work</span>
                        <span className="text-[13px] font-bold">Workspace HQ</span>
                      </button>

                      <button
                        onClick={() => {
                          onOpenThemeModal();
                          setShowUserMenu(false);
                        }}
                        className="w-full text-left px-3 py-2.5 hover:bg-zinc-800/60 rounded-xl flex items-center gap-3 text-zinc-300 transition-colors premium-hover"
                      >
                        <span className="material-symbols-outlined text-[18px] text-zinc-400">palette</span>
                        <span className="text-[13px] font-bold">Visual Themes</span>
                      </button>

                      {(currentUser.role === 'admin' || currentUser.role === 'owner') && !anonymousAdmin && (
                        <button
                          onClick={() => {
                            onNavigate('admin');
                            setShowUserMenu(false);
                          }}
                          className="w-full text-left px-3 py-2.5 hover:bg-emerald-500/10 rounded-xl flex items-center gap-3 text-emerald-400 font-bold transition-colors premium-hover mt-1 border border-emerald-500/20"
                        >
                          <span className="material-symbols-outlined text-[18px]">admin_panel_settings</span>
                          <span className="text-[13px]">Command Center</span>
                        </button>
                      )}
                    </div>

                    <div className="mt-2 pt-2 border-t border-zinc-800/50 px-1">
                      <button
                        onClick={() => {
                          setShowUserMenu(false);
                          onSignOut();
                        }}
                        className="w-full text-left px-3 py-2.5 hover:bg-rose-500/10 text-rose-400 rounded-xl flex items-center gap-3 transition-colors premium-hover"
                      >
                        <span className="material-symbols-outlined text-[18px]">logout</span>
                        <span className="text-[13px] font-bold">Disconnect</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={onOpenAuth}
                className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold rounded-2xl text-[13px] transition-all shadow-level-1 flex items-center gap-2 premium-hover tracking-tight"
              >
                <span className="material-symbols-outlined text-[18px]">rocket_launch</span>
                <span>Enter Nexus</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

