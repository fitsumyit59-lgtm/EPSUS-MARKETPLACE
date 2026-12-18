import { PlatformSettings, ThemePresetId, User } from '../types';

export interface ThemePalette {
  canvas: string;
  elevated: string;
  subtle: string;
  border: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentHover: string;
  accentForeground: string;
  accentSoft: string;
  accentGlow: string;
  secondaryAccent: string;
}

export interface ThemeDefinition {
  id: ThemePresetId;
  name: string;
  badge: string;
  tagline: string;
  recommendedMode: 'dark' | 'light';
  swatches: [string, string, string];
  dark: ThemePalette;
  light: ThemePalette;
}

export interface StoredThemePreference {
  preset?: ThemePresetId | null;
  colorMode?: 'dark' | 'light' | null;
  accentColor?: string | null;
  followPlatformDefault?: boolean;
}

export const THEME_STORAGE_KEY = 'dynamic_atelier_theme_v2';
export const LEGACY_THEME_STORAGE_KEY = 'dynamic_events_theme';

export const ALL_THEME_IDS: ThemePresetId[] = [
  'dynamic-original',
  'midnight-black',
  'neon-future',
  'pure-minimal',
  'luxury-gold',
  'cyberpunk',
  'aurora',
];

export const THEMES: Record<ThemePresetId, ThemeDefinition> = {
  'dynamic-original': {
    id: 'dynamic-original',
    name: 'DYNAMIC ORIGINAL',
    badge: 'Signature',
    tagline: 'Signature obsidian stage, crisp ivory light, and molten amber gold.',
    recommendedMode: 'dark',
    swatches: ['#09090B', '#F59E0B', '#FAFAFA'],
    dark: {
      canvas: '#09090B',
      elevated: '#121218',
      subtle: '#1A1A23',
      border: '#282835',
      textPrimary: '#FAFAFA',
      textSecondary: '#B0B0BC',
      textMuted: '#787886',
      accent: '#F59E0B',
      accentHover: '#D97706',
      accentForeground: '#09090B',
      accentSoft: 'rgba(245, 158, 11, 0.14)',
      accentGlow: 'rgba(245, 158, 11, 0.24)',
      secondaryAccent: '#FBBF24',
    },
    light: {
      canvas: '#FAF8F4',
      elevated: '#FFFFFF',
      subtle: '#F1EDE5',
      border: '#E2DCCF',
      textPrimary: '#111114',
      textSecondary: '#4B4B55',
      textMuted: '#71717A',
      accent: '#D97706',
      accentHover: '#B45309',
      accentForeground: '#FFFFFF',
      accentSoft: 'rgba(217, 119, 6, 0.12)',
      accentGlow: 'rgba(217, 119, 6, 0.16)',
      secondaryAccent: '#F59E0B',
    },
  },

  'midnight-black': {
    id: 'midnight-black',
    name: 'MIDNIGHT BLACK',
    badge: 'OLED',
    tagline: 'True pitch-black OLED contrast with razor-sharp electric ice accents.',
    recommendedMode: 'dark',
    swatches: ['#000000', '#38BDF8', '#E2E8F0'],
    dark: {
      canvas: '#000000',
      elevated: '#080A0F',
      subtle: '#10141E',
      border: '#1E2536',
      textPrimary: '#F8FAFC',
      textSecondary: '#94A3B8',
      textMuted: '#64748B',
      accent: '#38BDF8',
      accentHover: '#0EA5E9',
      accentForeground: '#020617',
      accentSoft: 'rgba(56, 189, 248, 0.15)',
      accentGlow: 'rgba(56, 189, 248, 0.26)',
      secondaryAccent: '#818CF8',
    },
    light: {
      canvas: '#F2F6FC',
      elevated: '#FFFFFF',
      subtle: '#E6EEF9',
      border: '#CFDCEE',
      textPrimary: '#0F172A',
      textSecondary: '#475569',
      textMuted: '#64748B',
      accent: '#0284C7',
      accentHover: '#0369A1',
      accentForeground: '#FFFFFF',
      accentSoft: 'rgba(2, 132, 199, 0.12)',
      accentGlow: 'rgba(2, 132, 199, 0.18)',
      secondaryAccent: '#4F46E5',
    },
  },

  'neon-future': {
    id: 'neon-future',
    name: 'NEON FUTURE',
    badge: 'Electric',
    tagline: 'High-voltage ultraviolet stage fused with kinetic acid-lime highlights.',
    recommendedMode: 'dark',
    swatches: ['#070612', '#A3E635', '#8B5CF6'],
    dark: {
      canvas: '#070612',
      elevated: '#110E26',
      subtle: '#1A1638',
      border: '#2E275C',
      textPrimary: '#F5F3FF',
      textSecondary: '#C4B5FD',
      textMuted: '#8F82CF',
      accent: '#A3E635',
      accentHover: '#84CC16',
      accentForeground: '#070612',
      accentSoft: 'rgba(163, 230, 53, 0.16)',
      accentGlow: 'rgba(139, 92, 246, 0.34)',
      secondaryAccent: '#A78BFA',
    },
    light: {
      canvas: '#F5F3FF',
      elevated: '#FFFFFF',
      subtle: '#EBE6FE',
      border: '#D8CEFD',
      textPrimary: '#1E1B4B',
      textSecondary: '#4C1D95',
      textMuted: '#6D28D9',
      accent: '#7C3AED',
      accentHover: '#6D28D9',
      accentForeground: '#FFFFFF',
      accentSoft: 'rgba(124, 58, 237, 0.12)',
      accentGlow: 'rgba(124, 58, 237, 0.18)',
      secondaryAccent: '#65A30D',
    },
  },

  'pure-minimal': {
    id: 'pure-minimal',
    name: 'PURE MINIMAL',
    badge: 'Editorial',
    tagline: 'Clean Swiss-grid monochrome restraint with crisp architectural clarity.',
    recommendedMode: 'light',
    swatches: ['#FFFFFF', '#18181B', '#E4E4E7'],
    dark: {
      canvas: '#0E0E10',
      elevated: '#16161A',
      subtle: '#202026',
      border: '#2E2E36',
      textPrimary: '#FAFAFA',
      textSecondary: '#A1A1AA',
      textMuted: '#71717A',
      accent: '#F4F4F5',
      accentHover: '#E4E4E7',
      accentForeground: '#09090B',
      accentSoft: 'rgba(244, 244, 245, 0.12)',
      accentGlow: 'rgba(244, 244, 245, 0.16)',
      secondaryAccent: '#D4D4D8',
    },
    light: {
      canvas: '#FFFFFF',
      elevated: '#FAFAFA',
      subtle: '#F3F3F6',
      border: '#E2E2E7',
      textPrimary: '#09090B',
      textSecondary: '#52525B',
      textMuted: '#71717A',
      accent: '#18181B',
      accentHover: '#27272A',
      accentForeground: '#FFFFFF',
      accentSoft: 'rgba(24, 24, 27, 0.08)',
      accentGlow: 'rgba(24, 24, 27, 0.12)',
      secondaryAccent: '#52525B',
    },
  },

  'luxury-gold': {
    id: 'luxury-gold',
    name: 'LUXURY GOLD',
    badge: 'VIP',
    tagline: 'Velvet espresso dark surfaces crowned with warm champagne gold.',
    recommendedMode: 'dark',
    swatches: ['#0C0A07', '#EAB308', '#FEF3C7'],
    dark: {
      canvas: '#0C0A07',
      elevated: '#16120C',
      subtle: '#211B11',
      border: '#382D1C',
      textPrimary: '#FFFBEB',
      textSecondary: '#D6C7A9',
      textMuted: '#9A8866',
      accent: '#EAB308',
      accentHover: '#CA8A04',
      accentForeground: '#0C0A07',
      accentSoft: 'rgba(234, 179, 8, 0.16)',
      accentGlow: 'rgba(234, 179, 8, 0.25)',
      secondaryAccent: '#FDE047',
    },
    light: {
      canvas: '#FBF8F1',
      elevated: '#FFFFFF',
      subtle: '#F4EDE0',
      border: '#E5DBC4',
      textPrimary: '#1C160C',
      textSecondary: '#5C4D34',
      textMuted: '#8C7853',
      accent: '#B45309',
      accentHover: '#92400E',
      accentForeground: '#FFFFFF',
      accentSoft: 'rgba(180, 83, 9, 0.12)',
      accentGlow: 'rgba(217, 119, 6, 0.18)',
      secondaryAccent: '#D97706',
    },
  },

  cyberpunk: {
    id: 'cyberpunk',
    name: 'CYBERPUNK',
    badge: 'Synth',
    tagline: 'Neon magenta & hyper-cyan rave atmosphere built for night festivals.',
    recommendedMode: 'dark',
    swatches: ['#090414', '#EC4899', '#22D3EE'],
    dark: {
      canvas: '#090414',
      elevated: '#140A26',
      subtle: '#1F103B',
      border: '#391E66',
      textPrimary: '#FDF4FF',
      textSecondary: '#E9D5FF',
      textMuted: '#B37FEB',
      accent: '#EC4899',
      accentHover: '#DB2777',
      accentForeground: '#FFFFFF',
      accentSoft: 'rgba(236, 72, 153, 0.18)',
      accentGlow: 'rgba(34, 211, 238, 0.28)',
      secondaryAccent: '#22D3EE',
    },
    light: {
      canvas: '#FDF4FF',
      elevated: '#FFFFFF',
      subtle: '#FAE8FF',
      border: '#EEBBFA',
      textPrimary: '#2E1065',
      textSecondary: '#701A75',
      textMuted: '#86198F',
      accent: '#DB2777',
      accentHover: '#BE185D',
      accentForeground: '#FFFFFF',
      accentSoft: 'rgba(219, 39, 119, 0.12)',
      accentGlow: 'rgba(6, 182, 212, 0.18)',
      secondaryAccent: '#0891B2',
    },
  },

  aurora: {
    id: 'aurora',
    name: 'AURORA',
    badge: 'Fresh',
    tagline: 'Northern emerald & glacial teal shimmer for vibrant dusk and daylight.',
    recommendedMode: 'dark',
    swatches: ['#041014', '#10B981', '#2DD4BF'],
    dark: {
      canvas: '#041014',
      elevated: '#081D24',
      subtle: '#0E2B34',
      border: '#194552',
      textPrimary: '#ECFDF5',
      textSecondary: '#99F6E4',
      textMuted: '#5EEAD4',
      accent: '#10B981',
      accentHover: '#059669',
      accentForeground: '#022C22',
      accentSoft: 'rgba(16, 185, 129, 0.17)',
      accentGlow: 'rgba(45, 212, 191, 0.26)',
      secondaryAccent: '#2DD4BF',
    },
    light: {
      canvas: '#F1FBF9',
      elevated: '#FFFFFF',
      subtle: '#E1F5F0',
      border: '#C4EBE1',
      textPrimary: '#042F2E',
      textSecondary: '#115E59',
      textMuted: '#0F766E',
      accent: '#059669',
      accentHover: '#047857',
      accentForeground: '#FFFFFF',
      accentSoft: 'rgba(5, 150, 105, 0.12)',
      accentGlow: 'rgba(20, 184, 166, 0.20)',
      secondaryAccent: '#0D9488',
    },
  },
};

