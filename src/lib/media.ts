import heroImg from '../assets/images/hero_dynamic_events_1797253355132.jpg';
import summitImg from '../assets/images/poster_summit_tech_1797253357516.jpg';
import jazzImg from '../assets/images/poster_jazz_night_1797253355301.jpg';
import artImg from '../assets/images/poster_art_expo_1797253355737.jpg';
import marathonImg from '../assets/images/poster_marathon_run_1797253357121.jpg';
import galaImg from '../assets/images/poster_startup_gala_1797253357766.jpg';

const MEDIA_MAP: Record<string, string> = {
  '/media/hero.jpg': heroImg,
  '/media/summit.jpg': summitImg,
  '/media/jazz.jpg': jazzImg,
  '/media/art.jpg': artImg,
  '/media/marathon.jpg': marathonImg,
  '/media/gala.jpg': galaImg,
};

export const HERO_BANNER_SRC = heroImg;

export function resolveMediaUrl(url?: string | null): string {
  if (!url) return heroImg;
  if (MEDIA_MAP[url]) return MEDIA_MAP[url];
  return url;
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read selected file.'));
    reader.readAsDataURL(file);
  });
}

export type UploadFolder =
  | 'posters'
  | 'proofs'
  | 'payment-qr'
  | 'memories'
  | 'avatars'
  | 'videos'
  | 'ads'
  | 'sponsors'
  | 'documents'
  | 'audio';

/**
 * ORIGINAL-QUALITY GUARANTEE:
 * Always preserves the exact untouched source file bytes, native resolution,
 * color profile, bitrate, aspect ratio, and format with ZERO destructive compression.
 */
export async function prepareMediaForUpload(
  file: File,
  _folder: UploadFolder
): Promise<string> {
  return fileToDataUrl(file);
}

export function formatTransferSpeed(bytesPerSec?: number): string {
  if (!bytesPerSec || !Number.isFinite(bytesPerSec) || bytesPerSec <= 0) return '';
  const kbps = bytesPerSec / 1024;
  if (kbps < 1024) return `${Math.max(1, Math.round(kbps))} KB/s`;
  return `${(kbps / 1024).toFixed(1)} MB/s`;
}

export function formatEtaSeconds(seconds?: number): string {
  if (seconds === undefined || !Number.isFinite(seconds) || seconds < 0) return '';
  if (seconds < 1) return '<1s left';
  if (seconds < 60) return `~${Math.ceil(seconds)}s left`;
  const mins = Math.floor(seconds / 60);
  const rem = Math.ceil(seconds % 60);
  return rem > 0 ? `~${mins}m ${rem}s left` : `~${mins}m left`;
}

export function formatMoney(amount: number, currency = 'ETB'): string {
  const num = Number(amount || 0);
  return `${currency} ${num.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}

export function formatEventDate(dateStr?: string): string {
  if (!dateStr) return 'TBA';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatEventSchedule(
  startDate?: string,
  startTime?: string,
  endDate?: string,
  endTime?: string
): {
  startLabel: string;
  endLabel: string;
  rangeLabel: string;
  isMultiDay: boolean;
} {
  const effectiveEndDate = endDate || startDate;
  const isMultiDay = Boolean(startDate && effectiveEndDate && effectiveEndDate !== startDate);
  const startFormatted = formatEventDate(startDate);
  const endFormatted = formatEventDate(effectiveEndDate);
  const startLabel = startTime ? `${startFormatted} · ${startTime}` : startFormatted;
  const endLabel = endTime ? `${endFormatted} · ${endTime}` : endFormatted;

  let rangeLabel = startLabel;
  if (isMultiDay) {
    rangeLabel = `${startLabel} → ${endLabel}`;
  } else if (endTime && startTime) {
    rangeLabel = `${startFormatted} · ${startTime} – ${endTime}`;
  } else if (endTime) {
    rangeLabel = `${startFormatted} · Ends ${endTime}`;
  }

  return { startLabel, endLabel, rangeLabel, isMultiDay };
}

export function parseLocalDateTime(
  dateStr?: string,
  timeStr?: string,
  fallbackTime = '00:00'
): number | null {
  if (!dateStr) return null;
  const trimmedDate = String(dateStr).trim();
  const dateMatch = trimmedDate.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (!dateMatch) {
    const fallbackMs = Date.parse(trimmedDate);
    return isNaN(fallbackMs) ? null : fallbackMs;
  }
  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);

  const rawTime = String(timeStr || '').trim();
  const timeMatch = rawTime.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  const fallbackMatch = fallbackTime.match(/^(\d{1,2}):(\d{2})/);
  const hour = timeMatch ? Number(timeMatch[1]) : fallbackMatch ? Number(fallbackMatch[1]) : 0;
  const minute = timeMatch ? Number(timeMatch[2]) : fallbackMatch ? Number(fallbackMatch[2]) : 0;
  const second = timeMatch && timeMatch[3] ? Number(timeMatch[3]) : 0;

  const d = new Date(year, month - 1, day, hour, minute, second, 0);
  const ms = d.getTime();
  return isNaN(ms) ? null : ms;
}

export function isEventEnded(date?: string, endDate?: string, endTime?: string): boolean {
  const targetDate = endDate || date;
  const endMs = parseLocalDateTime(targetDate, endTime, '23:59');
  if (!endMs) return false;
  return Date.now() > endMs;
}

export function formatRelativeTime(iso?: string): string {
  if (!iso) return '';
  const diff = Date.now() - Date.parse(iso);
  if (isNaN(diff)) return '';
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function getInitials(name?: string): string {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'TD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export async function validateVideoDurationUnder5Min(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';

    const cleanup = () => {
      URL.revokeObjectURL(objectUrl);
    };

    const timeout = window.setTimeout(() => {
      cleanup();
      // If a browser cannot read metadata for exotic formats (e.g. MKV/AVI), allow upload with unknown duration
      resolve(0);
    }, 7000);

    video.onloadedmetadata = () => {
      window.clearTimeout(timeout);
      const dur = Number(video.duration);
      cleanup();
      if (!isFinite(dur) || isNaN(dur) || dur <= 0) {
        resolve(0);
        return;
      }
      if (dur >= 300) {
        const mins = Math.floor(dur / 60);
        const secs = Math.round(dur % 60);
        reject(
          new Error(
            `Video is ${mins}m ${secs}s long. Event promo videos must be strictly under 5 minutes.`
          )
        );
        return;
      }
      resolve(Math.round(dur));
    };

    video.onerror = () => {
      window.clearTimeout(timeout);
      cleanup();
      resolve(0);
    };

    video.src = objectUrl;
  });
}
