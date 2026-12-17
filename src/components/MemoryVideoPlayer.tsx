import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

interface MemoryVideoPlayerProps {
  src: string;
  className?: string;
  controls?: boolean;
  forceMuted?: boolean;
  showMuteBadge?: boolean;
  preload?: 'none' | 'metadata' | 'auto';
}

export const MUTE_ALL_MEMORY_VIDEOS_EVENT = 'de:mute-all-videos';

export function muteAllMemoryVideos(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(MUTE_ALL_MEMORY_VIDEOS_EVENT));
  }
  if (typeof document !== 'undefined') {
    document.querySelectorAll<HTMLVideoElement>('video[data-memory-video="true"]').forEach((vid) => {
      vid.muted = true;
    });
  }
}

export const MemoryVideoPlayer: React.FC<MemoryVideoPlayerProps> = ({
  src,
  className = 'w-full h-full object-cover',
  controls = false,
  forceMuted = false,
  showMuteBadge = true,
  preload = 'auto',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const isHoveredRef = useRef(false);
  const [isMuted, setIsMuted] = useState(true);

  const applyMute = useCallback(() => {
    const vid = videoRef.current;
    if (vid) {
      vid.muted = true;
    }
    setIsMuted(true);
  }, []);

  const tryUnmuteAndPlay = useCallback(() => {
    const vid = videoRef.current;
    if (!vid || forceMuted) return;
    vid.muted = false;
    setIsMuted(false);
    const playPromise = vid.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        const current = videoRef.current;
        if (current) {
          current.muted = true;
          setIsMuted(true);
          current.play().catch(() => {});
        }
      });
    }
  }, [forceMuted]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = true;
    vid.loop = true;
    vid.playsInline = true;
    setIsMuted(true);
    vid.play().catch(() => {});

    return () => {
      vid.muted = true;
      vid.pause();
    };
  }, [src]);

  useEffect(() => {
    const container = containerRef.current;
    const vid = videoRef.current;
    if (!container || !vid || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        const current = videoRef.current;
        if (!current) return;
        if (entry && entry.isIntersecting) {
          if (current.paused) {
            current.play().catch(() => {});
          }
        } else {
          current.muted = true;
          setIsMuted(true);
          isHoveredRef.current = false;
          current.pause();
        }
      },
      { threshold: 0.1 }
    );

    observer.observe(container);
    return () => observer.disconnect();
  }, [src]);

  useEffect(() => {
    if (forceMuted) {
      isHoveredRef.current = false;
      applyMute();
    }
  }, [forceMuted, applyMute]);

  useEffect(() => {
    const handleMuteEvent = () => {
      isHoveredRef.current = false;
      applyMute();
    };
    const handleVisibilityChange = () => {
      if (document.hidden) {
        isHoveredRef.current = false;
        applyMute();
        videoRef.current?.pause();
      } else if (videoRef.current && videoRef.current.paused) {
        videoRef.current.muted = true;
        setIsMuted(true);
        videoRef.current.play().catch(() => {});
      }
    };
    const handleBlur = () => {
      isHoveredRef.current = false;
      applyMute();
    };

    window.addEventListener(MUTE_ALL_MEMORY_VIDEOS_EVENT, handleMuteEvent);
    window.addEventListener('pagehide', handleMuteEvent);
    window.addEventListener('hashchange', handleMuteEvent);
    window.addEventListener('popstate', handleMuteEvent);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener(MUTE_ALL_MEMORY_VIDEOS_EVENT, handleMuteEvent);
      window.removeEventListener('pagehide', handleMuteEvent);
      window.removeEventListener('hashchange', handleMuteEvent);
      window.removeEventListener('popstate', handleMuteEvent);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [applyMute]);

  const handleMouseEnter = () => {
    isHoveredRef.current = true;
    tryUnmuteAndPlay();
  };

  const handleMouseLeave = () => {
    isHoveredRef.current = false;
    const vid = videoRef.current;
    if (vid && document.fullscreenElement === vid) return;
    applyMute();
  };

  const handleToggleMuteClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.muted) {
      tryUnmuteAndPlay();
    } else {
      applyMute();
    }
  };

  return (
    <div
      ref={containerRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className="relative w-full h-full bg-black group/memvid"
    >
      <video
        ref={videoRef}
        src={src}
        data-memory-video="true"
        autoPlay
        loop
        muted
        playsInline
        controls={controls}
        preload={preload}
        onVolumeChange={() => {
          const vid = videoRef.current;
          if (vid) setIsMuted(vid.muted);
        }}
        className={className}
      />

      {showMuteBadge && (
        <button
          type="button"
          onClick={handleToggleMuteClick}
          aria-label={isMuted ? 'Unmute video' : 'Mute video'}
          title={isMuted ? 'Hover or tap to unmute' : 'Sound on'}
          className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-black/65 hover:bg-black/85 backdrop-blur-md text-white border border-white/15 flex items-center justify-center transition-all duration-200"
        >
          {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>
      )}
    </div>
  );
};
