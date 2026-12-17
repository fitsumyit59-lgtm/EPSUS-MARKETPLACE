import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  QrCode,
  Search,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import {
  DigitalTicket,
  EventItem,
  TicketOrder,
  TicketValidityStatus,
} from '../../types';
import { api, createIdempotencyKey } from '../../services/api';
import {
  formatEventSchedule,
  formatMoney,
  formatRelativeTime,
  getInitials,
  resolveMediaUrl,
} from '../../lib/media';
import { useOverlayDismiss } from '../../lib/navigation';
import { PageStage } from '../../components/MotionPrimitives';

interface AdminPaymentsSectionProps {
  mode: 'payments' | 'tickets';
  orders: TicketOrder[];
  tickets: DigitalTicket[];
  events: EventItem[];
  initialInspectOrderId?: string | null;
  onClearInspectOrder?: () => void;
  onRefresh: () => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

function getTicketValidity(
  ticket: DigitalTicket,
  order?: TicketOrder | null
): TicketValidityStatus {
  if (ticket.status === 'cancelled') return 'CANCELLED';
  const qty = Math.max(1, Number(ticket.quantity || 1));
  const checkedIn = Number(ticket.checkedInCount ?? (ticket.status === 'used' ? qty : 0));
  if (order && order.status === 'pending') return 'PENDING';
  if (ticket.status === 'used' || checkedIn >= qty) return 'USED';
  if (checkedIn > 0 && checkedIn < qty) return 'PARTIALLY USED';
  if (ticket.status === 'valid') return 'VALID';
  return 'INVALID';
}

function validityBadgeClass(status: TicketValidityStatus): string {
  switch (status) {
    case 'VALID':
      return 'bg-emerald-500/15 text-emerald-500 border-emerald-500/40';
    case 'PARTIALLY USED':
      return 'de-bg-accent-soft de-text-accent de-border-accent';
    case 'USED':
      return 'de-surface-subtle text-[var(--text-muted)] border-[var(--surface-border)]';
    case 'PENDING':
      return 'bg-amber-500/15 text-amber-500 border-amber-500/40';
    case 'CANCELLED':
    case 'INVALID':
    default:
      return 'bg-red-500/15 text-red-500 border-red-500/40';
  }
}

export const AdminPaymentsSection: React.FC<AdminPaymentsSectionProps> = ({
  mode,
  orders,
  tickets,
  events,
  initialInspectOrderId,
  onClearInspectOrder,
  onRefresh,
  onToast,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');
  const [eventFilter, setEventFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [inspectOrder, setInspectOrder] = useState<TicketOrder | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [processing, setProcessing] = useState(false);
  const [processingTicketId, setProcessingTicketId] = useState<string | null>(null);
  const approveKeysRef = useRef<Map<string, string>>(new Map());

  // QR Scanning & Verification State
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [verifiedResult, setVerifiedResult] = useState<{
    ticket: DigitalTicket;
    validityStatus: TicketValidityStatus;
    order?: TicketOrder | null;
  } | null>(null);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [cancelReasonModalTicket, setCancelReasonModalTicket] = useState<DigitalTicket | null>(null);
  const [cancelReasonText, setCancelReasonText] = useState('Cancelled by administrator');

  // Optional live camera QR scanner using native BarcodeDetector
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanIntervalRef = useRef<number | null>(null);

  useOverlayDismiss(Boolean(inspectOrder), () => setInspectOrder(null));
  useOverlayDismiss(Boolean(cancelReasonModalTicket), () => setCancelReasonModalTicket(null));

  const stopCameraScanner = () => {
    if (scanIntervalRef.current !== null) {
      window.clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCameraScanner();
  }, []);

  useEffect(() => {
    if (!initialInspectOrderId) return;
    const match = orders.find((o) => o.id === initialInspectOrderId);
    if (match) {
      setStatusFilter(match.status);
      setInspectOrder(match);
      setReviewNote(match.adminNotes || '');
      onClearInspectOrder?.();
    }
  }, [initialInspectOrderId, orders, onClearInspectOrder]);

  // Keep verifiedResult synced with real-time ticket updates
  useEffect(() => {
    if (!verifiedResult) return;
    const updated = tickets.find((t) => t.id === verifiedResult.ticket.id);
    if (updated) {
      const ord = orders.find((o) => o.id === updated.orderId) || verifiedResult.order || null;
      setVerifiedResult({
        ticket: updated,
        validityStatus: getTicketValidity(updated, ord),
        order: ord,
      });
    }
  }, [tickets, orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (eventFilter !== 'all' && o.eventId !== eventFilter) return false;
      if (!q) return true;
      return (
        (o.orderNumber || '').toLowerCase().includes(q) ||
        (o.userName || '').toLowerCase().includes(q) ||
        (o.userEmail || '').toLowerCase().includes(q) ||
        (o.transactionReference || '').toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, eventFilter, search]);

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (eventFilter !== 'all' && t.eventId !== eventFilter) return false;
      if (!q) return true;
      return (
        (t.ticketCode || '').toLowerCase().includes(q) ||
        (t.holderName || '').toLowerCase().includes(q) ||
        (t.orderNumber || '').toLowerCase().includes(q) ||
        (t.eventTitle || '').toLowerCase().includes(q)
      );
    });
  }, [tickets, eventFilter, search]);

