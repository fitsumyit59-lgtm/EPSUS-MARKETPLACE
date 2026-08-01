import React, { useState, useEffect } from 'react';
import { 
  Timer, 
  Play, 
  Pause, 
  RotateCcw, 
  Volume2, 
  VolumeX, 
  Flame, 
  CheckCircle2, 
  Sparkles,
  Zap
} from 'lucide-react';

export const ProductivityStudyTools: React.FC = () => {
  const [secondsLeft, setSecondsLeft] = useState(25 * 60); // 25 min default
  const [isActive, setIsActive] = useState(false);
  const [mode, setMode] = useState<'focus' | 'short_break' | 'long_break'>('focus');
  const [selectedAmbient, setSelectedAmbient] = useState<string | null>(null);

  useEffect(() => {
    let interval: any = null;
    if (isActive && secondsLeft > 0) {
      interval = setInterval(() => {
        setSecondsLeft((prev) => prev - 1);
      }, 1000);
    } else if (secondsLeft === 0) {
      setIsActive(false);
    }
    return () => clearInterval(interval);
  }, [isActive, secondsLeft]);

  const toggleTimer = () => setIsActive(!isActive);

  const resetTimer = (newMinutes: number, newMode: 'focus' | 'short_break' | 'long_break') => {
    setIsActive(false);
    setMode(newMode);
    setSecondsLeft(newMinutes * 60);
  };

  const formatTime = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const remainderSecs = sec % 60;
    return `${mins.toString().padStart(2, '0')}:${remainderSecs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="p-6 rounded-3xl bg-zinc-900/80 border border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-zinc-100">Pomodoro Focus Timer & Productivity Suite</h1>
            <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-black uppercase">
              Deep Work Engine
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            25-minute interval focus sessions paired with campus ambient study sounds
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left: Pomodoro Timer */}
        <div className="p-8 rounded-3xl bg-zinc-900/80 border border-zinc-800 text-center space-y-6 shadow-level-1">
          <div className="flex items-center justify-center gap-2">
            <button
              onClick={() => resetTimer(25, 'focus')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                mode === 'focus' ? 'bg-emerald-500 text-zinc-950 font-black' : 'bg-zinc-950 text-zinc-400'
              }`}
            >
              Focus (25m)
            </button>
            <button
              onClick={() => resetTimer(5, 'short_break')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                mode === 'short_break' ? 'bg-emerald-500 text-zinc-950 font-black' : 'bg-zinc-950 text-zinc-400'
              }`}
            >
              Short Break (5m)
            </button>
            <button
              onClick={() => resetTimer(15, 'long_break')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                mode === 'long_break' ? 'bg-emerald-500 text-zinc-950 font-black' : 'bg-zinc-950 text-zinc-400'
              }`}
            >
              Long Break (15m)
            </button>
          </div>

          <div className="text-5xl md:text-6xl font-black text-emerald-400 font-mono tracking-tight my-4">
            {formatTime(secondsLeft)}
          </div>

          <div className="flex items-center justify-center gap-3">
            <button
              onClick={toggleTimer}
              className="px-6 py-3 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs rounded-2xl transition-all shadow-sm flex items-center gap-2"
            >
              {isActive ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{isActive ? 'Pause Focus' : 'Start Session'}</span>
            </button>

            <button
              onClick={() => resetTimer(mode === 'focus' ? 25 : mode === 'short_break' ? 5 : 15, mode)}
              className="p-3 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-2xl transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right: Ambient Sounds & Habit Tracker */}
        <div className="p-6 rounded-3xl bg-zinc-900/80 border border-zinc-800 space-y-5">
          <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-emerald-400" />
            <span>Campus Ambient Study Sounds</span>
          </h3>

          <div className="grid grid-cols-2 gap-3">
            {[
              { name: 'Campus Rain & Thunder', desc: 'Relaxing rainfall' },
              { name: 'Library Whispers', desc: 'Quiet study room' },
              { name: 'Coffee Shop Atmosphere', desc: 'Background hum' },
              { name: 'Binaural Focus Beats', desc: 'Alpha wave focus' },
            ].map((amb, idx) => {
              const isPlaying = selectedAmbient === amb.name;
              return (
                <button
                  key={idx}
                  onClick={() => setSelectedAmbient(isPlaying ? null : amb.name)}
                  className={`p-3.5 rounded-2xl border text-left transition-all ${
                    isPlaying
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                      : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:bg-zinc-900'
                  }`}
                >
                  <div className="font-bold text-xs">{amb.name}</div>
                  <div className="text-[10px] text-zinc-400 mt-0.5">{isPlaying ? '🔊 Playing' : amb.desc}</div>
                </button>
              );
            })}
          </div>

          <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-zinc-200">
              <span className="flex items-center gap-1.5 text-orange-400">
                <Flame className="w-4 h-4" />
                <span>7-Day Active Study Streak</span>
              </span>
              <span className="text-emerald-400">14.5 hrs total</span>
            </div>
            <p className="text-[11px] text-zinc-400">
              Great job! You have logged over 2 hours of daily focused revision this week.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
