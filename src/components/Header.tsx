import React, { useState, useEffect, useRef } from 'react';
import { User, NotificationItem, ThemeId } from '../types';
import { Logo } from './Logo';

interface HeaderProps {
  cartCount: number;
  onOpenCart: () => void;
  currentUser: User | null;
  unreadNotifsCount: number;
  activeView: string;
  currentTheme: ThemeId;
  onNavigate: (view: string) => void;
  onToggleNotifs: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
  onOpenThemeModal: () => void;
  onToggleDayNight: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  cartCount,
  onOpenCart,
  currentUser,
  unreadNotifsCount,
  activeView,
  currentTheme,
  onNavigate,
  onToggleNotifs,
  onOpenAuth,
  onSignOut,
  onOpenThemeModal,
  onToggleDayNight,
}) => {
  const [showUserMenu, setShowUserMenu] = useState(false);

  const userMenuRef = useRef<HTMLDivElement>(null);

  // Close dropdowns when clicking outside or navigating
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Close menus when activeView changes
  useEffect(() => {
    setShowUserMenu(false);
  }, [activeView]);

  const isDayMode = currentTheme.startsWith('light-');

  return (
    <header className="fixed top-0 w-full z-50 glass-nav shadow-sm border-b border-zinc-800">
      <div className="flex justify-between items-center px-4 md:px-10 h-16 w-full max-w-container-max mx-auto">
        {/* Logo & Brand */}
        <div
          onClick={() => onNavigate('home')}
          className="flex items-center gap-2 cursor-pointer hover:opacity-90 transition-opacity"
          title="EPSUS MARKETPLACE — Where smart students trade."
        >
          <Logo size="md" isDayMode={isDayMode} />
        </div>

        {/* Desktop Navigation Links */}
        <nav className="hidden md:flex items-center gap-2 text-[14px] font-semibold">
          <button
            onClick={() => onNavigate('home')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              activeView === 'home'
                ? 'bg-zinc-800/80 text-emerald-400 border border-zinc-700/50 font-bold'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800/30'
            }`}
          >
            Home
          </button>
          <button
            onClick={() => onNavigate('search')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              activeView === 'search'
                ? 'bg-zinc-800/80 text-emerald-400 border border-zinc-700/50 font-bold'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800/30'
            }`}
          >
            Explore
          </button>
          <button
            onClick={() => onNavigate('sell')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              activeView === 'sell'
                ? 'bg-zinc-800/80 text-emerald-400 border border-zinc-700/50 font-bold'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800/30'
            }`}
          >
            Sell & Camera
          </button>
          <button
            onClick={() => onNavigate('orders')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              activeView === 'orders'
                ? 'bg-zinc-800/80 text-emerald-400 border border-zinc-700/50 font-bold'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800/30'
            }`}
          >
            Dorm Delivery
          </button>
          <button
            onClick={() => onNavigate('chats')}
            className={`px-3 py-1.5 rounded-lg transition-all ${
              activeView === 'chats'
                ? 'bg-zinc-800/80 text-emerald-400 border border-zinc-700/50 font-bold'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-800/30'
            }`}
          >
            Messages
          </button>
        </nav>

        {/* Right Actions: Cart, Auth, Notifications & Profile Menu */}
        <div className="flex items-center gap-2 md:gap-3">
          {/* Cart Button */}
          <button
            onClick={onOpenCart}
            aria-label="Shopping Cart"
            className="relative w-10 h-10 flex items-center justify-center rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-emerald-400 hover:border-emerald-500/50 transition-colors shadow-sm"
          >
            <span className="material-symbols-outlined text-[20px]">shopping_cart</span>
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 text-white text-[9px] font-bold flex items-center justify-center rounded-full border-2 border-zinc-950 animate-bounce">
                {cartCount}
              </span>
            )}
          </button>

          {currentUser ? (
            <>
              {/* Cart Section Pill with Dim Lighting Dot */}
              <button
                onClick={onOpenCart}
                className="flex items-center gap-2 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 rounded-full text-[12px] font-semibold transition-colors border border-zinc-800 shadow-sm"
                title="Open Cart"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="material-symbols-outlined text-[16px] text-emerald-400">shopping_cart</span>
                <span>Cart ({cartCount})</span>
              </button>

              {/* Notifications Button */}
              <button
                onClick={onToggleNotifs}
                aria-label="View notifications"
                className="relative p-2 text-zinc-400 hover:text-white hover:bg-zinc-800/60 rounded-full transition-colors"
              >
                <span className="material-symbols-outlined">notifications</span>
                {unreadNotifsCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-[#0A0A0C]" />
                )}
              </button>

              {/* User Avatar Menu */}
              <div className="relative" ref={userMenuRef}>
                <button
                  onClick={() => {
                    setShowUserMenu(!showUserMenu);
                  }}
                  className="flex items-center gap-2 p-1 rounded-full bg-zinc-900 border border-zinc-800 hover:border-emerald-500/50 transition-all cursor-pointer"
                  title="Profile & Account Themes"
                >
                  <img
                    src={currentUser.avatar}
                    alt={currentUser.name}
                    className="w-8 h-8 rounded-full object-cover"
                  />
                </button>
                {showUserMenu && (
                  <div className="absolute right-0 mt-2 w-56 bg-zinc-950 rounded-xl shadow-level-2 border border-zinc-800 py-2 z-50 text-[13px] text-zinc-200 animate-fade-in">
                    <div className="px-3 py-2 border-b border-zinc-800">
                      <p className="font-bold text-zinc-100 truncate">{currentUser.name}</p>
                      <p className="text-[11px] text-zinc-400 truncate">{currentUser.email}</p>
                      <span className="inline-block mt-1 px-2 py-0.5 bg-emerald-950 text-emerald-400 rounded text-[10px] font-bold border border-emerald-800">
                        {currentUser.role.toUpperCase()}
                      </span>
                    </div>
                    <button
                      onClick={() => {
                        onNavigate('profile');
                        setShowUserMenu(false);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-zinc-800/60 flex items-center gap-2 text-zinc-200"
                    >
                      <span className="material-symbols-outlined text-[18px] text-emerald-400">account_circle</span>
                      <span>Profile & My Selling Items</span>
                    </button>
                    <button
                      onClick={() => {
                        onNavigate('orders');
                        setShowUserMenu(false);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-zinc-800/60 flex items-center gap-2 text-zinc-200"
                    >
                      <span className="material-symbols-outlined text-[18px] text-emerald-400">local_shipping</span>
                      <span>My Dorm Orders & Ratings</span>
                    </button>
                    {/* Replaced Settings with Themes as requested */}
                    <button
                      onClick={() => {
                        setShowUserMenu(false);
                        onOpenThemeModal();
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-zinc-800/60 flex items-center gap-2 text-zinc-200"
                    >
                      <span className="material-symbols-outlined text-[18px] text-emerald-400">palette</span>
                      <span>Themes & Night Mode</span>
                    </button>

                    {currentUser.role === 'admin' ? (
                      <button
                        onClick={() => {
                          onNavigate('admin');
                          setShowUserMenu(false);
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-amber-950/60 text-amber-400 flex items-center gap-2 font-bold"
                      >
                        <span className="material-symbols-outlined text-[18px]">admin_panel_settings</span>
                        <span>Admin Dashboard</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          setShowUserMenu(false);
                          onOpenAuth();
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-amber-950/40 text-amber-300 flex items-center gap-2 text-[12px]"
                      >
                        <span className="material-symbols-outlined text-[18px]">lock</span>
                        <span>Sign-in</span>
                      </button>
                    )}
                    <div className="my-1 border-t border-zinc-800" />
                    <button
                      onClick={() => {
                        setShowUserMenu(false);
                        onSignOut();
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-rose-950/60 text-rose-400 flex items-center gap-2"
                    >
                      <span className="material-symbols-outlined text-[18px]">logout</span>
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <button
                onClick={onOpenAuth}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-[13px] transition-all shadow-md emerald-glow flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[18px]">login</span>
                <span>Sign In / Register</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
