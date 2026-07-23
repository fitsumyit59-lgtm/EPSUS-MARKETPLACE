import React from 'react';
import { User, ThemeId } from '../types';
import { THEME_OPTIONS } from '../components/ThemeModal';

interface SettingsViewProps {
  currentUser: User | null;
  currentTheme: ThemeId;
  onSelectTheme: (themeId: ThemeId) => void;
  onOpenThemeModal: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  currentUser,
  currentTheme,
  onSelectTheme,
  onOpenThemeModal,
}) => {
  const activeThemeOption = THEME_OPTIONS.find((t) => t.id === currentTheme) || THEME_OPTIONS[0];

  return (
    <div className="space-y-6 pb-20 md:pb-8 animate-fade-in max-w-2xl mx-auto text-zinc-100">
      <div className="bg-zinc-950 rounded-2xl p-6 shadow-level-1 border border-zinc-800 space-y-4">
        <div className="flex justify-between items-center pb-2 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-emerald-400 text-[20px]">palette</span>
            <h2 className="font-bold text-[18px] text-zinc-100">Theme & Night Mode Settings</h2>
          </div>
          <span className="px-3 py-1 bg-emerald-500/10 text-emerald-400 font-bold text-[11px] rounded-full border border-emerald-500/30">
            {activeThemeOption.mode === 'night' ? '🌙 Night Mode' : '☀️ Day Mode'}
          </span>
        </div>

        <p className="text-[13px] text-zinc-400">
          Select your preferred visual theme and day/night lighting for the campus marketplace:
        </p>

        {/* Quick Theme Selector Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
          {THEME_OPTIONS.map((theme) => {
            const isSelected = theme.id === currentTheme;
            return (
              <button
                key={theme.id}
                onClick={() => onSelectTheme(theme.id)}
                className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between relative overflow-hidden ${
                  isSelected
                    ? 'border-emerald-500 bg-emerald-950/20 shadow-md ring-1 ring-emerald-500/50'
                    : 'border-zinc-800 bg-zinc-900/60 hover:bg-zinc-800 hover:border-zinc-700'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div
                    className="w-4 h-4 rounded-full border border-white/20 shadow-sm"
                    style={{ backgroundColor: theme.accentColor }}
                  />
                  <span className="text-[10px] uppercase font-extrabold text-zinc-400">
                    {theme.mode}
                  </span>
                </div>
                <div className="font-bold text-[13px] text-zinc-100 truncate">{theme.name}</div>
                <div className="text-[10px] text-zinc-400 truncate mt-0.5">{theme.badge}</div>

                {isSelected && (
                  <div className="absolute top-1 right-1 w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                )}
              </button>
            );
          })}
        </div>

        <button
          onClick={onOpenThemeModal}
          className="w-full py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 rounded-xl font-bold text-[13px] flex items-center justify-center gap-2 transition-colors"
        >
          <span className="material-symbols-outlined text-[18px] text-emerald-400">color_lens</span>
          <span>Explore All Themes & Mode Customizer</span>
        </button>
      </div>
    </div>
  );
};
