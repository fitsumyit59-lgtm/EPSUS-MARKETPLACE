import React from 'react';
import { ThemeId, ThemeMode, ThemeOption } from '../types';

export const THEME_OPTIONS: ThemeOption[] = [
  // --- NIGHT / DARK MODES ---
  {
    id: 'dark-emerald',
    name: 'Onyx Emerald',
    mode: 'night',
    description: 'Dark stealth canvas with campus emerald green highlights.',
    badge: 'Night Mode Default',
    previewBg: '#0A0A0C',
    previewCard: '#0F0F12',
    accentColor: '#10B981',
    accentBorder: '#059669',
    icon: 'dark_mode',
  },
  {
    id: 'dark-amber',
    name: 'Cyber Amber',
    mode: 'night',
    description: 'High-contrast black obsidian canvas with solar gold highlights.',
    badge: 'Night Gold',
    previewBg: '#0B0C10',
    previewCard: '#12131C',
    accentColor: '#F59E0B',
    accentBorder: '#D97706',
    icon: 'wb_twilight',
  },
  {
    id: 'dark-purple',
    name: 'Neon Amethyst',
    mode: 'night',
    description: 'Deep violet atmospheric night mode with glowing purple accents.',
    badge: 'Night Violet',
    previewBg: '#0B0712',
    previewCard: '#130E22',
    accentColor: '#A855F7',
    accentBorder: '#9333EA',
    icon: 'auto_awesome',
  },
  {
    id: 'dark-ocean',
    name: 'Deep Ocean',
    mode: 'night',
    description: 'Abyssal midnight navy canvas with electric cyan highlights.',
    badge: 'Night Abyss',
    previewBg: '#060B14',
    previewCard: '#0D1527',
    accentColor: '#06B6D4',
    accentBorder: '#0891B2',
    icon: 'water_drop',
  },

  // --- DAY / LIGHT MODES ---
  {
    id: 'light-day',
    name: 'Nordic Day',
    mode: 'day',
    description: 'Clean ice-white daylight canvas with royal sapphire accents.',
    badge: 'Day Mode Bright',
    previewBg: '#F1F5F9',
    previewCard: '#FFFFFF',
    accentColor: '#2563EB',
    accentBorder: '#1D4ED8',
    icon: 'light_mode',
  },
  {
    id: 'light-epsu',
    name: 'EPSU Campus Morning',
    mode: 'day',
    description: 'Warm ivory canvas with official campus green & warm gold trim.',
    badge: 'Official Day',
    previewBg: '#FAF8F5',
    previewCard: '#FFFFFF',
    accentColor: '#059669',
    accentBorder: '#047857',
    icon: 'wb_sunny',
  },
  {
    id: 'light-rose',
    name: 'Sunset Quartz',
    mode: 'day',
    description: 'Soft warm blush canvas with elegant rose quartz highlights.',
    badge: 'Day Soft Rose',
    previewBg: '#FFF1F2',
    previewCard: '#FFFFFF',
    accentColor: '#E11D48',
    accentBorder: '#BE123C',
    icon: 'filter_vintage',
  },
];

interface ThemeModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTheme: ThemeId;
  onSelectTheme: (themeId: ThemeId) => void;
}

