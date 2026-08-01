import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { User } from '../types';
import { api } from '../services/api';

interface BirthdaySurpriseModalProps {
  user: User;
  isOpen: boolean;
  onClose: () => void;
  onNavigateToBirthdayWall?: () => void;
  onPostAnnouncementSuccess?: () => void;
}

export const BirthdaySurpriseModal: React.FC<BirthdaySurpriseModalProps> = ({
  user,
  isOpen,
  onClose,
  onNavigateToBirthdayWall,
  onPostAnnouncementSuccess,
}) => {
  const [reducedMotion, setReducedMotion] = useState(false);
  const [postedAnnouncement, setPostedAnnouncement] = useState(false);
  const [isPosting, setIsPosting] = useState(false);
  const [audioMuted, setAudioMuted] = useState(false);

  // Synthesize celebratory chime sound using Web Audio API if permitted
  useEffect(() => {
    if (isOpen && !audioMuted) {
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
          notes.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.15, ctx.currentTime + idx * 0.12);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.12 + 0.4);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime + idx * 0.12);
            osc.stop(ctx.currentTime + idx * 0.12 + 0.5);
          });
        }
      } catch (err) {
        // Audio context play restriction fallback
      }
    }
  }, [isOpen, audioMuted]);

  if (!isOpen) return null;

  const handlePostAnnouncement = async () => {
    setIsPosting(true);
    try {
      await api.postBirthdayAnnouncement();
      setPostedAnnouncement(true);
      if (onPostAnnouncementSuccess) onPostAnnouncementSuccess();
    } catch (err) {
      console.error('Failed to post birthday announcement:', err);
    } finally {
      setIsPosting(false);
    }
  };

  const confettiItems = Array.from({ length: 24 }).map((_, i) => ({
    id: i,
    x: Math.random() * 100,
    y: -10 - Math.random() * 20,
    size: Math.random() * 12 + 8,
    color: ['#F59E0B', '#EC4899', '#8B5CF6', '#10B981', '#3B82F6', '#EF4444'][i % 6],
    duration: Math.random() * 3 + 2.5,
    delay: Math.random() * 1.5,
    rotation: Math.random() * 360,
  }));

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
        {/* Confetti Particle Cannon Background */}
        {!reducedMotion && (
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            {confettiItems.map((item) => (
              <motion.div
                key={item.id}
                initial={{ top: `${item.y}%`, left: `${item.x}%`, rotate: 0, opacity: 1 }}
                animate={{
                  top: ['-5%', '105%'],
                  left: [`${item.x}%`, `${item.x + (item.id % 2 === 0 ? 15 : -15)}%`],
                  rotate: [0, item.rotation * 3],
                  opacity: [1, 1, 0],
                }}
                transition={{
                  duration: item.duration,
                  repeat: Infinity,
                  delay: item.delay,
                  ease: 'linear',
                }}
                style={{
                  position: 'absolute',
                  width: `${item.size}px`,
                  height: `${item.size * 0.6}px`,
                  backgroundColor: item.color,
                  borderRadius: '3px',
                }}
              />
            ))}
          </div>
        )}

        {/* Modal Window */}
        <motion.div
          initial={{ scale: 0.85, opacity: 0, y: 30 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.85, opacity: 0, y: 30 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="relative w-full max-w-lg bg-zinc-900 border-2 border-amber-500/50 rounded-3xl p-6 sm:p-8 shadow-2xl overflow-hidden text-center z-10"
        >
          {/* Radial Glow Overlay */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-96 bg-gradient-to-b from-amber-500/20 via-purple-500/10 to-transparent rounded-full blur-3xl pointer-events-none" />

          {/* Top Accessibility Bar */}
          <div className="relative flex items-center justify-between mb-4 z-10">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAudioMuted(!audioMuted)}
                className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 transition-all text-xs flex items-center gap-1"
                title="Toggle Celebratory Chime Sound"
              >
                <span className="material-symbols-outlined text-[16px]">
                  {audioMuted ? 'volume_off' : 'volume_up'}
                </span>
                <span>{audioMuted ? 'Muted' : 'Sound On'}</span>
              </button>

              <button
                type="button"
                onClick={() => setReducedMotion(!reducedMotion)}
                className={`p-1.5 rounded-lg text-xs transition-all flex items-center gap-1 ${
                  reducedMotion ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'bg-zinc-800 text-zinc-400'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">accessibility_new</span>
                <span>{reducedMotion ? 'Reduced Motion' : 'FX Active'}</span>
              </button>
            </div>

            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-700 flex items-center justify-center transition-all"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>

          {/* User Avatar with Crown Badge & Animated Ring */}
          <div className="relative inline-block my-2">
            <motion.div
              animate={reducedMotion ? {} : { scale: [1, 1.05, 1], rotate: [0, 2, -2, 0] }}
              transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
              className="relative"
            >
              <img
                src={user.avatar}
                alt={user.name}
                className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover border-4 border-amber-400 shadow-xl mx-auto"
              />
              <div className="absolute -top-4 -right-2 bg-gradient-to-r from-amber-400 to-yellow-500 text-zinc-950 p-2 rounded-full shadow-lg border-2 border-zinc-900 flex items-center justify-center animate-bounce">
                <span className="text-2xl">👑</span>
              </div>
              <div className="absolute -bottom-2 inset-x-0 bg-amber-500 text-zinc-950 font-black text-[10px] tracking-wider uppercase py-0.5 px-2 rounded-full shadow-md mx-auto w-max border border-amber-300">
                Birthday Royalty
              </div>
            </motion.div>
          </div>

          {/* Main Festive Headline */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mt-4 space-y-2"
          >
            <h2 className="text-2xl sm:text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-300 via-yellow-200 to-pink-400 tracking-tight">
              🎉 Happy Birthday, {user.name.split(' ')[0]}! 🎂
            </h2>
            <p className="text-sm text-zinc-300 leading-relaxed max-w-sm mx-auto">
              The entire EUS Campus Community is celebrating you today! Enjoy your special day with exclusive profile badges, virtual gifts, and warm wishes.
            </p>
          </motion.div>

          {/* Unlocked Birthday Achievements */}
          <div className="my-6 bg-zinc-950/80 border border-amber-500/30 rounded-2xl p-4 text-left space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                <span className="text-base">🏆</span> Unlocked Birthday Perks
              </span>
              <span className="text-[10px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full font-semibold border border-amber-500/30">
                Active Today
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs text-zinc-200">
              <div className="flex items-center gap-2 bg-zinc-900/90 p-2 rounded-xl border border-zinc-800">
                <span className="text-lg">👑</span>
                <div>
                  <div className="font-semibold text-amber-300">Crown Frame</div>
                  <div className="text-[10px] text-zinc-400">On your profile</div>
                </div>
              </div>

              <div className="flex items-center gap-2 bg-zinc-900/90 p-2 rounded-xl border border-zinc-800">
                <span className="text-lg">⭐</span>
                <div>
                  <div className="font-semibold text-amber-300">Birthday Star</div>
                  <div className="text-[10px] text-zinc-400">Permanent Badge</div>
                </div>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="space-y-2.5">
            {!postedAnnouncement ? (
              <button
                type="button"
                onClick={handlePostAnnouncement}
                disabled={isPosting}
                className="w-full py-3 px-4 bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 hover:from-amber-400 hover:to-yellow-400 text-zinc-950 font-black rounded-2xl text-sm transition-all shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2"
              >
                {isPosting ? (
                  <>
                    <span className="material-symbols-outlined animate-spin text-base">sync</span>
                    Publishing Birthday Post...
                  </>
                ) : (
                  <>
                    <span className="text-base">📣</span>
                    Announce Birthday on Campus Feed
                  </>
                )}
              </button>
            ) : (
              <div className="w-full py-2.5 px-4 bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs font-bold rounded-2xl flex items-center justify-center gap-2">
                <span className="material-symbols-outlined text-base">check_circle</span>
                Birthday Announcement Posted to Community!
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                onClose();
                if (onNavigateToBirthdayWall) onNavigateToBirthdayWall();
              }}
              className="w-full py-3 px-4 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-bold rounded-2xl text-sm transition-all flex items-center justify-center gap-2 border border-zinc-700"
            >
              <span className="text-base">💌</span>
              View My Birthday Wall & Received Gifts
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
