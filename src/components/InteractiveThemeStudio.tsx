import React, { useEffect, useId, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Check, Moon, Palette, RotateCcw, Sun } from 'lucide-react';
import { PlatformSettings, ThemePresetId } from '../types';
import {
  ACCENT_SWATCHES,
  ALL_THEME_IDS,
  THEMES,
  getContrastForeground,
  isValidHexColor,
} from '../lib/themes';
import { EASE_SMOOTH } from './MotionPrimitives';

interface InteractiveThemeStudioProps {
  settings: PlatformSettings;
  activePreset: ThemePresetId;
  colorMode: 'dark' | 'light';
  activeAccent: string | null;
  onPreviewTheme?: (
    preset: ThemePresetId,
    mode: 'dark' | 'light',
    accent: string | null
  ) => void;
  onClearPreview?: () => void;
  onSaveThemePreferences: (
    preset: ThemePresetId | null,
    mode: 'dark' | 'light',
    accent: string | null,
    opts?: { followPlatformDefault?: boolean }
  ) => Promise<void>;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
  title?: string;
  description?: string;
  allowAllThemes?: boolean;
}

export const InteractiveThemeStudio: React.FC<InteractiveThemeStudioProps> = ({
  settings,
  activePreset,
  colorMode,
  activeAccent,
  onPreviewTheme,
  onClearPreview,
  onSaveThemePreferences,
  onToast,
  title = 'Interactive Theme Studio',
  description = 'Select any theme preset, switch light or dark mode, or customize your accent color. Changes apply immediately and save automatically.',
  allowAllThemes = false,
}) => {
  const instanceId = useId();
  const [saving, setSaving] = useState(false);
  const [liveCustomAccent, setLiveCustomAccent] = useState<string | null>(null);
  const colorDebounceRef = useRef<number | null>(null);

  useEffect(() => {
    setLiveCustomAccent(null);
  }, [activePreset, colorMode, activeAccent]);

  useEffect(() => {
    return () => {
      if (colorDebounceRef.current) {
        window.clearTimeout(colorDebounceRef.current);
      }
      onClearPreview?.();
    };
  }, [onClearPreview]);

  const availableThemes: ThemePresetId[] = allowAllThemes
    ? ALL_THEME_IDS
    : Array.isArray(settings.enabledThemes) && settings.enabledThemes.length > 0
      ? settings.enabledThemes
      : ALL_THEME_IDS;

  const displayedDef = THEMES[activePreset] || THEMES['dynamic-original'];
  const displayedPalette = colorMode === 'light' ? displayedDef.light : displayedDef.dark;
  const effectiveAccentValue =
    liveCustomAccent !== null ? liveCustomAccent : activeAccent || '';
  const specimenAccent = isValidHexColor(effectiveAccentValue)
    ? effectiveAccentValue.trim()
    : displayedPalette.accent;
  const specimenAccentFg = isValidHexColor(effectiveAccentValue)
    ? getContrastForeground(specimenAccent)
    : displayedPalette.accentForeground;

  const commitTheme = async (
    nextPreset: ThemePresetId | null,
    nextMode: 'dark' | 'light',
    nextAccent: string | null,
    opts?: { followPlatformDefault?: boolean; toastText?: string }
  ) => {
    if (colorDebounceRef.current) {
      window.clearTimeout(colorDebounceRef.current);
      colorDebounceRef.current = null;
    }
    setLiveCustomAccent(null);
    setSaving(true);
    try {
      await onSaveThemePreferences(nextPreset, nextMode, nextAccent, {
        followPlatformDefault: opts?.followPlatformDefault ?? false,
      });
      if (opts?.toastText) {
        onToast('success', opts.toastText);
      }
    } catch (err: any) {
      onToast('error', err?.message || 'Could not save theme preference.');
    } finally {
      setSaving(false);
    }
  };

  const handleCustomColorPick = (hex: string) => {
    const clean = hex.toUpperCase();
    setLiveCustomAccent(clean);
    onPreviewTheme?.(activePreset, colorMode, clean);

    if (colorDebounceRef.current) {
      window.clearTimeout(colorDebounceRef.current);
    }
    colorDebounceRef.current = window.setTimeout(() => {
      colorDebounceRef.current = null;
      setLiveCustomAccent(null);
      onSaveThemePreferences(activePreset, colorMode, clean, {
        followPlatformDefault: false,
      }).catch((err: any) => {
        onToast('error', err?.message || 'Could not save custom accent.');
      });
    }, 220);
  };

  return (
    <section
      id="settings-theme-studio"
      className="rounded-3xl border de-surface-specular p-5 sm:p-7 space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 de-text-accent shrink-0" />
            <h2 className="font-display text-xl font-extrabold tracking-tight">
              {title}
            </h2>
          </div>
          <p className="text-xs text-[var(--text-secondary)] mt-1">{description}</p>
        </div>

        {/* Light / Dark Mode Switch */}
        <div className="p-1 rounded-2xl border border-[var(--surface-border)] de-surface-subtle inline-flex items-center gap-1 self-start sm:self-center shrink-0">
          {(['light', 'dark'] as const).map((m) => {
            const active = colorMode === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() =>
                  commitTheme(activePreset, m, activeAccent, {
                    followPlatformDefault: false,
                  })
                }
                className={`relative min-h-[38px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  active ? 'text-[var(--accent-foreground)]' : 'text-[var(--text-secondary)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={`studio-mode-pill-${instanceId}`}
                    transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                    className="absolute inset-0 rounded-xl de-bg-accent"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5 capitalize">
                  {m === 'light' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  {m}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Interactive Stage Specimen */}
      <div
        className="rounded-2xl border p-4 sm:p-5"
        style={{
          backgroundColor: displayedPalette.canvas,
          borderColor: displayedPalette.border,
          color: displayedPalette.textPrimary,
        }}
      >
        <div
          className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b"
          style={{ borderColor: displayedPalette.border }}
        >
          <div className="flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: specimenAccent }}
            />
            <span
              className="text-[11px] font-mono uppercase tracking-[0.18em] font-bold"
              style={{ color: displayedPalette.textMuted }}
            >
              ACTIVE STAGE · {displayedDef.name} ({colorMode.toUpperCase()})
            </span>
          </div>
          <span className="text-[11px] font-mono" style={{ color: specimenAccent }}>
            {specimenAccent.toUpperCase()}
          </span>
        </div>

        <div className="grid md:grid-cols-[180px_1fr] gap-3.5">
          <div
            className="rounded-xl border p-3 space-y-2"
            style={{
              backgroundColor: displayedPalette.elevated,
              borderColor: displayedPalette.border,
            }}
          >
            <div
              className="text-[10px] font-mono uppercase tracking-wider"
              style={{ color: displayedPalette.textMuted }}
            >
              Navigation
            </div>
            <div
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center justify-between"
              style={{ backgroundColor: specimenAccent, color: specimenAccentFg }}
            >
              <span>Home Stage</span>
              <span aria-hidden="true">●</span>
            </div>
            <div
              className="px-2.5 py-1.5 rounded-lg text-[11px]"
              style={{ color: displayedPalette.textSecondary }}
            >
              Explore Events
            </div>
            <div
              className="px-2.5 py-1.5 rounded-lg text-[11px]"
              style={{ color: displayedPalette.textSecondary }}
            >
              Settings
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div
              className="rounded-xl border p-3.5 flex flex-col justify-between gap-3"
              style={{
                backgroundColor: displayedPalette.elevated,
                borderColor: displayedPalette.border,
              }}
            >
              <div>
                <div className="text-[10px] font-mono uppercase" style={{ color: specimenAccent }}>
                  Typography &amp; Card
                </div>
                <div className="font-display text-base font-extrabold tracking-tight mt-0.5">
                  Headline Display 2026
                </div>
                <p className="text-[11px] mt-1 leading-snug" style={{ color: displayedPalette.textSecondary }}>
                  Synchronized surface tokens, legible contrast, and crisp controls across all screens.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="px-3 py-1.5 rounded-lg text-[11px] font-semibold"
                  style={{ backgroundColor: specimenAccent, color: specimenAccentFg }}
                >
                  Primary CTA
                </span>
                <span
                  className="px-3 py-1.5 rounded-lg text-[11px] font-semibold border"
                  style={{
                    backgroundColor: displayedPalette.subtle,
                    borderColor: displayedPalette.border,
                    color: displayedPalette.textPrimary,
                  }}
                >
                  Secondary
                </span>
              </div>
            </div>

            <div
              className="rounded-xl border p-3.5 flex flex-col justify-between gap-2.5"
              style={{
                backgroundColor: displayedPalette.subtle,
                borderColor: displayedPalette.border,
              }}
            >
              <div
                className="flex items-center justify-between text-[10px] font-mono"
                style={{ color: displayedPalette.textMuted }}
              >
                <span>UPCOMING PASS</span>
                <span style={{ color: displayedPalette.secondaryAccent }}>500 {settings.currency}</span>
              </div>
              <div>
                <div className="font-display text-sm font-bold">Dynamic Night Session</div>
                <div className="text-[11px] mt-0.5" style={{ color: displayedPalette.textSecondary }}>
                  Saturday · 20:00 · Addis Ababa
                </div>
              </div>
              <div
                className="h-1.5 rounded-full overflow-hidden"
                style={{ backgroundColor: displayedPalette.border }}
              >
                <div
                  className="h-full w-3/4 rounded-full"
                  style={{ backgroundColor: specimenAccent }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Theme Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {availableThemes.map((id) => {
          const def = THEMES[id];
          if (!def) return null;
          const selected = activePreset === id;
          const palette = colorMode === 'light' ? def.light : def.dark;
          return (
            <motion.button
              key={id}
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.99 }}
              transition={{ duration: 0.18, ease: EASE_SMOOTH }}
              onClick={() =>
                commitTheme(id, colorMode, null, {
                  followPlatformDefault: false,
                  toastText: `Switched theme to ${def.name}.`,
                })
              }
              className={`relative text-left p-4 rounded-2xl border space-y-3 ${
                selected
                  ? 'border-[var(--accent)] ring-2 ring-[var(--accent)] shadow-lg'
                  : 'border-[var(--surface-border)] hover:border-[var(--accent)]'
              }`}
              style={{
                backgroundColor: palette.elevated,
                color: palette.textPrimary,
              }}
            >
              <div
                className="rounded-xl p-2 border flex items-center gap-2"
                style={{
                  backgroundColor: palette.canvas,
                  borderColor: palette.border,
                }}
              >
                <div
                  className="w-7 h-10 rounded-lg shrink-0 flex flex-col justify-between p-1"
                  style={{ backgroundColor: palette.subtle }}
                >
                  <span
                    className="w-full h-1.5 rounded-sm"
                    style={{ backgroundColor: palette.accent }}
                  />
                  <span
                    className="w-3/4 h-1 rounded-sm"
                    style={{ backgroundColor: palette.textMuted }}
                  />
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div
                    className="h-2.5 w-3/4 rounded-sm"
                    style={{ backgroundColor: palette.textPrimary, opacity: 0.85 }}
                  />
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-3 w-12 rounded"
                      style={{ backgroundColor: palette.accent }}
                    />
                    <span
                      className="h-3 flex-1 rounded"
                      style={{ backgroundColor: palette.subtle }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-xs font-extrabold tracking-wide">
                  {def.name}
                </span>
                <div className="flex items-center gap-1">
                  {def.swatches.map((sw, idx) => (
                    <span
                      key={idx}
                      className="w-3.5 h-3.5 rounded-full border border-white/25"
                      style={{ backgroundColor: sw }}
                    />
                  ))}
                </div>
              </div>
              <p
                className="text-[11px] leading-snug line-clamp-2"
                style={{ color: palette.textSecondary }}
              >
                {def.tagline}
              </p>
              <div className="flex items-center justify-between pt-0.5">
                <span
                  className="text-[10px] font-mono uppercase font-bold"
                  style={{ color: palette.accent }}
                >
                  {def.badge}
                </span>
                {selected && (
                  <span
                    className="inline-flex items-center gap-1 text-[10px] font-mono font-bold"
                    style={{ color: palette.accent }}
                  >
                    <Check className="w-3 h-3" /> Active
                  </span>
                )}
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Accent Highlight Override */}
      <div className="pt-4 border-t border-[var(--surface-border)] space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Accent Highlight Color
          </span>
          {effectiveAccentValue && (
            <button
              type="button"
              onClick={() =>
                commitTheme(activePreset, colorMode, null, {
                  followPlatformDefault: false,
                  toastText: 'Restored theme accent highlight.',
                })
              }
              className="text-xs de-text-accent hover:underline font-semibold"
            >
              Use Theme Accent
            </button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {ACCENT_SWATCHES.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() =>
                commitTheme(activePreset, colorMode, hex, {
                  followPlatformDefault: false,
                  toastText: `Accent highlight set to ${hex}.`,
                })
              }
              className={`w-9 h-9 rounded-xl border-2 transition-transform hover:scale-105 ${
                effectiveAccentValue.toUpperCase() === hex.toUpperCase()
                  ? 'border-[var(--text-primary)] scale-105'
                  : 'border-transparent'
              }`}
              style={{ backgroundColor: hex }}
              aria-label={`Select accent color ${hex}`}
            />
          ))}
          <label className="inline-flex items-center gap-2 px-3 h-9 rounded-xl border de-surface-subtle text-xs font-mono cursor-pointer">
            <span>Custom</span>
            <input
              type="color"
              value={isValidHexColor(effectiveAccentValue) ? effectiveAccentValue : displayedPalette.accent}
              onChange={(e) => handleCustomColorPick(e.target.value)}
              className="w-5 h-5 rounded cursor-pointer bg-transparent border-0"
            />
          </label>
        </div>
      </div>

      {/* Reset Action */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--surface-border)]">
        <button
          type="button"
          disabled={saving}
          onClick={() =>
            commitTheme(
              null,
              settings.defaultColorMode || 'dark',
              null,
              {
                followPlatformDefault: true,
                toastText: 'Reset appearance to official platform default.',
              }
            )
          }
          className="min-h-[42px] px-4 rounded-xl border border-[var(--surface-border)] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)] whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset to Official Default
        </button>

        <span className="text-xs text-[var(--text-muted)]">
          {saving ? 'Saving appearance...' : 'Saved automatically to your account'}
        </span>
      </div>
    </section>
  );
};
