import React, { useState } from 'react';
import { AVAILABLE_NOTIFICATION_SOUNDS, notificationSound } from '../../utils/notificationSound';
import { NotificationPreferences } from '../../types';

interface NotificationSoundSelectorProps {
  preferences: NotificationPreferences;
  onUpdatePreferences: (newPrefs: Partial<NotificationPreferences>) => void;
  compact?: boolean;
}

const CATEGORY_LABELS: { id: string; label: string; icon: string }[] = [
  { id: 'messaging', label: 'Messages & Chat', icon: 'chat' },
  { id: 'marketplace', label: 'Trade & Orders', icon: 'shopping_bag' },
  { id: 'wallet', label: 'Wallet & Payments', icon: 'account_balance_wallet' },
  { id: 'social', label: 'Social Activity', icon: 'favorite' },
  { id: 'community', label: 'Community Groups', icon: 'groups' },
  { id: 'security', label: 'Security Alerts', icon: 'shield_locked' },
  { id: 'system', label: 'System Updates', icon: 'info' },
];

export const NotificationSoundSelector: React.FC<NotificationSoundSelectorProps> = ({
  preferences,
  onUpdatePreferences,
  compact = false,
}) => {
  const [activeTab, setActiveTab] = useState<'master' | 'categories'>('master');
  const [playingId, setPlayingId] = useState<string | null>(null);

  const currentMasterSound = preferences.selectedSound || 'emerald_sparkle';
  const categorySounds = preferences.categorySounds || {};

  const handlePreviewSound = (soundId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setPlayingId(soundId);
    notificationSound.playTone(soundId, undefined, true);
    setTimeout(() => setPlayingId(null), 800);
  };

  const handleSelectMasterSound = (soundId: string) => {
    onUpdatePreferences({ selectedSound: soundId });
    handlePreviewSound(soundId);
  };

  const handleCategorySoundChange = (catId: string, soundId: string) => {
    const updated = { ...categorySounds, [catId]: soundId };
    onUpdatePreferences({ categorySounds: updated });
    handlePreviewSound(soundId);
  };

  return (
    <div className="space-y-4 glass-panel border border-zinc-800/80 rounded-3xl p-4 sm:p-5 text-xs text-zinc-100 shadow-level-1">
      {/* Header & Mode Tabs */}
      <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-zinc-800/80">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shadow-inner">
            <span className="material-symbols-outlined text-emerald-400 text-xl">volume_up</span>
          </div>
          <div>
            <h4 className="font-extrabold text-sm text-zinc-100 tracking-tight">Notification Sounds</h4>
            <p className="text-[11px] text-zinc-400">Choose custom sound tones for your alerts</p>
          </div>
        </div>

        <div className="flex bg-zinc-950/80 border border-zinc-800 rounded-xl p-1 shadow-inner">
          <button
            onClick={() => setActiveTab('master')}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
              activeTab === 'master'
                ? 'bg-emerald-500 text-zinc-950 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
            }`}
          >
            Default Sound
          </button>
          <button
            onClick={() => setActiveTab('categories')}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all ${
              activeTab === 'categories'
                ? 'bg-emerald-500 text-zinc-950 shadow-sm'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/50'
            }`}
          >
            By Category
          </button>
        </div>
      </div>

      {/* Tab 1: Master Default Sound Chooser */}
      {activeTab === 'master' && (
        <div className="space-y-3 animate-fadeIn">
          <p className="text-[11px] text-zinc-400">
            Select the primary chime played for incoming notifications:
          </p>

          <div className={`grid ${compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-4'} gap-2.5`}>
            {AVAILABLE_NOTIFICATION_SOUNDS.map((snd) => {
              const isSelected = currentMasterSound === snd.id;
              const isPlaying = playingId === snd.id;

              return (
                <div
                  key={snd.id}
                  onClick={() => handleSelectMasterSound(snd.id)}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between group active-press ${
                    isSelected
                      ? 'bg-emerald-500/10 border-emerald-500/50 shadow-level-1'
                      : 'bg-zinc-950/60 border-zinc-800/80 hover:bg-zinc-900 hover:border-zinc-700 hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 pr-2">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-emerald-500 text-zinc-950 shadow-sm'
                          : 'bg-zinc-900 text-zinc-400 border border-zinc-800 group-hover:text-zinc-300'
                      }`}
                    >
                      <span className="material-symbols-outlined text-base">{snd.icon}</span>
                    </div>

                    <div className="min-w-0">
                      <p className={`font-bold text-xs truncate flex items-center gap-1.5 tracking-tight ${isSelected ? 'text-emerald-400' : 'text-zinc-300 group-hover:text-zinc-100'}`}>
                        <span>{snd.name}</span>
                        {isSelected && (
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block shrink-0 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                        )}
                      </p>
                      <p className="text-[10px] text-zinc-500 truncate mt-0.5">{snd.description}</p>
                    </div>
                  </div>

                  {/* Play Button */}
                  <button
                    onClick={(e) => handlePreviewSound(snd.id, e)}
                    title="Play Preview"
                    className={`w-8 h-8 flex items-center justify-center rounded-xl border transition-all shrink-0 active-press ${
                      isPlaying
                        ? 'bg-emerald-500 text-zinc-950 border-emerald-400 scale-105 shadow-lg shadow-emerald-500/20'
                        : 'bg-zinc-900 border-zinc-800/80 text-zinc-400 hover:bg-zinc-800 hover:text-emerald-400 hover:border-zinc-700'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      {isPlaying ? 'volume_up' : 'play_arrow'}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tab 2: Custom Sounds per Notification Category */}
      {activeTab === 'categories' && (
        <div className="space-y-3 animate-fadeIn">
          <p className="text-[11px] text-zinc-400">
            Assign unique notification sounds to specific feature categories:
          </p>

          <div className="space-y-2 max-h-60 overflow-y-auto pr-1 hide-scrollbar">
            {CATEGORY_LABELS.map((cat) => {
              const assignedSound = categorySounds[cat.id] || currentMasterSound;
              const soundObj = AVAILABLE_NOTIFICATION_SOUNDS.find((s) => s.id === assignedSound);

              return (
                <div
                  key={cat.id}
                  className="p-3 bg-zinc-950/60 border border-zinc-800/80 rounded-2xl flex items-center justify-between gap-3 flex-wrap shadow-inner"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center">
                      <span className="material-symbols-outlined text-zinc-400 text-sm">{cat.icon}</span>
                    </div>
                    <span className="font-bold text-zinc-100 text-xs tracking-tight">{cat.label}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={assignedSound}
                      onChange={(e) => handleCategorySoundChange(cat.id, e.target.value)}
                      className="bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-1.5 text-[11px] text-emerald-400 font-bold focus:outline-none focus:border-emerald-500 hover:border-emerald-500/50 transition-colors shadow-sm cursor-pointer"
                    >
                      {AVAILABLE_NOTIFICATION_SOUNDS.map((snd) => (
                        <option key={snd.id} value={snd.id}>
                          {snd.name}
                        </option>
                      ))}
                    </select>

                    <button
                      onClick={() => handlePreviewSound(assignedSound)}
                      title={`Preview ${soundObj?.name || 'sound'}`}
                      className="w-7 h-7 flex items-center justify-center bg-zinc-900 hover:bg-emerald-500 hover:text-zinc-950 hover:border-emerald-500 text-zinc-400 rounded-xl border border-zinc-800 transition-all active-press"
                    >
                      <span className="material-symbols-outlined text-[15px]">volume_up</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Test Chime Footer Button */}
      <div className="pt-3 border-t border-zinc-800/80 flex justify-between items-center text-[11px]">
        <span className="text-zinc-500 font-medium">
          Active: <strong className="text-emerald-400">{AVAILABLE_NOTIFICATION_SOUNDS.find((s) => s.id === currentMasterSound)?.name || 'Default'}</strong>
        </span>

        <button
          onClick={() => handlePreviewSound(currentMasterSound)}
          className="px-3 py-1.5 bg-emerald-500/20 hover:bg-emerald-500 text-emerald-400 hover:text-zinc-950 font-bold rounded-xl border border-emerald-500/30 transition-all flex items-center gap-1.5 shadow-sm"
        >
          <span className="material-symbols-outlined text-sm">play_circle</span>
          <span>Test Sound Chime</span>
        </button>
      </div>
    </div>
  );
};
