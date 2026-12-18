import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

export const EASE_SMOOTH: [number, number, number, number] = [0.16, 1, 0.3, 1];
export const SPRING_SNAPPY = { type: 'spring' as const, stiffness: 420, damping: 32 };
export const SPRING_GENTLE = { type: 'spring' as const, stiffness: 280, damping: 28 };

const AMBIENT_MOTES = [
  { id: 'm1', left: '14%', top: '22%', size: 3, duration: '15s', delay: '0s', mobile: true },
  { id: 'm2', left: '78%', top: '18%', size: 4, duration: '18s', delay: '-4s', mobile: true },
  { id: 'm3', left: '34%', top: '68%', size: 3, duration: '16s', delay: '-7s', mobile: true },
  { id: 'm4', left: '86%', top: '72%', size: 3, duration: '20s', delay: '-2s', mobile: true },
  { id: 'm5', left: '52%', top: '34%', size: 2.5, duration: '17s', delay: '-9s', mobile: false },
  { id: 'm6', left: '22%', top: '84%', size: 3.5, duration: '21s', delay: '-5s', mobile: false },
  { id: 'm7', left: '66%', top: '52%', size: 2.5, duration: '19s', delay: '-11s', mobile: false },
  { id: 'm8', left: '9%', top: '50%', size: 3, duration: '22s', delay: '-6s', mobile: false },
];

export const LivingAmbientBackdrop: React.FC<{
  intensity?: 'subtle' | 'cinematic';
  className?: string;
}> = ({ intensity = 'subtle', className = '' }) => {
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

  const orbOpacity = intensity === 'cinematic' ? 'opacity-70' : 'opacity-45';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 overflow-hidden z-0 ${className}`}
    >
      {/* Slowly drifting atmospheric light orbs (GPU-composited transform only) */}
      <div
        className={`animate-orb-a absolute -top-32 -left-24 w-[44vw] max-w-[560px] aspect-square rounded-full blur-3xl ${orbOpacity}`}
        style={{
          background: 'radial-gradient(circle, var(--accent-glow) 0%, transparent 70%)',
        }}
      />
      <div
        className={`animate-orb-b absolute -bottom-36 -right-24 w-[48vw] max-w-[620px] aspect-square rounded-full blur-3xl ${orbOpacity}`}
        style={{
          background: 'radial-gradient(circle, var(--accent-soft) 0%, transparent 72%)',
        }}
      />

      {/* Subtle floating light particles */}
      {AMBIENT_MOTES.map((m) => (
        <span
          key={m.id}
          className={`animate-particle-drift absolute rounded-full ${m.mobile ? '' : 'hidden md:block'}`}
          style={
            {
              left: m.left,
              top: m.top,
              width: `${m.size}px`,
              height: `${m.size}px`,
              backgroundColor: 'var(--accent)',
              boxShadow: '0 0 8px var(--accent-glow)',
              animationDelay: m.delay,
              '--particle-duration': m.duration,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};

export const AnimatedCounter: React.FC<{
  value: number;
  formatter?: (val: number) => string;
  className?: string;
}> = ({ value, formatter, className = '' }) => {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const startVal = prevRef.current;
    const endVal = value;
    prevRef.current = value;
    if (startVal === endVal) {
      setDisplay(endVal);
      return;
    }

    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      setDisplay(endVal);
      return;
    }

    const duration = 380;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = startVal + (endVal - startVal) * eased;
      setDisplay(Math.round(current));
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setDisplay(endVal);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <span className={`tabular-nums ${className}`}>
      {formatter ? formatter(display) : display.toLocaleString()}
    </span>
  );
};

export const PageStage: React.FC<{
  stageKey?: string;
  className?: string;
  children: React.ReactNode;
}> = ({ stageKey, className = '', children }) => (
  <motion.div
    key={stageKey}
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -6 }}
    transition={{ duration: 0.24, ease: EASE_SMOOTH }}
    className={className}
  >
    {children}
  </motion.div>
);

export const StaggerSection: React.FC<{
  children: React.ReactNode;
  className?: string;
  delay?: number;
}> = ({ children, className = '', delay = 0 }) => (
  <motion.section
    initial={{ opacity: 0, y: 12 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.3, delay, ease: EASE_SMOOTH }}
    className={className}
  >
    {children}
  </motion.section>
);

export const RevealBlock: React.FC<{
  children: React.ReactNode;
  className?: string;
  delay?: number;
}> = ({ children, className = '', delay = 0 }) => {
  const prefersReducedMotion = useReducedMotion();
  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.34, delay, ease: EASE_SMOOTH }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export const StaggerCard: React.FC<{
  index?: number;
  className?: string;
  children: React.ReactNode;
  onClick?: () => void;
}> = ({ index = 0, className = '', children, onClick }) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{
      duration: 0.26,
      delay: Math.min(index, 6) * 0.035,
      ease: EASE_SMOOTH,
    }}
    className={className}
    onClick={onClick}
  >
    {children}
  </motion.div>
);

/**
 * Interactive cursor-tracking optical spotlight surface.
 * Uses CSS custom properties for zero-re-render GPU hover lighting on pointer devices.
 * Automatically disables when reduced-motion is preferred or on touch screens.
 */
export const SpotlightCard: React.FC<{
  className?: string;
  onClick?: () => void;
  role?: string;
  tabIndex?: number;
  children: React.ReactNode;
}> = ({ className = '', onClick, role, tabIndex, children }) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (prefersReducedMotion) return;
      const el = cardRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      el.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
      el.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
    },
    [prefersReducedMotion]
  );

  return (
    <div
      ref={cardRef}
      role={role}
      tabIndex={tabIndex}
      onClick={onClick}
      onMouseMove={handleMouseMove}
      className={`de-spotlight-card ${className}`}
    >
      {children}
    </div>
  );
};