  const handleApprove = async (ord: TicketOrder) => {
    if (processing) return;
    setProcessing(true);
    let key = approveKeysRef.current.get(ord.id);
    if (!key) {
      key = createIdempotencyKey(`approve-${ord.id}`);
      approveKeysRef.current.set(ord.id, key);
    }
    try {
      const res = await api.approveOrder(ord.id, reviewNote, key);
      approveKeysRef.current.delete(ord.id);
      const issued = res.tickets[0];
      onToast(
        'success',
        `Approved ${ord.orderNumber} and issued consolidated QR pass ${issued?.ticketCode || ''} (${ord.quantity}x).`
      );
      setInspectOrder(null);
      setReviewNote('');
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Approval failed.');
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async (ord: TicketOrder) => {
    if (processing) return;
    if (!reviewNote.trim()) {
      onToast('error', 'Please enter a rejection note explaining the reason.');
      return;
    }
    setProcessing(true);
    try {
      await api.rejectOrder(ord.id, reviewNote);
      onToast('info', `Rejected order ${ord.orderNumber}.`);
      setInspectOrder(null);
      setReviewNote('');
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Rejection failed.');
    } finally {
      setProcessing(false);
    }
  };

  const runVerification = async (rawCode: string, markUsed = false, count: number | 'all' = 1) => {
    if (!rawCode.trim() || verifyingCode) return;
    setVerifyingCode(true);
    setVerificationError(null);
    try {
      const res = await api.verifyTicketCode(rawCode.trim(), markUsed, count);
      setVerifiedResult({
        ticket: res.ticket,
        validityStatus: res.validityStatus || getTicketValidity(res.ticket, res.order),
        order: res.order || null,
      });
      onToast(
        res.validityStatus === 'CANCELLED' ? 'error' : 'success',
        markUsed
          ? `Checked in ${res.ticket.holderName} (${res.ticket.checkedInCount || 1}/${res.ticket.quantity || 1})`
          : `Loaded pass ${res.ticket.ticketCode} (${res.validityStatus})`
      );
      if (markUsed) onRefresh();
    } catch (err: any) {
      setVerifiedResult(null);
      setVerificationError(err.message || 'INVALID TICKET · Could not verify code.');
      onToast('error', err.message || 'Ticket verification failed.');
    } finally {
      setVerifyingCode(false);
    }
  };

  const handleStartCameraScanner = async () => {
    const Detector = (window as any).BarcodeDetector;
    if (!Detector || !navigator.mediaDevices?.getUserMedia) {
      onToast('info', 'Live camera QR scanning is unavailable on this browser. Upload a QR image or paste code.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      requestAnimationFrame(async () => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        const detector = new Detector({ formats: ['qr_code'] });
        scanIntervalRef.current = window.setInterval(async () => {
          if (!videoRef.current || videoRef.current.readyState < 2) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes?.length && codes[0]?.rawValue) {
              const scannedVal = String(codes[0].rawValue);
              stopCameraScanner();
              setVerifyCode(scannedVal);
              runVerification(scannedVal, false);
            }
          } catch {
            // keep scanning
          }
        }, 400);
      });
    } catch {
      stopCameraScanner();
      onToast('error', 'Camera permission denied or camera unavailable.');
    }
  };

  const handleQrImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const Detector = (window as any).BarcodeDetector;
    if (!Detector) {
      onToast('info', 'Your browser does not support QR image decoding. Paste the Ticket ID instead.');
      return;
    }
    try {
      const bitmap = await createImageBitmap(file);
      const detector = new Detector({ formats: ['qr_code'] });
      const codes = await detector.detect(bitmap);
      if (!codes?.length || !codes[0]?.rawValue) {
        onToast('error', 'No QR code detected inside the uploaded image.');
        return;
      }
      const rawVal = String(codes[0].rawValue);
      setVerifyCode(rawVal);
      await runVerification(rawVal, false);
    } catch {
      onToast('error', 'Could not read QR code from uploaded image.');
    }
  };

  const handleCheckIn = async (tktId: string, count: number | 'all' = 1) => {
    if (processingTicketId) return;
    setProcessingTicketId(tktId);
    try {
      const res = await api.checkinTicket(tktId, count);
      if (verifiedResult?.ticket.id === tktId) {
        setVerifiedResult({
          ticket: res.ticket,
          validityStatus: res.validityStatus || getTicketValidity(res.ticket, res.order),
          order: res.order || verifiedResult.order || null,
        });
      }
      onToast(
        'success',
        `Checked in ${res.ticket.checkedInCount || 1} / ${res.ticket.quantity || 1} guest(s) for ${res.ticket.holderName}.`
      );
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Check-in failed.');
    } finally {
      setProcessingTicketId(null);
    }
  };

  const handleConfirmCancelTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelReasonModalTicket || processingTicketId) return;
    const targetId = cancelReasonModalTicket.id;
    setProcessingTicketId(targetId);
    try {
      const res = await api.cancelTicket(targetId, cancelReasonText);
      if (verifiedResult?.ticket.id === targetId) {
        setVerifiedResult({
          ticket: res.ticket,
          validityStatus: 'CANCELLED',
          order: verifiedResult.order || null,
        });
      }
      setCancelReasonModalTicket(null);
      setCancelReasonText('Cancelled by administrator');
      onToast('info', `Ticket ${res.ticket.ticketCode} marked as CANCELLED.`);
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Cancel failed.');
    } finally {
      setProcessingTicketId(null);
    }
  };

  if (mode === 'tickets') {
    return (
      <PageStage className="space-y-6">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
            QR Gate Verification &amp; Ticket Control
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Scan QR codes or inspect Ticket IDs with organized holder verification, partial/full group check-in, and instant cancellation.
          </p>
        </div>

        {/* Scanner / Code Lookup Box */}
        <div className="p-5 sm:p-6 rounded-3xl border de-surface space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <QrCode className="w-4 h-4 de-text-accent" />
              TEAM DYNAMIC · QR Gate Scanner &amp; Verification
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={cameraActive ? stopCameraScanner : handleStartCameraScanner}
                className="min-h-[36px] px-3 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)]"
              >
                <Camera className="w-3.5 h-3.5 de-text-accent" />
                {cameraActive ? 'Stop Camera' : 'Scan with Camera'}
              </button>
              <label className="min-h-[36px] px-3 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)] cursor-pointer">
                <ImagePlus className="w-3.5 h-3.5 de-text-accent" />
                Scan QR Image
                <input type="file" accept="image/*" onChange={handleQrImageUpload} className="hidden" />
              </label>
            </div>
          </div>

          {cameraActive && (
            <div className="rounded-2xl overflow-hidden border de-border-accent bg-black max-w-md mx-auto">
              <video ref={videoRef} muted playsInline className="w-full aspect-video object-cover" />
              <div className="p-2 text-center text-[11px] font-mono text-white/75">
                Point camera at attendee QR pass...
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  runVerification(verifyCode, false);
                }
              }}
              placeholder="Scan QR payload or enter Ticket ID (e.g. DYN-2026-XXXXXX)..."
              className="flex-1 h-11 px-3.5 rounded-xl de-input font-mono text-xs"
            />
            <button
              type="button"
              disabled={verifyingCode}
              onClick={() => runVerification(verifyCode, false)}
              className="h-11 px-4 rounded-xl de-bg-accent text-xs font-semibold whitespace-nowrap disabled:opacity-50"
            >
              Verify &amp; Inspect
            </button>
            <button
              type="button"
              disabled={verifyingCode}
              onClick={() => runVerification(verifyCode, true, 1)}
              className="h-11 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap disabled:opacity-50"
            >
              Quick Check-In (1)
            </button>
          </div>

          {verificationError && (
            <div className="p-4 rounded-2xl border border-red-500/40 bg-red-500/10 flex items-center gap-3 text-xs text-red-500 font-semibold">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>{verificationError}</span>
            </div>
          )}

          {/* DEDICATED PROFESSIONAL QR VERIFICATION SCREEN (Strict 1-10 Order) */}
          {verifiedResult && (() => {
            const t = verifiedResult.ticket;
            const ord = verifiedResult.order;
            const validity = verifiedResult.validityStatus;
            const qty = Math.max(1, Number(t.quantity || 1));
            const checkedInCount = Number(t.checkedInCount ?? (t.status === 'used' ? qty : 0));
            const remaining = Math.max(0, qty - checkedInCount);
            const sched = formatEventSchedule(t.eventDate, t.eventTime, t.eventEndDate, t.eventEndTime);
            const paymentStatusLabel = (t.paymentStatus || ord?.status || 'approved').toUpperCase();

            return (
              <div className="rounded-3xl border border-[var(--surface-border)] de-surface-subtle p-5 sm:p-6 space-y-5 animate-fade-in">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--surface-border)]">
                  <span className="text-[11px] font-mono uppercase tracking-[0.18em] de-text-accent font-bold">
                    TEAM DYNAMIC · GATE VERIFICATION SCREEN
                  </span>
                  <button
                    type="button"
                    onClick={() => setVerifiedResult(null)}
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    aria-label="Clear verification panel"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* 1. Profile Picture & 2. Holder Full Name in BOLD */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 de-border-accent de-surface flex items-center justify-center shrink-0 shadow-md">
                      {t.holderAvatar ? (
                        <img
                          src={resolveMediaUrl(t.holderAvatar)}
                          alt={t.holderName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="font-display text-xl font-bold de-text-accent">
                          {getInitials(t.holderName)}
                        </span>
                      )}
                    </div>
                    <div>
                      <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                        1–2 · Verified Ticket Holder
                      </div>
                      <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] tracking-tight">
                        {t.holderName}
                      </h3>
                      {t.holderPhone && (
                        <div className="text-xs font-mono text-[var(--text-secondary)] mt-0.5">{t.holderPhone}</div>
                      )}
                    </div>
                  </div>

                  {/* 9. Prominent Validity Status Badge */}
                  <div className="self-start sm:self-center">
                    <div
                      className={`px-4 py-2 rounded-2xl border font-mono text-sm font-extrabold uppercase tracking-wider ${validityBadgeClass(
                        validity
                      )}`}
                    >
                      {validity}
                    </div>
                  </div>
                </div>

                {validity === 'CANCELLED' && (
                  <div className="p-3.5 rounded-2xl border border-red-500/40 bg-red-500/10 text-xs text-red-500 flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold uppercase">
                        Ticket Cancelled {t.cancelledBy ? `by ${t.cancelledBy}` : ''}
                      </div>
                      {t.cancelReason && <div className="mt-0.5">Reason: {t.cancelReason}</div>}
                    </div>
                  </div>
                )}

                {/* Ordered Verification Grid: 3 through 10 */}
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  {/* 3. Event Name */}
                  <div className="p-3.5 rounded-2xl de-surface border border-[var(--surface-border)]">
                    <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">3 · Event Name</div>
                    <div className="font-bold text-sm text-[var(--text-primary)] mt-1">
                      {t.eventTitle}
                    </div>
                  </div>

                  {/* 4. Booking Reference */}
                  <div className="p-3.5 rounded-2xl de-surface border border-[var(--surface-border)]">
                    <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">4 · Booking Reference</div>
                    <div className="font-mono font-bold text-sm de-text-accent mt-1">
                      {t.orderNumber || t.orderId}
                    </div>
                    <div className="font-mono text-[11px] text-[var(--text-muted)] mt-0.5">{t.ticketCode}</div>
                  </div>

                  {/* 5. Number of Tickets Purchased */}
                  <div className="p-3.5 rounded-2xl de-surface border border-[var(--surface-border)]">
                    <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">5 · Tickets Purchased</div>
                    <div className="font-bold text-sm text-[var(--text-primary)] mt-1 flex items-center gap-1.5">
                      <Users className="w-4 h-4 de-text-accent" />
                      {qty} {qty === 1 ? 'Ticket' : 'Tickets (Group Pass)'}
                    </div>
                  </div>

                  {/* 6. Ticket Category */}
                  <div className="p-3.5 rounded-2xl de-surface border border-[var(--surface-border)]">
                    <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">6 · Ticket Category</div>
                    <div className="font-bold text-sm text-[var(--text-primary)] mt-1">
                      {t.eventCategory || 'General Admission'}
                    </div>
                  </div>

                  {/* 7. Event Date & Venue */}
                  <div className="p-3.5 rounded-2xl de-surface border border-[var(--surface-border)] sm:col-span-2">
                    <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">7 · Event Date &amp; Venue</div>
                    <div className="font-semibold text-[var(--text-primary)] mt-1">
                      {sched.rangeLabel}
                    </div>
                    <div className="text-[var(--text-muted)] mt-0.5">
                      {t.eventVenue}{t.eventCity ? `, ${t.eventCity}` : ''}
                    </div>
                  </div>

                  {/* 8. Purchase / Payment Status */}
                  <div className="p-3.5 rounded-2xl de-surface border border-[var(--surface-border)]">
                    <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">8 · Payment Status</div>
                    <div className="font-mono font-bold text-sm text-emerald-500 mt-1">
                      {paymentStatusLabel}
                    </div>
                    <div className="text-[var(--text-muted)] mt-0.5 tabular-nums">
                      {formatMoney(t.totalPrice ?? Number(t.unitPrice) * qty, t.currency)}
                    </div>
                  </div>

                  {/* 9 & 10. Validity & Check-in Status */}
                  <div className="p-3.5 rounded-2xl de-surface border border-[var(--surface-border)]">
                    <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">10 · Check-In Status</div>
                    <div className="font-mono font-bold text-sm text-[var(--text-primary)] mt-1 tabular-nums">
                      {checkedInCount} / {qty} Checked In
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      {t.checkedInAt
                        ? `Last: ${formatRelativeTime(t.checkedInAt)}${t.checkedInBy ? ` by ${t.checkedInBy}` : ''}`
                        : 'Not yet scanned at gate'}
                    </div>
                  </div>
                </div>

                {/* Check-in History Log (for multi-ticket partial entries) */}
                {Array.isArray(t.checkInHistory) && t.checkInHistory.length > 0 && (
                  <div className="p-3.5 rounded-2xl de-surface border border-[var(--surface-border)] space-y-1.5 text-xs">
                    <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
                      Gate Check-In Log
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {t.checkInHistory.map((entry, idx) => (
                        <span
                          key={`${entry.checkedInAt}-${idx}`}
                          className="px-2.5 py-1 rounded-lg de-surface-subtle font-mono text-[11px]"
                        >
                          +{entry.count} guest(s) · {new Date(entry.checkedInAt).toLocaleTimeString()} · {entry.checkedInBy}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Gate Action Buttons */}
                {validity !== 'CANCELLED' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {remaining > 0 && (
                        <>
                          <button
                            type="button"
                            disabled={processingTicketId === t.id}
                            onClick={() => handleCheckIn(t.id, 1)}
                            className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                          >
                            <UserCheck className="w-4 h-4" />
                            Check In {qty > 1 ? '1 Guest' : 'Guest'}
                          </button>
                          {remaining > 1 && (
                            <button
                              type="button"
                              disabled={processingTicketId === t.id}
                              onClick={() => handleCheckIn(t.id, 'all')}
                              className="min-h-[42px] px-4 rounded-xl de-bg-accent text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                            >
                              <Users className="w-4 h-4" />
                              Check In All Remaining ({remaining})
                            </button>
                          )}
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={processingTicketId === t.id}
                      onClick={() => {
                        setCancelReasonModalTicket(t);
                        setCancelReasonText('Cancelled by administrator');
                      }}
                      className="min-h-[42px] px-4 rounded-xl border border-red-500/40 text-red-500 hover:bg-red-500/10 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <XCircle className="w-4 h-4" />
                      Cancel Ticket
                    </button>
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        {/* Filter */}
        <div className="flex flex-wrap gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ticket ID, order ref, holder..."
              className="h-10 pl-9 pr-3.5 rounded-xl de-input text-xs w-64"
            />
          </div>
          <select
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            className="h-10 px-3 rounded-xl de-input text-xs"
          >
            <option value="all">All Events</option>
            {events.map((e) => (
              <option key={e.id} value={e.id}>
                {e.title}
              </option>
            ))}
          </select>
        </div>

        {/* Consolidated Group Tickets Table (No Email Exposure) */}
        <div className="rounded-3xl border de-surface overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--surface-border)] text-[var(--text-muted)] uppercase font-mono">
              <tr>
                <th className="p-3.5">Ticket Holder</th>
                <th className="p-3.5">Serial &amp; Ref</th>
                <th className="p-3.5">Event &amp; Category</th>
                <th className="p-3.5">Group &amp; Check-In</th>
                <th className="p-3.5">Validity</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--surface-border)]">
              {filteredTickets.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[var(--text-muted)]">
                    No issued tickets match your filters.
                  </td>
                </tr>
              ) : (
                filteredTickets.map((t) => {
                  const qty = Math.max(1, Number(t.quantity || 1));
                  const checkedInCount = Number(t.checkedInCount ?? (t.status === 'used' ? qty : 0));
                  const remaining = Math.max(0, qty - checkedInCount);
                  const ord = orders.find((o) => o.id === t.orderId) || null;
                  const validity = getTicketValidity(t, ord);
                  return (
                    <tr key={t.id} className="hover:bg-[var(--surface-subtle)] transition-colors">
                      <td className="p-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl overflow-hidden de-surface-subtle border border-[var(--surface-border)] flex items-center justify-center shrink-0">
                            {t.holderAvatar ? (
                              <img
                                src={resolveMediaUrl(t.holderAvatar)}
                                alt={t.holderName}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="font-bold text-[11px] de-text-accent">
                                {getInitials(t.holderName)}
                              </span>
                            )}
                          </div>
                          <div>
                            <div className="font-bold text-[var(--text-primary)]">
                              {t.holderName}
                            </div>
                            <div className="text-[11px] font-mono text-[var(--text-muted)]">{t.holderPhone}</div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        <div className="font-mono font-bold de-text-accent">
                          {t.ticketCode}
                        </div>
                        <div className="text-[11px] font-mono text-[var(--text-muted)]">{t.orderNumber}</div>
                      </td>
                      <td className="p-3.5">
                        <div className="font-medium text-[var(--text-primary)]">{t.eventTitle}</div>
                        <div className="text-[var(--text-muted)]">
                          {t.eventCategory || 'General'} ·{' '}
                          {
                            formatEventSchedule(t.eventDate, t.eventTime, t.eventEndDate, t.eventEndTime)
                              .rangeLabel
                          }
                        </div>
                      </td>
                      <td className="p-3.5 font-mono whitespace-nowrap tabular-nums">
                        <div className="font-bold text-[var(--text-primary)]">
                          {qty} {qty === 1 ? 'Ticket' : 'Tickets'}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {checkedInCount} / {qty} checked in
                        </div>
                      </td>
                      <td className="p-3.5 font-mono font-bold uppercase whitespace-nowrap">
                        <span
                          className={`px-2.5 py-1 rounded-lg border text-[11px] ${validityBadgeClass(
                            validity
                          )}`}
                        >
                          {validity}
                        </span>
                      </td>
                      <td className="p-3.5 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setVerifyCode(t.ticketCode);
                            runVerification(t.ticketCode, false);
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--surface-border)] de-surface-subtle font-semibold hover:border-[var(--accent)]"
                        >
                          Inspect QR
                        </button>
                        {validity !== 'CANCELLED' && remaining > 0 && (
                          <button
                            type="button"
                            disabled={processingTicketId === t.id}
                            onClick={() => handleCheckIn(t.id, 1)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold disabled:opacity-50"
                          >
                            {qty > 1 ? 'Check In +1' : 'Check In'}
                          </button>
                        )}
                        {validity !== 'CANCELLED' && (
                          <button
                            type="button"
                            disabled={processingTicketId === t.id}
                            onClick={() => {
                              setCancelReasonModalTicket(t);
                              setCancelReasonText('Cancelled by administrator');
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-red-500/40 text-red-500 font-semibold disabled:opacity-50"
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Ticket Cancellation Reason Modal */}
        {cancelReasonModalTicket && (
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setCancelReasonModalTicket(null)}
          >
            <form
              onSubmit={handleConfirmCancelTicket}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border de-modal p-5 sm:p-6 pb-safe space-y-4 max-h-[92dvh] overflow-y-auto animate-modal-reveal"
            >
              <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--surface-border)] mx-auto" />
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-red-500">
                  Cancel Ticket Pass
                </h3>
                <button
                  type="button"
                  onClick={() => setCancelReasonModalTicket(null)}
                  className="w-11 h-11 sm:w-9 sm:h-9 rounded-xl hover:bg-[var(--surface-subtle)] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Cancelling <span className="font-mono text-[var(--text-primary)]">{cancelReasonModalTicket.ticketCode}</span> for{' '}
                <strong className="text-[var(--text-primary)]">{cancelReasonModalTicket.holderName}</strong> will immediately mark the QR code as{' '}
                <strong className="text-red-500">CANCELLED</strong> and release {cancelReasonModalTicket.quantity || 1} ticket(s) back to capacity.
              </p>
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Cancellation Reason
                </label>
                <input
                  type="text"
                  required
                  value={cancelReasonText}
                  onChange={(e) => setCancelReasonText(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl de-input text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCancelReasonModalTicket(null)}
                  className="min-h-[38px] px-4 rounded-xl border border-[var(--surface-border)] text-xs font-semibold"
                >
                  Keep Active
                </button>
                <button
                  type="submit"
                  disabled={processingTicketId === cancelReasonModalTicket.id}
                  className="min-h-[38px] px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold"
                >
                  Confirm Cancellation
                </button>
              </div>
            </form>
          </div>
        )}
      </PageStage>
    );
  }

  return (
    <PageStage className="space-y-6">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
          Payment Verification Queue
        </h2>
        <p className="text-sm text-[var(--text-secondary)]">
          Inspect manual transfer proofs and approve to issue consolidated QR digital passes, or reject with a note.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        {(['pending', 'approved', 'rejected', 'all'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold capitalize border whitespace-nowrap transition-colors ${
              statusFilter === s
                ? 'de-bg-accent border-transparent'
                : 'border-[var(--surface-border)] de-surface text-[var(--text-secondary)] hover:border-[var(--accent)]'
            }`}
          >
            {s} ({s === 'all' ? orders.length : orders.filter((o) => o.status === s).length})
          </button>
        ))}

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search ref, user, order..."
          className="h-10 px-3.5 rounded-xl de-input text-xs w-56"
        />

        <select
          value={eventFilter}
          onChange={(e) => setEventFilter(e.target.value)}
          className="h-10 px-3 rounded-xl de-input text-xs"
        >
          <option value="all">All Events</option>
          {events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title}
            </option>
          ))}
        </select>
      </div>

      {filteredOrders.length === 0 ? (
        <div className="p-10 rounded-3xl border de-surface text-center text-sm text-[var(--text-muted)]">
          No payment submissions in this filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredOrders.map((ord) => (
            <div
              key={ord.id}
              className="p-4 sm:p-5 rounded-2xl border de-surface de-card-lift flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                  <span className="font-bold text-[var(--text-primary)]">
                    {ord.orderNumber}
                  </span>
                  <span className="text-[var(--text-muted)]">·</span>
                  <span
                    className={`font-bold uppercase ${
                      ord.status === 'approved'
                        ? 'text-emerald-500'
                        : ord.status === 'rejected'
                        ? 'text-red-500'
                        : 'de-text-accent'
                    }`}
                  >
                    {ord.status}
                  </span>
                  <span className="text-[var(--text-muted)]">·</span>
                  <span className="text-[var(--text-muted)]">{formatRelativeTime(ord.createdAt)}</span>
                </div>
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  {ord.userName} ({ord.userPhone}) — {ord.quantity}x {ord.eventTitle}
                </div>
                <div className="text-xs text-[var(--text-muted)]">
                  {ord.paymentMethodName} · Ref:{' '}
                  <span className="font-mono text-[var(--text-primary)]">
                    {ord.transactionReference}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between md:justify-end gap-4">
                <div className="font-mono text-base font-bold tabular-nums de-text-accent">
                  {formatMoney(ord.totalAmount, ord.currency)}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setInspectOrder(ord);
                    setReviewNote(ord.adminNotes || '');
                  }}
                  className="min-h-[40px] px-4 rounded-xl de-bg-accent text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  Inspect Proof
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Proof Review Modal */}
      {inspectOrder && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setInspectOrder(null)}
        >
          <div
            className="w-full max-w-3xl rounded-t-3xl sm:rounded-3xl border de-modal p-5 sm:p-6 pb-safe grid md:grid-cols-2 gap-6 max-h-[92dvh] overflow-y-auto animate-modal-reveal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sm:hidden md:col-span-2 w-10 h-1 rounded-full bg-[var(--surface-border)] mx-auto" />
            <div className="space-y-3">
              <div className="text-xs font-mono uppercase text-[var(--text-muted)]">
                Uploaded Receipt / Proof
              </div>
              {(inspectOrder.proofUrl || '').toLowerCase().endsWith('.pdf') ? (
                <iframe
                  src={resolveMediaUrl(inspectOrder.proofUrl)}
                  title="Proof PDF"
                  className="w-full h-80 rounded-xl bg-white"
                />
              ) : (
                <img
                  src={resolveMediaUrl(inspectOrder.proofUrl)}
                  alt="Payment proof screenshot"
                  decoding="async"
                  className="w-full max-h-96 object-contain rounded-xl bg-black border border-[var(--surface-border)]"
                />
              )}
            </div>

            <div className="space-y-4 flex flex-col justify-between">
              <div className="space-y-3 text-xs">
                <div>
                  <div className="font-mono de-text-accent font-bold">
                    {inspectOrder.orderNumber}
                  </div>
                  <h3 className="font-display text-xl font-bold mt-0.5 text-[var(--text-primary)]">
                    {inspectOrder.eventTitle}
                  </h3>
                </div>

                <div className="p-3.5 rounded-xl de-surface-subtle border border-[var(--surface-border)] space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Customer</span>
                    <span className="font-semibold text-[var(--text-primary)]">{inspectOrder.userName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Email</span>
                    <span className="font-mono">{inspectOrder.userEmail}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Payer Phone</span>
                    <span className="font-mono">{inspectOrder.payerPhone}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Method</span>
                    <span>{inspectOrder.paymentMethodName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Reference</span>
                    <span className="font-mono font-bold de-text-accent">
                      {inspectOrder.transactionReference}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-[var(--surface-border)]">
                    <span className="text-[var(--text-muted)]">
                      Consolidated Pass ({inspectOrder.quantity} ticket{inspectOrder.quantity > 1 ? 's' : ''})
                    </span>
                    <span className="font-mono font-bold text-sm text-[var(--text-primary)] tabular-nums">
                      {formatMoney(inspectOrder.totalAmount, inspectOrder.currency)}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Internal Admin Note / Rejection Reason
                  </label>
                  <textarea
                    rows={3}
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder="Add verification remarks or explain rejection reason..."
                    className="w-full p-3 rounded-xl de-input text-xs"
                  />
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                {inspectOrder.status === 'pending' && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={processing}
                      onClick={() => handleReject(inspectOrder)}
                      className="h-11 rounded-xl border border-red-500/40 bg-red-500/10 text-red-500 font-semibold text-xs inline-flex items-center justify-center gap-1.5"
                    >
                      <XCircle className="w-4 h-4" />
                      Reject Proof
                    </button>
                    <button
                      type="button"
                      disabled={processing}
                      onClick={() => handleApprove(inspectOrder)}
                      className="h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Approve &amp; Issue QR
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setInspectOrder(null)}
                  className="w-full h-10 rounded-xl border border-[var(--surface-border)] text-xs text-[var(--text-secondary)]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </PageStage>
  );
};
