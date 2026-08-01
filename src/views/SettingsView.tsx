import React from 'react';
import { User, ThemeId } from '../types';
import { THEME_OPTIONS } from '../components/ThemeModal';

interface SettingsViewProps {
  currentUser: User | null;
  currentTheme: ThemeId;
  onSelectTheme: (themeId: ThemeId) => void;
  onOpenThemeModal: () => void;
  anonymousAdmin?: boolean;
  onToggleAnonymousAdmin?: (enabled: boolean) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  currentUser,
  currentTheme,
  onSelectTheme,
  onOpenThemeModal,
  anonymousAdmin = false,
  onToggleAnonymousAdmin,
}) => {
  const activeOption = THEME_OPTIONS.find((t) => t.id === currentTheme) || THEME_OPTIONS[0];

  return (
    <div className="space-y-6 pb-24 md:pb-8 animate-fadeIn max-w-4xl mx-auto text-zinc-100">
      
      {/* Header Banner */}
      <div className="glass-panel p-6 sm:p-8 rounded-[2rem] border border-zinc-800/80 shadow-level-1 relative overflow-hidden group">
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 blur-[80px] rounded-full mix-blend-screen pointer-events-none transition-opacity duration-700 opacity-50 group-hover:opacity-100" />
        
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shadow-inner">
              <span className="material-symbols-outlined text-[32px]">palette</span>
            </div>
            <div>
              <h2 className="font-black text-2xl text-zinc-100 tracking-tight">Appearance</h2>
              <p className="text-[13px] text-zinc-400 mt-1 font-medium">Customize your visual atmosphere and campus colors.</p>
            </div>
          </div>
          
          <button
            onClick={onOpenThemeModal}
            className="px-6 py-3 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-[13px] rounded-2xl transition-all shadow-level-1 shadow-emerald-500/20 flex items-center gap-2 self-start sm:self-auto shrink-0 active-press tracking-tight"
          >
            <span className="material-symbols-outlined text-[18px]">tune</span>
            <span>Open Gallery</span>
          </button>
        </div>

        {/* Currently Active Theme Banner */}
        <div className="mt-8 p-5 rounded-2xl border border-emerald-500/30 bg-emerald-950/30 flex items-center justify-between gap-4 shadow-inner backdrop-blur-sm">
          <div className="flex items-center gap-4">
            <div
              className="w-12 h-12 rounded-xl border-2 flex items-center justify-center shadow-md bg-zinc-900"
              style={{ borderColor: activeOption.accentColor }}
            >
              <span className="material-symbols-outlined text-[24px]" style={{ color: activeOption.accentColor }}>
                {activeOption.icon}
              </span>
            </div>
            <div>
              <div className="text-[10px] uppercase font-bold tracking-widest text-emerald-400 mb-1">Active Selected Theme</div>
              <div className="font-black text-lg text-zinc-100 tracking-tight leading-none">{activeOption.name}</div>
            </div>
          </div>

          <span className="px-3 py-1 bg-emerald-500/20 text-emerald-300 font-bold text-[11px] rounded-lg border border-emerald-500/40 tracking-tight uppercase shadow-sm">
            {activeOption.badge}
          </span>
        </div>
      </div>

      <div className="glass-panel rounded-[2rem] p-6 sm:p-8 border border-zinc-800/80 shadow-level-1">
        <div className="space-y-4 pb-2">
          <h3 className="font-bold text-[15px] text-zinc-200 flex items-center gap-2">
            <span>Available Color Themes</span>
            <span className="text-[11px] font-bold text-zinc-400 bg-zinc-800/80 px-2 py-0.5 rounded-full">{THEME_OPTIONS.length} options</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {THEME_OPTIONS.map((theme) => {
              const isSelected = theme.id === currentTheme;
              return (
                <button
                  key={theme.id}
                  onClick={() => onSelectTheme(theme.id)}
                  className={`p-4 rounded-2xl border text-left transition-all active-press flex items-center gap-3.5 relative group ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500/30 shadow-md'
                      : 'border-zinc-800 bg-zinc-950/60 hover:bg-zinc-900 hover:border-zinc-700'
                  }`}
                >
                  <div
                    className="w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 shadow-inner group-hover:scale-105 transition-transform"
                    style={{ backgroundColor: theme.previewBg, borderColor: theme.accentColor }}
                  >
                    <span className="material-symbols-outlined text-[24px]" style={{ color: theme.accentColor }}>
                      {theme.icon}
                    </span>
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`font-bold text-[15px] truncate tracking-tight ${isSelected ? 'text-emerald-400' : 'text-zinc-100 group-hover:text-zinc-50'}`}>{theme.name}</span>
                      <span
                        className="text-[9px] font-black px-1.5 py-0.5 rounded uppercase border shrink-0 tracking-widest shadow-sm"
                        style={{
                          backgroundColor: `${theme.accentColor}15`,
                          color: theme.accentColor,
                          borderColor: `${theme.accentColor}30`,
                        }}
                      >
                        {theme.mode}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400 truncate mt-1 font-medium">{theme.description}</p>
                  </div>

                  {isSelected && (
                    <div className="w-6 h-6 rounded-full bg-emerald-500 text-zinc-950 flex items-center justify-center shrink-0 shadow-lg shadow-emerald-500/20">
                      <span className="material-symbols-outlined text-[16px] font-bold">check</span>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Privacy & Admin Controls (Discreetly rendered only for Admins/Owners) */}
        {(currentUser?.role === 'admin' || currentUser?.role === 'owner') && (
          <div className="pt-6 border-t border-zinc-800 space-y-4 animate-fade-in">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <span className="material-symbols-outlined text-[24px]">visibility_off</span>
              </div>
              <div>
                <h3 className="font-bold text-[18px] text-zinc-100">Privacy & Incognito Admin Controls</h3>
                <p className="text-[13px] text-zinc-400">Configure how your administrative session status appears on campus</p>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/40 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="font-bold text-[14px] text-zinc-100 flex items-center gap-1.5">
                    <span>Incognito Admin Disguise</span>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${anonymousAdmin ? 'bg-emerald-500/20 text-emerald-400' : 'bg-zinc-800 text-zinc-400'}`}>
                      {anonymousAdmin ? 'Active Disguise' : 'Visible Admin'}
                    </span>
                  </div>
                  <p className="text-[12px] text-zinc-400">
                    Disguises you as a regular student, hiding the Admin Dashboard link and all administrator status badges across the platform.
                  </p>
                </div>

                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={anonymousAdmin}
                    onChange={(e) => onToggleAnonymousAdmin?.(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-zinc-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
                </label>
              </div>

              <div className="bg-zinc-950/80 rounded-lg p-3 text-[11px] text-zinc-400 leading-relaxed flex items-start gap-1.5 border border-zinc-900">
                <span className="material-symbols-outlined text-[14px] text-amber-400 mt-0.5">shield_with_house</span>
                <span>
                  <strong>Privacy First:</strong> To prevent shoulder-surfing and keep your sessions completely private, we have removed the main "Admin Login" portal. You can toggle this incognito disguise mode here instantly whenever you need to execute administrative tools securely.
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};


