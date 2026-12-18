import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Camera,
  CheckCheck,
  CheckCircle2,
  Clock,
  ImagePlus,
  MapPin,
  Phone,
  QrCode,
  RotateCcw,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Ticket,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import {
  DigitalTicket,
  TicketOrder,
  TicketValidityStatus,
  TicketVerificationResponse,
} from '../types';
import {
  formatEventSchedule,
  formatMoney,
  formatRelativeTime,
  getInitials,
  resolveMediaUrl,
} from '../lib/media';
import { decodeQrFromImageFile, decodeQrFromVideoFrame } from '../lib/qrDecoder';

export interface VerificationErrorState {
  codeInput: string;
  message: string;
  timestamp: string;
}

interface TicketVerificationTerminalProps {
  verifyCode: string;
  onVerifyCodeChange: (value: string) => void;
  verifying: boolean;
  processingTicketId: string | null;
  verifiedResult: TicketVerificationResponse | null;
  verificationError: VerificationErrorState | null;
  onVerifySubmit: (rawCode: string, markUsed: boolean, count?: number | 'all') => Promise<void>;
  onCheckIn: (ticketId: string, count: number | 'all') => Promise<void>;
  onRequestCancel: (ticket: DigitalTicket) => void;
  onClearVerification: () => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

interface StatusPresentation {
  label: string;
  headline: string;
  description: string;
  bannerBg: string;
  bannerBorder: string;
  badgeText: string;
  iconBg: string;
  icon: React.ReactNode;
}

function getStatusPresentation(
  validity: TicketValidityStatus,
  ticket?: DigitalTicket,
  checkedInCount = 0,
  totalCount = 1,
  reasonOverride?: string
): StatusPresentation {
  switch (validity) {
    case 'VALID':
      return {
        label: 'VALID',
        headline: 'Approved for Gate Entry',
        description:
          totalCount > 1
            ? `Group pass verified. ${totalCount} guest admissions available.`
            : 'Authentic pass verified. Ready for check-in.',
        bannerBg: 'bg-emerald-500/10',
        bannerBorder: 'border-emerald-500/30',
        badgeText: 'text-emerald-500',
        iconBg: 'bg-emerald-500 text-white',
        icon: <ShieldCheck className="w-6 h-6" />,
      };
    case 'PARTIALLY USED':
      return {
        label: 'PARTIALLY USED',
        headline: `${totalCount - checkedInCount} Remaining Admission${
          totalCount - checkedInCount === 1 ? '' : 's'
        }`,
        description: `${checkedInCount} of ${totalCount} group members already admitted.${
          ticket?.checkedInBy ? ` Last scanned by ${ticket.checkedInBy}.` : ''
        }`,
        bannerBg: 'bg-emerald-500/10',
        bannerBorder: 'border-emerald-500/30',
        badgeText: 'text-emerald-500',
        iconBg: 'bg-emerald-600 text-white',
        icon: <Users className="w-6 h-6" />,
      };
    case 'USED':
      return {
        label: 'USED',
        headline: 'Pass Already Redeemed',
        description: ticket?.checkedInAt
          ? `Checked in ${formatRelativeTime(ticket.checkedInAt)}${
              ticket.checkedInBy ? ` by ${ticket.checkedInBy}` : ''
            }.`
          : 'All admission entitlements on this pass have been used.',
        bannerBg: 'bg-amber-500/10',
        bannerBorder: 'border-amber-500/30',
        badgeText: 'text-amber-500',
        iconBg: 'bg-amber-500 text-white',
        icon: <CheckCheck className="w-6 h-6" />,
      };
    case 'PENDING':
      return {
        label: 'PENDING',
        headline: 'Payment Verification Incomplete',
        description:
          reasonOverride ||
          'This booking is awaiting administrator payment approval. Entry is blocked until approved.',
        bannerBg: 'bg-amber-500/10',
        bannerBorder: 'border-amber-500/30',
        badgeText: 'text-amber-500',
        iconBg: 'bg-amber-500 text-white',
        icon: <Clock className="w-6 h-6" />,
      };
    case 'CANCELLED':
      return {
        label: 'CANCELLED',
        headline: 'Pass Cancelled — Do Not Admit',
        description: ticket?.cancelReason
          ? `Reason: ${ticket.cancelReason}${ticket.cancelledBy ? ` (${ticket.cancelledBy})` : ''}`
          : 'This ticket pass was revoked and is no longer valid for entry.',
        bannerBg: 'bg-red-500/10',
        bannerBorder: 'border-red-500/30',
        badgeText: 'text-red-500',
        iconBg: 'bg-red-600 text-white',
        icon: <XCircle className="w-6 h-6" />,
      };
    case 'INVALID':
    default:
      return {
        label: 'INVALID',
        headline: 'Verification Unsuccessful',
        description:
          reasonOverride ||
          'This QR code or reference could not be verified as a valid pass.',
        bannerBg: 'bg-red-500/10',
        bannerBorder: 'border-red-500/30',
        badgeText: 'text-red-500',
        iconBg: 'bg-red-600 text-white',
        icon: <ShieldAlert className="w-6 h-6" />,
      };
  }
}

export const TicketVerificationTerminal: React.FC<TicketVerificationTerminalProps> = ({
  verifyCode,
  onVerifyCodeChange,
  verifying,
  processingTicketId,
  verifiedResult,
  verificationError,
  onVerifySubmit,
  onCheckIn,
  onRequestCancel,
  onClearVerification,
  onToast,
}) => {
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [autoCheckInOnScan, setAutoCheckInOnScan] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');

  const inputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const offscreenCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const decodingFrameRef = useRef(false);

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    decodingFrameRef.current = false;
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const startCamera = useCallback(
    async (requestedFacing: 'environment' | 'user' = facingMode) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Camera access requires a secure browser context (HTTPS or localhost). Use QR image upload or manual ID entry.'
        );
        onToast('info', 'Camera API unavailable in this browser. You can upload a QR image or enter the Ticket ID.');
        return;
      }
      stopCamera();
      setCameraError(null);

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: requestedFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        streamRef.current = stream;
        setCameraActive(true);

