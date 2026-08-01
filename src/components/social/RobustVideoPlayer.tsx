import React, { useState, useRef, useEffect, useCallback } from 'react';

export interface RobustVideoPlayerProps {
  src: string;
  poster?: string;
  autoPlay?: boolean;
  loop?: boolean;
  muted?: boolean;
  playsInline?: boolean;
  aspectRatio?: '9:16' | '4:5' | '16:9' | '1:1' | '4:3' | '21:9' | string;
  rotation?: number;
  className?: string;
  onTimeUpdate?: (currentTime: number, duration: number) => void;
  onClick?: (e: React.MouseEvent) => void;
  onDoubleClick?: (e: React.MouseEvent) => void;
  controls?: boolean;
  onLoadedMetadata?: React.ReactEventHandler<HTMLVideoElement>;
  videoRef?: React.Ref<HTMLVideoElement>;
  isActive?: boolean;
  onLikeTrigger?: () => void;
  captionText?: string;
  soundTitle?: string;
}

export type FitMode = 'cover' | 'contain' | 'smart_crop';
export type VideoQuality = 'Auto' | '1080p HD' | '720p HD' | '480p SD' | '360p SD';

export const RobustVideoPlayer: React.FC<RobustVideoPlayerProps> = ({
  src,
  poster,
  autoPlay = false,
  loop = true,
  muted = false,
  playsInline = true,
  aspectRatio = '9:16',
  rotation: initialRotation = 0,
  className = '',
  onTimeUpdate,
  onClick,
  onDoubleClick,
  controls = false,
  onLoadedMetadata,
  videoRef: externalVideoRef,
  isActive = true,
  onLikeTrigger,
  captionText,
  soundTitle,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const internalVideoRef = useRef<HTMLVideoElement | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [retryKey, setRetryKey] = useState(0);
  const [isPlaying, setIsPlaying] = useState(!muted && autoPlay);
  const [isMutedState, setIsMutedState] = useState(muted);
  const [volume, setVolume] = useState(1);
  const [showSubtitles] = useState(true);
  
  // Controls overlay auto-hide
  const [showControlsOverlay, setShowControlsOverlay] = useState(true);
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const longPressTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const [progressPercent, setProgressPercent] = useState(0);
  const [bufferedPercent, setBufferedPercent] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverX, setHoverX] = useState<number>(0);

  // Heart particle animation for double tap
  const [hearts, setHearts] = useState<{ id: number; x: number; y: number }[]>([]);
  const [playStateRipple, setPlayStateRipple] = useState<'play' | 'pause' | null>(null);

  // Detected video dimension ratio
  const [detectedAspectRatio, setDetectedAspectRatio] = useState<string>(aspectRatio);
  const [, setIsLandscape] = useState(false);

  const setRefs = (node: HTMLVideoElement | null) => {
    internalVideoRef.current = node;
    if (typeof externalVideoRef === 'function') {
      externalVideoRef(node);
    } else if (externalVideoRef) {
      (externalVideoRef as React.MutableRefObject<HTMLVideoElement | null>).current = node;
    }
  };

  // Auto-hide controls timer
  const resetControlsTimeout = useCallback(() => {
    setShowControlsOverlay(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    controlsTimeoutRef.current = setTimeout(() => {
      setShowControlsOverlay(false);
    }, 3000);
  }, []);

  useEffect(() => {
    resetControlsTimeout();
    return () => {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    };
  }, [resetControlsTimeout]);

  // Autoplay / Active state handler
  useEffect(() => {
    const video = internalVideoRef.current;
    if (!video) return;

    if (isActive) {
      if (autoPlay) {
        const playPromise = video.play();
        if (playPromise !== undefined) {
          playPromise
            .then(() => setIsPlaying(true))
            .catch(() => {
              // Browser autoplay sound restriction fallback
              video.muted = true;
              setIsMutedState(true);
              video.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
            });
        }
      }
    } else {
      video.pause();
      setIsPlaying(false);
    }
  }, [isActive, autoPlay, src, retryKey]);

  // Handle Metadata Load & Detect Aspect Ratio
  const handleMetadataLoaded = (e: React.SyntheticEvent<HTMLVideoElement, Event>) => {
    const video = e.currentTarget;
    const w = video.videoWidth;
    const h = video.videoHeight;
    setDuration(video.duration || 0);

    if (w && h) {
      const ratio = w / h;
      setIsLandscape(w > h);
      if (ratio >= 1.7) setDetectedAspectRatio('16:9');
      else if (ratio <= 0.6) setDetectedAspectRatio('9:16');
      else if (ratio >= 0.9 && ratio <= 1.1) setDetectedAspectRatio('1:1');
      else if (ratio > 0.6 && ratio < 0.9) setDetectedAspectRatio('4:5');
      else if (ratio > 1.1 && ratio < 1.6) setDetectedAspectRatio('4:3');
    }

    if (onLoadedMetadata) {
      onLoadedMetadata(e);
    }
  };

  // Retry loading
  const handleRetry = (e: React.MouseEvent) => {
    e.stopPropagation();
    setHasError(false);
    setIsLoading(true);
    setRetryKey(prev => prev + 1);
    if (internalVideoRef.current) {
      internalVideoRef.current.load();
    }
  };

  // Play / Pause Toggle
  const togglePlayPause = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const video = internalVideoRef.current;
    if (!video) return;

    if (isPlaying) {
      video.pause();
      setIsPlaying(false);
      setPlayStateRipple('pause');
    } else {
      video.play().then(() => {
        setIsPlaying(true);
        setPlayStateRipple('play');
      }).catch(() => {});
    }

    setTimeout(() => setPlayStateRipple(null), 800);
    resetControlsTimeout();

    if (e && onClick) onClick(e);
  };

  // Double Tap Heart Animation
  const handleDoubleClickContainer = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const newHeart = { id: Date.now(), x, y };
    setHearts(prev => [...prev, newHeart]);

    setTimeout(() => {
      setHearts(prev => prev.filter(h => h.id !== newHeart.id));
    }, 1000);

    if (onLikeTrigger) onLikeTrigger();
    if (onDoubleClick) onDoubleClick(e);
  };

  // Mute & Volume
  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!internalVideoRef.current) return;
    const nextMuted = !internalVideoRef.current.muted;
    internalVideoRef.current.muted = nextMuted;
    setIsMutedState(nextMuted);
    if (!nextMuted && volume === 0) {
      setVolume(0.8);
      internalVideoRef.current.volume = 0.8;
    }
  };

  // Seeking
  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const video = internalVideoRef.current;
    if (!video || !video.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, clickX / rect.width));
    video.currentTime = ratio * video.duration;
    setProgressPercent(ratio * 100);
  };

  const handleSeekHover = (e: React.MouseEvent<HTMLDivElement>) => {
    const video = internalVideoRef.current;
    if (!video || !video.duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, x / rect.width));
    setHoverTime(ratio * video.duration);
    setHoverX(x);
  };

  // Touch Long Press Handler
  const handleTouchStart = () => {
    longPressTimeoutRef.current = setTimeout(() => {
      // Options menu removed per user request
    }, 500);
  };

  const handleTouchEnd = () => {
    if (longPressTimeoutRef.current) {
      clearTimeout(longPressTimeoutRef.current);
    }
  };

  // Format seconds -> mm:ss
  const formatTime = (seconds: number) => {
    if (isNaN(seconds)) return '0:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  // Generate Current Subtitle Caption Segment
  const getActiveSubtitle = () => {
    if (!captionText || !duration || duration === 0) return null;
    const words = captionText.split(' ');
    if (words.length === 0) return null;
    const wordsPerSegment = 5;
    const totalSegments = Math.ceil(words.length / wordsPerSegment);
    const segmentDuration = duration / totalSegments;
    const currentSegmentIndex = Math.floor(currentTime / segmentDuration);
    const startWord = currentSegmentIndex * wordsPerSegment;
    const segmentWords = words.slice(startWord, startWord + wordsPerSegment).join(' ');
    return segmentWords || captionText;
  };

  return (
    <div 
      ref={containerRef}
      className={`relative overflow-hidden bg-black flex items-center justify-center select-none w-full h-full ${className}`}
      onClick={() => resetControlsTimeout()}
      onMouseMove={() => resetControlsTimeout()}
      onDoubleClick={handleDoubleClickContainer}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Blurred Ambient Backdrop Fill for non-full cover videos */}
      {poster && !hasError && (
        <img
          src={poster}
          alt=""
          className="absolute inset-0 w-full h-full object-cover filter blur-3xl opacity-40 scale-125 pointer-events-none transition-all duration-700"
        />
      )}

      {/* Subtle Gradient Overlays for Controls Readability */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60 pointer-events-none z-10" />

      {/* Double Tap Heart Particles */}
      {hearts.map(heart => (
        <div
          key={heart.id}
          style={{ left: heart.x - 40, top: heart.y - 40 }}
          className="absolute z-40 pointer-events-none animate-bounce flex flex-col items-center justify-center"
        >
          <span className="material-symbols-outlined text-rose-500 text-6xl drop-shadow-[0_0_20px_rgba(244,63,94,0.9)] fill-1 scale-125 transition-transform">
            favorite
          </span>
        </div>
      ))}

      {/* Play/Pause Center Ripple Overlay */}
      {playStateRipple && (
        <div className="absolute z-30 pointer-events-none flex items-center justify-center w-20 h-20 rounded-full bg-black/70 text-white backdrop-blur-md animate-ping">
          <span className="material-symbols-outlined text-5xl fill-1">
            {playStateRipple === 'play' ? 'play_arrow' : 'pause'}
          </span>
        </div>
      )}

      {/* Loading Spinner */}
      {isLoading && !hasError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/40 backdrop-blur-[2px] pointer-events-none text-white gap-3">
          <div className="w-12 h-12 border-4 border-emerald-400 border-t-transparent rounded-full animate-spin shadow-[0_0_15px_rgba(52,211,153,0.5)]" />
          <span className="text-xs font-bold tracking-widest uppercase text-zinc-200 drop-shadow">Loading Video</span>
        </div>
      )}

      {/* Error Recovery Overlay */}
      {hasError && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-zinc-950/95 p-6 text-center text-white space-y-3">
          <span className="material-symbols-outlined text-5xl text-rose-500">error_outline</span>
          <h4 className="font-bold text-sm">Playback Unavailable</h4>
          <p className="text-xs text-zinc-400 max-w-xs">The video stream failed to load or the format is unsupported.</p>
          <button
            type="button"
            onClick={handleRetry}
            className="px-5 py-2.5 bg-emerald-500 text-black text-xs font-bold rounded-xl hover:bg-emerald-400 transition-colors flex items-center gap-2 shadow-lg"
          >
            <span className="material-symbols-outlined text-sm">refresh</span>
            Retry Loading
          </button>
        </div>
      )}

      {/* Main Video HTML Element */}
      <video
        key={`main-${retryKey}`}
        ref={setRefs}
        src={src}
        poster={poster}
        autoPlay={autoPlay}
        loop={loop}
        muted={isMutedState}
        playsInline={playsInline}
        controls={controls}
        onLoadedMetadata={handleMetadataLoaded}
        onLoadedData={() => setIsLoading(false)}
        onCanPlay={() => setIsLoading(false)}
        onWaiting={() => setIsLoading(true)}
        onPlaying={() => {
          setIsLoading(false);
          setIsPlaying(true);
        }}
        onPause={() => setIsPlaying(false)}
        onError={() => {
          setIsLoading(false);
          setHasError(true);
        }}
        onProgress={() => {
          const vid = internalVideoRef.current;
          if (vid && vid.buffered.length > 0 && vid.duration) {
            setBufferedPercent((vid.buffered.end(vid.buffered.length - 1) / vid.duration) * 100);
          }
        }}
        onTimeUpdate={(e) => {
          const vid = e.currentTarget;
          setCurrentTime(vid.currentTime);
          if (vid.duration) {
            setProgressPercent((vid.currentTime / vid.duration) * 100);
          }
          if (onTimeUpdate) {
            onTimeUpdate(vid.currentTime, vid.duration || 0);
          }
        }}
        className="relative z-0 w-full h-full transition-all duration-300 object-contain"
      />

      {/* Subtitles Overlay */}
      {showSubtitles && captionText && isPlaying && (
        <div className="absolute bottom-20 left-6 right-6 z-20 pointer-events-none flex justify-center">
          <div className="bg-black/75 backdrop-blur-md px-4 py-1.5 rounded-xl border border-white/10 text-center shadow-2xl max-w-md">
            <span className="text-xs sm:text-sm font-bold text-yellow-300 drop-shadow tracking-wide leading-snug">
              {getActiveSubtitle()}
            </span>
          </div>
        </div>
      )}

      {/* Interactive Bottom Scrub & Timeline Bar */}
      <div 
        className={`absolute bottom-0 left-0 right-0 z-30 transition-opacity duration-300 ${showControlsOverlay ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Time Tooltip on Hover */}
        {hoverTime !== null && (
          <div 
            style={{ left: hoverX }}
            className="absolute -top-7 -translate-x-1/2 bg-zinc-900 border border-zinc-700 text-white text-[10px] font-mono px-2 py-0.5 rounded shadow-lg pointer-events-none"
          >
            {formatTime(hoverTime)}
          </div>
        )}

        {/* Timeline Bar Container */}
        <div 
          onClick={handleSeek}
          onMouseMove={handleSeekHover}
          onMouseLeave={() => setHoverTime(null)}
          className="h-1 bg-zinc-800/60 hover:h-2 cursor-pointer relative group transition-all flex items-center"
        >
          {/* Buffered Track */}
          <div 
            className="h-full bg-white/20 absolute left-0 top-0 pointer-events-none"
            style={{ width: `${bufferedPercent}%` }}
          />

          {/* Played Track */}
          <div 
            className="h-full bg-emerald-400 group-hover:bg-emerald-300 relative transition-all"
            style={{ width: `${progressPercent}%` }}
          >
            {/* Scrub Head Pin */}
            <div className="absolute right-0 top-1/2 -translate-y-1/2 w-2 h-2 bg-white rounded-full shadow-lg border-2 border-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity" />
          </div>
        </div>

        {/* Current Time / Total Duration Display */}
        <div className="px-4 py-1.5 flex items-center justify-between text-[10px] font-mono text-zinc-400 bg-gradient-to-t from-black/90 to-transparent">
          <div className="flex items-center gap-2">
            <button onClick={togglePlayPause} className="text-white hover:text-emerald-400">
              <span className="material-symbols-outlined text-xs">
                {isPlaying ? 'pause' : 'play_arrow'}
              </span>
            </button>
            <span>{formatTime(currentTime)} / {formatTime(duration)}</span>
          </div>
          
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMute}
              title={isMutedState ? "Unmute" : "Mute"}
              className="text-white hover:text-emerald-400"
            >
              <span className="material-symbols-outlined text-xs">
                {isMutedState ? 'volume_off' : 'volume_up'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
