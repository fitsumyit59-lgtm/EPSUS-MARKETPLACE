import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Eye,
  Film,
  History,
  Palette,
  Play,
  RotateCcw,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import {
  DashboardCopyConfig,
  DashboardVideoDisplayConfig,
  DashboardVideoLibraryItem,
  PlatformSettings,
  SettingsRevisionItem,
  ThemePresetId,
  User,
} from '../../types';
import { hasAdminPermission } from '../../lib/adminPermissions';
import {
  ACCENT_SWATCHES,
  ALL_THEME_IDS,
  THEMES,
  isValidHexColor,
} from '../../lib/themes';
import { api } from '../../services/api';
import { formatRelativeTime, resolveMediaUrl } from '../../lib/media';
import {
  DashboardVideoEditor,
  VideoEditorConfirmPayload,
} from '../../components/DashboardVideoEditor';
import { UploadProgressBar, UploadProgressState, formatUploadBytes } from '../../components/UploadProgressBar';
import { PageStage } from '../../components/MotionPrimitives';
import { AdminConfirmModal } from '../../components/admin/AdminConfirmModal';

interface AdminCustomizationSectionProps {
  currentUser: User;
  settings: PlatformSettings;
  activePreset: ThemePresetId;
  colorMode: 'dark' | 'light';
  activeAccent: string | null;
  onPreviewTheme?: (preset: ThemePresetId, mode: 'dark' | 'light', accent: string | null) => void;
  onClearPreview?: () => void;
  onSaveThemePreferences?: (
    preset: ThemePresetId | null,
    mode: 'dark' | 'light',
    accent: string | null,
    opts?: { followPlatformDefault?: boolean }
  ) => Promise<void>;
  onSettingsUpdated: (next: PlatformSettings) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const AdminCustomizationSection: React.FC<AdminCustomizationSectionProps> = ({
  currentUser,
  settings,
  activePreset,
  colorMode,
  activeAccent,
  onPreviewTheme,
  onClearPreview,
  onSaveThemePreferences,
  onSettingsUpdated,
  onToast,
}) => {
  const canManage = hasAdminPermission(currentUser, 'customization.manage');

  const [platformName, setPlatformName] = useState(settings.platformName);
  const [tagline, setTagline] = useState(settings.tagline);
  const [heroBannerMessage, setHeroBannerMessage] = useState(settings.heroBannerMessage || '');
  const [brandLogoUrl, setBrandLogoUrl] = useState(settings.brandLogoUrl || '');
  const [brandAccentColor, setBrandAccentColor] = useState(settings.brandAccentColor || '');
  const [defaultThemePreset, setDefaultThemePreset] = useState<ThemePresetId>(
    settings.defaultThemePreset || 'dynamic-original'
  );
  const [defaultColorMode, setDefaultColorMode] = useState<'dark' | 'light'>(
    settings.defaultColorMode || 'dark'
  );
  const [enabledThemes, setEnabledThemes] = useState<ThemePresetId[]>(
    settings.enabledThemes?.length ? settings.enabledThemes : ALL_THEME_IDS
  );
  const [typographyScale, setTypographyScale] = useState<'compact' | 'balanced' | 'editorial'>(
    settings.typographyScale || 'balanced'
  );
  const [headingFontStyle, setHeadingFontStyle] = useState<'display' | 'clean' | 'mono'>(
    settings.headingFontStyle || 'display'
  );
  const [applyDefaultToSelf, setApplyDefaultToSelf] = useState(false);

  const [dashboardCopy, setDashboardCopy] = useState<DashboardCopyConfig>(settings.dashboardCopy || {});
  const [dashboardVideoEnabled, setDashboardVideoEnabled] = useState(
    Boolean(settings.dashboardVideoEnabled)
  );
  const [dashboardVideoUrl, setDashboardVideoUrl] = useState(settings.dashboardVideoUrl || '');
  const [dashboardVideoPosterUrl, setDashboardVideoPosterUrl] = useState(
    settings.dashboardVideoPosterUrl || ''
  );
  const [dashboardVideoConfig, setDashboardVideoConfig] = useState<DashboardVideoDisplayConfig>(
    settings.dashboardVideoConfig || {
      heightPreset: 'standard',
      customHeightPx: 300,
      fitMode: 'cover',
      scale: 1,
      focusX: 50,
      focusY: 50,
      opacity: 0.72,
      clipStartSec: 0,
      clipEndSec: 0,
    }
  );
  const [dashboardVideoLibrary, setDashboardVideoLibrary] = useState<DashboardVideoLibraryItem[]>(
    settings.dashboardVideoLibrary || []
  );

  const [pendingVideoFile, setPendingVideoFile] = useState<File | null>(null);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [videoProgress, setVideoProgress] = useState<UploadProgressState | null>(null);
  const videoAbortRef = useRef<AbortController | null>(null);

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoProgress, setLogoProgress] = useState<UploadProgressState | null>(null);
  const logoAbortRef = useRef<AbortController | null>(null);

