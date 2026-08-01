import React from 'react';
import logoImg from '../assets/images/eus_nexus_new_logo_1785014889342.jpg';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showSlogan?: boolean;
  showSubtitle?: boolean;
  className?: string;
  isDayMode?: boolean;
  useImage?: boolean;
  accentColor?: string;
}

export const Logo: React.FC<LogoProps> = ({
  size = 'md',
  showSlogan = false,
  showSubtitle = false,
  className = '',
  isDayMode = false,
  useImage = true,
  accentColor = '#FBBF24', // Default amber-400
}) => {
  // Height sizing
  const heightMap = {
    sm: 'h-8',
    md: 'h-10',
    lg: 'h-14',
    xl: 'h-24',
  };

  const textSizes = {
    sm: { title: 'text-base', subtitle: 'text-[9px] tracking-[0.25em]', slogan: 'text-[9px]' },
    md: { title: 'text-xl md:text-[22px]', subtitle: 'text-[11px] tracking-[0.22em]', slogan: 'text-xs' },
    lg: { title: 'text-2xl md:text-3xl', subtitle: 'text-xs tracking-[0.25em]', slogan: 'text-sm' },
    xl: { title: 'text-4xl md:text-5xl', subtitle: 'text-base tracking-[0.28em]', slogan: 'text-base' },
  };

  if (useImage) {
    return (
      <div className={`flex items-center gap-3 ${className}`}>
        <img
          src={logoImg}
          alt="EUS NEXUS — Where Smart Students Connect & Thrive."
          className={`${heightMap[size]} aspect-square object-cover rounded-xl shadow-lg border border-emerald-500/30 ring-2 ring-emerald-500/10`}
        />
        {/* Brand Text Header */}
        <div className="flex flex-col justify-center leading-none">
          <div className={`font-display font-black tracking-tight ${textSizes[size].title} flex items-center`}>
            <span className={isDayMode ? 'text-zinc-900' : 'text-white'}>
              EU<span style={{ color: accentColor }}>S</span>
            </span>
            <span className="text-emerald-400 ml-2">NEXUS</span>
          </div>

          {showSubtitle && (
            <div className="text-[10px] md:text-[11px] font-semibold text-emerald-300 tracking-wide mt-1">
              The Nexus for Ethiopian University Students
            </div>
          )}

          {showSlogan && (
            <div className={`text-zinc-300 font-medium ${textSizes[size].slogan} mt-1.5 tracking-tight flex items-center gap-1.5`}>
              <span>Where</span>
              <span style={{ color: accentColor }} className="font-bold">Smart Students</span>
              <span>Connect & Thrive.</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {/* Ultra-Professional Vector Emblem */}
      <div className={`relative ${heightMap[size]} aspect-square flex-shrink-0`}>
        <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-xl overflow-visible">
          <defs>
            {/* Rich Metallic & Sapphire Gradients */}
            <linearGradient id="primaryShield" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0284C7" />
              <stop offset="50%" stopColor="#2563EB" />
              <stop offset="100%" stopColor="#1D4ED8" />
            </linearGradient>

            <linearGradient id="goldAccent" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FBBF24" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>

            <linearGradient id="glowRing" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#0284C7" />
            </linearGradient>

            <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
              <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#000" floodOpacity="0.4" />
            </filter>
          </defs>

          {/* Outer Ring Arc */}
          <circle
            cx="50"
            cy="50"
            r="44"
            fill="none"
            stroke="url(#glowRing)"
            strokeWidth="3.5"
            strokeDasharray="210 60"
            strokeLinecap="round"
            className="opacity-90"
          />

          {/* Gold Orbit Arc Segment */}
          <circle
            cx="50"
            cy="50"
            r="44"
            fill="none"
            stroke="url(#goldAccent)"
            strokeWidth="4"
            strokeDasharray="40 230"
            strokeDashoffset="-170"
            strokeLinecap="round"
          />

          {/* Modern Geometric Shield Background */}
          <path
            d="M 50 14 L 80 26 C 80 52 68 76 50 86 C 32 76 20 52 20 26 Z"
            fill="url(#primaryShield)"
            filter="url(#shadow)"
          />

          {/* Sleek Forward Growth Arrow in Gold */}
          <path
            d="M 50 28 L 70 28 L 70 48 L 62 40 L 46 56 L 38 48 L 54 32 Z"
            fill="url(#goldAccent)"
            opacity="0.95"
          />

          {/* Stylized 'E' Lettermark in Pure White */}
          <path
            d="M 33 34 L 56 34 L 56 41 L 42 41 L 42 47 L 54 47 L 54 54 L 42 54 L 42 62 L 58 62 L 58 69 L 33 69 Z"
            fill="#FFFFFF"
          />

          {/* Subtle Graduation Cap Diamond Notch */}
          <polygon points="50,18 58,22 50,26 42,22" fill="url(#goldAccent)" />
        </svg>
      </div>

      {/* Brand Text Header */}
      <div className="flex flex-col justify-center leading-none">
        <div className={`font-display font-black tracking-tight ${textSizes[size].title} flex items-center`}>
          <span className={isDayMode ? 'text-zinc-900' : 'text-white'}>
            EU<span style={{ color: accentColor }}>S</span>
          </span>
          <span className="text-emerald-400 ml-2">NEXUS</span>
        </div>

        {showSubtitle && (
          <div className="text-[10px] md:text-[11px] font-semibold text-emerald-300 tracking-wide mt-1">
            The Nexus for Ethiopian University Students
          </div>
        )}

        {showSlogan && (
          <div className={`text-zinc-300 font-medium ${textSizes[size].slogan} mt-1.5 tracking-tight flex items-center gap-1.5`}>
            <span>Where</span>
            <span style={{ color: accentColor }} className="font-bold">Smart Students</span>
            <span>Connect & Thrive.</span>
          </div>
        )}
      </div>
    </div>
  );
};
