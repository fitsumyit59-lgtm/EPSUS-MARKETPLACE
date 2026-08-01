import React from 'react';
import { SellerRankTier } from '../types';

interface VerifiedBadgeProps {
  rank?: SellerRankTier;
  verified?: boolean;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  compact?: boolean;
  className?: string;
}

export const VerifiedBadge: React.FC<VerifiedBadgeProps> = ({
  rank = 'EUS Member',
  verified = true,
  size = 'md',
  showLabel = true,
  className = '',
}) => {
  if (!verified && !rank) return null;

  const sizeClasses = {
    sm: 'text-[12px] px-2 py-0.5 gap-1',
    md: 'text-[13px] px-2.5 py-1 gap-1.5',
    lg: 'text-[14px] px-3 py-1.5 gap-2',
  };

  const iconSizes = {
    sm: 'text-[14px]',
    md: 'text-[16px]',
    lg: 'text-[18px]',
  };

  if (rank === 'EUS Member') {
    return (
      <span
        title="EUS Member"
        className={`inline-flex items-center font-semibold rounded-full bg-zinc-900/80 text-zinc-400 border border-zinc-800 shadow-sm ${sizeClasses[size]} ${className}`}
      >
        <span
          className={`material-symbols-outlined text-zinc-500 ${iconSizes[size]}`}
        >
          person
        </span>
        {showLabel && <span className="font-bold">EUS Member</span>}
      </span>
    );
  }

  if (rank === 'Diamond') {
    return (
      <span
        title="EUS Diamond Verified Seller"
        className={`inline-flex items-center font-semibold rounded-full bg-cyan-950/80 text-cyan-300 border border-cyan-500/50 diamond-badge shadow-sm ${sizeClasses[size]} ${className}`}
      >
        <span
          className={`material-symbols-outlined fill text-cyan-400 ${iconSizes[size]}`}
        >
          diamond
        </span>
        {showLabel && <span className="text-cyan-300 font-bold">Diamond Seller</span>}
      </span>
    );
  }

  if (rank === 'Gold') {
    return (
      <span
        title="EUS Gold Verified Seller"
        className={`inline-flex items-center font-semibold rounded-full bg-amber-950/80 text-amber-300 border border-amber-500/50 shadow-sm ${sizeClasses[size]} ${className}`}
      >
        <span
          className={`material-symbols-outlined fill text-amber-400 ${iconSizes[size]}`}
        >
          stars
        </span>
        {showLabel && <span className="font-bold">Gold Seller</span>}
      </span>
    );
  }

  if (rank === 'Silver') {
    return (
      <span
        title="EUS Silver Verified Seller"
        className={`inline-flex items-center font-semibold rounded-full bg-zinc-800/90 text-zinc-200 border border-zinc-700 shadow-sm ${sizeClasses[size]} ${className}`}
      >
        <span
          className={`material-symbols-outlined fill text-zinc-400 ${iconSizes[size]}`}
        >
          workspace_premium
        </span>
        {showLabel && <span className="font-bold">Silver Seller</span>}
      </span>
    );
  }

  return (
    <span
      title="EUS Bronze Seller"
      className={`inline-flex items-center font-semibold rounded-full bg-orange-950/60 text-orange-300 border border-orange-800/50 ${sizeClasses[size]} ${className}`}
    >
      <span
        className={`material-symbols-outlined fill text-orange-400 ${iconSizes[size]}`}
      >
        military_tech
      </span>
      {showLabel && <span className="font-medium">Bronze Seller</span>}
    </span>
  );
};
