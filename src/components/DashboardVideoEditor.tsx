import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Crop,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  DashboardVideoDisplayConfig,
  DashboardVideoHeightPreset,
} from '../types';
import { canTrimVideoInBrowser, trimVideoClipBeforeUpload } from '../lib/videoTrim';
import { UploadProgressBar, UploadProgressState, formatUploadBytes } from './UploadProgressBar';

export interface VideoEditorConfirmPayload {
  fileToUpload: File;
  title: string;
  durationSec: number;
  config: DashboardVideoDisplayConfig;
  trimmedInBrowser: boolean;
}

interface DashboardVideoEditorProps {
  /** Local file being prepared before upload; when null, acts as live active-video framing & size studio */
  pendingFile?: File | null;
  /** Existing active video URL when editing framing/size of an already-saved video */
  existingVideoUrl?: string;
  initialConfig: DashboardVideoDisplayConfig;
  initialTitle?: string;
  uploadProgress?: UploadProgressState | null;
  busy?: boolean;
  onCancelPending?: () => void;
  onCancelUpload?: () => void;
  onConfirmUpload?: (payload: VideoEditorConfirmPayload) => Promise<void> | void;
  onChangeConfig?: (next: DashboardVideoDisplayConfig) => void;
}

const HEIGHT_PRESETS: Array<{ id: DashboardVideoHeightPreset; label: string; px: number; desc: string }> = [
  { id: 'compact', label: 'Compact', px: 190, desc: 'Sleek banner' },
  { id: 'standard', label: 'Standard', px: 300, desc: 'Balanced' },
  { id: 'cinema', label: 'Cinema', px: 420, desc: 'Widescreen stage' },
  { id: 'immersive', label: 'Immersive', px: 540, desc: 'Full atmosphere' },
  { id: 'custom', label: 'Custom px', px: 300, desc: 'Exact height' },
];

export function resolveDashboardHeroHeightPx(cfg?: DashboardVideoDisplayConfig): number {
  if (!cfg || !cfg.heightPreset) return 300;
  if (cfg.heightPreset === 'compact') return 190;
  if (cfg.heightPreset === 'standard') return 300;
  if (cfg.heightPreset === 'cinema') return 420;
  if (cfg.heightPreset === 'immersive') return 540;
  return Math.max(140, Math.min(720, Number(cfg.customHeightPx || 300)));
}

function formatTimeSec(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const tenths = Math.floor((sec - Math.floor(sec)) * 10);
  return `${m}:${String(s).padStart(2, '0')}.${tenths}`;
}

