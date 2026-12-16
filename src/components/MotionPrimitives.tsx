import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';

export const EASE_SMOOTH: [number, number, number, number] = [0.16, 1, 0.3, 1];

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
    transition={{ duration: 0.22, ease: EASE_SMOOTH }}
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
    transition={{ duration: 0.26, delay, ease: EASE_SMOOTH }}
    className={className}
  >
    {children}
  </motion.section>
);
