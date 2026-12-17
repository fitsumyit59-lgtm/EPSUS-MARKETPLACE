import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileDown,
  Maximize2,
  MapPin,
  QrCode,
  Receipt,
  Share2,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { DigitalTicket, PlatformSettings, TicketOrder } from '../types';
import { QrCodeGraphic } from '../components/QrCodeCanvas';
import {
  formatEventSchedule,
  formatMoney,
  formatRelativeTime,
  getInitials,
  isEventEnded,
  resolveMediaUrl,
} from '../lib/media';
import {
  downloadTicketPdf4K,
  downloadTicketPng4K,
  parseQrPayload,
  shareTicketPass,
} from '../lib/ticketRenderer';
import { useOverlayDismiss } from '../lib/navigation';
import { EASE_SMOOTH, SPRING_SNAPPY, StaggerCard } from '../components/MotionPrimitives';

interface MyTicketsViewProps {
  tickets: DigitalTicket[];
  orders: TicketOrder[];
  settings: PlatformSettings;
  userAvatar?: string;
  subTab?: 'passes' | 'orders';
  selectedTicketId?: string;
  onSubTabChange?: (next: 'passes' | 'orders') => void;
  onSelectTicketId?: (id: string | undefined) => void;
  onExploreEvents: () => void;
  onToast?: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const MyTicketsView: React.FC<MyTicketsViewProps> = ({
  tickets,
  orders,
  settings,
  userAvatar,
  subTab: controlledSubTab,
  selectedTicketId,
  onSubTabChange,
  onSelectTicketId,
  onExploreEvents,
  onToast,
}) => {
  const [internalSubTab, setInternalSubTab] = useState<'passes' | 'orders'>('passes');
  const subTab = controlledSubTab ?? internalSubTab;

  const setSubTab = (next: 'passes' | 'orders') => {
    setInternalSubTab(next);
    onSubTabChange?.(next);
  };

  const [previewProof, setPreviewProof] = useState<string | null>(null);
  const [spotlightTicket, setSpotlightTicket] = useState<DigitalTicket | null>(null);
  const [exportingKey, setExportingKey] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    if (selectedTicketId) {
      const found = tickets.find(
        (t) => t.id === selectedTicketId || t.ticketCode === selectedTicketId
      );
      if (found) {
        setSpotlightTicket(found);
      }
    } else {
      setSpotlightTicket(null);
    }
  }, [selectedTicketId, tickets]);

  const openSpotlight = (tkt: DigitalTicket) => {
    setSpotlightTicket(tkt);
    onSelectTicketId?.(tkt.id);
  };

  const closeSpotlight = () => {
    setSpotlightTicket(null);
    if (selectedTicketId) {
      onSelectTicketId?.(undefined);
    }
  };

  useOverlayDismiss(Boolean(spotlightTicket), closeSpotlight);
  useOverlayDismiss(Boolean(previewProof), () => setPreviewProof(null));

  const handleDownloadPng = async (tkt: DigitalTicket) => {
    const key = `png-${tkt.id}`;
    setExportingKey(key);
    try {
      await downloadTicketPng4K(tkt, settings, userAvatar);
      onToast?.('success', `Saved pass image (${tkt.ticketCode}-pass.png).`);
    } catch {
      onToast?.('error', 'Could not render ticket image.');
    } finally {
      setExportingKey(null);
    }
  };

  const handleDownloadPdf = async (tkt: DigitalTicket) => {
    const key = `pdf-${tkt.id}`;
    setExportingKey(key);
    try {
      await downloadTicketPdf4K(tkt, settings, userAvatar);
      onToast?.('success', `Saved PDF pass (${tkt.ticketCode}-pass.pdf).`);
    } catch {
      onToast?.('error', 'Could not generate ticket PDF.');
    } finally {
      setExportingKey(null);
    }
  };

  const handleShare = async (tkt: DigitalTicket) => {
    const mode = await shareTicketPass(tkt);
    onToast?.(
      'info',
      mode === 'shared' ? 'Ticket pass shared.' : 'Ticket details copied to clipboard.'
    );
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    onToast?.('info', `Copied ${code}`);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--surface-border)] pb-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.2em] de-text-accent">
            TEAM DYNAMIC · Pass Wallet
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold mt-1">
            My Tickets &amp; Purchases
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Present your scannable QR gate pass or export PNG &amp; PDF passes.
          </p>
        </div>

        <div className="relative inline-flex p-1 rounded-2xl de-surface-subtle border self-start">
          {([
            { id: 'passes', label: `Digital Passes (${tickets.length})` },
            { id: 'orders', label: `Payment History (${orders.length})` },
          ] as const).map((tab) => {
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`relative min-h-[40px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap z-10 ${
                  active
                    ? 'text-[var(--accent-foreground)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="tickets-subtab-pill"
                    transition={SPRING_SNAPPY}
                    className="absolute inset-0 rounded-xl de-bg-accent -z-10 shadow-sm"
                  />
                )}
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {subTab === 'passes' ? (
        tickets.length === 0 ? (
          <div className="rounded-3xl border de-surface p-12 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl de-bg-accent-soft flex items-center justify-center mx-auto">
              <Ticket className="w-7 h-7" />
            </div>
            <h2 className="font-display text-xl font-bold">No issued digital tickets yet</h2>
            <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">
              Once an administrator approves your submitted payment proof, your unique QR digital ticket appears here automatically.
            </p>
            <button
              type="button"
              onClick={onExploreEvents}
              className="min-h-[44px] px-5 rounded-xl de-bg-accent font-semibold text-sm inline-flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              Explore Upcoming Events
            </button>
          </div>
        ) : (
          <div className="grid xl:grid-cols-2 gap-7">
            {tickets.map((tkt, idx) => {
              const schedule = formatEventSchedule(
                tkt.eventDate,
                tkt.eventTime,
                tkt.eventEndDate,
                tkt.eventEndTime
              );
              const ended = isEventEnded(tkt.eventDate, tkt.eventEndDate, tkt.eventEndTime);
              const parsedQr = parseQrPayload(tkt.qrPayload);

              const qty = Math.max(1, Number(tkt.quantity || 1));
              const checkedInCount = Number(
                tkt.checkedInCount ?? (tkt.status === 'used' ? qty : 0)
              );
              const avatarSrc = tkt.holderAvatar || userAvatar || '';
              const categoryLabel = tkt.eventCategory || parsedQr?.category || 'General';
              const totalValue = tkt.totalPrice ?? Number(tkt.unitPrice || 0) * qty;
              const organizerDisplay =
                tkt.organizerName && tkt.organizerName !== 'DYNAMIC EVENTS'
                  ? tkt.organizerName
                  : 'TEAM DYNAMIC';

              const statusText =
                tkt.status === 'cancelled'
                  ? 'CANCELLED'
                  : tkt.status === 'used' || checkedInCount >= qty
                    ? 'USED · CHECKED IN'
                    : checkedInCount > 0
                      ? `PARTIALLY USED (${checkedInCount}/${qty})`
                      : ended
                        ? 'EVENT CONCLUDED'
                        : 'VALID ENTRY PASS';

              const statusColor =
                tkt.status === 'cancelled'
                  ? 'text-red-500'
                  : tkt.status === 'used' || checkedInCount >= qty || ended
                    ? 'text-[var(--text-muted)]'
                    : checkedInCount > 0
                      ? 'de-text-accent'
                      : 'text-emerald-500';

              const ticketSponsors = Array.isArray(tkt.sponsors) ? tkt.sponsors : [];
              const leadSponsor = ticketSponsors[0];
              const sponsorColor =
                leadSponsor?.accentColor && /^#[0-9a-fA-F]{6}$/.test(leadSponsor.accentColor)
                  ? leadSponsor.accentColor
                  : 'var(--accent)';

              return (
                <StaggerCard
                  key={tkt.id}
                  index={idx}
                  className={`group relative rounded-3xl border ${
                    tkt.status === 'cancelled'
                      ? 'border-red-500/45'
                      : 'border-[var(--surface-border)]'
                  } de-surface overflow-hidden shadow-xl flex flex-col sm:flex-row de-card-lift de-ticket-foil`}
                >
                  {/* Signature Collectible Accent Spine */}
                  <div
                    className="h-1.5 sm:h-auto sm:w-2 shrink-0"
                    style={{
                      background:
                        tkt.status === 'cancelled'
                          ? 'linear-gradient(180deg, #EF4444 0%, #991B1B 100%)'
                          : `linear-gradient(180deg, ${sponsorColor} 0%, var(--accent-secondary) 55%, var(--accent) 100%)`,
                    }}
                  />

                  {/* Main Pass Body */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    {/* HERO HOLDER IDENTITY HEADER (Avatar + BOLD Name FIRST, NO EMAIL) */}
                    <div className="px-5 pt-4 pb-3.5 de-surface-subtle border-b border-[var(--surface-border)] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-12 h-12 rounded-2xl overflow-hidden border-2 border-[var(--accent)]/60 de-surface flex items-center justify-center shrink-0 shadow-sm">
                          {avatarSrc ? (
                            <img
                              src={resolveMediaUrl(avatarSrc)}
                              alt={tkt.holderName}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="font-display font-bold text-sm de-text-accent">
                              {getInitials(tkt.holderName)}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[10px] font-mono uppercase tracking-[0.18em] de-text-accent font-semibold">
                            TEAM DYNAMIC · Pass Holder
                          </div>
                          <div className="font-display text-lg sm:text-xl font-extrabold text-[var(--text-primary)] tracking-tight truncate">
                            {tkt.holderName}
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span
                          className={`text-[11px] font-mono font-bold uppercase tracking-wider ${statusColor}`}
                        >
                          {statusText}
                        </span>
                        <div className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5 flex items-center justify-end gap-1">
                          <Users className="w-3 h-3 de-text-accent" />
                          <span>
                            {qty} {qty === 1 ? 'Ticket' : 'Tickets'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Clickable Event Artwork Header */}
                    <button
                      type="button"
                      onClick={() => openSpotlight(tkt)}
                      className="relative h-28 overflow-hidden border-b border-[var(--surface-border)] text-left w-full bg-black"
                    >
                      <img
                        src={resolveMediaUrl(tkt.eventPosterUrl)}
                        alt={tkt.eventTitle}
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 w-full h-full object-cover opacity-60 group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/65 to-black/45" />

                      <div className="relative z-10 h-full p-4 sm:px-5 flex flex-col justify-between text-white">
                        <div className="flex items-center justify-between gap-2 text-[10px] font-mono">
                          <span className="de-text-accent font-bold tracking-[0.16em] uppercase truncate">
                            {(settings.platformName || 'Dynamic Atelier').toUpperCase()} ·{' '}
                            {categoryLabel.toUpperCase()}
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            {leadSponsor &&
                              (leadSponsor.placement === 'header_seal' ||
                                leadSponsor.placement === 'both') && (
                                <span
                                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-black/75 border text-[10px] font-mono uppercase tracking-wider text-white"
                                  style={{ borderColor: `${sponsorColor}80` }}
                                >
                                  {leadSponsor.logoUrl && (
                                    <img
                                      src={resolveMediaUrl(leadSponsor.logoUrl)}
                                      alt={leadSponsor.name}
                                      className="w-3.5 h-3.5 rounded object-cover"
                                    />
                                  )}
                                  <span style={{ color: sponsorColor }}>SPONSORED BY</span>{' '}
                                  <span className="font-bold">{leadSponsor.name}</span>
                                </span>
                              )}
                            <span className="text-zinc-200 font-semibold">
                              REF {tkt.orderNumber || tkt.orderId}
                            </span>
                          </div>
                        </div>
                        <h3 className="font-display text-xl font-bold text-white leading-tight truncate">
                          {tkt.eventTitle}
                        </h3>
                      </div>
                    </button>

                    {/* Schedule, Venue & Pass Details */}
                    <div className="p-5 space-y-4">
                      {tkt.status === 'cancelled' && (
                        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/35 flex items-start gap-2.5 text-xs text-red-500">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                          <div>
                            <div className="font-bold uppercase tracking-wide">
                              Cancelled by Administrator
                            </div>
                            {tkt.cancelReason && <div className="mt-0.5">{tkt.cancelReason}</div>}
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-3">
                        <div className="p-3 rounded-xl de-surface-subtle border">
                          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider de-text-accent">
                            <Calendar className="w-3 h-3" />
                            Starts
                          </div>
                          <div className="text-xs font-semibold text-[var(--text-primary)] mt-1 leading-snug">
                            {schedule.startLabel}
                          </div>
                        </div>

                        <div className="p-3 rounded-xl de-surface-subtle border">
                          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider de-text-accent">
                            <Clock className="w-3 h-3" />
                            Ends
                          </div>
                          <div className="text-xs font-semibold text-[var(--text-primary)] mt-1 leading-snug">
                            {schedule.endLabel}
                          </div>
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-2 gap-3 text-xs pt-1">
                        <div className="flex items-start gap-2">
                          <MapPin className="w-3.5 h-3.5 de-text-accent shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
                              Venue &amp; Organizer
                            </div>
                            <div className="font-semibold text-[var(--text-primary)] truncate">
                              {tkt.eventVenue}
                            </div>
                            <div className="text-[var(--text-secondary)]">
                              {tkt.eventCity || 'Addis Ababa'} · {organizerDisplay}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-start gap-2">
                          <Ticket className="w-3.5 h-3.5 de-text-accent shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
                              Pass Allocation &amp; Check-in
                            </div>
                            <div className="font-semibold text-[var(--text-primary)] truncate">
                              {qty} {qty === 1 ? 'Ticket' : 'Tickets'} · {categoryLabel}
                            </div>
                            <div className="text-[var(--text-secondary)] font-mono truncate">
                              {checkedInCount} / {qty} checked in ·{' '}
                              {formatMoney(totalValue, tkt.currency)}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Collectible Sponsor Identity Showcase */}
                      {ticketSponsors.length > 0 && (
                        <div
                          className="rounded-2xl border p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          style={{
                            borderColor: `${sponsorColor}45`,
                            background: `linear-gradient(125deg, ${sponsorColor}12 0%, rgba(255,255,255,0.02) 100%)`,
                          }}
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div
                              className="text-[10px] font-mono uppercase tracking-[0.18em] font-bold"
                              style={{ color: sponsorColor }}
                            >
                              Sponsored Event Partners
                            </div>
                            {(leadSponsor?.promoOffer || leadSponsor?.tagline) && (
                              <div className="text-xs text-[var(--text-secondary)] truncate">
                                {leadSponsor.promoOffer
                                  ? `Holder Perk: ${leadSponsor.promoOffer}`
                                  : leadSponsor.tagline}
                              </div>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {ticketSponsors.map((sp) => (
                              <div
                                key={sp.sponsorId}
                                className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-canvas)]/70"
                              >
                                {sp.logoUrl && (
                                  <img
                                    src={resolveMediaUrl(sp.logoUrl)}
                                    alt={sp.name}
                                    loading="lazy"
                                    className="w-6 h-6 rounded-lg object-cover border border-white/10"
                                  />
                                )}
                                <div className="leading-tight">
                                  <div className="text-[11px] font-bold text-[var(--text-primary)]">
                                    {sp.name}
                                  </div>
                                  <div className="text-[9px] font-mono uppercase text-[var(--text-muted)]">
                                    {sp.tier}
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Serial & Export Controls */}
                      <div className="pt-3 border-t border-[var(--surface-border)] flex flex-wrap items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => handleCopyCode(tkt.ticketCode)}
                          className="text-left group/copy"
                          title="Copy Ticket ID"
                        >
                          <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
                            TEAM DYNAMIC SERIAL
                          </div>
                          <div className="font-mono text-sm font-bold tracking-wider de-text-accent inline-flex items-center gap-1.5">
                            {tkt.ticketCode}
                            {copiedCode === tkt.ticketCode ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3 h-3 opacity-60 group-hover/copy:opacity-100" />
                            )}
                          </div>
                        </button>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openSpotlight(tkt)}
                            className="min-h-[38px] px-3 rounded-xl border border-[var(--surface-border)] hover:border-[var(--accent)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Maximize2 className="w-3.5 h-3.5 de-text-accent" />
                            Inspect
                          </button>
                          <button
                            type="button"
                            disabled={exportingKey === `pdf-${tkt.id}`}
                            onClick={() => handleDownloadPdf(tkt)}
                            className="min-h-[38px] px-3 rounded-xl border border-[var(--surface-border)] hover:border-[var(--accent)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                          >
                            <FileDown className="w-3.5 h-3.5 de-text-accent" />
                            {exportingKey === `pdf-${tkt.id}` ? 'Saving...' : 'PDF'}
                          </button>
                          <button
                            type="button"
                            disabled={exportingKey === `png-${tkt.id}`}
                            onClick={() => handleDownloadPng(tkt)}
                            className="min-h-[38px] px-3.5 rounded-xl de-bg-accent text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
                          >
                            <Download className="w-3.5 h-3.5" />
                            {exportingKey === `png-${tkt.id}` ? 'Saving...' : 'PNG Pass'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Perforated Divider */}
                  <div className="relative flex sm:flex-col items-center justify-between">
                    <div className="hidden sm:block w-5 h-5 -mt-2.5 -ml-2.5 rounded-full bg-[var(--surface-canvas)] border border-[var(--surface-border)] z-10" />
                    <div className="w-full sm:w-0 sm:flex-1 border-t sm:border-t-0 sm:border-l border-dashed border-[var(--accent)]/40" />
                    <div className="hidden sm:block w-5 h-5 -mb-2.5 -ml-2.5 rounded-full bg-[var(--surface-canvas)] border border-[var(--surface-border)] z-10" />
                  </div>

                  {/* Right Perforated QR Stub */}
                  <button
                    type="button"
                    onClick={() => openSpotlight(tkt)}
                    className="sm:w-52 p-5 de-surface-subtle flex flex-col items-center justify-center gap-2.5 shrink-0 hover:opacity-95"
                    aria-label={`Open full QR gate pass for ${tkt.ticketCode}`}
                  >
                    <QrCodeGraphic value={tkt.qrPayload || tkt.ticketCode} size={148} />
                    <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[var(--text-secondary)]">
                      <QrCode className="w-3 h-3 de-text-accent" />
                      TEAM DYNAMIC QR
                    </div>
                    {parsedQr?.sig && (
                      <div className="text-[10px] font-mono text-[var(--text-muted)]">
                        SIG #{parsedQr.sig.slice(0, 8).toUpperCase()}
                      </div>
                    )}
                  </button>
                </StaggerCard>
              );
            })}
          </div>
        )
      ) : orders.length === 0 ? (
        <div className="rounded-3xl border de-surface p-12 text-center space-y-3">
          <Receipt className="w-8 h-8 de-text-accent mx-auto" />
          <h2 className="font-display text-xl font-bold">No purchase history yet</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Your submitted ticket orders and payment proofs will be tracked here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((ord, idx) => {
            const ordSchedule = formatEventSchedule(
              ord.eventDate,
              ord.eventTime,
              ord.eventEndDate,
              ord.eventEndTime
            );
            return (
              <StaggerCard
                key={ord.id}
                index={idx}
                className="rounded-2xl border de-surface p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 de-card-lift"
              >
                <div className="flex items-start gap-4">
                  <img
                    src={resolveMediaUrl(ord.eventPosterUrl)}
                    alt={ord.eventTitle}
                    loading="lazy"
                    decoding="async"
                    className="w-16 h-16 rounded-2xl object-cover shrink-0"
                  />
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                      <span className="text-[var(--text-muted)]">{ord.orderNumber}</span>
                      <span>·</span>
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
                      <span>·</span>
                      <span className="text-[var(--text-muted)]">
                        {formatRelativeTime(ord.createdAt)}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold">{ord.eventTitle}</h3>
                    <div className="text-xs text-[var(--text-secondary)]">
                      {ordSchedule.rangeLabel} · {ord.eventVenue}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      {ord.quantity} ticket(s) · {ord.paymentMethodName} · Ref:{' '}
                      <span className="font-mono font-semibold text-[var(--text-primary)]">
                        {ord.transactionReference}
                      </span>
                    </div>
                    {ord.adminNotes && (
                      <div
                        className={`text-xs mt-1 ${
                          ord.status === 'rejected'
                            ? 'text-red-500 font-medium'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        Admin Note: {ord.adminNotes}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between md:flex-col md:items-end gap-2 pt-3 md:pt-0 border-t md:border-t-0 border-[var(--surface-border)]">
                  <div className="font-mono text-lg font-bold tabular-nums">
                    {formatMoney(ord.totalAmount, ord.currency)}
                  </div>
                  {ord.proofUrl && (
                    <button
                      type="button"
                      onClick={() => setPreviewProof(ord.proofUrl)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold de-text-accent hover:underline"
                    >
                      View Receipt
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </StaggerCard>
            );
          })}
        </div>
      )}

      {/* Spotlight Gate Pass Modal */}
      <AnimatePresence>
        {spotlightTicket &&
          (() => {
            const info = parseQrPayload(spotlightTicket.qrPayload);
            const sched = formatEventSchedule(
              spotlightTicket.eventDate,
              spotlightTicket.eventTime,
              spotlightTicket.eventEndDate,
              spotlightTicket.eventEndTime
            );
            const qty = Math.max(1, Number(spotlightTicket.quantity || 1));
            const checkedInCount = Number(
              spotlightTicket.checkedInCount ?? (spotlightTicket.status === 'used' ? qty : 0)
            );
            const avatarSrc = spotlightTicket.holderAvatar || userAvatar || '';
            const categoryLabel = spotlightTicket.eventCategory || info?.category || 'General';
            const totalValue =
              spotlightTicket.totalPrice ?? Number(spotlightTicket.unitPrice || 0) * qty;
            const spotlightEnded = isEventEnded(
              spotlightTicket.eventDate,
              spotlightTicket.eventEndDate,
              spotlightTicket.eventEndTime
            );
            const scanActive =
              spotlightTicket.status !== 'cancelled' &&
              spotlightTicket.status !== 'used' &&
              !spotlightEnded;
            return (
              <motion.div
                key="spotlight-modal-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
                onClick={closeSpotlight}
              >
                <motion.div
                  initial={{ opacity: 0, y: 20, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 16, scale: 0.96 }}
                  transition={{ duration: 0.24, ease: EASE_SMOOTH }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl border de-modal p-5 sm:p-6 pb-safe space-y-5 max-h-[92dvh] overflow-y-auto"
                >
                <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--surface-border)] mx-auto" />
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={closeSpotlight}
                      className="w-11 h-11 sm:w-9 sm:h-9 rounded-xl de-surface-subtle border flex items-center justify-center shrink-0 hover:border-[var(--accent)]"
                      aria-label="Back to tickets"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono uppercase tracking-[0.2em] de-text-accent">
                        TEAM DYNAMIC · Digital Gate Pass
                      </div>
                      <h3 className="font-display text-lg sm:text-xl font-bold mt-0.5 truncate">
                        {spotlightTicket.eventTitle}
                      </h3>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={closeSpotlight}
                    className="w-11 h-11 sm:w-9 sm:h-9 rounded-xl de-surface-subtle border hover:border-[var(--accent)] shrink-0 flex items-center justify-center"
                    aria-label="Close pass spotlight"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Holder Avatar + BOLD Name FIRST */}
                <div className="flex items-center gap-4 p-4 rounded-2xl de-surface-subtle border">
                  <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-[var(--accent)]/60 de-surface flex items-center justify-center shrink-0">
                    {avatarSrc ? (
                      <img
                        src={resolveMediaUrl(avatarSrc)}
                        alt={spotlightTicket.holderName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="font-display font-bold text-lg de-text-accent">
                        {getInitials(spotlightTicket.holderName)}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[10px] font-mono uppercase tracking-[0.18em] de-text-accent">
                      Ticket Holder
                    </div>
                    <div className="font-display text-2xl font-extrabold text-[var(--text-primary)] truncate">
                      {spotlightTicket.holderName}
                    </div>
                    <div className="text-xs font-mono text-[var(--text-secondary)] mt-0.5">
                      {qty} {qty === 1 ? 'Ticket' : 'Tickets'} · {checkedInCount}/{qty} Checked In
                    </div>
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl de-surface-subtle border flex flex-col items-center gap-3">
                  <div className="relative max-w-full flex justify-center rounded-2xl overflow-hidden">
                    <QrCodeGraphic
                      value={spotlightTicket.qrPayload || spotlightTicket.ticketCode}
                      size={200}
                    />
                    {scanActive && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 animate-qr-scan"
                      >
                        <div className="h-[2px] w-full bg-gradient-to-r from-transparent via-[var(--accent)] to-transparent shadow-[0_0_10px_var(--accent)]" />
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(spotlightTicket.ticketCode)}
                    className="font-mono text-base font-bold de-text-accent tracking-wider inline-flex items-center gap-2"
                  >
                    {spotlightTicket.ticketCode}
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  {spotlightTicket.status === 'cancelled' ? (
                    <div className="flex items-center gap-1.5 text-xs text-red-500 font-semibold">
                      <AlertTriangle className="w-4 h-4" />
                      CANCELLED PASS
                      {spotlightTicket.cancelReason ? `: ${spotlightTicket.cancelReason}` : ''}
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-xs text-emerald-500">
                      <ShieldCheck className="w-4 h-4" />
                      TEAM DYNAMIC cryptographically signed QR pass
                    </div>
                  )}
                </div>

                {/* Official Sponsors Section in Spotlight Gate Pass */}
                {Array.isArray(spotlightTicket.sponsors) && spotlightTicket.sponsors.length > 0 && (
                  <div className="rounded-2xl border border-[var(--surface-border)] de-surface-subtle p-4 space-y-2.5">
                    <div className="text-[10px] font-mono uppercase tracking-[0.18em] de-text-accent font-bold">
                      Sponsored By
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {spotlightTicket.sponsors.map((sp) => (
                        <div
                          key={sp.sponsorId}
                          className="flex items-center gap-2.5 p-2.5 rounded-xl border border-[var(--surface-border)] bg-[var(--surface-canvas)]/70"
                        >
                          {sp.logoUrl && (
                            <img
                              src={resolveMediaUrl(sp.logoUrl)}
                              alt={sp.name}
                              className="w-9 h-9 rounded-lg object-cover border border-white/10 shrink-0"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                              {sp.name}
                            </div>
                            <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
                              {sp.tier} sponsor
                            </div>
                            {sp.promoOffer && (
                              <div className="text-[11px] de-text-accent truncate mt-0.5">
                                {sp.promoOffer}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Exact Real Info Encoded Inside QR (NO EMAIL ADDRESS) */}
                <div className="rounded-2xl border de-surface-subtle p-4 space-y-2.5 text-xs">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                    Embedded QR Verification Data
                  </div>
                  <div className="grid grid-cols-2 gap-y-2.5 gap-x-4">
                    <div>
                      <span className="text-[var(--text-muted)] block">Holder</span>
                      <span className="font-bold text-[var(--text-primary)]">
                        {info?.holderName || spotlightTicket.holderName}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)] block">Phone</span>
                      <span className="font-mono text-[var(--text-secondary)] truncate block">
                        {info?.holderPhone || spotlightTicket.holderPhone}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)] block">Ticket Quantity</span>
                      <span className="font-semibold text-[var(--text-primary)]">
                        {qty} {qty === 1 ? 'Ticket' : 'Tickets'} ({checkedInCount}/{qty} checked in)
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)] block">Ticket Category</span>
                      <span className="font-semibold text-[var(--text-primary)]">
                        {categoryLabel}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)] block">Starts</span>
                      <span className="font-medium text-[var(--text-primary)]">
                        {sched.startLabel}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)] block">Ends</span>
                      <span className="font-medium text-[var(--text-primary)]">
                        {sched.endLabel}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)] block">Venue &amp; City</span>
                      <span className="font-medium text-[var(--text-primary)]">
                        {info?.venue || spotlightTicket.eventVenue} (
                        {info?.city || spotlightTicket.eventCity || 'Addis Ababa'})
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--text-muted)] block">Order &amp; Total Value</span>
                      <span className="font-mono de-text-accent">
                        {info?.orderNumber ||
                          spotlightTicket.orderNumber ||
                          spotlightTicket.orderId}{' '}
                        · {formatMoney(totalValue, spotlightTicket.currency)}
                      </span>
                    </div>
                  </div>
                  {info?.sig && (
                    <div className="pt-2 border-t border-[var(--surface-border)] flex items-center justify-between font-mono text-[11px] text-[var(--text-muted)]">
                      <span>HMAC Signature</span>
                      <span className="text-[var(--text-secondary)]">{info.sig}</span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    disabled={exportingKey === `png-${spotlightTicket.id}`}
                    onClick={() => handleDownloadPng(spotlightTicket)}
                    className="min-h-[44px] px-4 rounded-xl de-bg-accent font-semibold text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Download className="w-4 h-4" />
                    {exportingKey === `png-${spotlightTicket.id}` ? 'Saving...' : 'PNG Pass'}
                  </button>
                  <button
                    type="button"
                    disabled={exportingKey === `pdf-${spotlightTicket.id}`}
                    onClick={() => handleDownloadPdf(spotlightTicket)}
                    className="min-h-[44px] px-4 rounded-xl border border-[var(--surface-border)] hover:border-[var(--accent)] font-semibold text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <FileDown className="w-4 h-4 de-text-accent" />
                    {exportingKey === `pdf-${spotlightTicket.id}` ? 'Saving...' : 'PDF Pass'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleShare(spotlightTicket)}
                    className="min-h-[44px] px-4 rounded-xl border border-[var(--surface-border)] hover:border-[var(--accent)] font-semibold text-xs inline-flex items-center justify-center gap-1.5"
                  >
                    <Share2 className="w-4 h-4 de-text-accent" />
                    Share
                  </button>
                </div>
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>

      <AnimatePresence>
        {previewProof && (
          <motion.div
            key="proof-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setPreviewProof(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.22, ease: EASE_SMOOTH }}
              className="max-w-xl w-full de-modal border rounded-t-3xl sm:rounded-3xl p-5 pb-safe space-y-3 max-h-[92dvh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--surface-border)] mx-auto" />
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono uppercase text-[var(--text-muted)]">
                  Submitted Payment Proof
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewProof(null)}
                  className="min-h-[44px] sm:min-h-[34px] text-xs font-semibold px-3.5 rounded-xl de-surface-subtle border hover:border-[var(--accent)]"
                >
                  Close
                </button>
              </div>
              {previewProof.toLowerCase().endsWith('.pdf') ? (
                <iframe
                  src={resolveMediaUrl(previewProof)}
                  title="Payment Proof PDF"
                  className="w-full h-96 rounded-xl bg-white"
                />
              ) : (
                <img
                  src={resolveMediaUrl(previewProof)}
                  alt="Submitted Payment Proof"
                  className="w-full max-h-[70vh] object-contain rounded-xl bg-black"
                />
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