export const DashboardVideoEditor: React.FC<DashboardVideoEditorProps> = ({
  pendingFile,
  existingVideoUrl,
  initialConfig,
  initialTitle,
  uploadProgress,
  busy = false,
  onCancelPending,
  onCancelUpload,
  onConfirmUpload,
  onChangeConfig,
}) => {
  const isPreUpload = Boolean(pendingFile);
  const [config, setConfig] = useState<DashboardVideoDisplayConfig>({
    heightPreset: initialConfig.heightPreset || 'standard',
    customHeightPx: initialConfig.customHeightPx ?? 300,
    fitMode: initialConfig.fitMode || 'cover',
    scale: initialConfig.scale ?? 1,
    focusX: initialConfig.focusX ?? 50,
    focusY: initialConfig.focusY ?? 50,
    opacity: initialConfig.opacity ?? 0.72,
    clipStartSec: initialConfig.clipStartSec ?? 0,
    clipEndSec: initialConfig.clipEndSec ?? 0,
  });

  const [title, setTitle] = useState(
    initialTitle || (pendingFile ? pendingFile.name.replace(/\.[^.]+$/, '') : 'Dashboard Video')
  );
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [loopClipOnly, setLoopClipOnly] = useState(true);
  const [trimBeforeUpload, setTrimBeforeUpload] = useState(false);
  const [trimProgress, setTrimProgress] = useState<UploadProgressState | null>(null);
  const [trimError, setTrimError] = useState('');
  const [draggingFocal, setDraggingFocal] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const trimAbortRef = useRef<AbortController | null>(null);

  const browserCanTrim = useMemo(() => canTrimVideoInBrowser(), []);

  const objectUrl = useMemo(() => {
    if (!pendingFile) return '';
    return URL.createObjectURL(pendingFile);
  }, [pendingFile]);

  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  useEffect(() => {
    if (!isPreUpload) {
      setConfig({
        heightPreset: initialConfig.heightPreset || 'standard',
        customHeightPx: initialConfig.customHeightPx ?? 300,
        fitMode: initialConfig.fitMode || 'cover',
        scale: initialConfig.scale ?? 1,
        focusX: initialConfig.focusX ?? 50,
        focusY: initialConfig.focusY ?? 50,
        opacity: initialConfig.opacity ?? 0.72,
        clipStartSec: initialConfig.clipStartSec ?? 0,
        clipEndSec: initialConfig.clipEndSec ?? 0,
      });
    }
  }, [
    isPreUpload,
    initialConfig.heightPreset,
    initialConfig.customHeightPx,
    initialConfig.fitMode,
    initialConfig.scale,
    initialConfig.focusX,
    initialConfig.focusY,
    initialConfig.opacity,
    initialConfig.clipStartSec,
    initialConfig.clipEndSec,
  ]);

  const previewSrc = isPreUpload ? objectUrl : existingVideoUrl || '';

  const updateConfig = (patch: Partial<DashboardVideoDisplayConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      if (!isPreUpload && onChangeConfig) {
        onChangeConfig(next);
      }
      return next;
    });
  };

  const effectiveEnd =
    config.clipEndSec && config.clipEndSec > (config.clipStartSec || 0)
      ? Math.min(duration || config.clipEndSec, config.clipEndSec)
      : duration;

  const handleLoadedMetadata = () => {
    const el = videoRef.current;
    if (!el) return;
    const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
    setDuration(dur);
    if (isPreUpload && dur > 0) {
      const start = Math.max(0, Math.min(config.clipStartSec || 0, Math.max(0, dur - 0.5)));
      const end = config.clipEndSec && config.clipEndSec > start ? Math.min(dur, config.clipEndSec) : dur;
      setConfig((prev) => ({ ...prev, clipStartSec: start, clipEndSec: Number(end.toFixed(1)) }));
      el.currentTime = start;
    } else if (config.clipStartSec && config.clipStartSec > 0 && config.clipStartSec < dur) {
      el.currentTime = config.clipStartSec;
    }
    if (isPlaying) {
      el.play().catch(() => setIsPlaying(false));
    }
  };

  const handleTimeUpdate = () => {
    const el = videoRef.current;
    if (!el) return;
    const t = el.currentTime;
    setCurrentTime(t);
    const start = Math.max(0, config.clipStartSec || 0);
    const end = effectiveEnd > start ? effectiveEnd : duration;
    if (loopClipOnly && end > 0 && (t >= end || t < start - 0.25)) {
      el.currentTime = start;
      if (isPlaying && el.paused) el.play().catch(() => {});
    }
  };

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const seekTo = (sec: number) => {
    const el = videoRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(duration || 9999, sec));
    el.currentTime = clamped;
    setCurrentTime(clamped);
  };

  const updateFocalFromPointer = (clientX: number, clientY: number) => {
    const box = stageRef.current?.getBoundingClientRect();
    if (!box || box.width === 0 || box.height === 0) return;
    const fx = Math.max(0, Math.min(100, Math.round(((clientX - box.left) / box.width) * 100)));
    const fy = Math.max(0, Math.min(100, Math.round(((clientY - box.top) / box.height) * 100)));
    updateConfig({ focusX: fx, focusY: fy });
  };

  const previewHeightPx = Math.round(
    Math.min(440, Math.max(140, resolveDashboardHeroHeightPx(config) * 0.78))
  );

  const handleConfirm = async () => {
    if (!pendingFile || !onConfirmUpload) return;
    setTrimError('');

    const start = Math.max(0, Number(config.clipStartSec || 0));
    const end =
      config.clipEndSec && config.clipEndSec > start
        ? Math.min(duration || config.clipEndSec, Number(config.clipEndSec))
        : duration;
    const hasCustomTrimRange =
      duration > 0 && (start > 0.3 || (end > 0 && end < duration - 0.3));

    if (trimBeforeUpload && browserCanTrim && hasCustomTrimRange) {
      const controller = new AbortController();
      trimAbortRef.current = controller;
      setTrimProgress({
        percent: 0,
        loaded: 0,
        total: pendingFile.size,
        fileName: pendingFile.name,
        label: `Preparing selected clip (${formatTimeSec(start)} – ${formatTimeSec(end)})`,
      });
      try {
        const trimmedFile = await trimVideoClipBeforeUpload(pendingFile, {
          startSec: start,
          endSec: end,
          fitMode: config.fitMode,
          scale: config.scale,
          focusX: config.focusX,
          focusY: config.focusY,
          signal: controller.signal,
          onProgress: (pct) => {
            setTrimProgress({
              percent: pct,
              loaded: Math.round((pendingFile.size * pct) / 100),
              total: pendingFile.size,
              fileName: pendingFile.name,
              label: `Trimming selected part (${formatTimeSec(start)} – ${formatTimeSec(end)})`,
            });
          },
        });
        setTrimProgress(null);
        trimAbortRef.current = null;
        await onConfirmUpload({
          fileToUpload: trimmedFile,
          title: title.trim() || pendingFile.name.replace(/\.[^.]+$/, ''),
          durationSec: Math.max(1, end - start),
          config: {
            ...config,
            clipStartSec: 0,
            clipEndSec: 0,
            focusX: 50,
            focusY: 50,
            scale: 1,
          },
          trimmedInBrowser: true,
        });
      } catch (err: any) {
        setTrimProgress(null);
        trimAbortRef.current = null;
        if (err?.name === 'AbortError' || String(err?.message || '').includes('cancel')) {
          setTrimError('Clip preparation cancelled.');
        } else {
          setTrimError(err?.message || 'Could not trim video clip in browser. Try uploading original quality with segment loop.');
        }
      }
      return;
    }

    await onConfirmUpload({
      fileToUpload: pendingFile,
      title: title.trim() || pendingFile.name.replace(/\.[^.]+$/, ''),
      durationSec: duration || 0,
      config: {
        ...config,
        clipStartSec: Number(start.toFixed(1)),
        clipEndSec: end > start ? Number(end.toFixed(1)) : 0,
      },
      trimmedInBrowser: false,
    });
  };

  if (!previewSrc) return null;

  const isBusy = busy || Boolean(trimProgress) || Boolean(uploadProgress);
  const clipSpan = Math.max(0, (effectiveEnd || duration) - (config.clipStartSec || 0));

  return (
    <div className="rounded-2xl border border-[var(--surface-border)] bg-[var(--surface-1)] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Scissors className="w-4 h-4 de-text-accent" />
          <h5 className="text-sm font-bold text-[var(--text-primary)]">
            {isPreUpload ? 'Pre-Upload Video Crop, Size & Segment Studio' : 'Active Video Size, Framing & Segment Controls'}
          </h5>
        </div>
        {isPreUpload && pendingFile && (
          <div className="flex items-center gap-2 text-[11px] font-mono text-[var(--text-muted)]">
            <span>{pendingFile.name}</span>
            <span>·</span>
            <span>{formatUploadBytes(pendingFile.size)}</span>
            {onCancelPending && !isBusy && (
              <button
                type="button"
                onClick={onCancelPending}
                className="ml-1 w-7 h-7 rounded-lg border border-[var(--surface-border)] flex items-center justify-center hover:text-red-500"
                title="Discard video"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Live Proportional Preview Stage — click or drag to move focal crop */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
          <span>Live Dashboard Proportion Preview ({resolveDashboardHeroHeightPx(config)}px on desktop) — click or drag focal point</span>
          <span className="font-mono tabular-nums">
            Focus {config.focusX ?? 50}% × {config.focusY ?? 50}% · {(config.scale ?? 1).toFixed(2)}x
          </span>
        </div>
        <div
          ref={stageRef}
          onMouseDown={(e) => {
            setDraggingFocal(true);
            updateFocalFromPointer(e.clientX, e.clientY);
          }}
          onMouseMove={(e) => {
            if (draggingFocal) updateFocalFromPointer(e.clientX, e.clientY);
          }}
          onMouseUp={() => setDraggingFocal(false)}
          onMouseLeave={() => setDraggingFocal(false)}
          className="relative w-full overflow-hidden rounded-xl border border-[var(--surface-border)] bg-black cursor-crosshair select-none transition-[height] duration-300"
          style={{ height: `${previewHeightPx}px` }}
        >
          <video
            ref={videoRef}
            src={previewSrc}
            muted
            playsInline
            onLoadedMetadata={handleLoadedMetadata}
            onTimeUpdate={handleTimeUpdate}
            className={`w-full h-full pointer-events-none ${config.fitMode === 'contain' ? 'object-contain' : 'object-cover'}`}
            style={{
              opacity: config.opacity ?? 0.72,
              objectPosition: `${config.focusX ?? 50}% ${config.focusY ?? 50}%`,
              transform: `scale(${config.scale ?? 1})`,
              transformOrigin: `${config.focusX ?? 50}% ${config.focusY ?? 50}%`,
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/20 pointer-events-none" />
          {/* Focal crosshair */}
          <div
            className="absolute w-5 h-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_2px_rgba(0,0,0,0.65)] pointer-events-none"
            style={{ left: `${config.focusX ?? 50}%`, top: `${config.focusY ?? 50}%` }}
          >
            <div className="w-1.5 h-1.5 rounded-full bg-white absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
          </div>

          <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2 pointer-events-auto">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                togglePlay();
              }}
              className="px-2.5 py-1.5 rounded-lg bg-black/70 border border-white/15 text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-black/90"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlaying ? 'Pause' : 'Play'}
            </button>
            <span className="px-2.5 py-1 rounded-lg bg-black/70 border border-white/10 text-white text-[11px] font-mono tabular-nums">
              {formatTimeSec(currentTime)} / {formatTimeSec(duration)}
            </span>
          </div>
        </div>
      </div>

      {/* Video Title (pre-upload) */}
      {isPreUpload && (
        <div>
          <label className="block text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] mb-1">
            Video Library Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={100}
            placeholder="e.g., Summer Festival Stage Loop"
            className="w-full px-3 py-2 rounded-xl de-input text-xs"
          />
        </div>
      )}

      {/* Timeline Segment Selector (Which part of the video plays) */}
      {duration > 0 && (
        <div className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-2)] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
              <SlidersHorizontal className="w-3.5 h-3.5 de-text-accent" />
              Select Which Part Plays ({formatTimeSec(config.clipStartSec || 0)} – {formatTimeSec(effectiveEnd || duration)} · {clipSpan.toFixed(1)}s)
            </div>
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={loopClipOnly}
                  onChange={(e) => setLoopClipOnly(e.target.checked)}
                />
                Loop selected part
              </label>
              <button
                type="button"
                onClick={() => {
                  updateConfig({ clipStartSec: 0, clipEndSec: Number(duration.toFixed(1)) });
                  seekTo(0);
                }}
                className="px-2 py-1 rounded-lg border border-[var(--surface-border)] text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" /> Full Video
              </button>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="text-[var(--text-muted)]">Start Time: <strong className="font-mono text-[var(--text-primary)]">{formatTimeSec(config.clipStartSec || 0)}</strong></span>
                <button
                  type="button"
                  onClick={() => {
                    const nextStart = Math.min(currentTime, Math.max(0, (effectiveEnd || duration) - 0.5));
                    updateConfig({ clipStartSec: Number(nextStart.toFixed(1)) });
                  }}
                  className="text-[11px] font-semibold de-text-accent hover:underline"
                >
                  Set Start Here
                </button>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(0.5, (effectiveEnd || duration) - 0.5)}
                step={0.1}
                value={config.clipStartSec || 0}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  updateConfig({ clipStartSec: v });
                  seekTo(v);
                }}
                className="w-full accent-[var(--accent-primary)]"
              />
            </div>
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1">
                <span className="text-[var(--text-muted)]">End Time: <strong className="font-mono text-[var(--text-primary)]">{formatTimeSec(effectiveEnd || duration)}</strong></span>
                <button
                  type="button"
                  onClick={() => {
                    const nextEnd = Math.max(currentTime, (config.clipStartSec || 0) + 0.5);
                    updateConfig({ clipEndSec: Number(nextEnd.toFixed(1)) });
                  }}
                  className="text-[11px] font-semibold de-text-accent hover:underline"
                >
                  Set End Here
                </button>
              </div>
              <input
                type="range"
                min={Math.min(duration, (config.clipStartSec || 0) + 0.5)}
                max={duration}
                step={0.1}
                value={effectiveEnd || duration}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  updateConfig({ clipEndSec: v });
                }}
                className="w-full accent-[var(--accent-primary)]"
              />
            </div>
          </div>
        </div>
      )}

      {/* Dashboard Video Size & Visual Framing */}
      <div className="rounded-xl border border-[var(--surface-border)] bg-[var(--surface-2)] p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-primary)]">
            <Maximize2 className="w-3.5 h-3.5 de-text-accent" />
            Dashboard Video Size & Framing
          </div>
          <div className="flex items-center gap-1.5">
            {(['cover', 'contain'] as const).map((fit) => (
              <button
                key={fit}
                type="button"
                onClick={() => updateConfig({ fitMode: fit })}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                  (config.fitMode || 'cover') === fit
                    ? 'de-bg-accent border-transparent'
                    : 'de-surface border-[var(--surface-border)] text-[var(--text-secondary)]'
                }`}
              >
                {fit === 'cover' ? 'Fill Frame (Cover)' : 'Fit Full Frame (Contain)'}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {HEIGHT_PRESETS.map((preset) => {
            const active = (config.heightPreset || 'standard') === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => updateConfig({ heightPreset: preset.id, customHeightPx: preset.id === 'custom' ? (config.customHeightPx || 300) : preset.px })}
                className={`p-2 rounded-xl border text-left transition-all ${
                  active
                    ? 'de-border-accent de-bg-accent-soft'
                    : 'de-surface border-[var(--surface-border)] hover:border-[var(--accent-border)]'
                }`}
              >
                <div className="text-xs font-bold text-[var(--text-primary)]">{preset.label}</div>
                <div className="text-[10px] text-[var(--text-muted)]">
                  {preset.id === 'custom' ? `${config.customHeightPx ?? 300}px` : `${preset.px}px`} · {preset.desc}
                </div>
              </button>
            );
          })}
        </div>

        {config.heightPreset === 'custom' && (
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-[var(--text-muted)]">Custom Dashboard Hero Height</span>
              <span className="font-mono font-bold text-[var(--text-primary)]">{config.customHeightPx ?? 300}px</span>
            </div>
            <input
              type="range"
              min={140}
              max={720}
              step={10}
              value={config.customHeightPx ?? 300}
              onChange={(e) => updateConfig({ customHeightPx: Number(e.target.value) })}
              className="w-full accent-[var(--accent-primary)]"
            />
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-[var(--text-muted)] flex items-center gap-1"><Crop className="w-3 h-3" /> Zoom Scale</span>
              <span className="font-mono font-bold text-[var(--text-primary)]">{(config.scale ?? 1).toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={1}
              max={2.5}
              step={0.05}
              value={config.scale ?? 1}
              onChange={(e) => updateConfig({ scale: Number(e.target.value) })}
              className="w-full accent-[var(--accent-primary)]"
            />
          </div>
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1">
              <span className="text-[var(--text-muted)]">Video Atmosphere Opacity</span>
              <span className="font-mono font-bold text-[var(--text-primary)]">{Math.round((config.opacity ?? 0.72) * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.25}
              max={1}
              step={0.05}
              value={config.opacity ?? 0.72}
              onChange={(e) => updateConfig({ opacity: Number(e.target.value) })}
              className="w-full accent-[var(--accent-primary)]"
            />
          </div>
        </div>
      </div>

      {/* Pre-upload trim toggle + progress + confirm */}
      {isPreUpload && (
        <div className="space-y-3 pt-1">
          {browserCanTrim && duration > 0 && (
            <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-2)] cursor-pointer">
              <input
                type="checkbox"
                checked={trimBeforeUpload}
                onChange={(e) => setTrimBeforeUpload(e.target.checked)}
                className="mt-0.5"
              />
              <div className="text-xs">
                <span className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 de-text-accent" />
                  Trim & crop video file to selected segment before upload
                </span>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  Leave unchecked to preserve original source bitrate/resolution and auto-loop your exact selected segment.
                </p>
              </div>
            </label>
          )}

          {trimError && (
            <p className="text-xs text-red-500 font-medium">{trimError}</p>
          )}

          {trimProgress && (
            <UploadProgressBar
              progress={trimProgress}
              onCancel={() => trimAbortRef.current?.abort()}
            />
          )}

          {uploadProgress && (
            <UploadProgressBar
              progress={uploadProgress}
              onCancel={onCancelUpload}
            />
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            {onCancelPending && !isBusy && (
              <button
                type="button"
                onClick={onCancelPending}
                className="px-4 py-2.5 rounded-xl border border-[var(--surface-border)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Cancel
              </button>
            )}
            <button
              type="button"
              disabled={isBusy}
              onClick={handleConfirm}
              className="px-5 py-2.5 rounded-xl de-btn-primary text-xs font-semibold flex items-center gap-2 disabled:opacity-50"
            >
              {isBusy ? (
                <span>Processing Upload...</span>
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  Upload & Activate Selected Part
                  <Check className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
