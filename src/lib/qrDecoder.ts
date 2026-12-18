import jsQR from 'jsqr';

interface BarcodeDetectorResult {
  rawValue?: string;
}

interface NativeBarcodeDetector {
  detect(source: ImageBitmapSource): Promise<BarcodeDetectorResult[]>;
}

type NativeBarcodeDetectorCtor = new (options?: { formats?: string[] }) => NativeBarcodeDetector;

let cachedDetector: NativeBarcodeDetector | null | undefined;

function getNativeDetector(): NativeBarcodeDetector | null {
  if (cachedDetector !== undefined) return cachedDetector;
  const DetectorCtor = (window as unknown as { BarcodeDetector?: NativeBarcodeDetectorCtor })
    .BarcodeDetector;
  if (!DetectorCtor) {
    cachedDetector = null;
    return null;
  }
  try {
    cachedDetector = new DetectorCtor({ formats: ['qr_code'] });
  } catch {
    cachedDetector = null;
  }
  return cachedDetector;
}

function decodeCanvasWithJsQr(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D): string | null {
  const { width, height } = canvas;
  if (width <= 0 || height <= 0) return null;
  const imageData = ctx.getImageData(0, 0, width, height);
  const decoded = jsQR(imageData.data, width, height, {
    inversionAttempts: 'attemptBoth',
  });
  return decoded?.data ? decoded.data.trim() : null;
}

export async function decodeQrFromVideoFrame(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement
): Promise<string | null> {
  if (!video || video.readyState < 2 || !video.videoWidth || !video.videoHeight) {
    return null;
  }

  const native = getNativeDetector();
  if (native) {
    try {
      const results = await native.detect(video);
      const raw = results?.[0]?.rawValue?.trim();
      if (raw) return raw;
    } catch {
      // Fallback to jsQR canvas frame extraction
    }
  }

  const maxDim = 720;
  const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
  const w = Math.max(1, Math.round(video.videoWidth * scale));
  const h = Math.max(1, Math.round(video.videoHeight * scale));
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, w, h);
  return decodeCanvasWithJsQr(canvas, ctx);
}

export async function decodeQrFromImageFile(file: File): Promise<string | null> {
  const bitmap = await createImageBitmap(file);
  try {
    const native = getNativeDetector();
    if (native) {
      try {
        const results = await native.detect(bitmap);
        const raw = results?.[0]?.rawValue?.trim();
        if (raw) return raw;
      } catch {
        // Fallback to jsQR below
      }
    }

    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0, w, h);
    return decodeCanvasWithJsQr(canvas, ctx);
  } finally {
    bitmap.close();
  }
}
