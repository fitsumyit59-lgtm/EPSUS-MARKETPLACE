export interface TrimVideoOptions {
  startSec: number;
  endSec: number;
  fitMode?: 'cover' | 'contain';
  scale?: number;
  focusX?: number;
  focusY?: number;
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

export function canTrimVideoInBrowser(): boolean {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') return false;
  const testCanvas = document.createElement('canvas');
  return typeof testCanvas.captureStream === 'function';
}

function pickSupportedRecorderMime(): { mimeType: string; ext: string } {
  const candidates = [
    { mimeType: 'video/webm;codecs=vp9', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp8', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
    { mimeType: 'video/mp4', ext: 'mp4' },
  ];
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return { mimeType: 'video/webm', ext: 'webm' };
  }
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
  }
  return { mimeType: '', ext: 'webm' };
}

/**
 * Physically trims & crops a chosen segment of a local video file before uploading,
 * using offscreen canvas capture + MediaRecorder so only the chosen part is uploaded.
 */
export async function trimVideoClipBeforeUpload(
  file: File,
  opts: TrimVideoOptions
): Promise<File> {
  if (!canTrimVideoInBrowser()) {
    throw new Error('Browser clip trimming is unavailable. Upload using segment metadata instead.');
  }

  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  video.src = objectUrl;

  let stream: MediaStream | null = null;
  let rafId = 0;

  const cleanup = () => {
    if (rafId) cancelAnimationFrame(rafId);
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
    try {
      video.pause();
      video.removeAttribute('src');
      video.load();
    } catch {
      // ignore cleanup errors
    }
    URL.revokeObjectURL(objectUrl);
  };

  try {
    await new Promise<void>((resolve, reject) => {
      const onLoaded = () => resolve();
      const onErr = () => reject(new Error('Could not decode selected video for trimming.'));
      video.addEventListener('loadedmetadata', onLoaded, { once: true });
      video.addEventListener('error', onErr, { once: true });
    });

    const totalDuration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
    const startSec = Math.max(0, Math.min(opts.startSec, Math.max(0, totalDuration - 0.5)));
    const endSec =
      opts.endSec > startSec
        ? Math.min(opts.endSec, totalDuration || opts.endSec)
        : totalDuration || startSec + 10;
    const clipDuration = Math.max(0.5, endSec - startSec);

    const srcW = video.videoWidth || 1280;
    const srcH = video.videoHeight || 720;
    const maxW = 1920;
    const maxH = 1080;
    const downscale = Math.min(1, maxW / srcW, maxH / srcH);
    const outW = Math.max(2, Math.round((srcW * downscale) / 2) * 2);
    const outH = Math.max(2, Math.round((srcH * downscale) / 2) * 2);

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');

    const scale = Math.max(1, Math.min(2.5, opts.scale ?? 1));
    const focusX = Math.max(0, Math.min(100, opts.focusX ?? 50)) / 100;
    const focusY = Math.max(0, Math.min(100, opts.focusY ?? 50)) / 100;

    // Seek to start time cleanly
    video.currentTime = startSec;
    await new Promise<void>((resolve) => {
      video.addEventListener('seeked', () => resolve(), { once: true });
    });

    stream = canvas.captureStream(30);
    const { mimeType, ext } = pickSupportedRecorderMime();
    const recorder = mimeType
      ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 4_500_000 })
      : new MediaRecorder(stream);

    const chunks: BlobPart[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const recordedBlob = await new Promise<Blob>((resolve, reject) => {
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        if (recorder.state !== 'inactive') {
          try {
            recorder.stop();
          } catch {
            // ignore
          }
        }
      };

      const onAbort = () => {
        finished = true;
        try {
          if (recorder.state !== 'inactive') recorder.stop();
        } catch {
          // ignore
        }
        reject(new DOMException('Upload cancelled.', 'AbortError'));
      };

      if (opts.signal?.aborted) {
        onAbort();
        return;
      }
      opts.signal?.addEventListener('abort', onAbort, { once: true });

      recorder.onstop = () => {
        opts.signal?.removeEventListener('abort', onAbort);
        const type = mimeType || 'video/webm';
        resolve(new Blob(chunks, { type }));
      };
      recorder.onerror = () => {
        opts.signal?.removeEventListener('abort', onAbort);
        reject(new Error('Video trimming failed during recording.'));
      };

      recorder.start(250);
      video.play().catch(reject);

      const drawFrame = () => {
        if (finished || opts.signal?.aborted) return;

        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, outW, outH);

        // Apply focal zoom & pan cleanly inside output canvas
        const zoomedW = outW * scale;
        const zoomedH = outH * scale;
        const offsetX = -(zoomedW - outW) * focusX;
        const offsetY = -(zoomedH - outH) * focusY;
        ctx.drawImage(video, offsetX, offsetY, zoomedW, zoomedH);

        const elapsed = Math.max(0, video.currentTime - startSec);
        const pct = Math.min(99, Math.round((elapsed / clipDuration) * 100));
        opts.onProgress?.(pct);

        if (video.currentTime >= endSec || video.ended) {
          opts.onProgress?.(100);
          finish();
          return;
        }
        rafId = requestAnimationFrame(drawFrame);
      };

      rafId = requestAnimationFrame(drawFrame);
    });

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'dashboard-clip';
    return new File([recordedBlob], `${baseName}-clip.${ext}`, {
      type: recordedBlob.type || 'video/webm',
    });
  } finally {
    cleanup();
  }
}