  const [uploadingPoster, setUploadingPoster] = useState(false);
  const [posterProgress, setPosterProgress] = useState<UploadProgressState | null>(null);
  const posterAbortRef = useRef<AbortController | null>(null);

  const [saving, setSaving] = useState(false);
  const [deletingVideoId, setDeletingVideoId] = useState<string | null>(null);
  const [revisions, setRevisions] = useState<SettingsRevisionItem[]>([]);
  const [revertTarget, setRevertTarget] = useState<SettingsRevisionItem | null>(null);
  const [reverting, setReverting] = useState(false);

  const loadRevisions = useCallback(async () => {
    try {
      const res = await api.getCustomizationRevisions();
      setRevisions(res.revisions || []);
    } catch {
      // ignore optional load errors
    }
  }, []);

  useEffect(() => {
    loadRevisions();
  }, [loadRevisions]);

  useEffect(() => {
    setPlatformName(settings.platformName);
    setTagline(settings.tagline);
    setHeroBannerMessage(settings.heroBannerMessage || '');
    setBrandLogoUrl(settings.brandLogoUrl || '');
    setBrandAccentColor(settings.brandAccentColor || '');
    setDefaultThemePreset(settings.defaultThemePreset || 'dynamic-original');
    setDefaultColorMode(settings.defaultColorMode || 'dark');
    setEnabledThemes(settings.enabledThemes?.length ? settings.enabledThemes : ALL_THEME_IDS);
    setTypographyScale(settings.typographyScale || 'balanced');
    setHeadingFontStyle(settings.headingFontStyle || 'display');
    setDashboardCopy(settings.dashboardCopy || {});
    setDashboardVideoEnabled(Boolean(settings.dashboardVideoEnabled));
    setDashboardVideoUrl(settings.dashboardVideoUrl || '');
    setDashboardVideoPosterUrl(settings.dashboardVideoPosterUrl || '');
    if (settings.dashboardVideoConfig) setDashboardVideoConfig(settings.dashboardVideoConfig);
    setDashboardVideoLibrary(settings.dashboardVideoLibrary || []);
  }, [settings]);

