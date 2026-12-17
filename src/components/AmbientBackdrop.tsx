import React from 'react';
import { useReducedMotion } from 'motion/react';

/**
 * Ambient atmospheric living background layer.
 * Uses GPU-composited slow orbital gradients + gentle floating light specks.
 * Respects reduced-motion accessibility preferences automatically.
 */
export const AmbientBackdrop: React.FC = () => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden z-0 select-none"
    >
      {/* Slow drifting primary accent aurora */}
      <div
        className={`absolute -top-44 -left-32 w-[520px] h-[520px] rounded-full blur-[120px] opacity-[0.16] ${
          prefersReducedMotion ? '' : 'de-orb-slow'
        }`}
        style={{
          background: 'radial-gradient(circle, var(--accent) 0%, transparent 70%)',
        }}
      />

      {/* Counter-drifting secondary atmospheric glow */}
      <div
        className={`absolute top-[28%] -right-40 w-[560px] h-[560px] rounded-full blur-[135px] opacity-[0.12] ${
          prefersReducedMotion ? '' : 'de-orb-reverse'
        }`}
        style={{
          background: 'radial-gradient(circle, var(--accent-secondary) 0%, transparent 72%)',
        }}
      />

      {/* Deep bottom harmonic wash */}
      <div
        className={`absolute -bottom-48 left-[22%] w-[640px] h-[420px] rounded-full blur-[130px] opacity-[0.1] ${
          prefersReducedMotion ? '' : 'de-orb-float'
        }`}
        style={{
          background: 'radial-gradient(circle, var(--accent) 0%, transparent 72%)',
        }}
      />

      {/* Subtle rhythmic living halo */}
      <div
        className={`absolute top-[42%] left-[44%] -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full blur-[140px] ${
          prefersReducedMotion ? 'opacity-[0.1]' : 'de-heartbeat-aura'
        }`}
        style={{
          background: 'radial-gradient(circle, var(--accent-secondary) 0%, transparent 72%)',
        }}
      />

      {/* Subtle ambient light particles (non-distracting GPU drift) */}
      {!prefersReducedMotion && (
        <div className="absolute inset-0 opacity-45">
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