        if (!offscreenCanvasRef.current) {
          offscreenCanvasRef.current = document.createElement('canvas');
        }

        requestAnimationFrame(async () => {
          const videoEl = videoRef.current;
          if (!videoEl) return;
          videoEl.srcObject = stream;
          await videoEl.play().catch(() => {});

          scanTimerRef.current = window.setInterval(async () => {
            if (decodingFrameRef.current || !videoRef.current || !offscreenCanvasRef.current) return;
            decodingFrameRef.current = true;
            try {
              const decoded = await decodeQrFromVideoFrame(
                videoRef.current,
                offscreenCanvasRef.current
              );
              if (decoded) {
                stopCamera();
                onVerifyCodeChange(decoded);
                await onVerifySubmit(decoded, autoCheckInOnScan, 1);
              }
            } finally {
              decodingFrameRef.current = false;
            }
          }, 260);
        });
      } catch {
        stopCamera();
        setCameraError('Camera permission denied or no camera device detected.');
        onToast('error', 'Unable to start camera. Check browser permissions or use QR image upload.');
      }
    },
    [autoCheckInOnScan, facingMode, onToast, onVerifyCodeChange, onVerifySubmit, stopCamera]
  );

  const handleToggleFacing = async () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (cameraActive) {
      await startCamera(next);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const decoded = await decodeQrFromImageFile(file);
      if (!decoded) {
        onToast('error', 'No readable QR code found in that image.');
        return;
      }
      onVerifyCodeChange(decoded);
      await onVerifySubmit(decoded, autoCheckInOnScan, 1);
    } catch {
      onToast('error', 'Could not decode QR image. Try another image or enter the Ticket ID manually.');
    }
  };

  const handleScanNext = (restartCam = false) => {
    onClearVerification();
    onVerifyCodeChange('');
    setCameraError(null);
    if (restartCam) {
      void startCamera(facingMode);
    } else {
      window.setTimeout(() => inputRef.current?.focus(), 40);
    }
  };

  const activeTicket = verifiedResult?.ticket;
  const activeOrder: TicketOrder | null | undefined = verifiedResult?.order;
  const qty = Math.max(1, Number(verifiedResult?.admissionSummary?.total ?? activeTicket?.quantity ?? 1));
  const checkedInCount = Math.max(
    0,
    Math.min(
      qty,
      Number(
        verifiedResult?.admissionSummary?.checkedIn ??
          activeTicket?.checkedInCount ??
          (activeTicket?.status === 'used' ? qty : 0)
      )
    )
  );
  const remaining = Math.max(0, verifiedResult?.admissionSummary?.remaining ?? qty - checkedInCount);

  return (
    <div className="space-y-5">
      {/* Scanner Control Deck */}
      <div className="rounded-3xl border de-surface p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl de-bg-accent-soft flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5 de-text-accent" />
            </div>
            <div>
              <h3 className="font-display text-base sm:text-lg font-bold text-[var(--text-primary)] leading-tight">
                Gate Verification Terminal
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Scan attendee QR pass, upload QR image, or enter ticket / booking reference.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => (cameraActive ? stopCamera() : void startCamera(facingMode))}
              className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap border transition-colors ${
                cameraActive
                  ? 'border-red-500/40 bg-red-500/10 text-red-500 hover:bg-red-500/15'
                  : 'de-bg-accent border-transparent'
              }`}
            >
              <Camera className="w-4 h-4" />
              {cameraActive ? 'Stop Camera' : 'Open Camera Scanner'}
            </button>

            <label className="min-h-[42px] px-4 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap hover:border-[var(--accent)] cursor-pointer">
              <ImagePlus className="w-4 h-4 de-text-accent" />
              Upload QR Image
              <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
            </label>
          </div>
        </div>

        {/* Live Camera Viewfinder */}
        {cameraActive && (
          <div className="rounded-2xl border border-[var(--surface-border)] bg-zinc-950 overflow-hidden max-w-lg mx-auto">
            <div className="relative aspect-[4/3] w-full overflow-hidden">
              <video
                ref={videoRef}
                muted
                playsInline
                className="w-full h-full object-cover"
              />
              {/* Crisp Viewfinder Frame Overlay */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-8 sm:p-12">
                <div className="relative w-full max-w-[230px] aspect-square">
                  <span className="absolute top-0 left-0 w-7 h-7 border-t-[3px] border-l-[3px] border-amber-400 rounded-tl-lg" />
                  <span className="absolute top-0 right-0 w-7 h-7 border-t-[3px] border-r-[3px] border-amber-400 rounded-tr-lg" />
                  <span className="absolute bottom-0 left-0 w-7 h-7 border-b-[3px] border-l-[3px] border-amber-400 rounded-bl-lg" />
                  <span className="absolute bottom-0 right-0 w-7 h-7 border-b-[3px] border-r-[3px] border-amber-400 rounded-br-lg" />
                  <div className="absolute inset-x-2 top-0 h-full overflow-hidden">
                    <div className="de-qr-scanbeam h-0.5 w-full bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_12px_rgba(251,191,36,0.9)]" />
                  </div>
                </div>
              </div>
              <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-black/70 backdrop-blur-sm text-[11px] font-mono text-white inline-flex items-center gap-1.5">
                  <ScanLine className="w-3.5 h-3.5 text-amber-400" />
                  Align QR pass inside frame
                </span>
                <button
                  type="button"
                  onClick={handleToggleFacing}
                  className="min-h-[32px] px-2.5 rounded-lg bg-black/70 backdrop-blur-sm text-[11px] font-semibold text-white hover:bg-black/90 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  Flip Camera
                </button>
              </div>
            </div>
          </div>
        )}

        {cameraError && (
          <div className="p-3.5 rounded-2xl border border-amber-500/35 bg-amber-500/10 text-xs text-amber-500 flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{cameraError}</span>
          </div>
        )}

        {/* Code Input & Scan Mode Controls */}
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              ref={inputRef}
              type="text"
              value={verifyCode}
              onChange={(e) => onVerifyCodeChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void onVerifySubmit(verifyCode, autoCheckInOnScan, 1);
                }
              }}
              placeholder="Scan QR payload or enter Ticket ID / Booking Ref (e.g. DYN-2026-XXXXXX)..."
              className="flex-1 h-11 px-4 rounded-xl de-input border border-[var(--surface-border)] font-mono text-xs"
            />
            <button
              type="button"
              disabled={verifying || !verifyCode.trim()}
              onClick={() => void onVerifySubmit(verifyCode, false)}
              className="min-h-[44px] sm:min-h-[42px] px-5 rounded-xl de-bg-accent text-xs font-semibold whitespace-nowrap disabled:opacity-45"
            >
              {verifying ? 'Verifying...' : 'Verify Pass'}
            </button>
            <button
              type="button"
              disabled={verifying || !verifyCode.trim()}
              onClick={() => void onVerifySubmit(verifyCode, true, 1)}
              className="min-h-[44px] sm:min-h-[42px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap disabled:opacity-45"
            >
              Verify &amp; Check In (+1)
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoCheckInOnScan}
                onChange={(e) => setAutoCheckInOnScan(e.target.checked)}
                className="w-4 h-4 rounded accent-[var(--accent)]"
              />
              <span>Auto check-in 1 guest immediately when QR code scans</span>
            </label>
            <span className="font-mono text-[11px]">
              Server-verified · Cryptographic HMAC check active
            </span>
          </div>
        </div>
      </div>

      {/* Loading Skeleton State */}
      {verifying && (
        <div className="rounded-3xl border de-surface overflow-hidden animate-fade-in">
          <div className="p-6 border-b border-[var(--surface-border)] flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl de-skeleton" />
              <div className="space-y-2">
                <div className="w-28 h-5 rounded-lg de-skeleton" />
                <div className="w-56 h-4 rounded-lg de-skeleton" />
              </div>
            </div>
            <div className="w-32 h-10 rounded-xl de-skeleton hidden sm:block" />
          </div>
          <div className="p-6 grid sm:grid-cols-2 gap-6">
            <div className="h-28 rounded-2xl de-skeleton" />
            <div className="h-28 rounded-2xl de-skeleton" />
          </div>
        </div>
      )}

      {/* INVALID / Unrecognized Pass Screen */}
      {!verifying && verificationError && !verifiedResult && (() => {
        const invalidPres = getStatusPresentation(
          'INVALID',
          undefined,
          0,
          0,
          verificationError.message
        );
        return (
          <div className="rounded-3xl border border-red-500/35 de-surface overflow-hidden animate-fade-in">
            {/* TOP SECTION — VERIFICATION STATUS */}
            <div
              className={`px-5 py-5 sm:px-7 sm:py-6 border-b ${invalidPres.bannerBorder} ${invalidPres.bannerBg} flex flex-col sm:flex-row sm:items-center justify-between gap-4`}
            >
              <div className="flex items-start sm:items-center gap-4">
                <div
                  className={`w-12 h-12 rounded-2xl ${invalidPres.iconBg} flex items-center justify-center shrink-0`}
                >
                  {invalidPres.icon}
                </div>
                <div>
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <span
                      className={`font-mono text-lg sm:text-xl font-extrabold uppercase tracking-wider ${invalidPres.badgeText}`}
                    >
                      {invalidPres.label}
                    </span>
                    <span className="text-xs font-mono text-[var(--text-muted)]">
                      · {invalidPres.headline}
                    </span>
                  </div>
                  <p className="text-sm text-[var(--text-primary)] font-medium mt-1">
                    {invalidPres.description}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleScanNext(true)}
                  className="min-h-[42px] px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Camera className="w-4 h-4" />
                  Scan Next Ticket
                </button>
                <button
                  type="button"
                  onClick={() => handleScanNext(false)}
                  className="min-h-[42px] px-4 rounded-xl border border-[var(--surface-border)] de-surface text-xs font-semibold whitespace-nowrap"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  Scanned Input Reference
                </div>
                <div className="font-mono text-sm text-[var(--text-primary)] mt-1 break-all">
                  {verificationError.codeInput.length > 88
                    ? `${verificationError.codeInput.slice(0, 88)}…`
                    : verificationError.codeInput}
                </div>
              </div>
              <div className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums shrink-0">
                Checked {new Date(verificationError.timestamp).toLocaleTimeString()}
              </div>
            </div>
          </div>
        );
      })()}

      {/* STRUCTURED VERIFICATION SCREEN (Boarding-Pass Terminal Layout) */}
      {!verifying && verifiedResult && activeTicket && (() => {
        const validity = verifiedResult.validityStatus;
        const pres = getStatusPresentation(
          validity,
          activeTicket,
          checkedInCount,
          qty,
          verifiedResult.reason
        );
        const sched = formatEventSchedule(
          activeTicket.eventDate,
          activeTicket.eventTime,
          activeTicket.eventEndDate,
          activeTicket.eventEndTime
        );
        const isOrderPreview = Boolean(verifiedResult.isOrderPreview);
        const canAdmit =
          !isOrderPreview &&
          (validity === 'VALID' || validity === 'PARTIALLY USED') &&
          remaining > 0;
        const bookingRef = activeTicket.orderNumber || activeTicket.orderId || activeTicket.ticketCode;
        const checkInStatusLabel =
          validity === 'CANCELLED'
            ? 'Void — Ticket Cancelled'
            : validity === 'PENDING'
            ? 'Blocked — Payment Pending'
            : validity === 'INVALID'
            ? 'Blocked — Invalid Pass'
            : remaining === 0
            ? `Complete — All ${qty} Admitted`
            : checkedInCount > 0
            ? `In Progress — ${checkedInCount} of ${qty} Admitted`
            : 'Ready for Gate Admission';

        return (
          <div className="rounded-3xl border border-[var(--surface-border)] de-surface-specular overflow-hidden animate-fade-in">
            {/* TOP SECTION — VERIFICATION STATUS */}
            <div
              className={`px-5 py-5 sm:px-7 sm:py-6 border-b ${pres.bannerBorder} ${pres.bannerBg} flex flex-col lg:flex-row lg:items-center justify-between gap-4`}
            >
              <div className="flex items-start sm:items-center gap-4 min-w-0">
                <div
                  className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl ${pres.iconBg} flex items-center justify-center shrink-0`}
                >
                  {pres.icon}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                    <span
                      className={`font-mono text-xl sm:text-2xl font-extrabold uppercase tracking-wider ${pres.badgeText}`}
                    >
                      {pres.label}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
                      {pres.headline}
                    </span>
                  </div>
                  <h4 className="font-display text-lg sm:text-xl font-bold text-[var(--text-primary)] truncate mt-0.5">
                    {activeTicket.eventTitle}
                  </h4>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {pres.description}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleScanNext(true)}
                  className="min-h-[42px] px-4 rounded-xl border border-[var(--surface-border)] de-surface text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)] whitespace-nowrap"
                >
                  <Camera className="w-4 h-4 de-text-accent" />
                  Scan Next Ticket
                </button>
                <button
                  type="button"
                  onClick={() => handleScanNext(false)}
                  className="min-h-[42px] px-3.5 rounded-xl border border-[var(--surface-border)] de-surface text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap"
                >
                  Clear
                </button>
              </div>
            </div>

            {/* MIDDLE SECTION — TICKET HOLDER */}
            <div className="px-5 py-5 sm:px-7 sm:py-6 border-b border-[var(--surface-border)] flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="flex items-center gap-4 sm:gap-5 min-w-0">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border border-[var(--surface-border)] de-surface-subtle flex items-center justify-center shrink-0">
                  {activeTicket.holderAvatar ? (
                    <img
                      src={resolveMediaUrl(activeTicket.holderAvatar)}
                      alt={activeTicket.holderName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="font-display text-2xl font-extrabold de-text-accent">
                      {getInitials(activeTicket.holderName)}
                    </span>
                  )}
                </div>

                <div className="min-w-0 space-y-1.5">
                  <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[var(--text-muted)]">
                    Ticket Holder
                  </div>
                  <h3 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)] truncate">
                    {activeTicket.holderName}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--text-secondary)]">
                    <span className="font-mono font-bold de-text-accent">{bookingRef}</span>
                    <span className="text-[var(--text-muted)]">·</span>
                    <span className="font-semibold text-[var(--text-primary)]">
                      {activeTicket.eventCategory || 'General Admission'}
                    </span>
                    <span className="text-[var(--text-muted)]">·</span>
                    <span className="font-semibold tabular-nums">
                      {qty} {qty === 1 ? 'Ticket' : 'Tickets (Group Pass)'}
                    </span>
                    {activeTicket.holderPhone && (
                      <>
                        <span className="text-[var(--text-muted)]">·</span>
                        <span className="inline-flex items-center gap-1 font-mono">
                          <Phone className="w-3 h-3 text-[var(--text-muted)]" />
                          {activeTicket.holderPhone}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex md:flex-col md:items-end justify-between gap-2 pt-3 md:pt-0 border-t md:border-t-0 border-[var(--surface-border)] shrink-0">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  Pass Serial
                </div>
                <div className="font-mono text-sm font-bold text-[var(--text-primary)] tabular-nums">
                  {activeTicket.ticketCode}
                </div>
                <div className="text-xs font-mono text-[var(--text-secondary)] tabular-nums">
                  {formatMoney(
                    activeTicket.totalPrice ?? Number(activeTicket.unitPrice || 0) * qty,
                    activeTicket.currency
                  )}
                </div>
              </div>
            </div>

            {/* DETAILS GRID — EVENT INFORMATION & ADMISSION INFORMATION */}
            <div className="grid lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[var(--surface-border)]">
              {/* EVENT INFORMATION */}
              <div className="p-5 sm:p-7 space-y-4">
                <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-[var(--text-muted)]">
                  <Ticket className="w-4 h-4 de-text-accent" />
                  Event Information
                </div>

                <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-4 text-xs">
                  <div className="sm:col-span-2">
                    <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                      Event Name
                    </dt>
                    <dd className="text-sm font-bold text-[var(--text-primary)] mt-1">
                      {activeTicket.eventTitle}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      Date &amp; Time
                    </dt>
                    <dd className="font-semibold text-[var(--text-primary)] mt-1">
                      {sched.rangeLabel || 'Schedule TBA'}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      Venue
                    </dt>
                    <dd className="font-semibold text-[var(--text-primary)] mt-1">
                      {activeTicket.eventVenue}
                      {activeTicket.eventCity ? `, ${activeTicket.eventCity}` : ''}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                      Booking Reference
                    </dt>
                    <dd className="font-mono font-bold de-text-accent mt-1 tabular-nums">
                      {bookingRef}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                      Ticket Validity
                    </dt>
                    <dd className={`font-mono font-bold uppercase mt-1 ${pres.badgeText}`}>
                      {validity}
                      {activeOrder?.paymentMethodName
                        ? ` · ${activeOrder.paymentMethodName}`
                        : ''}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* ADMISSION INFORMATION */}
              <div className="p-5 sm:p-7 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-[0.14em] text-[var(--text-muted)]">
                    <UserCheck className="w-4 h-4 de-text-accent" />
                    Admission Information
                  </div>
                  {qty > 1 && (
                    <span className="text-[11px] font-mono font-semibold text-[var(--text-secondary)] tabular-nums">
                      Group Entitlement ({qty} Guests)
                    </span>
                  )}
                </div>

                {/* 3-Column Tabular Admission Counters */}
                <div className="grid grid-cols-3 divide-x divide-[var(--surface-border)] rounded-2xl border border-[var(--surface-border)] de-surface-subtle text-center">
                  <div className="py-3 px-2">
                    <div className="font-mono text-xl sm:text-2xl font-extrabold text-[var(--text-primary)] tabular-nums">
                      {qty}
                    </div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] mt-0.5">
                      Total Tickets
                    </div>
                  </div>
                  <div className="py-3 px-2">
                    <div className="font-mono text-xl sm:text-2xl font-extrabold text-[var(--text-primary)] tabular-nums">
                      {checkedInCount}
                    </div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] mt-0.5">
                      Checked In
                    </div>
                  </div>
                  <div className="py-3 px-2">
                    <div
                      className={`font-mono text-xl sm:text-2xl font-extrabold tabular-nums ${
                        remaining > 0 && canAdmit ? 'text-emerald-500' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {isOrderPreview || validity === 'CANCELLED' || validity === 'INVALID' || validity === 'PENDING'
                        ? 0
                        : remaining}
                    </div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)] mt-0.5">
                      Remaining
                    </div>
                  </div>
                </div>

                {/* Group Admission Slots Breakdown */}
                {qty > 1 && qty <= 12 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                      Individual Admission Entitlements
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {Array.from({ length: qty }).map((_, idx) => {
                        const slotAdmitted = idx < checkedInCount;
                        const slotBlocked =
                          !slotAdmitted &&
                          (validity === 'CANCELLED' || validity === 'PENDING' || validity === 'INVALID');
                        return (
                          <div
                            key={idx}
                            className={`px-3 py-2 rounded-xl border text-[11px] font-mono flex items-center justify-between gap-2 ${
                              slotAdmitted
                                ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-500'
                                : slotBlocked
                                ? 'border-[var(--surface-border)] de-surface-subtle text-[var(--text-muted)] opacity-70'
                                : 'border-[var(--surface-border)] de-surface text-[var(--text-primary)]'
                            }`}
                          >
                            <span className="font-semibold">Guest {idx + 1}</span>
                            <span>
                              {slotAdmitted ? 'Admitted' : slotBlocked ? validity : 'Available'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-3 text-xs pt-1">
                  <div>
                    <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                      Check-In Status
                    </dt>
                    <dd className="font-semibold text-[var(--text-primary)] mt-1">
                      {checkInStatusLabel}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                      Check-In Timestamp
                    </dt>
                    <dd className="font-mono text-[var(--text-primary)] mt-1 tabular-nums">
                      {activeTicket.checkedInAt
                        ? `${new Date(activeTicket.checkedInAt).toLocaleString()}${
                            activeTicket.checkedInBy ? ` · ${activeTicket.checkedInBy}` : ''
                          }`
                        : 'Not yet checked in'}
                    </dd>
                  </div>
                </dl>

                {Array.isArray(activeTicket.checkInHistory) &&
                  activeTicket.checkInHistory.length > 0 && (
                    <div className="pt-2 border-t border-[var(--surface-border)] space-y-1.5">
                      <div className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                        Admission Activity Log
                      </div>
                      <ul className="space-y-1 text-xs font-mono text-[var(--text-secondary)]">
                        {activeTicket.checkInHistory.map((entry, idx) => (
                          <li
                            key={`${entry.checkedInAt}-${idx}`}
                            className="flex flex-wrap items-center justify-between gap-2 py-1 border-b border-[var(--surface-border)] last:border-b-0 tabular-nums"
                          >
                            <span>
                              +{entry.count} guest{entry.count === 1 ? '' : 's'} admitted ·{' '}
                              {entry.checkedInBy}
                            </span>
                            <span className="text-[var(--text-muted)]">
                              {new Date(entry.checkedInAt).toLocaleTimeString()}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
              </div>
            </div>

            {/* FOOTER ACTION BAR */}
            <div className="px-5 py-4 sm:px-7 border-t border-[var(--surface-border)] de-surface-subtle flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                {canAdmit && (
                  <>
                    <button
                      type="button"
                      disabled={processingTicketId === activeTicket.id}
                      onClick={() => void onCheckIn(activeTicket.id, 1)}
                      className="min-h-[44px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-50 whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {qty > 1 ? 'Check In 1 Guest' : 'Approve & Check In'}
                    </button>
                    {remaining > 1 && (
                      <button
                        type="button"
                        disabled={processingTicketId === activeTicket.id}
                        onClick={() => void onCheckIn(activeTicket.id, 'all')}
                        className="min-h-[44px] px-5 rounded-xl de-bg-accent text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-50 whitespace-nowrap"
                      >
                        <Users className="w-4 h-4" />
                        Check In All Remaining ({remaining})
                      </button>
                    )}
                  </>
                )}

                <button
                  type="button"
                  onClick={() => handleScanNext(true)}
                  className="min-h-[44px] px-4 rounded-xl border border-[var(--surface-border)] de-surface text-xs font-semibold inline-flex items-center gap-2 hover:border-[var(--accent)] whitespace-nowrap"
                >
                  <QrCode className="w-4 h-4 de-text-accent" />
                  Scan Next Ticket
                </button>
              </div>

              {!isOrderPreview && validity !== 'CANCELLED' && (
                <button
                  type="button"
                  disabled={processingTicketId === activeTicket.id}
                  onClick={() => onRequestCancel(activeTicket)}
                  className="min-h-[44px] px-4 rounded-xl border border-red-500/40 text-red-500 hover:bg-red-500/10 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
                >
                  <XCircle className="w-4 h-4" />
                  Cancel Pass
                </button>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
};