export const THEME_LIST: ThemeDefinition[] = ALL_THEME_IDS.map((id) => THEMES[id]);

export const ACCENT_SWATCHES = [
  '#F59E0B',
  '#38BDF8',
  '#A3E635',
  '#EC4899',
  '#10B981',
  '#8B5CF6',
  '#EF4444',
  '#18181B',
];

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function isValidThemePreset(val: unknown): val is ThemePresetId {
  return typeof val === 'string' && ALL_THEME_IDS.includes(val as ThemePresetId);
}

export function isValidHexColor(val: unknown): val is string {
  return typeof val === 'string' && HEX_COLOR_RE.test(val.trim());
}

export function isSafeBrandLogoUrl(val: unknown): boolean {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return true;
  return (
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/media/') ||
    trimmed.startsWith('https://')
  );
}

export function readStoredThemePreference(): StoredThemePreference {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          preset: isValidThemePreset(parsed.preset) ? parsed.preset : null,
          colorMode:
            parsed.colorMode === 'light' || parsed.colorMode === 'dark'
              ? parsed.colorMode
              : null,
          accentColor: isValidHexColor(parsed.accentColor)
            ? parsed.accentColor.toUpperCase()
            : null,
        };
      }
    }
    const legacy = localStorage.getItem(LEGACY_THEME_STORAGE_KEY);
    if (legacy === 'light' || legacy === 'dark') {
      return { colorMode: legacy };
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

export function writeStoredThemePreference(pref: StoredThemePreference) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      THEME_STORAGE_KEY,
      JSON.stringify({
        preset: pref.preset ?? null,
        colorMode: pref.colorMode ?? null,
        accentColor: pref.accentColor ?? null,
      })
    );
    if (pref.colorMode === 'light' || pref.colorMode === 'dark') {
      localStorage.setItem(LEGACY_THEME_STORAGE_KEY, pref.colorMode);
    }
  } catch {
    // ignore quota errors
  }
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function adjustHexBrightness(hex: string, delta: number): string {
  const { r, g, b } = hexToRgb(hex);
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const toHex = (n: number) => clamp(n).toString(16).padStart(2, '0');
  return `#${toHex(r + delta)}${toHex(g + delta)}${toHex(b + delta)}`;
}

