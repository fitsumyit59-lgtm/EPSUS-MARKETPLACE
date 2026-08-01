import React, { useState, useRef, useEffect } from 'react';

interface PullToRefreshProps {
  onRefresh: () => Promise<any> | void;
  children: React.ReactNode;
  className?: string;
  disabled?: boolean;
  style?: React.CSSProperties;
}

export const PullToRefresh: React.FC<PullToRefreshProps> = ({ onRefresh, children, className = '', disabled = false, style }) => {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pullDistance, setPullDistance] = useState(0);
  const startYRef = useRef<number>(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const threshold = 70; // px required to trigger refresh

  const handleTouchStart = (e: React.TouchEvent) => {
    if (disabled || (containerRef.current && containerRef.current.scrollTop === 0)) {
      startYRef.current = e.touches[0].clientY;
    } else {
      startYRef.current = 0;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (disabled || !startYRef.current || isRefreshing) return;
    const currentY = e.touches[0].clientY;
    const diff = currentY - startYRef.current;
    
    if (diff > 0 && containerRef.current && containerRef.current.scrollTop === 0) {
      // Apply dampening resistance
      const dampened = Math.min(diff * 0.4, 120);
      setPullDistance(dampened);
    } else {
      setPullDistance(0);
    }
  };

  const handleTouchEnd = async () => {
    if (disabled || !startYRef.current || isRefreshing) return;
    
    if (pullDistance >= threshold) {
      setIsRefreshing(true);
      setPullDistance(50); // resting spinner height
      try {
        await onRefresh();
      } finally {
        setIsRefreshing(false);
        setPullDistance(0);
      }
    } else {
      setPullDistance(0);
    }
    startYRef.current = 0;
  };

  return (
    <div 
      ref={containerRef}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className={`relative overflow-y-auto overscroll-y-contain ${className}`}
      style={style}
    >
      {/* Instagram-style spinner indicator */}
      <div 
        className="absolute left-0 right-0 flex items-center justify-center z-50 pointer-events-none transition-transform duration-200"
        style={{ 
          top: '12px',
          transform: `translateY(${Math.max(0, pullDistance - 40)}px)`,
          opacity: pullDistance > 10 ? Math.min(pullDistance / threshold, 1) : 0
        }}
      >
        <div className="w-9 h-9 rounded-full bg-zinc-900 border border-zinc-700 shadow-xl flex items-center justify-center text-emerald-400">
          <span className={`material-symbols-outlined text-[20px] ${isRefreshing ? 'animate-spin' : ''}`} style={{ transform: `rotate(${pullDistance * 3}deg)` }}>
            {isRefreshing ? 'progress_activity' : 'refresh'}
          </span>
        </div>
      </div>

      <div 
        style={{ transform: `translateY(${pullDistance > 0 ? pullDistance * 0.35 : 0}px)`, transition: pullDistance === 0 ? 'transform 0.25s ease-out' : 'none' }}
      >
        {children}
      </div>
    </div>
  );
};
