import React, { useEffect } from 'react';
import { useReducedMotion } from 'motion/react';

/**
 * Ambient atmospheric living background layer.
 * Uses GPU-composited slow orbital gradients, subtle masked architectural grid,
 * and gentle floating light specks. Automatically pauses when tab is inactive
 * and respects reduced-motion accessibility preferences.
 */
export const AmbientBackdrop: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const syncVisibility = () => {
      document.documentElement.classList.toggle('de-animations-paused', document.hidden);
    };
    syncVisibility();
    document.addEventListener('visibilitychange', syncVisibility);
    return () => {
      document.removeEventListener('visibilitychange', syncVisibility);
      document.documentElement.classList.remove('de-animations-paused');
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden z-0 select-none"
    >
      {/* Whisper-subtle architectural grid fading gracefully into the horizon */}
      <div className="absolute inset-x-0 top-0 h-[72vh] de-grid-overlay opacity-75" />

      {/* Slow drifting primary accent aurora */}
      <div
        className={`absolute -top-48 -left-32 w-[540px] h-[540px] rounded-full blur-[125px] opacity-[0.15] ${
          prefersReducedMotion ? '' : 'de-orb-slow'
        }`}
        style={{
          background: 'radial-gradient(circle, var(--accent) 0%, transparent 70%)',
        }}
      />

      {/* Counter-drifting secondary atmospheric glow */}
      <div
        className={`absolute top-[26%] -right-40 w-[560px] h-[560px] rounded-full blur-[135px] opacity-[0.11] ${
          prefersReducedMotion ? '' : 'de-orb-reverse'
        }`}
        style={{
          background: 'radial-gradient(circle, var(--accent-secondary) 0%, transparent 72%)',
        }}
      />

      {/* Deep bottom harmonic wash */}
      <div
        className={`absolute -bottom-48 left-[22%] w-[640px] h-[420px] rounded-full blur-[135px] opacity-[0.09] ${
          prefersReducedMotion ? '' : 'de-orb-float'
        }`}
        style={{
          background: 'radial-gradient(circle, var(--accent) 0%, transparent 72%)',
        }}
      />

      {/* Subtle rhythmic living halo */}
      <div
        className={`absolute top-[42%] left-[44%] -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full blur-[145px] ${
          prefersReducedMotion ? 'opacity-[0.08]' : 'de-heartbeat-aura'
        }`}
        style={{
          background: 'radial-gradient(circle, var(--accent-secondary) 0%, transparent 72%)',
        }}
      />

      {/* Subtle ambient light particles (non-distracting GPU drift) */}
      {!prefersReducedMotion && (
        <div className="absolute inset-0 opacity-40">
          <span
            className="de-particle de-particle-1"
            style={{ backgroundColor: 'var(--accent-secondary)' }}
          />
          <span
            className="de-particle de-particle-2"
            style={{ backgroundColor: 'var(--accent)' }}
          />
          <span
            className="de-particle de-particle-3"
            style={{ backgroundColor: 'var(--accent-secondary)' }}
          />
          <span
            className="de-particle de-particle-4"
            style={{ backgroundColor: 'var(--accent)' }}
          />
          <span
            className="de-particle de-particle-5"
            style={{ backgroundColor: 'var(--accent-secondary)' }}
          />
        </div>
      )}
    </div>
  );
};