export function getContrastForeground(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#09090B' : '#FFFFFF';
}

export function resolveEffectiveTheme(
  user: User | null,
  settings: PlatformSettings,
  localFallback?: StoredThemePreference
): {
  preset: ThemePresetId;
  colorMode: 'dark' | 'light';
  accentColor: string | null;
  enabledThemes: ThemePresetId[];
} {
  const enabledThemes: ThemePresetId[] =
    Array.isArray(settings.enabledThemes) && settings.enabledThemes.length > 0
      ? settings.enabledThemes.filter(isValidThemePreset)
      : [...ALL_THEME_IDS];

  const fallbackPreset: ThemePresetId =
    settings.defaultThemePreset && enabledThemes.includes(settings.defaultThemePreset)
      ? settings.defaultThemePreset
      : enabledThemes[0] || 'dynamic-original';

  const followDefault = user
    ? user.preferences?.followPlatformDefault === true
    : localFallback?.followPlatformDefault === true;

  // Authoritative user preferences take priority when logged in and not following platform default
  const userPreset = user?.preferences?.themePreset;
  const candidatePreset = followDefault
    ? null
    : user
      ? userPreset !== undefined && userPreset !== null
        ? userPreset
        : null
      : localFallback?.preset;

  const hasValidCustomPreset = Boolean(candidatePreset && enabledThemes.includes(candidatePreset));
  const preset: ThemePresetId = hasValidCustomPreset
    ? (candidatePreset as ThemePresetId)
    : fallbackPreset;

  const colorMode: 'dark' | 'light' = followDefault
    ? settings.defaultColorMode || THEMES[preset].recommendedMode || 'dark'
    : (user ? user.preferences?.theme : localFallback?.colorMode) ||
      settings.defaultColorMode ||
      THEMES[preset].recommendedMode ||
      'dark';

  const userAccent = followDefault
    ? null
    : user
      ? user.preferences?.accentColor
      : localFallback?.accentColor;

  // Brand accent override only applies on top of the platform default preset (never clobbers a user's chosen preset's native palette)
  const accentColor = isValidHexColor(userAccent)
    ? userAccent
    : !hasValidCustomPreset && isValidHexColor(settings.brandAccentColor)
      ? settings.brandAccentColor
      : null;

  return { preset, colorMode, accentColor, enabledThemes };
}

