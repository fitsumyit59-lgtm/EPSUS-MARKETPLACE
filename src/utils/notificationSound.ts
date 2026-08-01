/**
 * Web Audio API synthesizer for clean, pleasant notification chimes.
 * Does not rely on external MP3 assets so it always succeeds offline and online.
 */

export interface SoundOption {
  id: string;
  name: string;
  description: string;
  icon: string;
}

export const AVAILABLE_NOTIFICATION_SOUNDS: SoundOption[] = [
  { id: 'emerald_sparkle', name: 'Emerald Sparkle', description: 'Clean double chime (Default)', icon: 'auto_awesome' },
  { id: 'classic_bell', name: 'Classic Bell', description: 'Crisp dual-tone bell ring', icon: 'notifications' },
  { id: 'pulse_synth', name: 'Pulse Synth', description: 'Punchy electronic synth pop', icon: 'graphic_eq' },
  { id: 'gentle_harp', name: 'Gentle Harp', description: 'Soft 3-note ascending harp chime', icon: 'music_note' },
  { id: 'digital_ping', name: 'Digital Ping', description: 'Short high-frequency pop', icon: 'bolt' },
  { id: 'marimba_drop', name: 'Marimba Drop', description: 'Warm wooden resonant tap', icon: 'blur_on' },
  { id: 'cosmic_sweep', name: 'Cosmic Sweep', description: 'Ethereal futuristic glide', icon: 'travel_explore' },
  { id: 'urgent_alert', name: 'Urgent Alert', description: 'Sharp tri-tone warning chime', icon: 'warning' },
];

class NotificationSoundEngine {
  private audioCtx: AudioContext | null = null;

  private getAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        this.audioCtx = new AudioContextClass();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  /**
   * Plays a selected sound tone or default chime.
   */
  public playTone(soundId: string = 'emerald_sparkle', priority?: string, forcePlay: boolean = false) {
    if (!forcePlay) {
      const isMuted = localStorage.getItem('eus_notif_muted') === 'true';
      if (isMuted) return;
    }

    try {
      const ctx = this.getAudioContext();
      if (!ctx) return;

      if (priority === 'Critical' || priority === 'Emergency') {
        soundId = 'urgent_alert';
      }

      const now = ctx.currentTime;
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.18, now);
      masterGain.connect(ctx.destination);

      switch (soundId) {
        case 'classic_bell': {
          const frequencies = [659.25, 880.00]; // E5, A5
          frequencies.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + idx * 0.12);

            gain.gain.setValueAtTime(0, now + idx * 0.12);
            gain.gain.linearRampToValueAtTime(0.22, now + idx * 0.12 + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.45);

            osc.connect(gain);
            gain.connect(masterGain);

            osc.start(now + idx * 0.12);
            osc.stop(now + idx * 0.12 + 0.5);
          });
          break;
        }

        case 'pulse_synth': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(440, now);
          osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);

          gain.gain.setValueAtTime(0.22, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

          osc.connect(gain);
          gain.connect(masterGain);

          osc.start(now);
          osc.stop(now + 0.24);
          break;
        }

        case 'gentle_harp': {
          const frequencies = [523.25, 659.25, 783.99]; // C5, E5, G5
          frequencies.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + idx * 0.07);

            gain.gain.setValueAtTime(0, now + idx * 0.07);
            gain.gain.linearRampToValueAtTime(0.2, now + idx * 0.07 + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.07 + 0.38);

            osc.connect(gain);
            gain.connect(masterGain);

            osc.start(now + idx * 0.07);
            osc.stop(now + idx * 0.07 + 0.42);
          });
          break;
        }

        case 'digital_ping': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(1046.50, now); // C6
          osc.frequency.setValueAtTime(1318.51, now + 0.05); // E6

          gain.gain.setValueAtTime(0.2, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

          osc.connect(gain);
          gain.connect(masterGain);

          osc.start(now);
          osc.stop(now + 0.2);
          break;
        }

        case 'marimba_drop': {
          const frequencies = [349.23, 523.25]; // F4, C5
          frequencies.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, now + idx * 0.09);

            gain.gain.setValueAtTime(0, now + idx * 0.09);
            gain.gain.linearRampToValueAtTime(0.25, now + idx * 0.09 + 0.005);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.25);

            osc.connect(gain);
            gain.connect(masterGain);

            osc.start(now + idx * 0.09);
            osc.stop(now + idx * 0.09 + 0.28);
          });
          break;
        }

        case 'cosmic_sweep': {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(320, now);
          osc.frequency.exponentialRampToValueAtTime(1200, now + 0.22);

          gain.gain.setValueAtTime(0.01, now);
          gain.gain.linearRampToValueAtTime(0.2, now + 0.1);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

          osc.connect(gain);
          gain.connect(masterGain);

          osc.start(now);
          osc.stop(now + 0.35);
          break;
        }

        case 'urgent_alert': {
          const frequencies = [523.25, 659.25, 783.99, 1046.50];
          frequencies.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, now + idx * 0.08);

            gain.gain.setValueAtTime(0, now + idx * 0.08);
            gain.gain.linearRampToValueAtTime(0.22, now + idx * 0.08 + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.35);

            osc.connect(gain);
            gain.connect(masterGain);

            osc.start(now + idx * 0.08);
            osc.stop(now + idx * 0.08 + 0.4);
          });
          break;
        }

        case 'emerald_sparkle':
        default: {
          const frequencies = [587.33, 880.00]; // D5, A5
          frequencies.forEach((freq, idx) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, now + idx * 0.1);

            gain.gain.setValueAtTime(0, now + idx * 0.1);
            gain.gain.linearRampToValueAtTime(0.18, now + idx * 0.1 + 0.01);
            gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 0.3);

            osc.connect(gain);
            gain.connect(masterGain);

            osc.start(now + idx * 0.1);
            osc.stop(now + idx * 0.1 + 0.35);
          });
          break;
        }
      }
    } catch (e) {
      // Audio autoplay restrictions might catch audio before user gesture
    }
  }

  /**
   * Alias for backward compatibility
   */
  public playChime(priority: 'Low' | 'Normal' | 'Important' | 'Critical' | 'Emergency' = 'Normal', soundId?: string) {
    this.playTone(soundId || 'emerald_sparkle', priority);
  }
}

export const notificationSound = new NotificationSoundEngine();