export const ThemeModal: React.FC<ThemeModalProps> = ({
  isOpen,
  onClose,
  currentTheme,
  onSelectTheme,
}) => {
  const [activeTab, setActiveTab] = React.useState<'all' | 'night' | 'day'>('all');

  if (!isOpen) return null;

  const currentOption = THEME_OPTIONS.find((t) => t.id === currentTheme) || THEME_OPTIONS[0];

  const filteredThemes = THEME_OPTIONS.filter((t) => {
    if (activeTab === 'night') return t.mode === 'night';
    if (activeTab === 'day') return t.mode === 'day';
    return true;
  });

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-xl overflow-hidden shadow-2xl text-zinc-100 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-6 pb-4 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <span className="material-symbols-outlined text-[22px]">palette</span>
            </div>
            <div>
              <h2 className="font-bold text-[18px] text-zinc-100 flex items-center gap-2">
                EPSUS Theme Center
                <span className="text-[10px] uppercase tracking-wider font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  {currentOption.mode === 'night' ? '🌙 Night Mode Active' : '☀️ Day Mode Active'}
                </span>
              </h2>
              <p className="text-[12px] text-zinc-400">
                Customize your visual atmosphere, day/night lighting, and accent highlights
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-zinc-800/80 hover:bg-zinc-700 flex items-center justify-center text-zinc-400 hover:text-white transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Quick Mode Switcher & Category Tabs */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-zinc-800 bg-zinc-950/60">
          <div className="flex gap-1.5 p-1 bg-zinc-900 border border-zinc-800 rounded-xl text-[12px]">
            <button
              onClick={() => setActiveTab('all')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all ${
                activeTab === 'all'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              All Themes ({THEME_OPTIONS.length})
            </button>
            <button
              onClick={() => setActiveTab('night')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1 ${
                activeTab === 'night'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">dark_mode</span>
              Night Modes
            </button>
            <button
              onClick={() => setActiveTab('day')}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1 ${
                activeTab === 'day'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">light_mode</span>
              Day Modes
            </button>
          </div>

          {/* Instant Day/Night Toggle Button */}
          <button
            onClick={() => {
              if (currentOption.mode === 'night') {
                onSelectTheme('light-day');
              } else {
                onSelectTheme('dark-emerald');
              }
            }}
            className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 rounded-xl text-[12px] font-bold text-zinc-200 flex items-center gap-1.5 transition-colors"
          >
            <span className="material-symbols-outlined text-[16px] text-amber-400">
              {currentOption.mode === 'night' ? 'wb_sunny' : 'nightlight'}
            </span>
            <span>Switch to {currentOption.mode === 'night' ? 'Day Mode' : 'Night Mode'}</span>
          </button>
        </div>

        {/* Theme List Grid */}
        <div className="p-6 overflow-y-auto space-y-3 flex-1 max-h-[60vh] hide-scrollbar">
          {filteredThemes.map((theme) => {
            const isSelected = theme.id === currentTheme;

            return (
              <div
                key={theme.id}
                onClick={() => onSelectTheme(theme.id)}
                className={`p-4 rounded-2xl border transition-all cursor-pointer relative flex items-center gap-4 ${
                  isSelected
                    ? 'border-emerald-500 bg-emerald-950/20 shadow-lg shadow-emerald-950/30'
                    : 'border-zinc-800 bg-zinc-900/60 hover:bg-zinc-800/80 hover:border-zinc-700'
                }`}
              >
                {/* Theme Visual Preview Box */}
                <div
                  className="w-16 h-16 rounded-xl border flex flex-col p-1.5 justify-between shadow-inner shrink-0 relative overflow-hidden"
                  style={{
                    backgroundColor: theme.previewBg,
                    borderColor: isSelected ? theme.accentColor : '#3F3F46',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <div
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: theme.accentColor }}
                    />
                    <span
                      className="material-symbols-outlined text-[12px]"
                      style={{ color: theme.mode === 'day' ? '#1E293B' : '#F4F4F5' }}
                    >
                      {theme.icon}
                    </span>
                  </div>
                  <div
                    className="w-full h-5 rounded border p-1 flex items-center justify-between"
                    style={{
                      backgroundColor: theme.previewCard,
                      borderColor: 'rgba(255,255,255,0.1)',
                    }}
                  >
                    <div
                      className="w-4 h-1.5 rounded-full"
                      style={{ backgroundColor: theme.accentColor }}
                    />
                    <div
                      className="w-2 h-1.5 rounded-full"
                      style={{ backgroundColor: theme.accentColor, opacity: 0.5 }}
                    />
                  </div>
                </div>

                {/* Theme Description & Meta */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-bold text-[15px] text-zinc-100 truncate flex items-center gap-1.5">
                      {theme.name}
                    </h3>
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase border"
                      style={{
                        backgroundColor: `${theme.accentColor}15`,
                        color: theme.accentColor,
                        borderColor: `${theme.accentColor}40`,
                      }}
                    >
                      {theme.badge}
                    </span>
                  </div>
                  <p className="text-[12px] text-zinc-400 line-clamp-1">{theme.description}</p>
                </div>

                {/* Radio Selection Indicator */}
                <div className="shrink-0 flex items-center justify-center">
                  <div
                    className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-500 text-black font-bold'
                        : 'border-zinc-700 bg-zinc-800 text-transparent'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px]">check</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer info */}
        <div className="p-4 border-t border-zinc-800 bg-zinc-950/80 text-center flex items-center justify-between px-6 text-[12px] text-zinc-400">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-emerald-400 text-[18px]">
              stars
            </span>
            <span>Preferences saved automatically to your browser</span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 font-bold text-white rounded-xl transition-colors shadow-md"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
