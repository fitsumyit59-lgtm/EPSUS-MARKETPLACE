import React from 'react';
import { motion } from 'motion/react';
import { useModalScrollLock } from '../hooks/useModalScrollLock';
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
    id: 'light-eus',
    name: 'EUS Campus Morning',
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

  useModalScrollLock(isOpen);

  if (!isOpen) return null;

  const currentOption = THEME_OPTIONS.find((t) => t.id === currentTheme) || THEME_OPTIONS[0];

  const filteredThemes = THEME_OPTIONS.filter((t) => {
    if (activeTab === 'night') return t.mode === 'night';
    if (activeTab === 'day') return t.mode === 'day';
    return true;
  });

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto overscroll-contain flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-xl overflow-hidden shadow-2xl text-zinc-100 flex flex-col my-auto max-h-[85dvh] sm:max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="p-6 pb-4 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <span className="material-symbols-outlined text-[22px]">palette</span>
            </div>
            <div>
              <h2 className="font-bold text-[18px] text-zinc-100 flex items-center gap-2">
                EUS Theme Center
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

        {/* Category Tabs */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 border-b border-zinc-800 bg-zinc-950/60 overflow-x-auto no-scrollbar">
          <div className="flex gap-1.5 p-1 bg-zinc-900 border border-zinc-800 rounded-xl text-[12px] w-full sm:w-auto">
            <button
              onClick={() => setActiveTab('all')}
              className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg font-bold transition-all ${
                activeTab === 'all'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              All Themes ({THEME_OPTIONS.length})
            </button>
            <button
              onClick={() => setActiveTab('night')}
              className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg font-bold transition-all flex items-center justify-center gap-1 ${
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
              className={`flex-1 sm:flex-none px-3 py-1.5 rounded-lg font-bold transition-all flex items-center justify-center gap-1 ${
                activeTab === 'day'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">light_mode</span>
              Day Modes
            </button>
          </div>
        </div>

        {/* Theme List Grid */}
        <div className="p-3 sm:p-6 overflow-y-auto space-y-3 sm:space-y-4 flex-1 max-h-[60vh] hide-scrollbar bg-zinc-950/20">
          {filteredThemes.map((theme, index) => {
            const isSelected = theme.id === currentTheme;

            return (
              <motion.div
                key={theme.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                onClick={() => onSelectTheme(theme.id)}
                className={`group p-3 sm:p-4 rounded-2xl sm:rounded-[24px] border-2 transition-all cursor-pointer relative flex items-center gap-3 sm:gap-5 ${
                  isSelected
                    ? 'border-emerald-500 bg-emerald-500/5 shadow-[0_0_25px_-5px_rgba(16,185,129,0.3)]'
                    : 'border-zinc-800 bg-zinc-900/40 hover:bg-zinc-800/60 hover:border-zinc-700 hover:shadow-xl'
                }`}
              >
                {/* Theme Visual Preview Box - High Fidelity */}
                <div
                  className="w-14 h-14 sm:w-20 sm:h-20 rounded-xl sm:rounded-2xl border-2 flex flex-col p-1.5 sm:p-2 justify-between shadow-2xl shrink-0 relative overflow-hidden transition-transform group-hover:scale-105"
                  style={{
                    backgroundColor: theme.previewBg,
                    borderColor: isSelected ? theme.accentColor : 'rgba(255,255,255,0.05)',
                  }}
                >
                  {/* Decorative Glow */}
                  <div 
                    className="absolute -top-4 -right-4 w-12 h-12 rounded-full blur-xl opacity-40"
                    style={{ backgroundColor: theme.accentColor }}
                  />

                  <div className="flex items-center justify-between relative z-10">
                    <div
                      className="w-3 h-3 sm:w-4 sm:h-4 rounded-full shadow-[0_0_10px_rgba(255,255,255,0.5)]"
                      style={{ 
                        background: `radial-gradient(circle at 30% 30%, #fff 0%, ${theme.accentColor} 100%)`,
                        boxShadow: `0 0 12px ${theme.accentColor}60`
                      }}
                    />
                    <span
                      className="material-symbols-outlined text-[14px] sm:text-[16px] drop-shadow-md"
                      style={{ color: theme.mode === 'day' ? '#1E293B' : '#F4F4F5' }}
                    >
                      {theme.icon}
                    </span>
                  </div>

                  <div
                    className="w-full h-5 sm:h-7 rounded-lg sm:rounded-xl border p-1 sm:p-1.5 flex items-center justify-between shadow-lg"
                    style={{
                      backgroundColor: theme.previewCard,
                      borderColor: 'rgba(255,255,255,0.1)',
                    }}
                  >
                    <div
                      className="w-4 sm:w-6 h-1.5 sm:h-2 rounded-full"
                      style={{ backgroundColor: theme.accentColor }}
                    />
                    <div
                      className="w-2 sm:w-3 h-1.5 sm:h-2 rounded-full opacity-40"
                      style={{ backgroundColor: theme.accentColor }}
                    />
                  </div>
                </div>

                {/* Theme Description & Meta */}
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center flex-wrap gap-1.5 sm:gap-2">
                    <h3 className="font-black text-sm sm:text-[17px] text-zinc-100 truncate tracking-tight">
                      {theme.name}
                    </h3>
                    {isSelected && (
                      <span className="text-[9px] font-black px-2 py-0.5 rounded-full bg-emerald-500 text-black uppercase tracking-tighter">
                        Active
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className="text-[9px] sm:text-[10px] font-black px-1.5 sm:px-2 py-0.5 rounded-md uppercase border-b-2"
                      style={{
                        backgroundColor: `${theme.accentColor}10`,
                        color: theme.accentColor,
                        borderColor: `${theme.accentColor}40`,
                      }}
                    >
                      {theme.badge}
                    </span>
                    <p className="text-[11px] sm:text-[12px] text-zinc-400 font-medium line-clamp-1 italic opacity-80">
                      {theme.description}
                    </p>
                  </div>
                </div>

                {/* Radio Selection Indicator */}
                <div className="shrink-0 flex items-center justify-center">
                  <div
                    className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full border-2 flex items-center justify-center transition-all ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-500 text-black shadow-[0_0_15px_rgba(16,185,129,0.5)]'
                        : 'border-zinc-700 bg-zinc-800 text-transparent group-hover:border-zinc-500'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[14px] sm:text-[16px] font-black">
                      {isSelected ? 'check_circle' : 'circle'}
                    </span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Footer info */}
        <div className="p-4 border-t border-zinc-800 bg-zinc-950/80 text-center flex items-center justify-end px-4 sm:px-6">
          <button
            onClick={onClose}
            className="w-full sm:w-auto px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 font-bold text-white text-sm rounded-xl transition-colors shadow-md min-h-[44px]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
