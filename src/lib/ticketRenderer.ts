import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import { DigitalTicket, PlatformSettings } from '../types';
import {
  formatEventSchedule,
  formatMoney,
  getInitials,
  isEventEnded,
  resolveMediaUrl,
} from './media';
import { isValidHexColor } from './themes';

export const TICKET_4K_WIDTH = 3840;
export const TICKET_4K_HEIGHT = 2160;

export interface ParsedQrInfo {
  platform?: string;
  brand?: string;
  ticketCode?: string;
  orderNumber?: string;
  status?: string;
  validityStatus?: string;
  paymentStatus?: string;
  holderName?: string;
  holderPhone?: string;
  event?: string;
  category?: string;
  quantity?: number;
  checkedInCount?: number;
  startDate?: string;
  startTime?: string;
  endDate?: string;
  endTime?: string;
  venue?: string;
  city?: string;
  organizer?: string;
  price?: string;
  issuedAt?: string;
  cancelledAt?: string;
  sig?: string;
}

export function parseQrPayload(payload?: string): ParsedQrInfo | null {
  if (!payload || !payload.startsWith('{')) return null;
  try {
    return JSON.parse(payload) as ParsedQrInfo;
  } catch {
    return null;
  }
}

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  const scale = Math.max(dw / iw, dh / ih);
  const sw = dw / scale;
  const sh = dh / scale;
  const sx = (iw - sw) / 2;
  const sy = (ih - sh) / 2;

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    let last = lines[maxLines - 1];
    while (last.length > 4 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1);
    }
    lines[maxLines - 1] = `${last}…`;
  }
  return lines;
}

/**
 * Renders an Ultra-HD 4K (3840 x 2160) digital ticket pass with holder profile photo,
 * bold holder full name FIRST, consolidated group admission quantity, TEAM DYNAMIC branding,
 * zero email address exposure, and high-EC scannable QR stub.
 */
