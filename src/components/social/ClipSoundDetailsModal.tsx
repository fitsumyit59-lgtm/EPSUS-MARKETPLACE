import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Clip } from '../../types';
import { api } from '../../services/api';

interface ClipSoundDetailsModalProps {
  isOpen: boolean;
  soundTitle: string;
  soundAuthor?: string;
  onClose: () => void;
  onSelectClip: (clip: Clip) => void;
  onUseSound: (soundTitle: string) => void;
}

export const ClipSoundDetailsModal: React.FC<ClipSoundDetailsModalProps> = ({
  isOpen,
  soundTitle,
  soundAuthor,
  onClose,
  onSelectClip,
  onUseSound,
}) => {
  const [clips, setClips] = useState<Clip[]>([]);
  const [loading, setLoading] = useState(true);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);

  useEffect(() => {
    if (isOpen && soundTitle) {
      loadSoundClips();
    }
  }, [isOpen, soundTitle]);

  const loadSoundClips = async () => {
    setLoading(true);
    try {
      const res = await api.getClipsBySound(soundTitle);
      setClips(res || []);
    } catch (err) {
      console.error('Failed to load sound clips', err);
      setClips([]);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-[160] bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto font-sans text-white animate-fade-in"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl my-auto flex flex-col max-h-[88vh]"
      >
        {/* Header */}
        <div className="p-5 border-b border-zinc-800 bg-zinc-900/60 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-12 h-12 rounded-full bg-gradient-to-tr from-emerald-500 to-teal-300 p-0.5 shadow-lg ${isPlayingPreview ? 'animate-spin' : ''}`}>
              <div className="w-full h-full bg-zinc-950 rounded-full flex items-center justify-center border border-zinc-800">
                <span className="material-symbols-outlined text-emerald-400 text-xl">music_note</span>
              </div>
            </div>

            <div>
              <h3 className="font-bold text-base text-white flex items-center gap-2">
                {soundTitle || 'Original Audio'}
                <button
                  onClick={() => setIsPlayingPreview(!isPlayingPreview)}
                  className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 text-[10px] font-bold rounded-md hover:bg-emerald-500/30"
                >
                  {isPlayingPreview ? 'Pause' : 'Play Preview'}
                </button>
              </h3>
              <p className="text-zinc-400 text-xs">Original sound by {soundAuthor || 'Campus Creator'}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                onUseSound(soundTitle);
                onClose();
              }}
              className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs rounded-xl shadow-lg transition-all flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-sm">videocam</span>
              Use Sound
            </button>

            <button
              onClick={onClose}
              className="p-1.5 text-zinc-400 hover:text-white rounded-xl hover:bg-zinc-800 transition-colors"
            >
              <span className="material-symbols-outlined text-xl">close</span>
            </button>
          </div>
        </div>

        {/* Content Grid */}
        <div className="p-5 overflow-y-auto space-y-4">
          <div className="flex justify-between items-center text-xs text-zinc-400">
            <span>Clips using this audio ({clips.length})</span>
          </div>

          {loading ? (
            <div className="py-16 text-center space-y-2">
              <div className="w-8 h-8 border-3 border-emerald-400 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-zinc-400 text-xs font-bold">Loading audio clips...</p>
            </div>
          ) : clips.length === 0 ? (
            <div className="py-16 text-center text-zinc-500 text-xs">No clips found using this sound yet. Be the first!</div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {clips.map((clip) => (
                <div
                  key={clip.id}
                  className="group relative bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden hover:border-emerald-500/50 transition-all cursor-pointer"
                  onClick={() => {
                    onSelectClip(clip);
                    onClose();
                  }}
                >
                  <div className="relative aspect-[9/16] bg-black overflow-hidden">
                    <img src={clip.thumbnailUrl} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent p-2 flex items-end">
                      <p className="text-[10px] text-white font-medium line-clamp-1">@{clip.userName}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};
