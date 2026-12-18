import React from 'react';
import { resolveMediaUrl } from '../lib/media';
import { isSafeBrandLogoUrl } from '../lib/themes';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg';
  showSubtext?: boolean;
  logoUrl?: string;
  platformName?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  size = 'md',
  showSubtext = true,
  logoUrl,
  platformName,
}) => {
  const iconSize = size === 'sm' ? 30 : size === 'lg' ? 44 : 36;
  const safeLogo = logoUrl && isSafeBrandLogoUrl(logoUrl) ? resolveMediaUrl(logoUrl) : '';
  const displayName = (platformName || 'Dynamic Atelier').trim();
  const words = displayName.split(/\s+/);
  const firstWord = words[0] || 'Dynamic';
  const restWords = words.slice(1).join(' ');

  return (
    <div className="inline-flex items-center gap-3 shrink-0">
      {safeLogo ? (
        <img
          src={safeLogo}
          alt={displayName}
          width={iconSize}
          height={iconSize}
          style={{ width: iconSize, height: iconSize }}
          className="rounded-xl object-cover shrink-0 border border-[var(--surface-border)] shadow-sm"
        />
      ) : (
        <div
          style={{ width: iconSize, height: iconSize }}
          className="rounded-xl de-surface-specular border flex items-center justify-center shrink-0 relative overflow-hidden"
        >
          <div
            className="absolute inset-0 opacity-40 pointer-events-none"
            style={{ background: 'radial-gradient(circle at 28% 22%, var(--accent-glow), transparent 68%)' }}
          />
          <svg
            width={Math.round(iconSize * 0.62)}
            height={Math.round(iconSize * 0.62)}
            viewBox="0 0 32 32"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className="relative z-10"
          >
            <path
              d="M6 6H17C22.5228 6 27 10.4772 27 16C27 21.5228 22.5228 26 17 26H6V6Z"
              stroke="var(--text-primary)"
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            <circle cx="16.5" cy="16" r="3.4" fill="var(--accent)" />
          </svg>
        </div>
      )}
      <div className="leading-none min-w-0">
        <div
          className={`font-display font-extrabold tracking-[-0.03em] text-[var(--text-primary)] whitespace-nowrap ${
            size === 'sm' ? 'text-[15px]' : size === 'lg' ? 'text-2xl' : 'text-[17px]'
          }`}
        >
          {firstWord}{' '}
          {restWords && <span className="de-text-accent">{restWords}</span>}
        </div>
        {showSubtext && (
          <div className="text-[10px] font-mono font-semibold uppercase tracking-[0.22em] text-[var(--text-muted)] mt-1 whitespace-nowrap">
            TEAM DYNAMIC
          </div>
        )}
      </div>
    </div>
  );
};