export async function renderTicket4KCanvas(
  tkt: DigitalTicket,
  settings?: Partial<PlatformSettings>,
  fallbackAvatar?: string
): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = TICKET_4K_WIDTH;
  canvas.height = TICKET_4K_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready.catch(() => {});
  }

  const accent = isValidHexColor(settings?.brandAccentColor)
    ? settings!.brandAccentColor!
    : '#F59E0B';

  const schedule = formatEventSchedule(
    tkt.eventDate,
    tkt.eventTime,
    tkt.eventEndDate,
    tkt.eventEndTime
  );
  const ended = isEventEnded(tkt.eventDate, tkt.eventEndDate, tkt.eventEndTime);
  const parsed = parseQrPayload(tkt.qrPayload);

  const qty = Math.max(1, Number(tkt.quantity || 1));
  const checkedInCount = Number(tkt.checkedInCount ?? (tkt.status === 'used' ? qty : 0));
  const categoryLabel = tkt.eventCategory || parsed?.category || 'General Admission';
  const totalAmount = tkt.totalPrice ?? Number(tkt.unitPrice || 0) * qty;
  const avatarSource = tkt.holderAvatar || fallbackAvatar || '';

  // 1. Deep Obsidian Canvas Base
  ctx.fillStyle = '#07070A';
  ctx.fillRect(0, 0, TICKET_4K_WIDTH, TICKET_4K_HEIGHT);

  const radial = ctx.createRadialGradient(880, 420, 60, 880, 420, 1900);
  radial.addColorStop(0, `${accent}24`);
  radial.addColorStop(0.5, `${accent}0A`);
  radial.addColorStop(1, 'rgba(7, 7, 10, 0)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, TICKET_4K_WIDTH, TICKET_4K_HEIGHT);

  // Outer card surface
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(72, 72, TICKET_4K_WIDTH - 144, TICKET_4K_HEIGHT - 144, 64);
  ctx.fillStyle = '#0D0D13';
  ctx.fill();
  ctx.clip();

  // Architectural diagonal pattern
  ctx.strokeStyle = `${accent}10`;
  ctx.lineWidth = 3;
  for (let x = -2160; x < 2700; x += 96) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 2160, 2160);
    ctx.stroke();
  }

  // Left accent spine
  const spineGrad = ctx.createLinearGradient(0, 72, 0, TICKET_4K_HEIGHT - 72);
  spineGrad.addColorStop(0, accent);
  spineGrad.addColorStop(0.55, '#FDE68A');
  spineGrad.addColorStop(1, accent);
  ctx.fillStyle = spineGrad;
  ctx.fillRect(72, 72, 44, TICKET_4K_HEIGHT - 144);
  ctx.restore();

  ctx.strokeStyle = `${accent}66`;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(72, 72, TICKET_4K_WIDTH - 144, TICKET_4K_HEIGHT - 144, 64);
  ctx.stroke();

  // 2. Load Event Poster, Holder Profile Avatar, Brand Logo & Sponsor Logos concurrently
  const ticketSponsors = Array.isArray(tkt.sponsors) ? tkt.sponsors.slice(0, 3) : [];
  const leadSponsor = ticketSponsors[0];
  const sponsorTint = leadSponsor?.accentColor && /^#[0-9a-fA-F]{6}$/.test(leadSponsor.accentColor) ? leadSponsor.accentColor : accent;

  const [posterImg, avatarImg, customLogoImg, ...sponsorImgs] = await Promise.all([
    loadImageSafe(resolveMediaUrl(tkt.eventPosterUrl)),
    avatarSource ? loadImageSafe(resolveMediaUrl(avatarSource)) : Promise.resolve(null),
    settings?.brandLogoUrl ? loadImageSafe(resolveMediaUrl(settings.brandLogoUrl)) : Promise.resolve(null),
    ...ticketSponsors.map((sp) => (sp.logoUrl ? loadImageSafe(resolveMediaUrl(sp.logoUrl)) : Promise.resolve(null))),
  ]);

  if (leadSponsor) {
    const spGlow = ctx.createRadialGradient(2320, 260, 40, 2320, 260, 920);
    spGlow.addColorStop(0, `${sponsorTint}22`);
    spGlow.addColorStop(1, 'rgba(13, 13, 19, 0)');
    ctx.fillStyle = spGlow;
    ctx.fillRect(72, 72, 2588, 700);
  }

  // Top Brand Row (TEAM DYNAMIC + Platform Name)
  if (customLogoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(188, 152, 76, 76, 18);
    ctx.clip();
    drawImageCover(ctx, customLogoImg, 188, 152, 76, 76);
    ctx.restore();
  } else {
    ctx.fillStyle = '#18181F';
    ctx.strokeStyle = `${accent}80`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(188, 152, 76, 76, 18);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#FAFAFA';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(210, 172);
    ctx.lineTo(228, 172);
    ctx.arc(228, 190, 18, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(210, 208);
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(228, 190, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = accent;
  ctx.font = '700 36px "JetBrains Mono", monospace';
  ctx.fillText(
    `TEAM DYNAMIC  ·  ${(settings?.platformName || 'Dynamic Atelier').toUpperCase()}  ·  OFFICIAL PASS`,
    288,
    202
  );

  // Top-right Header Sponsor Seal when present
  if (leadSponsor && (leadSponsor.placement === 'header_seal' || leadSponsor.placement === 'both')) {
    const sealW = 540;
    const sealX = 2530 - sealW;
    const sealY = 138;
    ctx.fillStyle = `${sponsorTint}18`;
    ctx.strokeStyle = `${sponsorTint}70`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(sealX, sealY, sealW, 96, 24);
    ctx.fill();
    ctx.stroke();

    if (sponsorImgs[0]) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(sealX + 16, sealY + 14, 68, 68, 16);
      ctx.clip();
      drawImageCover(ctx, sponsorImgs[0], sealX + 16, sealY + 14, 68, 68);
      ctx.restore();
    }

    ctx.fillStyle = sponsorTint;
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillText('SPONSORED BY', sealX + 102, sealY + 42);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 32px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(wrapTextLines(ctx, leadSponsor.name, sealW - 122, 1)[0] || leadSponsor.name, sealX + 102, sealY + 78);
  }

  // 3. HERO TICKET HOLDER IDENTITY CARD (FIRST & BOLDEST PERSONAL INFO — NO EMAIL)
  ctx.fillStyle = '#14141D';
  ctx.strokeStyle = `${accent}55`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(188, 268, 2342, 260, 40);
  ctx.fill();
  ctx.stroke();

  const avSize = 188;
  const avX = 224;
  const avY = 304;
  if (avatarImg) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(avX, avY, avSize, avSize, 94);
    ctx.clip();
    drawImageCover(ctx, avatarImg, avX, avY, avSize, avSize);
    ctx.restore();
  } else {
    ctx.fillStyle = `${accent}22`;
    ctx.beginPath();
    ctx.roundRect(avX, avY, avSize, avSize, 94);
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.font = '800 68px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(getInitials(tkt.holderName), avX + avSize / 2, avY + 116);
    ctx.textAlign = 'left';
  }
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.roundRect(avX, avY, avSize, avSize, 94);
  ctx.stroke();

  const holderTextX = 456;
  ctx.fillStyle = accent;
  ctx.font = '700 30px "JetBrains Mono", monospace';
  ctx.fillText('VERIFIED TICKET HOLDER', holderTextX, 340);

  // Holder Full Name in BOLD prominent display
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 84px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
  const holderLine = wrapTextLines(ctx, tkt.holderName, 1460, 1)[0] || tkt.holderName;
  ctx.fillText(holderLine, holderTextX, 428);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '600 34px "JetBrains Mono", monospace';
  ctx.fillText(
    `REF ${tkt.orderNumber || tkt.orderId}${tkt.holderPhone ? `  ·  ${tkt.holderPhone}` : ''}`,
    holderTextX,
    490
  );

  // Right-side Admission Quantity pill inside Holder card
  ctx.fillStyle = `${accent}20`;
  ctx.strokeStyle = `${accent}70`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(2020, 314, 464, 168, 32);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = '700 28px "JetBrains Mono", monospace';
  ctx.fillText('GROUP ADMISSION', 2252, 368);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 58px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`${qty} ${qty === 1 ? 'TICKET' : 'TICKETS'}`, 2252, 434);
  ctx.fillStyle = '#D4D4D8';
  ctx.font = '600 26px "JetBrains Mono", monospace';
  ctx.fillText(`${checkedInCount}/${qty} CHECKED IN`, 2252, 470);
  ctx.textAlign = 'left';

  // 4. Event Poster + Event Title + Category Row
  const posterSize = 350;
  const posterX = 188;
  const posterY = 576;
  const evtTextX = posterImg ? posterX + posterSize + 72 : 188;
  const evtMaxWidth = 2530 - evtTextX;

  if (posterImg) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(posterX, posterY, posterSize, posterSize, 36);
    ctx.clip();
    drawImageCover(ctx, posterImg, posterX, posterY, posterSize, posterSize);
    ctx.restore();

    ctx.strokeStyle = `${accent}77`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(posterX, posterY, posterSize, posterSize, 36);
    ctx.stroke();
  }

  ctx.fillStyle = accent;
  ctx.font = '700 32px "JetBrains Mono", monospace';
  ctx.fillText(
    `${categoryLabel.toUpperCase()}  ·  ${(tkt.organizerName && tkt.organizerName !== 'DYNAMIC EVENTS' ? tkt.organizerName : 'TEAM DYNAMIC').toUpperCase()}`,
    evtTextX,
    632
  );

  ctx.fillStyle = '#FAFAFA';
  ctx.font = '800 84px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
  const titleLines = wrapTextLines(ctx, tkt.eventTitle, evtMaxWidth, 2);
  titleLines.forEach((line, i) => {
    ctx.fillText(line, evtTextX, 738 + i * 98);
  });

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '600 36px "Plus Jakarta Sans", sans-serif';
  const venueStr = `${tkt.eventVenue}${tkt.eventCity ? `, ${tkt.eventCity}` : ''}`;
  ctx.fillText(
    wrapTextLines(ctx, venueStr, evtMaxWidth, 1)[0] || venueStr,
    evtTextX,
    titleLines.length > 1 ? 904 : 834
  );

  // 5. Schedule Start & End Cards
  const cardTop = 980;
  const cardHeight = 250;
  const cardWidth = 1145;

  [
    { x: 188, label: 'EVENT STARTS', value: schedule.startLabel },
    { x: 1385, label: 'EVENT ENDS', value: schedule.endLabel },
  ].forEach((card) => {
    ctx.fillStyle = '#14141C';
    ctx.strokeStyle = '#272733';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(card.x, cardTop, cardWidth, cardHeight, 32);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.font = '700 30px "JetBrains Mono", monospace';
    ctx.fillText(card.label, card.x + 48, cardTop + 74);

    ctx.fillStyle = '#FAFAFA';
    ctx.font = '700 48px "Plus Jakarta Sans", sans-serif';
    const line = wrapTextLines(ctx, card.value, cardWidth - 96, 2);
    line.forEach((txt, idx) => {
      ctx.fillText(txt, card.x + 48, cardTop + 148 + idx * 58);
    });
  });

  // 6. Ticket Category, Total Value & Issuance Metadata
  const metaTop = 1316;
  ctx.fillStyle = '#71717A';
  ctx.font = '700 30px "JetBrains Mono", monospace';
  ctx.fillText('TICKET CATEGORY & PASS VALUE', 188, metaTop);
  ctx.fillText('ISSUANCE & PAYMENT STATUS', 1385, metaTop);

  ctx.fillStyle = '#FAFAFA';
  ctx.font = '700 46px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `${categoryLabel} · ${qty}x · ${formatMoney(totalAmount, tkt.currency)}`,
    188,
    metaTop + 70
  );
  ctx.fillText(
    `APPROVED · ${new Date(tkt.issuedAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}`,
    1385,
    metaTop + 70
  );

  // 6b. Engraved Sponsor Identity Plate (never overlaps QR stub)
  if (ticketSponsors.length > 0) {
    const spPlateY = 1418;
    ctx.fillStyle = '#12121A';
    ctx.strokeStyle = `${sponsorTint}55`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(188, spPlateY, 2342, 114, 28);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = sponsorTint;
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.fillText('OFFICIAL PASS SPONSORS', 228, spPlateY + 42);
    if (leadSponsor?.promoOffer) {
      ctx.fillStyle = '#D4D4D8';
      ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(wrapTextLines(ctx, `PASS HOLDER PERK: ${leadSponsor.promoOffer}`, 1150, 1)[0] || '', 228, spPlateY + 84);
    } else if (leadSponsor?.tagline) {
      ctx.fillStyle = '#A1A1AA';
      ctx.font = '600 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(wrapTextLines(ctx, leadSponsor.tagline, 1150, 1)[0] || '', 228, spPlateY + 84);
    }

    let badgeX = 1420;
    ticketSponsors.forEach((sp, sIdx) => {
      const spImg = sponsorImgs[sIdx];
      const spColor = sp.accentColor && /^#[0-9a-fA-F]{6}$/.test(sp.accentColor) ? sp.accentColor : accent;
      ctx.fillStyle = `${spColor}18`;
      ctx.strokeStyle = `${spColor}66`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(badgeX, spPlateY + 20, 340, 74, 18);
      ctx.fill();
      ctx.stroke();

      if (spImg) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(badgeX + 12, spPlateY + 29, 56, 56, 12);
        ctx.clip();
        drawImageCover(ctx, spImg, badgeX + 12, spPlateY + 29, 56, 56);
        ctx.restore();
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(wrapTextLines(ctx, sp.name, 240, 1)[0] || sp.name, badgeX + 80, spPlateY + 56);
      ctx.fillStyle = spColor;
      ctx.font = '700 18px "JetBrains Mono", monospace';
      ctx.fillText(String(sp.tier || 'partner').toUpperCase(), badgeX + 80, spPlateY + 82);
      badgeX += 360;
    });
  }

  // 7. Bottom Serial Plate
  ctx.fillStyle = '#14141C';
  ctx.strokeStyle = `${accent}60`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(188, 1560, 2342, 340, 40);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#71717A';
  ctx.font = '700 32px "JetBrains Mono", monospace';
  ctx.fillText('UNIQUE TICKET SERIAL', 248, 1648);
  ctx.fillText('CRYPTOGRAPHIC HMAC PROOF', 1420, 1648);

  ctx.fillStyle = accent;
  ctx.font = '700 84px "JetBrains Mono", monospace';
  ctx.fillText(tkt.ticketCode, 248, 1775);

  ctx.fillStyle = '#E4E4E7';
  ctx.font = '600 44px "JetBrains Mono", monospace';
  ctx.fillText(
    parsed?.sig ? parsed.sig.toUpperCase() : 'VERIFIED-2026',
    1420,
    1768
  );

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '700 32px "JetBrains Mono", monospace';
  ctx.fillText('TEAM DYNAMIC  ·  © 2026 TEAM DYNAMIC', 248, 1858);

  // 8. Perforated Stub Divider + Punch Notches
  const dividerX = 2660;
  ctx.save();
  ctx.setLineDash([28, 28]);
  ctx.strokeStyle = `${accent}70`;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(dividerX, 148);
  ctx.lineTo(dividerX, TICKET_4K_HEIGHT - 148);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#07070A';
  ctx.beginPath();
  ctx.arc(dividerX, 72, 64, 0, Math.PI * 2);
  ctx.arc(dividerX, TICKET_4K_HEIGHT - 72, 64, 0, Math.PI * 2);
  ctx.fill();

  // 9. Right High-Resolution Scannable QR Gate Stub
  const qrCanvas = document.createElement('canvas');
  await QRCode.toCanvas(qrCanvas, tkt.qrPayload || tkt.ticketCode, {
    width: 820,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: { dark: '#09090B', light: '#FFFFFF' },
  });

  const qrBoxSize = 880;
  const qrBoxX = 2794;
  const qrBoxY = 340;

  ctx.textAlign = 'center';
  const stubCenterX = qrBoxX + qrBoxSize / 2;

  ctx.fillStyle = accent;
  ctx.font = '700 30px "JetBrains Mono", monospace';
  ctx.fillText('PASS HOLDER', stubCenterX, 200);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 50px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(wrapTextLines(ctx, tkt.holderName, 860, 1)[0] || tkt.holderName, stubCenterX, 268);

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 52);
  ctx.fill();
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(qrCanvas, qrBoxX + 30, qrBoxY + 30, 820, 820);
  ctx.restore();

  ctx.fillStyle = '#E4E4E7';
  ctx.font = '700 38px "JetBrains Mono", monospace';
  ctx.fillText('SCAN QR AT EVENT GATE', stubCenterX, 1340);

  const statusLabel =
    tkt.status === 'cancelled'
      ? 'CANCELLED PASS'
      : tkt.status === 'used' || checkedInCount >= qty
        ? 'USED · CHECKED IN'
        : checkedInCount > 0
          ? `PARTIAL (${checkedInCount}/${qty})`
          : ended
            ? 'EVENT CONCLUDED'
            : 'VALID ENTRY PASS';
  const statusColor =
    tkt.status === 'cancelled'
      ? '#EF4444'
      : tkt.status === 'used' || checkedInCount >= qty || ended
        ? '#A1A1AA'
        : checkedInCount > 0
          ? '#F59E0B'
          : '#10B981';

  ctx.fillStyle = `${statusColor}20`;
  ctx.strokeStyle = `${statusColor}88`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(stubCenterX - 360, 1410, 720, 118, 32);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = statusColor;
  ctx.font = '700 46px "JetBrains Mono", monospace';
  ctx.fillText(statusLabel, stubCenterX, 1486);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '600 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Admits ${qty} ${qty === 1 ? 'Guest' : 'Guests'}`, stubCenterX, 1656);

  ctx.fillStyle = accent;
  ctx.font = '700 34px "JetBrains Mono", monospace';
  ctx.fillText('TEAM DYNAMIC', stubCenterX, 1726);

  ctx.textAlign = 'left';
  return canvas;
}