  const handleToggleEnabledTheme = (id: ThemePresetId) => {
    if (!canManage) return;
    setEnabledThemes((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) {
          onToast('error', 'At least one theme must stay enabled.');
          return prev;
        }
        const next = prev.filter((t) => t !== id);
        if (defaultThemePreset === id) setDefaultThemePreset(next[0]);
        return next;
      }
      return [...prev, id];
    });
  };

  const handleSelectDefaultTheme = (id: ThemePresetId) => {
    setDefaultThemePreset(id);
    setEnabledThemes((prev) => (prev.includes(id) ? prev : [id, ...prev]));
  };

  const handleBrandLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !canManage) return;
    const controller = new AbortController();
    logoAbortRef.current = controller;
    setUploadingLogo(true);
    setLogoProgress({
      percent: 0,
      loaded: 0,
      total: file.size,
      fileName: file.name,
      label: 'Uploading brand logo',
    });
    try {
      const uploaded = await api.uploadBinaryMedia(file, 'posters', {
        signal: controller.signal,
        onProgress: (p) =>
          setLogoProgress({
            percent: p.percent,
            loaded: p.loaded,
            total: p.total,
            fileName: file.name,
            label: 'Uploading brand logo',
          }),
      });
      setBrandLogoUrl(uploaded.url);
      onToast('success', 'Brand logo uploaded. Save changes to apply globally.');
    } catch (err: any) {
      if (err?.name !== 'AbortError') onToast('error', err.message || 'Logo upload failed.');
    } finally {
      setUploadingLogo(false);
      setLogoProgress(null);
      logoAbortRef.current = null;
    }
  };

  const handleDashboardPosterUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !canManage) return;
    const controller = new AbortController();
    posterAbortRef.current = controller;
    setUploadingPoster(true);
    setPosterProgress({
      percent: 0,
      loaded: 0,
      total: file.size,
      fileName: file.name,
      label: 'Uploading video poster',
    });
    try {
      const uploaded = await api.uploadBinaryMedia(file, 'posters', {
        signal: controller.signal,
        onProgress: (p) =>
          setPosterProgress({
            percent: p.percent,
            loaded: p.loaded,
            total: p.total,
            fileName: file.name,
            label: 'Uploading video poster',
          }),
      });
      setDashboardVideoPosterUrl(uploaded.url);
      onToast('success', 'Fallback video poster uploaded.');
    } catch (err: any) {
      if (err?.name !== 'AbortError') onToast('error', err.message || 'Poster upload failed.');
    } finally {
      setUploadingPoster(false);
      setPosterProgress(null);
      posterAbortRef.current = null;
    }
  };

  const handleSelectVideoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !canManage) return;
    setPendingVideoFile(file);
  };

  const handleConfirmDashboardVideoUpload = async (payload: VideoEditorConfirmPayload) => {
    if (!canManage) return;
    const controller = new AbortController();
    videoAbortRef.current = controller;
    setUploadingVideo(true);
    setVideoProgress({
      percent: 0,
      loaded: 0,
      total: payload.fileToUpload.size,
      fileName: payload.fileToUpload.name,
      label: 'Uploading hero video',
    });
    try {
      const uploaded = await api.uploadBinaryMedia(payload.fileToUpload, 'videos', {
        signal: controller.signal,
        onProgress: (p) =>
          setVideoProgress({
            percent: p.percent,
            loaded: p.loaded,
            total: p.total,
            fileName: payload.fileToUpload.name,
            label: 'Uploading hero video',
          }),
      });
      const newItem: DashboardVideoLibraryItem = {
        id: 'dvid-' + Date.now(),
        url: uploaded.url,
        posterUrl: dashboardVideoPosterUrl || undefined,
        title: payload.title,
        sizeBytes: payload.fileToUpload.size,
        durationSec: payload.durationSec,
        clipStartSec: payload.config.clipStartSec,
        clipEndSec: payload.config.clipEndSec,
        focusX: payload.config.focusX,
        focusY: payload.config.focusY,
        scale: payload.config.scale,
        fitMode: payload.config.fitMode,
        createdAt: new Date().toISOString(),
        isActive: true,
      };
      const nextLibrary = [
        newItem,
        ...dashboardVideoLibrary.map((v) => ({ ...v, isActive: false })),
      ];
      const res = await api.updateSettings({
        dashboardVideoEnabled: true,
        dashboardVideoUrl: uploaded.url,
        dashboardVideoPosterUrl,
        dashboardVideoConfig: payload.config,
        dashboardVideoLibrary: nextLibrary,
      });
      onSettingsUpdated(res.settings);
      setPendingVideoFile(null);
      onToast('success', 'Dashboard hero video uploaded and activated.');
      loadRevisions();
    } catch (err: any) {
      if (err?.name !== 'AbortError') onToast('error', err.message || 'Video upload failed.');
    } finally {
      setUploadingVideo(false);
      setVideoProgress(null);
      videoAbortRef.current = null;
    }
  };

  const handleUseLibraryVideo = async (item: DashboardVideoLibraryItem) => {
    if (!canManage) return;
    try {
      const nextConfig: DashboardVideoDisplayConfig = {
        ...dashboardVideoConfig,
        clipStartSec: item.clipStartSec ?? 0,
        clipEndSec: item.clipEndSec ?? 0,
        focusX: item.focusX ?? 50,
        focusY: item.focusY ?? 50,
        scale: item.scale ?? 1,
        fitMode: item.fitMode || 'cover',
      };
      const nextLibrary = dashboardVideoLibrary.map((v) => ({
        ...v,
        isActive: v.id === item.id,
      }));
      const res = await api.updateSettings({
        dashboardVideoEnabled: true,
        dashboardVideoUrl: item.url,
        dashboardVideoPosterUrl: item.posterUrl || dashboardVideoPosterUrl,
        dashboardVideoConfig: nextConfig,
        dashboardVideoLibrary: nextLibrary,
      });
      onSettingsUpdated(res.settings);
      onToast('success', `Activated "${item.title}" as live dashboard video.`);
    } catch (err: any) {
      onToast('error', err.message || 'Could not switch hero video.');
    }
  };

  const handleDeleteLibraryVideo = async (item: DashboardVideoLibraryItem) => {
    if (!canManage) return;
    setDeletingVideoId(item.id);
    try {
      const res = await api.deleteDashboardVideo(item.id);
      onSettingsUpdated(res.settings);
      onToast('success', `Removed "${item.title}" from video library.`);
    } catch (err: any) {
      onToast('error', err.message || 'Failed to delete saved video.');
    } finally {
      setDeletingVideoId(null);
    }
  };

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    if (brandAccentColor.trim() && !isValidHexColor(brandAccentColor.trim())) {
      onToast('error', 'Brand accent override must be a valid 6-digit hex color (e.g. #F59E0B).');
      return;
    }
    setSaving(true);
    try {
      const res = await api.updateSettings({
        platformName,
        tagline,
        heroBannerMessage,
        brandLogoUrl,
        brandAccentColor: brandAccentColor.trim(),
        defaultThemePreset,
        defaultColorMode,
        enabledThemes,
        typographyScale,
        headingFontStyle,
        dashboardCopy,
        dashboardVideoEnabled,
        dashboardVideoUrl,
        dashboardVideoPosterUrl,
        dashboardVideoConfig,
        dashboardVideoLibrary,
      });
      onSettingsUpdated(res.settings);
      if (applyDefaultToSelf && onSaveThemePreferences) {
        await onSaveThemePreferences(
          defaultThemePreset,
          defaultColorMode,
          brandAccentColor.trim() || null,
          { followPlatformDefault: true }
        );
      }
      onToast('success', 'Website customization & brand studio saved globally.');
      loadRevisions();
    } catch (err: any) {
      onToast('error', err.message || 'Could not save customization.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmRevert = async () => {
    if (!revertTarget || !canManage) return;
    setReverting(true);
    try {
      const res = await api.revertCustomizationRevision(revertTarget.id);
      onSettingsUpdated(res.settings);
      setRevertTarget(null);
      onToast('success', `Reverted customization to snapshot from ${new Date(revertTarget.createdAt).toLocaleString()}.`);
      loadRevisions();
    } catch (err: any) {
      onToast('error', err.message || 'Could not revert customization.');
    } finally {
      setReverting(false);
    }
  };

  return (
    <PageStage className="space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Website &amp; Brand Studio
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Customize themes, typography scale, brand logo, hero video, homepage copy, and restore prior visual snapshots.
          </p>
        </div>

        {onPreviewTheme && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onPreviewTheme(
                  defaultThemePreset,
                  defaultColorMode,
                  brandAccentColor.trim() && isValidHexColor(brandAccentColor.trim())
                    ? brandAccentColor.trim()
                    : activeAccent
                )
              }
              className="min-h-[38px] px-3.5 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)]"
            >
              <Eye className="w-3.5 h-3.5 de-text-accent" />
              Live Preview Theme
            </button>
            {onClearPreview && (activePreset !== (settings.defaultThemePreset || 'dynamic-original') || colorMode !== (settings.defaultColorMode || 'dark')) && (
              <button
                type="button"
                onClick={onClearPreview}
                className="min-h-[38px] px-3 rounded-xl border border-[var(--surface-border)] text-xs font-semibold"
              >
                Reset View
              </button>
            )}
          </div>
        )}
      </div>

      <form onSubmit={handleSaveAll} className="space-y-6">
        {/* Brand Identity */}
        <section className="rounded-3xl border de-surface p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 de-text-accent" />
            <h3 className="font-display text-lg font-extrabold">Brand Identity &amp; Theme Studio</h3>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Platform Display Name
              </label>
              <input
                type="text"
                required
                disabled={!canManage}
                value={platformName}
                onChange={(e) => setPlatformName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Brand Tagline
              </label>
              <input
                type="text"
                disabled={!canManage}
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm disabled:opacity-60"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Default Platform Theme
              </label>
              <select
                disabled={!canManage}
                value={defaultThemePreset}
                onChange={(e) => handleSelectDefaultTheme(e.target.value as ThemePresetId)}
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm disabled:opacity-60"
              >
                {ALL_THEME_IDS.map((id) => (
                  <option key={id} value={id}>
                    {THEMES[id].name} — {THEMES[id].tagline}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Default Color Mode
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['dark', 'light'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    disabled={!canManage}
                    onClick={() => setDefaultColorMode(mode)}
                    className={`h-11 rounded-xl border text-xs font-semibold capitalize transition-colors ${
                      defaultColorMode === mode
                        ? 'de-bg-accent border-transparent'
                        : 'border-[var(--surface-border)] de-surface-subtle text-[var(--text-secondary)]'
                    }`}
                  >
                    {mode} Mode
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-2">
              User-Selectable Themes ({enabledThemes.length}/{ALL_THEME_IDS.length})
            </label>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {ALL_THEME_IDS.map((id) => {
                const def = THEMES[id];
                const checked = enabledThemes.includes(id);
                return (
                  <label
                    key={id}
                    className={`flex items-center justify-between gap-2 p-3 rounded-xl border cursor-pointer text-xs ${
                      checked ? 'de-border-accent de-surface-subtle' : 'border-[var(--surface-border)] opacity-60'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        disabled={!canManage}
                        checked={checked}
                        onChange={() => handleToggleEnabledTheme(id)}
                      />
                      <span className="flex items-center gap-1 shrink-0">
                        {def.swatches.slice(0, 3).map((sw, idx) => (
                          <span
                            key={idx}
                            className="w-3 h-3 rounded-full border border-white/25"
                            style={{ backgroundColor: sw }}
                          />
                        ))}
                      </span>
                      <span className="truncate font-semibold">{def.name}</span>
                    </span>
                    {id === defaultThemePreset && (
                      <span className="text-[10px] font-mono uppercase de-text-accent font-bold">Default</span>
                    )}
                  </label>
                );
              })}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Global Accent Color Override
              </label>
              <div className="flex flex-wrap items-center gap-1.5 mb-2">
                {ACCENT_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    disabled={!canManage}
                    onClick={() => setBrandAccentColor(hex)}
                    className={`w-7 h-7 rounded-lg border ${
                      brandAccentColor.toLowerCase() === hex.toLowerCase()
                        ? 'border-[var(--text-primary)] ring-2 ring-[var(--accent)]'
                        : 'border-[var(--surface-border)]'
                    }`}
                    style={{ backgroundColor: hex }}
                    title={hex}
                  />
                ))}
                {brandAccentColor && canManage && (
                  <button
                    type="button"
                    onClick={() => setBrandAccentColor('')}
                    className="h-7 px-2 rounded-lg border border-[var(--surface-border)] text-[11px] inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset
                  </button>
                )}
              </div>
              <input
                type="text"
                disabled={!canManage}
                value={brandAccentColor}
                onChange={(e) => setBrandAccentColor(e.target.value)}
                placeholder="Theme default (or #F59E0B)"
                className="w-full h-10 px-3 rounded-xl de-input font-mono text-xs disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Custom Brand Logo
              </label>
              <div className="flex items-center gap-3">
                {brandLogoUrl ? (
                  <img
                    src={resolveMediaUrl(brandLogoUrl)}
                    alt="Brand logo"
                    className="w-11 h-11 rounded-xl object-cover border border-[var(--surface-border)] shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-xl border border-dashed border-[var(--surface-border)] flex items-center justify-center text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                    SVG
                  </div>
                )}
                {canManage && (
                  <div className="flex flex-wrap gap-2">
                    <label className="min-h-[38px] px-3 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[var(--accent)]">
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingLogo ? 'Uploading...' : 'Upload Logo'}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingLogo}
                        onChange={handleBrandLogoUpload}
                        className="hidden"
                      />
                    </label>
                    {brandLogoUrl && (
                      <button
                        type="button"
                        onClick={() => setBrandLogoUrl('')}
                        className="min-h-[38px] px-3 rounded-xl border border-[var(--surface-border)] text-xs text-red-500 font-semibold"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                )}
              </div>
              {logoProgress && (
                <div className="mt-2">
                  <UploadProgressBar compact progress={logoProgress} onCancel={() => logoAbortRef.current?.abort()} />
                </div>
              )}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--surface-border)]">
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1 flex items-center gap-1.5">
                <Type className="w-3.5 h-3.5 de-text-accent" /> Typography Scale
              </label>
              <select
                disabled={!canManage}
                value={typographyScale}
                onChange={(e) => setTypographyScale(e.target.value as typeof typographyScale)}
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm disabled:opacity-60"
              >
                <option value="compact">Compact Density</option>
                <option value="balanced">Balanced Standard</option>
                <option value="editorial">Editorial Showcase</option>
              </select>
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Heading Font Style
              </label>
              <select
                disabled={!canManage}
                value={headingFontStyle}
                onChange={(e) => setHeadingFontStyle(e.target.value as typeof headingFontStyle)}
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm disabled:opacity-60"
              >
                <option value="display">Modern Display (Default)</option>
                <option value="clean">Clean Geometric</option>
                <option value="mono">Technical Monospace</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Hero Promotional Banner Message (Optional)
            </label>
            <input
              type="text"
              maxLength={180}
              disabled={!canManage}
              value={heroBannerMessage}
              onChange={(e) => setHeroBannerMessage(e.target.value)}
              placeholder="Early Bird VIP passes open now!"
              className="w-full h-11 px-3.5 rounded-xl de-input text-sm disabled:opacity-60"
            />
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer text-xs text-[var(--text-secondary)]">
            <input
              type="checkbox"
              disabled={!canManage}
              checked={applyDefaultToSelf}
              onChange={(e) => setApplyDefaultToSelf(e.target.checked)}
            />
            Also switch my current screen to the saved Default Platform Theme &amp; Mode
          </label>
        </section>

        {/* Dashboard Cinematic Video Studio */}
        <section className="rounded-3xl border de-surface p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-extrabold flex items-center gap-2">
                <Film className="w-4 h-4 de-text-accent" />
                Dashboard Cinematic Video Studio
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Upload hero showcase videos, adjust framing &amp; segment loop bounds, or switch from your saved library.
              </p>
            </div>
            <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold">
              <input
                type="checkbox"
                disabled={!canManage}
                checked={dashboardVideoEnabled}
                onChange={(e) => setDashboardVideoEnabled(e.target.checked)}
              />
              Enable Hero Video Background
            </label>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Video Source URL or Upload
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  disabled={!canManage}
                  value={dashboardVideoUrl}
                  onChange={(e) => setDashboardVideoUrl(e.target.value)}
                  placeholder="/uploads/videos/hero.mp4"
                  className="w-full h-11 px-3 rounded-xl de-input font-mono text-xs disabled:opacity-60"
                />
                {canManage && (
                  <label className="min-h-[44px] px-3 rounded-xl de-surface-subtle border border-[var(--surface-border)] hover:border-[var(--accent)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingVideo ? 'Uploading...' : 'Choose'}</span>
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/ogg,video/quicktime"
                      className="hidden"
                      onChange={handleSelectVideoFile}
                      disabled={uploadingVideo}
                    />
                  </label>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Fallback Poster Image URL
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  disabled={!canManage}
                  value={dashboardVideoPosterUrl}
                  onChange={(e) => setDashboardVideoPosterUrl(e.target.value)}
                  placeholder="/uploads/posters/poster.jpg"
                  className="w-full h-11 px-3 rounded-xl de-input font-mono text-xs disabled:opacity-60"
                />
                {canManage && (
                  <label className="min-h-[44px] px-3 rounded-xl de-surface-subtle border border-[var(--surface-border)] hover:border-[var(--accent)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingPoster ? '...' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleDashboardPosterUpload}
                      disabled={uploadingPoster}
                    />
                  </label>
                )}
              </div>
              {posterProgress && (
                <div className="mt-2">
                  <UploadProgressBar compact progress={posterProgress} onCancel={() => posterAbortRef.current?.abort()} />
                </div>
              )}
            </div>
          </div>

          {pendingVideoFile ? (
            <DashboardVideoEditor
              pendingFile={pendingVideoFile}
              initialConfig={dashboardVideoConfig}
              uploadProgress={videoProgress}
              busy={uploadingVideo}
              onCancelPending={() => setPendingVideoFile(null)}
              onCancelUpload={() => videoAbortRef.current?.abort()}
              onConfirmUpload={handleConfirmDashboardVideoUpload}
            />
          ) : (
            dashboardVideoUrl && (
              <DashboardVideoEditor
                existingVideoUrl={resolveMediaUrl(dashboardVideoUrl)}
                initialConfig={dashboardVideoConfig}
                onChangeConfig={(next) => setDashboardVideoConfig(next)}
              />
            )
          )}

          {dashboardVideoLibrary.length > 0 && (
            <div className="space-y-3 pt-2">
              <div className="text-xs font-mono uppercase tracking-wider de-text-accent font-semibold">
                Saved Video Library ({dashboardVideoLibrary.length})
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                {dashboardVideoLibrary.map((item) => {
                  const isCurrent = item.url === dashboardVideoUrl && dashboardVideoEnabled;
                  return (
                    <div
                      key={item.id}
                      className={`p-3 rounded-2xl border flex gap-3 items-start ${
                        isCurrent ? 'de-border-accent de-bg-accent-soft' : 'de-surface-subtle border-[var(--surface-border)]'
                      }`}
                    >
                      <div className="w-24 h-16 rounded-xl overflow-hidden bg-black shrink-0 border border-[var(--surface-border)]">
                        <video
                          src={resolveMediaUrl(item.url)}
                          poster={item.posterUrl ? resolveMediaUrl(item.posterUrl) : undefined}
                          muted
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0 space-y-1.5 text-xs">
                        <div className="font-bold text-[var(--text-primary)] truncate">{item.title}</div>
                        <div className="text-[11px] font-mono text-[var(--text-muted)]">
                          {item.sizeBytes ? formatUploadBytes(item.sizeBytes) : 'Saved'}
                          {item.durationSec ? ` · ${Math.round(item.durationSec)}s` : ''}
                          {isCurrent ? ' · LIVE' : ''}
                        </div>
                        {canManage && (
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleUseLibraryVideo(item)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 ${
                                isCurrent ? 'de-bg-accent' : 'border border-[var(--surface-border)] de-surface'
                              }`}
                            >
                              {isCurrent ? <Check className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                              {isCurrent ? 'Active' : 'Use'}
                            </button>
                            <button
                              type="button"
                              disabled={deletingVideoId === item.id}
                              onClick={() => handleDeleteLibraryVideo(item)}
                              className="px-2.5 py-1 rounded-lg border border-red-500/40 text-red-500 text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-red-500/10"
                            >
                              <Trash2 className="w-3 h-3" />
                              Delete
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Homepage Texts & Section Visibility */}
        <section className="rounded-3xl border de-surface p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-extrabold">Homepage Texts &amp; Section Visibility</h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Override any dashboard heading or leave a field blank to hide that caption.
              </p>
            </div>
            {canManage && (
              <button
                type="button"
                onClick={() => setDashboardCopy({})}
                className="min-h-[34px] px-3 rounded-xl border border-[var(--surface-border)] text-xs font-semibold inline-flex items-center gap-1 hover:border-[var(--accent)]"
              >
                <RotateCcw className="w-3 h-3" /> Restore Defaults
              </button>
            )}
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(
              [
                ['heroEyebrow', 'Hero Eyebrow', 'SEASON 2026'],
                ['heroTitle', 'Hero Main Heading', `${platformName} 2026`],
                ['heroCtaLabel', 'Hero CTA Label', 'Discover Events'],
                ['featuredLabel', 'Featured Label', 'Featured Experience'],
                ['recommendedTitle', 'Recommended Title', 'Recommended For You'],
                ['trendingTitle', 'Trending Title', 'Trending Now'],
                ['curatedTitle', 'Curated Grid Title', 'Curated For You'],
                ['memoriesTitle', 'Memories Title', 'Community Memories'],
                ['ordersTitle', 'Recent Orders Title', 'Recent Orders'],
              ] as Array<[keyof DashboardCopyConfig, string, string]>
            ).map(([key, label, defVal]) => (
              <div key={String(key)}>
                <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  {label}
                </label>
                <input
                  type="text"
                  disabled={!canManage}
                  value={dashboardCopy[key] !== undefined ? String(dashboardCopy[key]) : defVal}
                  onChange={(e) => setDashboardCopy((prev) => ({ ...prev, [key]: e.target.value }))}
                  className="w-full h-10 px-3 rounded-xl de-input text-xs disabled:opacity-60"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-2 text-xs">
            {(
              [
                ['showGreeting', 'Welcome Strip'],
                ['showFeatured', 'Featured Stage'],
                ['showStats', 'Stat Counters'],
                ['showAnnouncements', 'Announcements'],
                ['showRecommended', 'Recommended'],
                ['showTrending', 'Trending Shelf'],
                ['showCurated', 'Curated Grid'],
                ['showMemories', 'Memories Preview'],
                ['showRecent', 'Recent & Orders'],
              ] as Array<[keyof DashboardCopyConfig, string]>
            ).map(([key, label]) => (
              <label
                key={String(key)}
                className="flex items-center gap-2 cursor-pointer p-2.5 rounded-xl border border-[var(--surface-border)] de-surface-subtle"
              >
                <input
                  type="checkbox"
                  disabled={!canManage}
                  checked={dashboardCopy[key] !== false}
                  onChange={(e) =>
                    setDashboardCopy((prev) => ({ ...prev, [key]: e.target.checked }))
                  }
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </section>

        {canManage && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-7 rounded-xl de-bg-accent font-semibold text-sm disabled:opacity-50"
            >
              {saving ? 'Saving Studio Changes...' : 'Save Customization Changes'}
            </button>
          </div>
        )}
      </form>

      {/* Customization Revision History */}
      <section className="rounded-3xl border de-surface p-6 space-y-4">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 de-text-accent" />
          <h3 className="font-display text-lg font-extrabold">
            Visual Revision History ({revisions.length})
          </h3>
        </div>
        {revisions.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            Snapshots are recorded automatically every time you save website customization settings.
          </p>
        ) : (
          <div className="divide-y divide-[var(--surface-border)]">
            {revisions.slice(0, 12).map((rev) => (
              <div key={rev.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="space-y-0.5 min-w-0">
                  <div className="font-semibold text-[var(--text-primary)]">{rev.summary}</div>
                  <div className="text-[11px] font-mono text-[var(--text-muted)]">
                    Saved by {rev.savedByName} · {formatRelativeTime(rev.createdAt)} · Theme:{' '}
                    {rev.snapshot.defaultThemePreset || 'default'} ({rev.snapshot.defaultColorMode || 'dark'})
                  </div>
                </div>
                {canManage && (
                  <button
                    type="button"
                    onClick={() => setRevertTarget(rev)}
                    className="min-h-[34px] px-3 rounded-xl border border-[var(--surface-border)] de-surface-subtle font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)]"
                  >
                    <RotateCcw className="w-3.5 h-3.5 de-text-accent" />
                    Revert Snapshot
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <AdminConfirmModal
        open={Boolean(revertTarget)}
        onCancel={() => setRevertTarget(null)}
        onConfirm={handleConfirmRevert}
        loading={reverting}
        severity="warning"
        title="Revert Website Customization?"
        description={
          revertTarget
            ? `Restore theme, logo, typography, and dashboard copy settings from the snapshot saved by ${revertTarget.savedByName}?`
            : ''
        }
        confirmLabel="Revert Snapshot"
      />
    </PageStage>
  );
};
