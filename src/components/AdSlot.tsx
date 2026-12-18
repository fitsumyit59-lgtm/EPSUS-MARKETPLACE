import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Flag,
  Megaphone,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AdCampaignItem, AdPlacement } from '../types';
import { api } from '../services/api';
import { resolveMediaUrl } from '../lib/media';
import { getContrastForeground } from '../lib/themes';

interface AdSlotProps {
  ads: AdCampaignItem[];
  placement: AdPlacement;
  variant?: 'card' | 'banner' | 'compact' | 'hero';
  isAuthenticated?: boolean;
  onNavigateEvent?: (eventId: string) => void;
  onToast?: (type: 'success' | 'error' | 'info', text: string) => void;
  className?: string;
}

function getOrCreateAdSessionKey(): string {
  try {
    const k = 'de_ad_viewer_key';
    const existing = localStorage.getItem(k);
    if (existing) return existing;
    const generated = `v-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(k, generated);
    return generated;
  } catch {
    return 'session-anon';
  }
}

export const AdSlot: React.FC<AdSlotProps> = ({
  ads,
  placement,
  variant = 'card',
  isAuthenticated = false,
  onNavigateEvent,
  onToast,
  className = '',
}) => {
  const matchingAds = useMemo(
    () =>
      (ads || []).filter(
        (a) =>
          a.status === 'active' &&
          Array.isArray(a.placements) &&
          a.placements.includes(placement)
      ),
    [ads, placement]
  );

  const [activeIndex, setActiveIndex] = useState(0);
  const [muted, setMuted] = useState(true);
  const [reportTarget, setReportTarget] = useState<AdCampaignItem | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const trackedImpressionsRef = useRef<Set<string>>(new Set());
  const trackedVideoViewsRef = useRef<Set<string>>(new Set());
  const trackedVideoCompleteRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (activeIndex >= matchingAds.length) {
      setActiveIndex(0);
    }
  }, [matchingAds.length, activeIndex]);

  const currentAd = matchingAds[activeIndex] || null;

  // Real visibility-based impression tracking
  useEffect(() => {
    if (!currentAd || !containerRef.current) return;
    const impressionKey = `${currentAd.id}:${placement}`;
    if (trackedImpressionsRef.current.has(impressionKey)) return;

    const el = containerRef.current;
    if (typeof IntersectionObserver === 'undefined') {
      trackedImpressionsRef.current.add(impressionKey);
      api
        .trackAdEvent(currentAd.id, {
          eventType: 'impression',
          placement,
          sessionKey: getOrCreateAdSessionKey(),
        })
        .catch(() => {});
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.35) {
            if (!trackedImpressionsRef.current.has(impressionKey)) {
              trackedImpressionsRef.current.add(impressionKey);
              api
                .trackAdEvent(currentAd.id, {
                  eventType: 'impression',
                  placement,
                  sessionKey: getOrCreateAdSessionKey(),
                })
                .catch(() => {});
            }
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: [0.35] }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [currentAd, placement]);

  // Video play/completion telemetry
  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !currentAd || currentAd.mediaType !== 'video') return;
    vid.muted = muted;
  }, [muted, currentAd]);

  if (!currentAd) return null;

  const badgeText =
    currentAd.labelType === 'SPONSORED BY'
      ? `SPONSORED BY ${currentAd.advertiserName.toUpperCase()}`
      : currentAd.labelType || 'SPONSORED';

  const brandTint =
    currentAd.accentColor && /^#[0-9a-fA-F]{6}$/.test(currentAd.accentColor)
      ? currentAd.accentColor
      : 'var(--accent)';

  const handleTrackClick = () => {
    api
      .trackAdEvent(currentAd.id, {
        eventType: 'click',
        placement,
        sessionKey: getOrCreateAdSessionKey(),
      })
      .catch(() => {});

    if (currentAd.linkedEventId && onNavigateEvent) {
      onNavigateEvent(currentAd.linkedEventId);
    }
  };

  const handleVideoPlay = () => {
    if (!currentAd) return;
    const key = `${currentAd.id}:${placement}`;
    if (!trackedVideoViewsRef.current.has(key)) {
      trackedVideoViewsRef.current.add(key);
      api
        .trackAdEvent(currentAd.id, {
          eventType: 'video_view',
          placement,
          sessionKey: getOrCreateAdSessionKey(),
        })
        .catch(() => {});
    }
  };

  const handleVideoTimeUpdate = () => {
    const vid = videoRef.current;
    if (!vid || !currentAd || !vid.duration || vid.duration <= 0) return;
    const key = `${currentAd.id}:${placement}`;
    if (!trackedVideoCompleteRef.current.has(key) && vid.currentTime / vid.duration >= 0.85) {
      trackedVideoCompleteRef.current.add(key);
      api
        .trackAdEvent(currentAd.id, {
          eventType: 'video_complete',
          placement,
          sessionKey: getOrCreateAdSessionKey(),
        })
        .catch(() => {});
    }
  };

  const openReport = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isAuthenticated) {
      onToast?.('info', 'Please sign in to report an advertisement.');
      return;
    }
    setReportTarget(currentAd);
    setReportReason('');
  };

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    const trimmed = reportReason.trim();
    if (trimmed.length < 3) {
      onToast?.('error', 'Please enter a short reason for reporting this ad.');
      return;
    }
    setSubmittingReport(true);
    try {
      await api.reportAd(reportTarget.id, { reason: trimmed, placement });
      onToast?.('success', 'Thank you. Our moderation team has received your ad report.');
      setReportTarget(null);
      setReportReason('');
    } catch (err: any) {
      onToast?.('error', err.message || 'Could not submit report.');
    } finally {
      setSubmittingReport(false);
    }
  };

  const isExternalUrl = /^https?:\/\//i.test(currentAd.destinationUrl || '');
  const aspectClass =
    variant === 'banner'
      ? 'h-44 sm:h-40 w-full sm:w-72 shrink-0'
      : currentAd.format === 'portrait'
        ? 'aspect-[4/5] max-h-72 w-full'
        : currentAd.format === 'square'
          ? 'aspect-square max-h-64 w-full'
          : 'aspect-[16/9] w-full';

  const mediaNode = (
    <div className={`relative overflow-hidden bg-black ${aspectClass}`}>
      {currentAd.mediaType === 'video' ? (
        <>
          <video
            ref={videoRef}
            src={resolveMediaUrl(currentAd.mediaUrl)}
            poster={currentAd.posterUrl ? resolveMediaUrl(currentAd.posterUrl) : undefined}
            autoPlay
            muted={muted}
            loop
            playsInline
            preload="metadata"
            onPlay={handleVideoPlay}
            onTimeUpdate={handleVideoTimeUpdate}
            className="w-full h-full object-cover"
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMuted((prev) => !prev);
            }}
            className="absolute bottom-2.5 right-2.5 z-10 w-8 h-8 rounded-lg bg-black/75 text-white border border-white/20 flex items-center justify-center hover:bg-black"
            aria-label={muted ? 'Unmute advertisement video' : 'Mute advertisement video'}
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </>
      ) : (
        <img
          src={resolveMediaUrl(currentAd.mediaUrl)}
          alt={currentAd.headline}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/25" />
      <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
        <span
          className="px-2 py-0.5 rounded-md bg-black/80 text-[10px] font-mono font-bold uppercase tracking-[0.16em] border backdrop-blur-sm"
          style={{ color: brandTint, borderColor: `${brandTint}66` }}
        >
          {badgeText}
        </span>
        <button
          type="button"
          onClick={openReport}
          className="w-7 h-7 rounded-md bg-black/70 text-zinc-200 hover:text-white border border-white/15 flex items-center justify-center"
          title="Report this advertisement"
          aria-label="Report advertisement"
        >
          <Flag className="w-3 h-3" />
        </button>
      </div>
    </div>
  );

  const ctaFgColor = getContrastForeground(brandTint);
  const ctaControl =
    currentAd.linkedEventId && onNavigateEvent ? (
      <button
        type="button"
        onClick={handleTrackClick}
        className="min-h-[38px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-transform active:scale-[0.98] whitespace-nowrap"
        style={{ backgroundColor: brandTint, color: ctaFgColor }}
      >
        {currentAd.ctaLabel || 'Explore'}
        <ArrowUpRight className="w-3.5 h-3.5" />
      </button>
    ) : (
      <a
        href={currentAd.destinationUrl || '#/explore'}
        target={isExternalUrl ? '_blank' : undefined}
        rel={isExternalUrl ? 'noopener noreferrer' : undefined}
        onClick={handleTrackClick}
        className="min-h-[38px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-transform active:scale-[0.98] whitespace-nowrap"
        style={{ backgroundColor: brandTint, color: ctaFgColor }}
      >
        {currentAd.ctaLabel || 'Learn More'}
        <ArrowUpRight className="w-3.5 h-3.5" />
      </a>
    );

  return (
    <>
      <div
        ref={containerRef}
        className={`group relative rounded-3xl border de-surface-specular overflow-hidden transition-colors de-card-lift ${className}`}
        style={{
          borderColor: `${brandTint}40`,
        }}
      >
        {variant === 'banner' ? (
          <div className="flex flex-col sm:flex-row items-stretch">
            {mediaNode}
            <div className="flex-1 min-w-0 p-4 sm:p-5 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {currentAd.brandLogoUrl ? (
                      <img
                        src={resolveMediaUrl(currentAd.brandLogoUrl)}
                        alt={currentAd.advertiserName}
                        className="w-5 h-5 rounded object-cover border border-white/15 shrink-0"
                      />
                    ) : (
                      <Megaphone className="w-3.5 h-3.5 shrink-0" style={{ color: brandTint }} />
                    )}
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-secondary)] truncate">
                      {currentAd.advertiserName}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded border border-[var(--surface-border)] text-[var(--text-muted)]">
                      {currentAd.labelType === 'SPONSORED BY' ? 'SPONSORED' : currentAd.labelType}
                    </span>
                    {matchingAds.length > 1 && (
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveIndex((i) => (i - 1 + matchingAds.length) % matchingAds.length)
                          }
                          className="w-6 h-6 rounded border border-[var(--surface-border)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          aria-label="Previous ad"
                        >
                          <ChevronLeft className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveIndex((i) => (i + 1) % matchingAds.length)}
                          className="w-6 h-6 rounded border border-[var(--surface-border)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          aria-label="Next ad"
                        >
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <h3 className="font-display text-lg font-bold text-[var(--text-primary)] leading-snug">
                  {currentAd.headline}
                </h3>
                {currentAd.description && (
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                    {currentAd.description}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                {ctaControl}
                <button
                  type="button"
                  onClick={openReport}
                  className="text-[11px] font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1"
                >
                  <Flag className="w-3 h-3" />
                  Report Ad
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col h-full">
            {mediaNode}
            <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {currentAd.brandLogoUrl && (
                      <img
                        src={resolveMediaUrl(currentAd.brandLogoUrl)}
                        alt={currentAd.advertiserName}
                        className="w-5 h-5 rounded object-cover border border-white/15 shrink-0"
                      />
                    )}
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] truncate">
                      {currentAd.advertiserName}
                    </span>
                  </div>
                  {matchingAds.length > 1 && (
                    <span className="text-[10px] font-mono text-[var(--text-muted)] tabular-nums">
                      {activeIndex + 1}/{matchingAds.length}
                    </span>
                  )}
                </div>
                <h3 className="font-display text-base sm:text-lg font-bold text-[var(--text-primary)] leading-snug">
                  {currentAd.headline}
                </h3>
                {currentAd.description && variant !== 'compact' && (
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                    {currentAd.description}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--surface-border)]">
                {ctaControl}
                {matchingAds.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setActiveIndex((i) => (i + 1) % matchingAds.length)}
                    className="text-[11px] font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    Next Ad
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Report Ad Modal */}
      {reportTarget && (
        <div
          className="fixed inset-0 z-50 de-modal-backdrop flex items-center justify-center p-4"
          onClick={() => setReportTarget(null)}
        >
          <form
            onSubmit={submitReport}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border de-modal p-6 space-y-4 animate-modal-reveal"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-[0.18em] de-text-accent">
                  Advertising Transparency
                </div>
                <h3 className="font-display text-lg font-bold text-[var(--text-primary)] mt-0.5">
                  Report Advertisement
                </h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {reportTarget.title} · {reportTarget.advertiserName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="w-8 h-8 rounded-lg de-surface-subtle border flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)]">
                Reason
              </label>
              <textarea
                rows={3}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Misleading offer, inappropriate media, broken link, etc..."
                className="w-full p-3 rounded-xl de-input text-sm"
                required
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="min-h-[40px] px-4 rounded-xl border border-[var(--surface-border)] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReport}
                className="min-h-[40px] px-5 rounded-xl de-bg-accent text-xs font-semibold disabled:opacity-50"
              >
                {submittingReport ? 'Submitting...' : 'Submit Report'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
};