export async function downloadTicketPng4K(
  tkt: DigitalTicket,
  settings?: Partial<PlatformSettings>,
  fallbackAvatar?: string
): Promise<void> {
  const canvas = await renderTicket4KCanvas(tkt, settings, fallbackAvatar);
  const url = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = url;
  link.download = `${tkt.ticketCode}-pass.png`;
  link.click();
}

export async function downloadTicketPdf4K(
  tkt: DigitalTicket,
  settings?: Partial<PlatformSettings>,
  fallbackAvatar?: string
): Promise<void> {
  const canvas = await renderTicket4KCanvas(tkt, settings, fallbackAvatar);
  const imgData = canvas.toDataURL('image/png', 1.0);

  // Print-ready 16:9 high-DPI layout (13.333 x 7.5 in at 288 DPI effective resolution from 3840x2160)
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: [960, 540],
    compress: true,
    precision: 16,
  });

  pdf.addImage(imgData, 'PNG', 0, 0, 960, 540, undefined, 'SLOW');
  pdf.save(`${tkt.ticketCode}-4k-print-pass.pdf`);
}

export async function shareTicketPass(tkt: DigitalTicket): Promise<'shared' | 'copied'> {
  const schedule = formatEventSchedule(
    tkt.eventDate,
    tkt.eventTime,
    tkt.eventEndDate,
    tkt.eventEndTime
  );
  const qty = Math.max(1, Number(tkt.quantity || 1));
  const text = `${tkt.eventTitle} — Verified TEAM DYNAMIC Pass (${tkt.ticketCode})\nHolder: ${tkt.holderName}\nTickets: ${qty}\nSchedule: ${schedule.rangeLabel}\nVenue: ${tkt.eventVenue}${tkt.eventCity ? `, ${tkt.eventCity}` : ''}`;

  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({
        title: `${tkt.eventTitle} · ${tkt.ticketCode}`,
        text,
        url: window.location.href,
      });
      return 'shared';
    } catch {
      // fall through to clipboard copy if user dismissed or unavailable
    }
  }

  await navigator.clipboard?.writeText(text).catch(() => {});
  return 'copied';
}