export function applyThemeToDocument(
  preset: ThemePresetId,
  colorMode: 'dark' | 'light',
  accentOverride?: string | null
) {
  if (typeof document === 'undefined') return;
  const def = THEMES[preset] || THEMES['dynamic-original'];
  const palette = colorMode === 'light' ? def.light : def.dark;

  const root = document.documentElement;
  root.classList.toggle('dark', colorMode === 'dark');
  root.setAttribute('data-theme-preset', def.id);
  root.style.colorScheme = colorMode;

  const accent = isValidHexColor(accentOverride) ? accentOverride.trim() : palette.accent;
  const accentHover = isValidHexColor(accentOverride)
    ? adjustHexBrightness(accent, colorMode === 'dark' ? -18 : -22)
    : palette.accentHover;
  const accentForeground = isValidHexColor(accentOverride)
    ? getContrastForeground(accent)
    : palette.accentForeground;
  const { r, g, b } = hexToRgb(accent);
  const accentSoft = `rgba(${r}, ${g}, ${b}, ${colorMode === 'dark' ? '0.16' : '0.11'})`;
  const accentGlow = isValidHexColor(accentOverride)
    ? `rgba(${r}, ${g}, ${b}, ${colorMode === 'dark' ? '0.28' : '0.18'})`
    : palette.accentGlow;

  const elevatedRgb = hexToRgb(palette.elevated);
  const glassSurface = `rgba(${elevatedRgb.r}, ${elevatedRgb.g}, ${elevatedRgb.b}, ${
    colorMode === 'dark' ? '0.78' : '0.86'
  })`;
  const primaryRgb = hexToRgb(palette.textPrimary);
  const gridLine = `rgba(${primaryRgb.r}, ${primaryRgb.g}, ${primaryRgb.b}, ${
    colorMode === 'dark' ? '0.042' : '0.045'
  })`;
  const surfaceHighlight =
    colorMode === 'dark' ? 'rgba(255, 255, 255, 0.068)' : 'rgba(255, 255, 255, 0.94)';
  const shadowCard =
    colorMode === 'dark'
      ? '0 1px 0 rgba(255, 255, 255, 0.03) inset, 0 14px 36px -22px rgba(0, 0, 0, 0.78)'
      : '0 1px 2px rgba(17, 17, 20, 0.04), 0 10px 28px -18px rgba(17, 17, 20, 0.14)';
  const shadowElevated =
    colorMode === 'dark'
      ? '0 28px 72px -18px rgba(0, 0, 0, 0.76), 0 0 0 1px rgba(255, 255, 255, 0.06)'
      : '0 24px 64px -18px rgba(17, 17, 20, 0.22), 0 2px 8px rgba(17, 17, 20, 0.06)';
  const accentRing = `rgba(${r}, ${g}, ${b}, ${colorMode === 'dark' ? '0.42' : '0.32'})`;

  root.style.setProperty('--surface-canvas', palette.canvas);
  root.style.setProperty('--surface-elevated', palette.elevated);
  root.style.setProperty('--surface-subtle', palette.subtle);
  root.style.setProperty('--surface-glass', glassSurface);
  root.style.setProperty('--surface-border', palette.border);
  root.style.setProperty('--surface-highlight', surfaceHighlight);
  root.style.setProperty('--grid-line', gridLine);
  root.style.setProperty('--shadow-card', shadowCard);
  root.style.setProperty('--shadow-elevated', shadowElevated);
  root.style.setProperty('--text-primary', palette.textPrimary);
  root.style.setProperty('--text-secondary', palette.textSecondary);
  root.style.setProperty('--text-muted', palette.textMuted);
  root.style.setProperty('--accent', accent);
  root.style.setProperty('--accent-hover', accentHover);
  root.style.setProperty('--accent-foreground', accentForeground);
  root.style.setProperty('--accent-soft', accentSoft);
  root.style.setProperty('--accent-glow', accentGlow);
  root.style.setProperty('--accent-ring', accentRing);
  root.style.setProperty('--accent-secondary', palette.secondaryAccent);
  root.style.setProperty('--chart-1', accent);
  root.style.setProperty('--chart-2', palette.secondaryAccent);
  root.style.setProperty('--chart-3', colorMode === 'dark' ? '#38BDF8' : '#0284C7');

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', palette.canvas);
  }
}
