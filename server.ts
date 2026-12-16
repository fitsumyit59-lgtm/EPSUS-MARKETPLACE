import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import compression from 'compression';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { adminAuth } from './src/lib/firebase-admin.ts';
import {
  DeploymentVerificationReport,
  MediaAssetRecord,
  MigrationRecord,
  TARGET_SCHEMA_VERSION,
  createVerifiedBackupSnapshot,
  ensureScheduledAutoBackup,
  ensureStorageDirectories,
  listBackupSnapshots,
  loadDatabaseWithRecovery,
  mirrorUploadedFile,
  resolveSafeSnapshotPath,
  resolveStoragePaths,
  runDeploymentVerification,
  runSafeDatabaseMigrations,
  syncPersistentMediaStore,
  verifyBackupSnapshotFile,
} from './src/server/backbone.ts';

const app = express();
const PORT = Number(process.env.PORT || 3000);
const BOOTSTRAPPED_ADMIN_EMAIL = 'fitsumyit59@gmail.com';

app.set('trust proxy', true);
app.use(
  compression({
    threshold: 1024,
    filter: (req, res) => {
      if (req.path === '/api/realtime/stream') return false;
      return compression.filter(req, res);
    },
  })
);
app.use(express.json({ limit: '25mb' }));

// Baseline security headers & same-origin guard for cookie-authenticated mutations
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) &&
    req.headers.origin &&
    !req.headers.authorization
  ) {
    try {
      const originHost = new URL(String(req.headers.origin)).host;
      const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
      if (expectedHost && originHost !== expectedHost) {
        return res.status(403).json({ error: 'Cross-origin mutation blocked.' });
      }
    } catch {
      return res.status(403).json({ error: 'Invalid request origin.' });
    }
  }
  next();
});

// ---------------------------------------------------------------------------
// Types & Persistent Storage Engine
// ---------------------------------------------------------------------------
interface StoredUser {
  id: string;
  fullName: string;
  username: string;
  email: string;
  phone: string;
  passwordHash: string;
  salt: string;
  role: 'user' | 'admin';
  status: 'active' | 'suspended';
  emailVerified: boolean;
  phoneVerified: boolean;
  verificationCodeHash?: string | null;
  verificationExpiresAt?: string | null;
  resetCodeHash?: string | null;
  resetExpiresAt?: string | null;
  avatar: string;
  bio: string;
  city: string;
  preferences: {
    theme: 'dark' | 'light';
    themePreset?: string | null;
    accentColor?: string | null;
    followPlatformDefault?: boolean;
    emailNotifications: boolean;
  };
  createdAt: string;
  lastActiveAt: string;
  passwordLastUpdatedAt?: string;
}

const ALLOWED_THEME_PRESETS = new Set([
  'dynamic-original',
  'midnight-black',
  'neon-future',
  'pure-minimal',
  'luxury-gold',
  'cyberpunk',
  'aurora',
]);
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function sanitizeThemePreset(val: unknown): string | null {
  const s = String(val || '').trim();
  return ALLOWED_THEME_PRESETS.has(s) ? s : null;
}

function sanitizeHexColor(val: unknown): string | null {
  const s = String(val || '').trim();
  return HEX_COLOR_RE.test(s) ? s.toUpperCase() : null;
}

function sanitizeBrandLogoUrl(val: unknown): string {
  const s = String(val || '').trim().slice(0, 500);
  if (!s) return '';
  if (s.startsWith('/uploads/') || s.startsWith('/media/') || s.startsWith('https://')) {
    return s;
  }
  return '';
}

function sanitizeEventMediaUrl(val: unknown): string {
  const s = String(val || '').trim().slice(0, 600);
  if (!s) return '';
  if (s.startsWith('/uploads/') || s.startsWith('/media/') || s.startsWith('https://')) {
    return s;
  }
  return '';
}

interface StoredSession {
  tokenHash: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
}

interface DatabaseSchema {
  schemaVersion?: number;
  environment?: string;
  migrationHistory?: MigrationRecord[];
  mediaAssets?: MediaAssetRecord[];
  ticketSecret: string;
  users: StoredUser[];
  sessions: StoredSession[];
  events: any[];
  categories?: any[];
  audiences?: any[];
  passwordRecoveryRequests?: any[];
  paymentMethods: any[];
  orders: any[];
  tickets: any[];
  memories: any[];
  memoryComments: any[];
  notifications: any[];
  announcements: any[];
  platformSettings: {
    platformName: string;
    tagline: string;
    currency: string;
    supportEmail: string;
    supportPhone: string;
    allowMemoriesUploads: boolean;
    requireVerificationToBuy: boolean;
    maintenanceMode: boolean;
    maxTicketsPerOrder: number;
    defaultThemePreset?: string;
    defaultColorMode?: 'dark' | 'light';
    enabledThemes?: string[];
    brandAccentColor?: string;
    brandLogoUrl?: string;
    heroBannerMessage?: string;
    dashboardVideoEnabled?: boolean;
    dashboardVideoUrl?: string;
    dashboardVideoPosterUrl?: string;
    dashboardVideoLibrary?: Array<{
      id: string;
      url: string;
      posterUrl?: string;
      title: string;
      createdAt: string;
      isActive?: boolean;
    }>;
    updatedAt: string;
  };
  activityLogs: any[];
}

const STORAGE_PATHS = resolveStoragePaths();
const DATA_DIR = STORAGE_PATHS.dataDir;
const DB_PATH = STORAGE_PATHS.dbPath;
const DB_BAK_PATH = STORAGE_PATHS.dbBakPath;
let latestVerificationReport: DeploymentVerificationReport | null = null;

function hashPassword(password: string, salt?: string): { salt: string; passwordHash: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const passwordHash = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { salt: actualSalt, passwordHash };
}

function verifyPassword(password: string, user: StoredUser): boolean {
  if (!user.salt || !user.passwordHash) return false;
  try {
    const derived = crypto.scryptSync(password, user.salt, 64);
    const stored = Buffer.from(user.passwordHash, 'hex');
    if (derived.length !== stored.length) return false;
    return crypto.timingSafeEqual(derived, stored);
  } catch {
    return false;
  }
}

function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function cleanUser(user: StoredUser) {
  return {
    id: user.id,
    fullName: user.fullName,
    username: user.username,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
    emailVerified: user.emailVerified,
    phoneVerified: user.phoneVerified,
    avatar: user.avatar,
    bio: user.bio,
    city: user.city,
    preferences: {
      theme: user.preferences?.theme === 'light' ? 'light' : 'dark',
      themePreset: sanitizeThemePreset(user.preferences?.themePreset),
      accentColor: sanitizeHexColor(user.preferences?.accentColor),
      followPlatformDefault: Boolean(user.preferences?.followPlatformDefault),
      emailNotifications: user.preferences?.emailNotifications !== false,
    },
    createdAt: user.createdAt,
    lastActiveAt: user.lastActiveAt,
    passwordLastUpdatedAt: user.passwordLastUpdatedAt || user.createdAt,
  };
}

const DEFAULT_CATEGORIES = [
  'Music & Concerts',
  'Tech & Innovation',
  'Art & Culture',
  'Sports & Fitness',
  'Business & Gala',
  'Festivals & Nightlife',
  'Workshops',
];

const DEFAULT_AUDIENCES = [
  { name: 'Everyone / Open to All', description: 'Open to the general public and all guests.' },
  { name: 'EPSU Students', description: 'Exclusively curated for EPSU students and campus members.' },
  { name: 'University Students', description: 'For college and university students.' },
  { name: 'Professionals & Founders', description: 'Industry builders, founders, and executives.' },
  { name: 'Members & VIP Guests', description: 'Registered community members and invited guests.' },
];

function cleanRecoveryRequest(reqObj: any) {
  return {
    id: reqObj.id,
    userId: reqObj.userId,
    userName: reqObj.userName,
    userUsername: reqObj.userUsername,
    userEmail: reqObj.userEmail,
    userPhone: reqObj.userPhone || '',
    status: reqObj.status,
    requestedAt: reqObj.requestedAt,
    expiresAt: reqObj.expiresAt,
    reviewedBy: reqObj.reviewedBy,
    reviewedByName: reqObj.reviewedByName,
    reviewedAt: reqObj.reviewedAt,
    reviewNote: reqObj.reviewNote,
    ...(reqObj.status === 'approved' && reqObj.approvalCode
      ? { approvalCode: reqObj.approvalCode }
      : {}),
  };
}

function addDaysIso(days: number): string {
  const d = new Date(Date.now() + days * 86400000);
  return d.toISOString().split('T')[0];
}

function createInitialDb(): DatabaseSchema {
  const nowIso = new Date().toISOString();
  const envAdminPassword = (process.env.ADMIN_INITIAL_PASSWORD || '').trim();
  const adminCreds = envAdminPassword
    ? hashPassword(envAdminPassword)
    : {
        salt: 'fe3f6c4b8beea152397d5c863526dd02',
        passwordHash:
          'a0c9d3a4a2fd893574e7334c1ceb4f297725551b5dda6fd5e24c646b38894b166d577c7ecdc062e2c2b83ffaa47eab21e572770dda641b262494c6a0973dd337',
      };

  const adminUser: StoredUser = {
    id: 'usr-admin-1',
    fullName: 'Fitsum Yitagesu',
    username: 'fitsum_admin',
    email: BOOTSTRAPPED_ADMIN_EMAIL,
    phone: '+251 911 000 001',
    passwordHash: adminCreds.passwordHash,
    salt: adminCreds.salt,
    role: 'admin',
    status: 'active',
    emailVerified: true,
    phoneVerified: true,
    avatar: '',
    bio: 'Platform Administrator · DYNAMIC EVENTS',
    city: 'Addis Ababa',
    preferences: { theme: 'dark', emailNotifications: true },
    createdAt: nowIso,
    lastActiveAt: nowIso,
  };

  const events = [
    {
      id: 'evt-tech-summit',
      title: 'Addis Tech & AI Summit 2026',
      subtitle: 'East Africa’s flagship builders, founders, and applied AI forum.',
      description:
        'Two full days of technical keynotes, live AI architecture demos, startup pitch finals, and curated founder roundtables across three auditorium stages at Millennium Hall.',
      category: 'Tech & Innovation',
      date: addDaysIso(12),
      endDate: addDaysIso(13),
      time: '09:00',
      endTime: '18:30',
      venue: 'Millennium Hall Main Auditorium',
      city: 'Addis Ababa',
      organizerName: 'DYNAMIC Summit Labs',
      organizerContact: '+251 911 240 880',
      posterUrl: '/media/summit.jpg',
      price: 1200,
      currency: 'ETB',
      totalTickets: 450,
      soldTickets: 142,
      pendingTickets: 0,
      status: 'published',
      scheduledPublishAt: null,
      isFeatured: true,
      createdBy: adminUser.id,
      createdAt: new Date(Date.now() - 86400000 * 6).toISOString(),
      updatedAt: nowIso,
    },
    {
      id: 'evt-jazz-night',
      title: 'Candlelight Ethio-Jazz Sessions',
      subtitle: 'An intimate evening of acoustic brass, Rhodes piano, and vinyl.',
      description:
        'Experience an acoustic quartet reimagining Addis Ababa’s golden jazz heritage under warm candlelight, paired with craft mocktails and reserved velvet table seating.',
      category: 'Music & Concerts',
      date: addDaysIso(7),
      endDate: addDaysIso(7),
      time: '19:30',
      endTime: '23:00',
      venue: 'Skylight Acoustic Lounge, Bole',
      city: 'Addis Ababa',
      organizerName: 'Solstice Live Collective',
      organizerContact: '+251 911 332 910',
      posterUrl: '/media/jazz.jpg',
      price: 850,
      currency: 'ETB',
      totalTickets: 180,
      soldTickets: 96,
      pendingTickets: 0,
      status: 'published',
      scheduledPublishAt: null,
      isFeatured: true,
      createdBy: adminUser.id,
      createdAt: new Date(Date.now() - 86400000 * 4).toISOString(),
      updatedAt: nowIso,
    },
    {
      id: 'evt-art-expo',
      title: 'Contemporary African Art & Light Expo',
      subtitle: 'Curated sculpture, kinetic light installations, and gallery walkthroughs.',
      description:
        'Featuring 28 emerging painters, digital sculptors, and spatial light artists in an after-hours museum exhibition with curator talks and catalog signing.',
      category: 'Art & Culture',
      date: addDaysIso(18),
      endDate: addDaysIso(18),
      time: '17:00',
      endTime: '22:00',
      venue: 'National Museum Glass Pavilion',
      city: 'Addis Ababa',
      organizerName: 'Atelier East Curatorial',
      organizerContact: '+251 922 418 700',
      posterUrl: '/media/art.jpg',
      price: 450,
      currency: 'ETB',
      totalTickets: 320,
      soldTickets: 110,
      pendingTickets: 0,
      status: 'published',
      scheduledPublishAt: null,
      isFeatured: true,
      createdBy: adminUser.id,
      createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
      updatedAt: nowIso,
    },
    {
      id: 'evt-sunrise-run',
      title: 'Sunrise City 10K & Half Marathon',
      subtitle: 'Official timed street race across the iconic river bridge circuit.',
      description:
        'Includes RFID timing bib, finisher medal, hydration stations every 2.5km, post-race recovery lounge, and official digital race photography.',
      category: 'Sports & Fitness',
      date: addDaysIso(25),
      endDate: addDaysIso(25),
      time: '06:00',
      endTime: '11:30',
      venue: 'Meskel Square & Bridge Circuit',
      city: 'Addis Ababa',
      organizerName: 'Addis Athletics Club',
      organizerContact: '+251 911 550 112',
      posterUrl: '/media/marathon.jpg',
      price: 600,
      currency: 'ETB',
      totalTickets: 800,
      soldTickets: 418,
      pendingTickets: 0,
      status: 'published',
      scheduledPublishAt: null,
      isFeatured: false,
      createdBy: adminUser.id,
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      updatedAt: nowIso,
    },
    {
      id: 'evt-founders-gala',
      title: 'Founders & Creators Rooftop Gala',
      subtitle: 'Annual black-tie networking terrace & Creative Excellence Awards.',
      description:
        'An elevated twilight celebration honoring standout regional builders, directors, and cultural producers with live DJ curation and rooftop dining.',
      category: 'Business & Gala',
      date: addDaysIso(31),
      endDate: addDaysIso(31),
      time: '18:30',
      endTime: '23:59',
      venue: 'Hyatt Regency Sky Terrace',
      city: 'Addis Ababa',
      organizerName: 'DYNAMIC Events House',
      organizerContact: '+251 911 240 880',
      posterUrl: '/media/gala.jpg',
      price: 2400,
      currency: 'ETB',
      totalTickets: 120,
      soldTickets: 78,
      pendingTickets: 0,
      status: 'published',
      scheduledPublishAt: null,
      isFeatured: false,
      createdBy: adminUser.id,
      createdAt: new Date(Date.now() - 86400000 * 1).toISOString(),
      updatedAt: nowIso,
    },
  ];

  const paymentMethods = [
    {
      id: 'pm-telebirr',
      name: 'Telebirr',
      providerType: 'telebirr',
      accountName: 'DYNAMIC EVENTS PLC',
      accountNumber: '+251 911 240 880',
      instructions:
        'Open your Telebirr app, choose Send Money or Merchant Pay, transfer the exact total in ETB, and upload a screenshot showing the transaction reference ID.',
      description: 'Instant mobile wallet transfer via Telebirr (Manual Proof Verification)',
      qrImageUrl: '',
      isActive: true,
      sortOrder: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'pm-cbe-birr',
      name: 'CBE Birr',
      providerType: 'cbe_birr',
      accountName: 'DYNAMIC EVENTS TICKETING',
      accountNumber: '0911240880',
      instructions:
        'Dial *847# or use the CBE Birr app to send the exact ticket amount. Include your Order ID in the reason field and upload the confirmation SMS or receipt.',
      description: 'Mobile transfer via CBE Birr (Manual Proof Verification)',
      qrImageUrl: '',
      isActive: true,
      sortOrder: 2,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'pm-cbe-bank',
      name: 'Commercial Bank of Ethiopia (CBE)',
      providerType: 'cbe_bank',
      accountName: 'DYNAMIC EVENTS PLC',
      accountNumber: '1000482910557',
      instructions:
        'Transfer via CBE Mobile Banking or branch deposit to account 1000482910557. Upload a clear photo or PDF of the bank receipt with the FT reference number.',
      description: 'Direct bank transfer to CBE corporate account (Manual Verification)',
      qrImageUrl: '',
      isActive: true,
      sortOrder: 3,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'pm-abyssinia',
      name: 'Bank of Abyssinia',
      providerType: 'abyssinia',
      accountName: 'DYNAMIC EVENTS PLC',
      accountNumber: '918472610',
      instructions:
        'Use Abyssinia Mobile Banking (Apollo) or branch transfer to account 918472610. Upload the transaction slip and enter the reference code below.',
      description: 'Direct transfer to Bank of Abyssinia account (Manual Verification)',
      qrImageUrl: '',
      isActive: true,
      sortOrder: 4,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const memories = [
    {
      id: 'mem-1',
      userId: adminUser.id,
      userName: adminUser.fullName,
      userUsername: adminUser.username,
      userAvatar: '',
      eventId: 'evt-jazz-night',
      eventTitle: 'Candlelight Ethio-Jazz Sessions',
      caption: 'Soundcheck glowing under warm amber spots ahead of opening night at Skylight Lounge.',
      mediaUrl: '/media/jazz.jpg',
      mediaType: 'image',
      likes: [],
      commentsCount: 0,
      reports: [],
      isHidden: false,
      createdAt: new Date(Date.now() - 3600000 * 14).toISOString(),
    },
    {
      id: 'mem-2',
      userId: adminUser.id,
      userName: adminUser.fullName,
      userUsername: adminUser.username,
      userAvatar: '',
      eventId: 'evt-art-expo',
      eventTitle: 'Contemporary African Art & Light Expo',
      caption: 'First installation preview inside the Glass Pavilion — doors open next week.',
      mediaUrl: '/media/art.jpg',
      mediaType: 'image',
      likes: [],
      commentsCount: 0,
      reports: [],
      isHidden: false,
      createdAt: new Date(Date.now() - 3600000 * 6).toISOString(),
    },
  ];

  const announcements = [
    {
      id: 'ann-launch-1',
      title: 'Welcome to DYNAMIC EVENTS — 2026 Season Launch',
      message:
        'Explore curated concerts, tech summits, cultural exhibitions, and athletic races. Submit manual transfer proofs via Telebirr, CBE, or Bank of Abyssinia to receive your QR-verified digital tickets.',
      priority: 'important',
      targetAudience: 'all',
      targetUserIds: [],
      publishedBy: adminUser.id,
      publishedByName: adminUser.fullName,
      createdAt: nowIso,
    },
  ];

  return {
    schemaVersion: TARGET_SCHEMA_VERSION,
    environment: STORAGE_PATHS.environment,
    migrationHistory: [
      {
        version: TARGET_SCHEMA_VERSION,
        name: 'v3_permanent_storage_and_backup_backbone',
        description: 'Initialized database schema with permanent storage and migration history.',
        appliedAt: nowIso,
        status: 'applied',
        recordsChecked: 1 + events.length + paymentMethods.length + memories.length,
        backupFile: 'initial-bootstrap',
      },
    ],
    mediaAssets: [],
    ticketSecret: crypto.randomBytes(32).toString('hex'),
    users: [adminUser],
    sessions: [],
    events,
    categories: DEFAULT_CATEGORIES.map((name, i) => ({
      id: `cat-default-${i + 1}`,
      name,
      isActive: true,
      sortOrder: i + 1,
      createdAt: nowIso,
    })),
    audiences: DEFAULT_AUDIENCES.map((aud, i) => ({
      id: `aud-default-${i + 1}`,
      name: aud.name,
      description: aud.description,
      isActive: true,
      createdAt: nowIso,
    })),
    passwordRecoveryRequests: [],
    paymentMethods,
    orders: [],
    tickets: [],
    memories,
    memoryComments: [],
    notifications: [],
    announcements,
    platformSettings: {
      platformName: 'Dynamic Atelier',
      tagline: 'Curated Experiences & Verified Digital Ticketing',
      currency: 'ETB',
      supportEmail: 'support@dynamicatelier.com',
      supportPhone: '+251 911 240 880',
      allowMemoriesUploads: true,
      requireVerificationToBuy: false,
      maintenanceMode: false,
      maxTicketsPerOrder: 10,
      defaultThemePreset: 'dynamic-original',
      defaultColorMode: 'dark',
      enabledThemes: Array.from(ALLOWED_THEME_PRESETS),
      brandAccentColor: '',
      brandLogoUrl: '',
      heroBannerMessage: '',
      dashboardVideoEnabled: false,
      dashboardVideoUrl: '',
      dashboardVideoPosterUrl: '',
      dashboardVideoLibrary: [],
      updatedAt: nowIso,
    },
    activityLogs: [
      {
        id: 'log-init',
        actorId: adminUser.id,
        actorName: adminUser.fullName,
        action: 'PLATFORM_INITIALIZED',
        entityType: 'system',
        entityId: 'dynamic-events',
        details: 'Initialized DYNAMIC EVENTS marketplace catalog and manual payment methods.',
        createdAt: nowIso,
      },
    ],
  };
}

let db: DatabaseSchema = createInitialDb();

function computeTicketSig(ticketId: string, ticketCode: string, eventId: string, userId: string): string {
  return crypto
    .createHmac('sha256', db.ticketSecret)
    .update(`${ticketId}:${ticketCode}:${eventId}:${userId}`)
    .digest('hex')
    .slice(0, 16);
}

function computeTicketValidityStatus(
  ticket: any,
  order?: any
): 'VALID' | 'CANCELLED' | 'USED' | 'PARTIALLY USED' | 'PENDING' | 'INVALID' {
  if (!ticket) return 'INVALID';
  if (ticket.status === 'cancelled') return 'CANCELLED';
  const effectivePayStatus = order?.status || ticket.paymentStatus || 'approved';
  if (effectivePayStatus === 'pending') return 'PENDING';
  if (effectivePayStatus === 'rejected') return 'INVALID';

  const qty = Math.max(1, Number(ticket.quantity || 1));
  const checked = Math.max(
    0,
    Number(ticket.checkedInCount ?? (ticket.status === 'used' ? qty : 0))
  );
  if (ticket.status === 'used' || checked >= qty) return 'USED';
  if (checked > 0 && checked < qty) return 'PARTIALLY USED';
  return 'VALID';
}

function buildTicketQrPayload(ticket: any): string {
  const sig = computeTicketSig(ticket.id, ticket.ticketCode, ticket.eventId, ticket.userId);
  const qty = Math.max(1, Number(ticket.quantity || 1));
  const checked = Math.max(
    0,
    Number(ticket.checkedInCount ?? (ticket.status === 'used' ? qty : 0))
  );
  const validityStatus = computeTicketValidityStatus(ticket);

  // Holder Name is intentionally FIRST; email address is intentionally omitted.
  return JSON.stringify({
    holderName: ticket.holderName,
    brand: 'TEAM DYNAMIC',
    platform: db.platformSettings?.platformName || 'Dynamic Atelier',
    v: 3,
    ticketCode: ticket.ticketCode,
    orderNumber: ticket.orderNumber || ticket.orderId,
    quantity: qty,
    checkedInCount: checked,
    validityStatus,
    status: String(ticket.status || 'valid').toUpperCase(),
    category: ticket.eventCategory || 'General Admission',
    event: ticket.eventTitle,
    startDate: ticket.eventDate,
    startTime: ticket.eventTime,
    endDate: ticket.eventEndDate || ticket.eventDate,
    endTime: ticket.eventEndTime || '23:59',
    venue: ticket.eventVenue,
    city: ticket.eventCity || 'Addis Ababa',
    organizer: ticket.organizerName || 'TEAM DYNAMIC',
    paymentStatus: String(ticket.paymentStatus || 'approved').toUpperCase(),
    holderPhone: ticket.holderPhone,
    price: `${ticket.currency || 'ETB'} ${ticket.totalPrice ?? (Number(ticket.unitPrice || 0) * qty)}`,
    issuedAt: ticket.issuedAt,
    ...(ticket.cancelledAt ? { cancelledAt: ticket.cancelledAt } : {}),
    sig,
  });
}

function isEventScheduleEnded(event: any): boolean {
  const targetDate = String(event?.endDate || event?.date || '').trim();
  if (!targetDate) return false;
  const endTime = /^\d{2}:\d{2}$/.test(String(event?.endTime || '')) ? String(event.endTime) : '23:59';
  const endMs = Date.parse(`${targetDate}T${endTime}:00`);
  if (isNaN(endMs)) return false;
  return Date.now() > endMs;
}

function hydrateDatabaseSchedules() {
  let changed = false;
  const nowIso = new Date().toISOString();

  if (!Array.isArray(db.categories) || db.categories.length === 0) {
    const existingEventCats = Array.from(
      new Set((db.events || []).map((e) => String(e.category || '').trim()).filter(Boolean))
    );
    const mergedNames = Array.from(new Set([...DEFAULT_CATEGORIES, ...existingEventCats]));
    db.categories = mergedNames.map((name, i) => ({
      id: `cat-init-${i + 1}`,
      name,
      isActive: true,
      sortOrder: i + 1,
      createdAt: nowIso,
    }));
    changed = true;
  }

  if (!Array.isArray(db.audiences) || db.audiences.length === 0) {
    db.audiences = DEFAULT_AUDIENCES.map((aud, i) => ({
      id: `aud-init-${i + 1}`,
      name: aud.name,
      description: aud.description,
      isActive: true,
      createdAt: nowIso,
    }));
    changed = true;
  }

  if (!Array.isArray(db.passwordRecoveryRequests)) {
    db.passwordRecoveryRequests = [];
    changed = true;
  }

  for (const evt of db.events || []) {
    if (!evt.endDate && evt.date) {
      evt.endDate = evt.date;
      changed = true;
    }
    if (!evt.endTime) {
      evt.endTime = '22:00';
      changed = true;
    }
    if (!evt.targetAudience) {
      evt.targetAudience = 'Everyone / Open to All';
      changed = true;
    }
  }
  for (const ord of db.orders || []) {
    const evt = (db.events || []).find((e) => e.id === ord.eventId);
    if (!ord.eventEndDate) {
      ord.eventEndDate = evt?.endDate || ord.eventDate;
      changed = true;
    }
    if (!ord.eventEndTime) {
      ord.eventEndTime = evt?.endTime || '22:00';
      changed = true;
    }
    if (!ord.eventCity) {
      ord.eventCity = evt?.city || 'Addis Ababa';
      changed = true;
    }
    if (!ord.eventCategory && evt?.category) {
      ord.eventCategory = evt.category;
      changed = true;
    }
  }
  for (const tkt of db.tickets || []) {
    const evt = (db.events || []).find((e) => e.id === tkt.eventId);
    const ord = (db.orders || []).find((o) => o.id === tkt.orderId);
    const holderUser = (db.users || []).find((u) => u.id === tkt.userId);
    if (!tkt.eventEndDate) {
      tkt.eventEndDate = evt?.endDate || tkt.eventDate;
      changed = true;
    }
    if (!tkt.eventEndTime) {
      tkt.eventEndTime = evt?.endTime || '22:00';
      changed = true;
    }
    if (!tkt.eventCity) {
      tkt.eventCity = evt?.city || 'Addis Ababa';
      changed = true;
    }
    if (!tkt.eventCategory && (evt?.category || ord?.eventCategory)) {
      tkt.eventCategory = evt?.category || ord?.eventCategory;
      changed = true;
    }
    if (!tkt.organizerName) {
      tkt.organizerName = evt?.organizerName || 'TEAM DYNAMIC';
      changed = true;
    }
    if (!tkt.orderNumber && ord?.orderNumber) {
      tkt.orderNumber = ord.orderNumber;
      changed = true;
    }
    if (holderUser && tkt.holderAvatar !== (holderUser.avatar || '')) {
      tkt.holderAvatar = holderUser.avatar || '';
      changed = true;
    }
    if (!tkt.quantity || tkt.quantity < 1) {
      tkt.quantity = 1;
      changed = true;
    }
    if (tkt.checkedInCount === undefined) {
      tkt.checkedInCount = tkt.status === 'used' ? Number(tkt.quantity || 1) : 0;
      changed = true;
    }
    if (!tkt.paymentStatus && ord?.status) {
      tkt.paymentStatus = ord.status;
      changed = true;
    }
    if (tkt.totalPrice === undefined) {
      tkt.totalPrice = Number(tkt.unitPrice || 0) * Number(tkt.quantity || 1);
      changed = true;
    }
    const nextQr = buildTicketQrPayload(tkt);
    if (tkt.qrPayload !== nextQr) {
      tkt.qrPayload = nextQr;
      changed = true;
    }
  }
  if (!db.platformSettings.defaultThemePreset || !ALLOWED_THEME_PRESETS.has(db.platformSettings.defaultThemePreset)) {
    db.platformSettings.defaultThemePreset = 'dynamic-original';
    changed = true;
  }
  if (!db.platformSettings.defaultColorMode) {
    db.platformSettings.defaultColorMode = 'dark';
    changed = true;
  }
  if (!Array.isArray(db.platformSettings.enabledThemes) || db.platformSettings.enabledThemes.length === 0) {
    db.platformSettings.enabledThemes = Array.from(ALLOWED_THEME_PRESETS);
    changed = true;
  }
  if (changed) saveDatabaseSync();
}

// ---------------------------------------------------------------------------
// High-Speed In-Memory Indexes, Async Atomic Writes, Locks & Real-Time Hub
// ---------------------------------------------------------------------------
let dbStateVersion = 1;

interface DbIndexes {
  usersById: Map<string, StoredUser>;
  usersByEmail: Map<string, StoredUser>;
  usersByUsername: Map<string, StoredUser>;
  sessionsByHash: Map<string, StoredSession>;
  eventsById: Map<string, any>;
  ordersById: Map<string, any>;
  ticketsById: Map<string, any>;
  ticketsByCode: Map<string, any>;
  commentsByMemoryId: Map<string, any[]>;
}

const idx: DbIndexes = {
  usersById: new Map(),
  usersByEmail: new Map(),
  usersByUsername: new Map(),
  sessionsByHash: new Map(),
  eventsById: new Map(),
  ordersById: new Map(),
  ticketsById: new Map(),
  ticketsByCode: new Map(),
  commentsByMemoryId: new Map(),
};

function rebuildIndexes() {
  idx.usersById.clear();
  idx.usersByEmail.clear();
  idx.usersByUsername.clear();
  idx.sessionsByHash.clear();
  idx.eventsById.clear();
  idx.ordersById.clear();
  idx.ticketsById.clear();
  idx.ticketsByCode.clear();
  idx.commentsByMemoryId.clear();

  for (const u of db.users || []) {
    idx.usersById.set(u.id, u);
    idx.usersByEmail.set(u.email.toLowerCase(), u);
    idx.usersByUsername.set(u.username.toLowerCase(), u);
  }
  for (const s of db.sessions || []) {
    idx.sessionsByHash.set(s.tokenHash, s);
  }
  for (const e of db.events || []) {
    idx.eventsById.set(e.id, e);
  }
  for (const o of db.orders || []) {
    idx.ordersById.set(o.id, o);
  }
  for (const t of db.tickets || []) {
    idx.ticketsById.set(t.id, t);
    if (t.ticketCode) idx.ticketsByCode.set(String(t.ticketCode).toLowerCase(), t);
  }
  for (const c of db.memoryComments || []) {
    const arr = idx.commentsByMemoryId.get(c.memoryId);
    if (arr) arr.push(c);
    else idx.commentsByMemoryId.set(c.memoryId, [c]);
  }
}

function indexUpsertUser(u: StoredUser) {
  idx.usersById.set(u.id, u);
  idx.usersByEmail.set(u.email.toLowerCase(), u);
  idx.usersByUsername.set(u.username.toLowerCase(), u);
}

// Per-entity async mutex locks to prevent overselling & concurrent duplicate approvals
const entityLocks = new Map<string, Promise<unknown>>();
async function withEntityLock<T>(key: string, fn: () => Promise<T> | T): Promise<T> {
  const prev = entityLocks.get(key) || Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((res) => {
    release = res;
  });
  entityLocks.set(key, prev.then(() => next, () => next));
  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (entityLocks.get(key) === next) {
      entityLocks.delete(key);
    }
  }
}

// Idempotency response cache (15-min TTL) keyed by userId + idempotencyKey
const idempotencyStore = new Map<string, { status: number; body: any; expiresAt: number }>();
function getIdempotencyKey(req: express.Request): string {
  const headerKey = req.headers['idempotency-key'] || req.headers['x-idempotency-key'];
  const raw = String(headerKey || req.body?.idempotencyKey || '').trim();
  return raw.slice(0, 128);
}
function checkIdempotency(scopeKey: string): { status: number; body: any } | null {
  const hit = idempotencyStore.get(scopeKey);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    idempotencyStore.delete(scopeKey);
    return null;
  }
  return { status: hit.status, body: hit.body };
}
function storeIdempotency(scopeKey: string, status: number, body: any) {
  idempotencyStore.set(scopeKey, { status, body, expiresAt: Date.now() + 15 * 60 * 1000 });
  if (idempotencyStore.size > 1500) {
    const now = Date.now();
    for (const [k, v] of idempotencyStore.entries()) {
      if (now > v.expiresAt) idempotencyStore.delete(k);
    }
  }
}

// Real-Time Connected Clients Hub (WebSocket + SSE fallback)
interface RealtimeClient {
  id: string;
  userId: string | null;
  role: 'user' | 'admin' | 'guest';
  isAlive: boolean;
  send: (serialized: string) => void;
  close: () => void;
}
const realtimeClients = new Set<RealtimeClient>();

function broadcastPacket(
  packet: { type: string; [key: string]: any },
  predicate?: (client: RealtimeClient) => boolean
) {
  if (realtimeClients.size === 0) return;
  const serialized = JSON.stringify({ ...packet, stateVersion: dbStateVersion });
  for (const client of realtimeClients) {
    if (!predicate || predicate(client)) {
      try {
        client.send(serialized);
      } catch {
        // ignore closed client
      }
    }
  }
}

function broadcastToUser(userId: string, packet: { type: string; [key: string]: any }) {
  broadcastPacket(packet, (c) => c.userId === userId);
}

function broadcastToAdmins(packet: { type: string; [key: string]: any }) {
  broadcastPacket(packet, (c) => c.role === 'admin');
}

function broadcastEventChange(action: 'created' | 'updated' | 'deleted', eventObj: any) {
  if (action === 'deleted') {
    broadcastPacket({ type: 'event:deleted', eventId: eventObj.id });
    return;
  }
  const isPublic = eventObj.status === 'published' || eventObj.status === 'completed';
  // Admins always get full event update
  broadcastToAdmins({ type: action === 'created' ? 'event:created' : 'event:updated', event: eventObj });
  // Non-admins receive published/completed events, or removal if unpublished
  if (isPublic) {
    broadcastPacket(
      { type: action === 'created' ? 'event:created' : 'event:updated', event: eventObj },
      (c) => c.role !== 'admin'
    );
  } else if (action === 'updated') {
    broadcastPacket(
      { type: 'event:deleted', eventId: eventObj.id },
      (c) => c.role !== 'admin'
    );
  }
}

let overviewBroadcastTimer: NodeJS.Timeout | null = null;
function scheduleAdminOverviewBroadcast() {
  const hasAdmin = Array.from(realtimeClients).some((c) => c.role === 'admin');
  if (!hasAdmin) return;
  if (overviewBroadcastTimer) return;
  overviewBroadcastTimer = setTimeout(() => {
    overviewBroadcastTimer = null;
    broadcastToAdmins({ type: 'admin:overview', overview: buildAdminOverviewData() });
  }, 50);
}

// Coalesced Non-Blocking Atomic Disk Persistence
let saveTimer: NodeJS.Timeout | null = null;
let saveQueue: Promise<void> = Promise.resolve();
let dirtyPending = false;

async function writeDatabaseAsync() {
  if (!dirtyPending) return;
  dirtyPending = false;
  const serialized = JSON.stringify(db);
  await fs.promises.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${DB_PATH}.tmp.${process.pid}`;
  await fs.promises.writeFile(tmp, serialized, 'utf-8');
  await fs.promises.rename(tmp, DB_PATH);
  await fs.promises.writeFile(DB_BAK_PATH, serialized, 'utf-8');
}

function saveDatabaseSync(bump = true) {
  if (bump) dbStateVersion += 1;
  dirtyPending = true;
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    saveQueue = saveQueue
      .then(() => writeDatabaseAsync())
      .catch((err) => console.error('Async database persist error:', err));
  }, 15);
}

function flushDatabaseSyncNow() {
  try {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    dirtyPending = false;
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const serialized = JSON.stringify(db);
    const tmp = DB_PATH + '.tmp';
    fs.writeFileSync(tmp, serialized, 'utf-8');
    fs.renameSync(tmp, DB_PATH);
    fs.writeFileSync(DB_BAK_PATH, serialized, 'utf-8');
  } catch (err) {
    console.error('Failed to flush database:', err);
  }
}

function loadDatabase() {
  ensureStorageDirectories(STORAGE_PATHS);
  const loaded = loadDatabaseWithRecovery(STORAGE_PATHS, createInitialDb);
  db = loaded.db;

  const migrationResult = runSafeDatabaseMigrations(
    STORAGE_PATHS,
    db,
    hydrateDatabaseSchedules
  );
  rebuildIndexes();
  syncPersistentMediaStore(STORAGE_PATHS);

  if (loaded.source !== 'primary' || migrationResult.migrated) {
    flushDatabaseSyncNow();
  }

  ensureScheduledAutoBackup(STORAGE_PATHS, db);
  latestVerificationReport = runDeploymentVerification(STORAGE_PATHS, db);
  if (latestVerificationReport.deploymentSafetyLock === 'locked') {
    console.warn('DEPLOYMENT VERIFICATION WARNING: Safety checks flagged an issue:', latestVerificationReport.checks);
  }
}

function logActivity(actorId: string, actorName: string, action: string, entityType: string, entityId: string, details: string) {
  db.activityLogs.unshift({
    id: 'log-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
    actorId,
    actorName,
    action,
    entityType,
    entityId,
    details,
    createdAt: new Date().toISOString(),
  });

}

function createUserNotification(
  userId: string,
  title: string,
  message: string,
  category: 'event' | 'payment' | 'ticket' | 'announcement' | 'system',
  relatedId?: string
) {
  const notif = {
    id: 'notif-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
    userId,
    title,
    message,
    category,
    relatedId,
    read: false,
    createdAt: new Date().toISOString(),
  };
  db.notifications.unshift(notif);
  broadcastToUser(userId, { type: 'notification:created', notification: notif });
  return notif;
}

function notifyAllActiveUsers(
  title: string,
  message: string,
  category: 'event' | 'payment' | 'ticket' | 'announcement' | 'system',
  relatedId?: string,
  excludeUserId?: string
) {
  for (const user of db.users) {
    if (user.status === 'active' && user.id !== excludeUserId) {
      createUserNotification(user.id, title, message, category, relatedId);
    }
  }
}

function syncScheduledEvents() {
  const now = Date.now();
  let changed = false;
  for (const evt of db.events) {
    if (evt.status === 'scheduled' && evt.scheduledPublishAt) {
      const target = Date.parse(evt.scheduledPublishAt);
      if (!isNaN(target) && now >= target) {
        evt.status = 'published';
        evt.updatedAt = new Date().toISOString();
        notifyAllActiveUsers(
          `New Event Published: ${evt.title}`,
          `${evt.title} is now live for ${evt.date} at ${evt.venue}. Reserve your tickets today.`,
          'event',
          evt.id
        );
        logActivity('system', 'Scheduler', 'EVENT_AUTO_PUBLISHED', 'event', evt.id, `Scheduled event "${evt.title}" went live.`);
        broadcastEventChange('updated', evt);
        changed = true;
      }
    }
  }
  if (changed) {
    saveDatabaseSync();
    scheduleAdminOverviewBroadcast();
  }
}

// ---------------------------------------------------------------------------
// Session & Auth Helpers
// ---------------------------------------------------------------------------
const SESSION_COOKIE_NAME = 'dynamic_session';

function parseCookies(req: express.Request): Record<string, string> {
  const header = req.headers.cookie;
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      try {
        result[k] = decodeURIComponent(v);
      } catch {
        result[k] = v;
      }
    }
  }
  return result;
}

function isHttpsRequest(req: express.Request): boolean {
  const xfProto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return req.secure || xfProto.includes('https');
}

function setSessionCookie(req: express.Request, res: express.Response, rawToken: string) {
  const maxAge = 7 * 24 * 60 * 60;
  if (isHttpsRequest(req)) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}; Path=/; HttpOnly; SameSite=None; Secure; Partitioned; Max-Age=${maxAge}`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`
    );
  }
}

function clearSessionCookie(req: express.Request, res: express.Response) {
  if (isHttpsRequest(req)) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=None; Secure; Partitioned; Max-Age=0`
    );
  } else {
    res.setHeader('Set-Cookie', `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
  }
}

function createSession(userId: string): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256(rawToken);
  const now = Date.now();
  const expired: string[] = [];
  for (const s of db.sessions) {
    if (Date.parse(s.expiresAt) <= now) expired.push(s.tokenHash);
  }
  if (expired.length > 0) {
    const expiredSet = new Set(expired);
    db.sessions = db.sessions.filter((s) => !expiredSet.has(s.tokenHash));
    for (const h of expired) idx.sessionsByHash.delete(h);
  }
  const session: StoredSession = {
    tokenHash,
    userId,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString(),
  };
  db.sessions.push(session);
  idx.sessionsByHash.set(tokenHash, session);
  return rawToken;
}

function extractSessionToken(req: express.Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer && bearer !== 'null' && bearer !== 'undefined') return bearer;
  }
  const cookies = parseCookies(req);
  if (cookies[SESSION_COOKIE_NAME]) return cookies[SESSION_COOKIE_NAME];
  return null;
}

function getUserByRawToken(rawToken: string | null): { user: StoredUser; tokenHash: string } | null {
  if (!rawToken) return null;
  const tokenHash = sha256(rawToken);
  const session = idx.sessionsByHash.get(tokenHash);
  if (!session) return null;
  if (Date.parse(session.expiresAt) <= Date.now()) {
    idx.sessionsByHash.delete(tokenHash);
    db.sessions = db.sessions.filter((s) => s.tokenHash !== tokenHash);
    saveDatabaseSync(false);
    return null;
  }
  const user = idx.usersById.get(session.userId);
  if (!user) return null;
  return { user, tokenHash };
}

function getAuthenticatedUser(req: express.Request): { user: StoredUser; tokenHash: string } | null {
  return getUserByRawToken(extractSessionToken(req));
}

function requireAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authResult = getAuthenticatedUser(req);
  if (!authResult) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  if (authResult.user.status === 'suspended') {
    return res.status(403).json({ error: 'Your account has been suspended. Contact platform support.' });
  }
  authResult.user.lastActiveAt = new Date().toISOString();
  (req as any).user = authResult.user;
  (req as any).sessionTokenHash = authResult.tokenHash;
  next();
}

function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  const user = (req as any).user as StoredUser | undefined;
  if (!user || user.role !== 'admin') {
    return res.status(403).json({ error: 'Administrator privileges required.' });
  }
  next();
}

// ---------------------------------------------------------------------------
// Health, Real-Time SSE Stream & Optimized Bootstrap
// ---------------------------------------------------------------------------
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'DYNAMIC EVENTS',
    environment: STORAGE_PATHS.environment,
    schemaVersion: db.schemaVersion || TARGET_SCHEMA_VERSION,
    deploymentSafetyLock: latestVerificationReport?.deploymentSafetyLock || 'unlocked',
    stateVersion: dbStateVersion,
    serverTime: new Date().toISOString(),
  });
});

// SSE Real-Time Fallback Stream (supports Cookie & Authorization: Bearer header)
app.get('/api/realtime/stream', (req, res) => {
  const authResult = getAuthenticatedUser(req);
  const currentUser = authResult && authResult.user.status !== 'suspended' ? authResult.user : null;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const clientId = 'sse-' + crypto.randomBytes(6).toString('hex');
  const client: RealtimeClient = {
    id: clientId,
    userId: currentUser?.id || null,
    role: currentUser?.role || 'guest',
    isAlive: true,
    send: (serialized: string) => {
      res.write(`data: ${serialized}\n\n`);
    },
    close: () => {
      try {
        res.end();
      } catch {
        // ignore
      }
    },
  };

  realtimeClients.add(client);
  const sinceVersion = Number(req.query.sinceVersion || 0);
  client.send(
    JSON.stringify({
      type: 'connected',
      transport: 'sse',
      userId: client.userId,
      role: client.role,
      stateVersion: dbStateVersion,
      syncRequired: sinceVersion > 0 && sinceVersion < dbStateVersion,
    })
  );

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
      realtimeClients.delete(client);
    }
  }, 25_000);

  req.on('close', () => {
    clearInterval(heartbeat);
    realtimeClients.delete(client);
  });
});

app.get('/api/bootstrap', (req, res) => {
  syncScheduledEvents();
  const authResult = getAuthenticatedUser(req);
  const currentUser = authResult && authResult.user.status !== 'suspended' ? authResult.user : null;
  const sinceVersion = Number(req.query.sinceVersion || 0);

  res.setHeader('Cache-Control', 'private, no-cache');
  if (sinceVersion > 0 && sinceVersion === dbStateVersion) {
    return res.json({
      upToDate: true,
      stateVersion: dbStateVersion,
      user: currentUser ? cleanUser(currentUser) : null,
    });
  }

  const isAdmin = currentUser?.role === 'admin';
  const visibleEvents = db.events
    .filter((e) => (isAdmin ? true : e.status === 'published' || e.status === 'completed'))
    .sort((a, b) => a.date.localeCompare(b.date));

  const activePaymentMethods = db.paymentMethods
    .filter((m) => m.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const memoriesLimit = Math.min(200, Math.max(10, Number(req.query.memoriesLimit || 60)));
  const allVisibleMemories = db.memories
    .filter((m) => !m.isHidden)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const visibleMemories = allVisibleMemories.slice(0, memoriesLimit).map((m) => ({
    ...m,
    comments: [...(idx.commentsByMemoryId.get(m.id) || [])].sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt)
    ),
  }));

  const activeCategories = (db.categories || [])
    .filter((c) => c.isActive)
    .sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0));

  const activeAudiences = (db.audiences || []).filter((a) => a.isActive);

  if (!currentUser) {
    return res.json({
      stateVersion: dbStateVersion,
      user: null,
      events: visibleEvents,
      categories: activeCategories,
      audiences: activeAudiences,
      paymentMethods: activePaymentMethods,
      memories: visibleMemories,
      hasMoreMemories: allVisibleMemories.length > visibleMemories.length,
      orders: [],
      tickets: [],
      notifications: [],
      announcements: [],
      settings: db.platformSettings,
    });
  }

  const userOrders = db.orders
    .filter((o) => o.userId === currentUser.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const userTickets = db.tickets
    .filter((t) => t.userId === currentUser.id)
    .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));

  const userNotifications = db.notifications
    .filter((n) => n.userId === currentUser.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const userAnnouncements = db.announcements
    .filter((a) => a.targetAudience === 'all' || (Array.isArray(a.targetUserIds) && a.targetUserIds.includes(currentUser.id)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  res.json({
    stateVersion: dbStateVersion,
    user: cleanUser(currentUser),
    events: visibleEvents,
    categories: activeCategories,
    audiences: activeAudiences,
    paymentMethods: activePaymentMethods,
    memories: visibleMemories,
    hasMoreMemories: allVisibleMemories.length > visibleMemories.length,
    orders: userOrders,
    tickets: userTickets,
    notifications: userNotifications,
    announcements: userAnnouncements,
    settings: db.platformSettings,
  });
});

// ---------------------------------------------------------------------------
// Auth Routes
// ---------------------------------------------------------------------------
app.get('/api/auth/me', (req, res) => {
  const authResult = getAuthenticatedUser(req);
  if (!authResult) {
    return res.status(401).json({ error: 'Not authenticated' });
  }
  if (authResult.user.status === 'suspended') {
    return res.status(403).json({ error: 'Account suspended' });
  }
  res.json({ user: cleanUser(authResult.user) });
});

app.post('/api/auth/register', (req, res) => {
  const { fullName, username, email, phone, password, confirmPassword } = req.body || {};

  const cleanFullName = String(fullName || '').trim();
  const cleanUsername = String(username || '').trim().replace(/^@/, '');
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPhone = String(phone || '').trim();
  const rawPassword = String(password || '');
  const rawConfirm = String(confirmPassword || '');

  if (!cleanFullName || cleanFullName.length < 2 || cleanFullName.length > 100) {
    return res.status(400).json({ error: 'Full name is required (2–100 characters).' });
  }
  if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(cleanUsername)) {
    return res.status(400).json({ error: 'Username must be 3–30 characters using letters, numbers, underscores, dots, or hyphens.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }
  const phoneDigits = cleanPhone.replace(/\D/g, '');
  if (phoneDigits.length < 9 || phoneDigits.length > 15) {
    return res.status(400).json({ error: 'Please provide a valid phone number (9–15 digits).' });
  }
  if (rawPassword.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
  }
  if (rawPassword !== rawConfirm) {
    return res.status(400).json({ error: 'Password and password confirmation do not match.' });
  }

  const emailTaken = idx.usersByEmail.has(cleanEmail);
  if (emailTaken) {
    return res.status(409).json({ error: 'An account with this email address already exists.' });
  }
  const usernameTaken = idx.usersByUsername.has(cleanUsername.toLowerCase());
  if (usernameTaken) {
    return res.status(409).json({ error: 'This username is already taken.' });
  }

  const { salt, passwordHash } = hashPassword(rawPassword);
  const verificationCode = String(crypto.randomInt(100000, 999999));
  const nowIso = new Date().toISOString();

  const newUser: StoredUser = {
    id: 'usr-' + Date.now() + '-' + crypto.randomBytes(4).toString('hex'),
    fullName: cleanFullName,
    username: cleanUsername,
    email: cleanEmail,
    phone: cleanPhone,
    passwordHash,
    salt,
    role: 'user',
    status: 'active',
    emailVerified: false,
    phoneVerified: false,
    verificationCodeHash: sha256(verificationCode),
    verificationExpiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    resetCodeHash: null,
    resetExpiresAt: null,
    avatar: '',
    bio: '',
    city: 'Addis Ababa',
    preferences: { theme: 'dark', emailNotifications: true },
    createdAt: nowIso,
    lastActiveAt: nowIso,
  };

  db.users.push(newUser);
  indexUpsertUser(newUser);
  createUserNotification(
    newUser.id,
    'Welcome to DYNAMIC EVENTS',
    'Your member account is ready. Explore upcoming events, book passes, and share moments.',
    'system'
  );
  logActivity(newUser.id, newUser.fullName, 'USER_REGISTERED', 'user', newUser.id, `New member @${newUser.username} registered.`);

  const rawToken = createSession(newUser.id);
  saveDatabaseSync();
  setSessionCookie(req, res, rawToken);
  broadcastToAdmins({ type: 'user:registered', user: cleanUser(newUser) });
  scheduleAdminOverviewBroadcast();

  res.status(201).json({
    user: cleanUser(newUser),
    token: rawToken,
  });
});

app.post('/api/auth/login', (req, res) => {
  const { identifier, password } = req.body || {};
  const cleanId = String(identifier || '').trim().toLowerCase();
  const rawPassword = String(password || '');

  if (!cleanId || !rawPassword) {
    return res.status(400).json({ error: 'Email or username and password are required.' });
  }

  const user = idx.usersByEmail.get(cleanId) || idx.usersByUsername.get(cleanId);

  if (!user || !verifyPassword(rawPassword, user)) {
    return res.status(401).json({ error: 'Invalid credentials. Check your email/username and password.' });
  }

  if (user.status === 'suspended') {
    return res.status(403).json({ error: 'Your account has been suspended by an administrator.' });
  }

  user.lastActiveAt = new Date().toISOString();
  const rawToken = createSession(user.id);
  saveDatabaseSync(false);
  setSessionCookie(req, res, rawToken);

  res.json({ user: cleanUser(user), token: rawToken });
});

app.post('/api/auth/google', async (req, res) => {
  const { idToken } = req.body || {};
  if (!idToken || typeof idToken !== 'string') {
    return res.status(400).json({ error: 'Google ID token is required.' });
  }
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    if (!decoded.email || !decoded.email_verified) {
      return res.status(401).json({ error: 'Verified Google email is required.' });
    }
    const cleanEmail = decoded.email.toLowerCase();
    let user = idx.usersByEmail.get(cleanEmail);
    const nowIso = new Date().toISOString();

    if (!user) {
      const baseUsername = cleanEmail.split('@')[0].replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 20) || 'member';
      let candidate = baseUsername;
      if (idx.usersByUsername.has(candidate.toLowerCase())) {
        candidate = `${baseUsername}_${crypto.randomInt(100, 999)}`;
      }
      const { salt, passwordHash } = hashPassword(crypto.randomBytes(24).toString('hex'));
      user = {
        id: 'usr-' + Date.now() + '-' + crypto.randomBytes(4).toString('hex'),
        fullName: decoded.name || cleanEmail.split('@')[0],
        username: candidate,
        email: cleanEmail,
        phone: '+251 900 000 000',
        passwordHash,
        salt,
        role: cleanEmail === BOOTSTRAPPED_ADMIN_EMAIL ? 'admin' : 'user',
        status: 'active',
        emailVerified: true,
        phoneVerified: false,
        avatar: decoded.picture || '',
        bio: '',
        city: 'Addis Ababa',
        preferences: { theme: 'dark', emailNotifications: true },
        createdAt: nowIso,
        lastActiveAt: nowIso,
      };
      db.users.push(user);
      indexUpsertUser(user);
      logActivity(user.id, user.fullName, 'USER_GOOGLE_REGISTERED', 'user', user.id, `Signed up via Google (${cleanEmail}).`);
      broadcastToAdmins({ type: 'user:registered', user: cleanUser(user) });
      scheduleAdminOverviewBroadcast();
    } else {
      if (user.status === 'suspended') {
        return res.status(403).json({ error: 'Your account has been suspended by an administrator.' });
      }
      user.emailVerified = true;
      user.lastActiveAt = nowIso;
      if (!user.avatar && decoded.picture) user.avatar = decoded.picture;
      if (cleanEmail === BOOTSTRAPPED_ADMIN_EMAIL) user.role = 'admin';
    }

    const rawToken = createSession(user.id);
    saveDatabaseSync(false);
    setSessionCookie(req, res, rawToken);
    res.json({ user: cleanUser(user), token: rawToken });
  } catch {
    res.status(401).json({ error: 'Unable to verify Google Sign-In token.' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  const rawToken = extractSessionToken(req);
  if (rawToken) {
    const hash = sha256(rawToken);
    idx.sessionsByHash.delete(hash);
    db.sessions = db.sessions.filter((s) => s.tokenHash !== hash);
    saveDatabaseSync(false);
  }
  clearSessionCookie(req, res);
  res.json({ success: true });
});

app.post('/api/auth/verify/send', requireAuth, (req, res) => {
  const user = (req as any).user as StoredUser;
  const code = String(crypto.randomInt(100000, 999999));
  user.verificationCodeHash = sha256(code);
  user.verificationExpiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  saveDatabaseSync();
  res.json({
    success: true,
    message: 'A 6-digit verification code has been generated.',
    previewCode: code,
  });
});

app.post('/api/auth/verify/confirm', requireAuth, (req, res) => {
  const user = (req as any).user as StoredUser;
  const { code, channel } = req.body || {};
  const cleanCode = String(code || '').trim();
  if (!user.verificationCodeHash || !user.verificationExpiresAt || Date.parse(user.verificationExpiresAt) < Date.now()) {
    return res.status(400).json({ error: 'Verification code expired. Please request a new code.' });
  }
  if (sha256(cleanCode) !== user.verificationCodeHash) {
    return res.status(400).json({ error: 'Invalid verification code.' });
  }
  if (channel === 'phone') {
    user.phoneVerified = true;
  } else {
    user.emailVerified = true;
  }
  user.verificationCodeHash = null;
  user.verificationExpiresAt = null;
  saveDatabaseSync();
  res.json({ user: cleanUser(user) });
});

app.post('/api/auth/forgot-password', (req, res) => {
  const { identifier } = req.body || {};
  const cleanId = String(identifier || '').trim().toLowerCase();
  if (!cleanId) {
    return res.status(400).json({ error: 'Please enter your email address or username.' });
  }

  const requesterKey = crypto.randomBytes(24).toString('hex');
  const requestId = 'pwr-' + Date.now() + '-' + crypto.randomBytes(4).toString('hex');
  const nowIso = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

  const user = db.users.find(
    (u) => u.email.toLowerCase() === cleanId || u.username.toLowerCase() === cleanId
  );

  if (!user || user.status === 'suspended') {
    return res.json({
      success: true,
      requestId,
      requesterKey,
      status: 'pending',
      message: 'Password recovery request submitted. Please wait for an administrator to approve your request.',
    });
  }

  if (!Array.isArray(db.passwordRecoveryRequests)) db.passwordRecoveryRequests = [];
  // Supersede previous pending requests for this same user
  for (const prev of db.passwordRecoveryRequests) {
    if (prev.userId === user.id && prev.status === 'pending') {
      prev.status = 'rejected';
      prev.reviewNote = 'Superseded by a newer recovery request.';
      prev.reviewedAt = nowIso;
    }
  }

  const reqRecord = {
    id: requestId,
    userId: user.id,
    userName: user.fullName,
    userUsername: user.username,
    userEmail: user.email,
    userPhone: user.phone,
    status: 'pending',
    requesterKeyHash: sha256(requesterKey),
    approvalCodeHash: null as string | null,
    requestedAt: nowIso,
    expiresAt,
  };
  db.passwordRecoveryRequests.unshift(reqRecord);


  for (const admin of db.users.filter((u) => u.role === 'admin' && u.status === 'active')) {
    createUserNotification(
      admin.id,
      `Password Reset Approval Needed`,
      `${user.fullName} (@${user.username}) requested a password reset. Open User Management to approve or reject.`,
      'system',
      reqRecord.id
    );
  }
  logActivity(
    user.id,
    user.fullName,
    'PASSWORD_RECOVERY_REQUESTED',
    'user',
    user.id,
    `Submitted password recovery request (${reqRecord.id}).`
  );
  saveDatabaseSync();

  const cleanedReq = cleanRecoveryRequest(reqRecord);
  broadcastToAdmins({ type: 'password_recovery:created', request: cleanedReq });
  scheduleAdminOverviewBroadcast();

  res.json({
    success: true,
    requestId,
    requesterKey,
    status: 'pending',
    message: 'Password recovery request sent to administrators. Once approved, this screen will unlock so you can set a new password.',
  });
});

app.get('/api/auth/forgot-password/status', (req, res) => {
  const requestId = String(req.query.requestId || '').trim();
  const key = String(req.query.key || '').trim();
  if (!requestId || !key) {
    return res.status(400).json({ error: 'Recovery request credentials required.' });
  }

  const record = (db.passwordRecoveryRequests || []).find((r) => r.id === requestId);
  if (!record || record.requesterKeyHash !== sha256(key)) {
    return res.json({ status: 'pending' });
  }

  if (Date.parse(record.expiresAt) < Date.now() && (record.status === 'pending' || record.status === 'approved')) {
    record.status = 'rejected';
    record.reviewNote = 'Recovery request expired. Please submit a new request.';
    saveDatabaseSync(false);
  }

  res.json({
    status: record.status,
    reviewNote: record.reviewNote,
    expiresAt: record.expiresAt,
  });
});

app.post('/api/auth/reset-password', (req, res) => {
  const { requestId, requesterKey, identifier, code, newPassword, confirmPassword } = req.body || {};
  const rawNew = String(newPassword || '');
  const rawConfirm = String(confirmPassword || '');

  if (rawNew.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
  }
  if (rawNew !== rawConfirm) {
    return res.status(400).json({ error: 'New password and confirmation do not match.' });
  }

  let user: StoredUser | undefined;
  let approvedRecord: any = null;

  if (requestId && requesterKey) {
    const reqHash = sha256(String(requesterKey));
    const rec = (db.passwordRecoveryRequests || []).find(
      (r) => r.id === String(requestId) && r.requesterKeyHash === reqHash
    );
    if (!rec) {
      return res.status(400).json({ error: 'Invalid recovery request session.' });
    }
    if (rec.status !== 'approved') {
      return res.status(403).json({ error: 'Administrator approval is required before resetting your password.' });
    }
    if (Date.parse(rec.expiresAt) < Date.now()) {
      return res.status(400).json({ error: 'This approved recovery request has expired. Please request again.' });
    }
    approvedRecord = rec;
    user = idx.usersById.get(rec.userId);
  } else {
    const cleanId = String(identifier || '').trim().toLowerCase();
    const cleanCode = String(code || '').trim();
    if (!cleanId || !cleanCode) {
      return res.status(400).json({ error: 'Account identifier and admin approval code are required.' });
    }
    user = db.users.find(
      (u) => u.email.toLowerCase() === cleanId || u.username.toLowerCase() === cleanId
    );
    if (user) {
      const codeHash = sha256(cleanCode);
      approvedRecord = (db.passwordRecoveryRequests || []).find(
        (r) =>
          r.userId === user!.id &&
          r.status === 'approved' &&
          r.approvalCodeHash === codeHash &&
          Date.parse(r.expiresAt) >= Date.now()
      );
    }
  }

  if (!user || !approvedRecord) {
    return res.status(400).json({ error: 'Invalid or unapproved password reset request/code.' });
  }

  const nowIso = new Date().toISOString();
  const { salt, passwordHash } = hashPassword(rawNew);
  user.salt = salt;
  user.passwordHash = passwordHash;
  user.passwordLastUpdatedAt = nowIso;
  user.resetCodeHash = null;
  user.resetExpiresAt = null;
  approvedRecord.status = 'completed';
  approvedRecord.approvalCode = undefined;
  approvedRecord.approvalCodeHash = null;

  for (const s of db.sessions) {
    if (s.userId === user.id) idx.sessionsByHash.delete(s.tokenHash);
  }
  db.sessions = db.sessions.filter((s) => s.userId !== user.id);

  logActivity(user.id, user.fullName, 'PASSWORD_RESET', 'user', user.id, 'Completed admin-approved password reset.');
  saveDatabaseSync();
  broadcastToAdmins({ type: 'password_recovery:updated', request: cleanRecoveryRequest(approvedRecord) });

  res.json({ success: true, message: 'Password updated! You can now sign in with your new password.' });
});

app.put('/api/auth/profile', requireAuth, (req, res) => {
  const user = (req as any).user as StoredUser;
  const { fullName, username, phone, bio, city, avatar, preferences } = req.body || {};

  if (fullName !== undefined) {
    const v = String(fullName).trim();
    if (v.length < 2 || v.length > 100) return res.status(400).json({ error: 'Full name must be 2–100 characters.' });
    user.fullName = v;
  }
  if (username !== undefined) {
    const v = String(username).trim().replace(/^@/, '');
    if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(v)) return res.status(400).json({ error: 'Invalid username format.' });
    const existing = idx.usersByUsername.get(v.toLowerCase());
    if (existing && existing.id !== user.id) return res.status(409).json({ error: 'Username already taken.' });
    idx.usersByUsername.delete(user.username.toLowerCase());
    user.username = v;
    idx.usersByUsername.set(v.toLowerCase(), user);
  }
  if (phone !== undefined) {
    const v = String(phone).trim();
    if (v.replace(/\D/g, '').length < 9) return res.status(400).json({ error: 'Invalid phone number.' });
    if (v !== user.phone) user.phoneVerified = false;
    user.phone = v;
  }
  if (bio !== undefined) user.bio = String(bio).slice(0, 300);
  if (city !== undefined) user.city = String(city).slice(0, 80);
  if (avatar !== undefined) user.avatar = String(avatar).slice(0, 500);
  if (preferences && typeof preferences === 'object') {
    const enabledList =
      Array.isArray(db.platformSettings.enabledThemes) && db.platformSettings.enabledThemes.length > 0
        ? db.platformSettings.enabledThemes
        : Array.from(ALLOWED_THEME_PRESETS);

    let requestedPreset =
      preferences.themePreset === null
        ? null
        : preferences.themePreset !== undefined
          ? sanitizeThemePreset(preferences.themePreset)
          : user.preferences?.themePreset || null;

    if (
      preferences.themePreset !== undefined &&
      preferences.themePreset !== null &&
      !requestedPreset
    ) {
      return res.status(400).json({ error: 'Invalid theme preset selected.' });
    }

    // If user previously had a theme preset that was later disabled by admin, fall back to null smoothly
    // rather than failing light/dark toggles or accent saves.
    if (requestedPreset && !enabledList.includes(requestedPreset)) {
      if (preferences.themePreset !== undefined && preferences.themePreset !== user.preferences?.themePreset) {
        return res.status(400).json({ error: 'Selected theme is currently disabled by administrator.' });
      }
      requestedPreset = null;
    }

    const requestedAccent =
      preferences.accentColor === null || preferences.accentColor === ''
        ? null
        : preferences.accentColor !== undefined
          ? sanitizeHexColor(preferences.accentColor)
          : user.preferences?.accentColor || null;

    if (
      preferences.accentColor !== undefined &&
      preferences.accentColor !== null &&
      preferences.accentColor !== '' &&
      !requestedAccent
    ) {
      return res.status(400).json({ error: 'Accent color must be a valid 6-digit hex code.' });
    }

    user.preferences = {
      theme: preferences.theme === 'light' ? 'light' : 'dark',
      themePreset: requestedPreset,
      accentColor: requestedAccent,
      followPlatformDefault:
        preferences.followPlatformDefault !== undefined
          ? Boolean(preferences.followPlatformDefault)
          : Boolean(user.preferences?.followPlatformDefault),
      emailNotifications: preferences.emailNotifications !== false,
    };
  }

  // Sync display name/avatar/phone to user's memories & tickets
  for (const m of db.memories) {
    if (m.userId === user.id) {
      m.userName = user.fullName;
      m.userUsername = user.username;
      m.userAvatar = user.avatar;
    }
  }
  for (const tkt of db.tickets) {
    if (tkt.userId === user.id) {
      tkt.holderName = user.fullName;
      tkt.holderPhone = user.phone;
      tkt.holderAvatar = user.avatar;
      tkt.qrPayload = buildTicketQrPayload(tkt);
      broadcastToUser(user.id, { type: 'ticket:updated', ticket: tkt });
      broadcastToAdmins({ type: 'ticket:updated', ticket: tkt });
    }
  }
  saveDatabaseSync();
  const cleaned = cleanUser(user);
  broadcastToUser(user.id, { type: 'user:updated', user: cleaned });
  res.json({ user: cleaned });
});

app.put('/api/auth/password', requireAuth, (req, res) => {
  const user = (req as any).user as StoredUser;
  const { currentPassword, newPassword, confirmPassword } = req.body || {};
  if (!verifyPassword(String(currentPassword || ''), user)) {
    return res.status(401).json({ error: 'Current password is incorrect.' });
  }
  if (!newPassword || String(newPassword).length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }
  if (newPassword !== confirmPassword) {
    return res.status(400).json({ error: 'Passwords do not match.' });
  }
  const { salt, passwordHash } = hashPassword(String(newPassword));
  user.salt = salt;
  user.passwordHash = passwordHash;
  user.passwordLastUpdatedAt = new Date().toISOString();
  const currentTokenHash = (req as any).sessionTokenHash as string | undefined;
  db.sessions = db.sessions.filter(
    (s) => s.userId !== user.id || (currentTokenHash && s.tokenHash === currentTokenHash)
  );
  logActivity(user.id, user.fullName, 'PASSWORD_UPDATED', 'user', user.id, 'Updated account password.');
  saveDatabaseSync();
  res.json({ success: true });
});

// ---------------------------------------------------------------------------
// Secure Upload Endpoints (Base64 + Large Binary Video Upload)
// ---------------------------------------------------------------------------
const UPLOADS_ROOT = STORAGE_PATHS.uploadsDir;
const ALLOWED_FOLDERS = new Set(['posters', 'proofs', 'payment-qr', 'memories', 'avatars', 'videos']);
const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
  'video/x-matroska': '.mkv',
  'video/matroska': '.mkv',
  'video/x-msvideo': '.avi',
  'video/avi': '.avi',
  'video/x-m4v': '.m4v',
  'video/ogg': '.ogv',
  'video/3gpp': '.3gp',
  'video/3gpp2': '.3gp',
  'video/mpeg': '.mpeg',
  'application/pdf': '.pdf',
};
const ALLOWED_BINARY_EXT = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.pdf',
  '.mp4',
  '.webm',
  '.mov',
  '.mkv',
  '.avi',
  '.m4v',
  '.ogv',
  '.3gp',
  '.mpeg',
]);

app.get('/api/members/:id/public', requireAuth, (req, res) => {
  const member = idx.usersById.get(String(req.params.id || ''));
  if (!member || member.status === 'suspended') {
    return res.status(404).json({ error: 'Member profile not found.' });
  }
  const memberMemoriesCount = db.memories.filter((m) => m.userId === member.id && !m.isHidden).length;
  res.json({
    member: {
      id: member.id,
      fullName: member.fullName,
      username: member.username,
      avatar: member.avatar || '',
      bio: member.bio || '',
      city: member.city || '',
      role: member.role,
      verified: Boolean(member.emailVerified || member.phoneVerified),
      createdAt: member.createdAt,
      memoriesCount: memberMemoriesCount,
    },
  });
});

app.post('/api/uploads', requireAuth, (req, res) => {
  const { dataBase64, folder } = req.body || {};
  const targetFolder = ALLOWED_FOLDERS.has(folder) ? folder : 'proofs';

  if (!dataBase64 || typeof dataBase64 !== 'string') {
    return res.status(400).json({ error: 'File payload is required.' });
  }

  const match = dataBase64.match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/);
  if (!match) {
    return res.status(400).json({ error: 'Invalid base64 data URI format.' });
  }
  const mime = match[1].toLowerCase();
  const ext = MIME_TO_EXT[mime];
  if (!ext) {
    return res.status(400).json({ error: 'Unsupported file type.' });
  }

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 16 * 1024 * 1024) {
    return res.status(413).json({ error: 'File exceeds the 16MB base64 upload limit.' });
  }

  const folderDir = path.resolve(UPLOADS_ROOT, targetFolder);
  if (!folderDir.startsWith(UPLOADS_ROOT + path.sep)) {
    return res.status(400).json({ error: 'Invalid upload directory.' });
  }
  fs.mkdirSync(folderDir, { recursive: true });

  const safeName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
  const destination = path.resolve(folderDir, safeName);
  if (!destination.startsWith(folderDir + path.sep)) {
    return res.status(400).json({ error: 'Invalid destination path.' });
  }

  fs.writeFileSync(destination, buffer);
  const assetRecord = mirrorUploadedFile(STORAGE_PATHS, `${targetFolder}/${safeName}`, buffer);
  if (!Array.isArray(db.mediaAssets)) db.mediaAssets = [];
  db.mediaAssets.unshift(assetRecord);

  saveDatabaseSync(false);

  res.status(201).json({
    url: `/uploads/${targetFolder}/${safeName}`,
    mimeType: mime,
    size: buffer.length,
    sha256: assetRecord.sha256,
  });
});

app.post(
  '/api/uploads/binary',
  requireAuth,
  express.raw({ type: () => true, limit: '105mb' }),
  (req, res) => {
    const rawFolder = String(req.query.folder || 'videos').trim();
    const targetFolder = ALLOWED_FOLDERS.has(rawFolder) ? rawFolder : 'videos';
    const rawMime = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    const rawHeaderName = String(req.headers['x-file-name'] || req.query.filename || '');
    let decodedName = rawHeaderName;
    try {
      decodedName = decodeURIComponent(rawHeaderName);
    } catch {
      // keep raw
    }
    const rawExt = path.extname(path.basename(decodedName)).toLowerCase();
    const ext = MIME_TO_EXT[rawMime] || (ALLOWED_BINARY_EXT.has(rawExt) ? rawExt : '');

    if (!ext) {
      return res.status(400).json({
        error: 'Unsupported video or media format. Supported formats include MP4, MOV, WebM, MKV, AVI, M4V, OGV, 3GP.',
      });
    }

    const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (buffer.length === 0) {
      return res.status(400).json({ error: 'Uploaded file is empty.' });
    }
    if (buffer.length > 100 * 1024 * 1024) {
      return res.status(413).json({ error: 'File exceeds the 100MB upload limit.' });
    }

    const folderDir = path.resolve(UPLOADS_ROOT, targetFolder);
    if (!folderDir.startsWith(UPLOADS_ROOT + path.sep)) {
      return res.status(400).json({ error: 'Invalid upload directory.' });
    }
    fs.mkdirSync(folderDir, { recursive: true });

    const safeName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    const destination = path.resolve(folderDir, safeName);
    if (!destination.startsWith(folderDir + path.sep)) {
      return res.status(400).json({ error: 'Invalid destination path.' });
    }

    fs.writeFileSync(destination, buffer);
    const assetRecord = mirrorUploadedFile(STORAGE_PATHS, `${targetFolder}/${safeName}`, buffer);
    if (!Array.isArray(db.mediaAssets)) db.mediaAssets = [];
    db.mediaAssets.unshift(assetRecord);
    if (db.mediaAssets.length > 5000) {
      db.mediaAssets = db.mediaAssets.slice(0, 5000);
    }
    saveDatabaseSync(false);

    res.status(201).json({
      url: `/uploads/${targetFolder}/${safeName}`,
      mimeType: rawMime || 'video/mp4',
      size: buffer.length,
      sha256: assetRecord.sha256,
    });
  }
);

// ---------------------------------------------------------------------------
// User Ticket Purchase & Orders
// ---------------------------------------------------------------------------
app.post('/api/orders', requireAuth, async (req, res) => {
  const user = (req as any).user as StoredUser;
  const idemKey = getIdempotencyKey(req);
  const idemScope = idemKey ? `order:${user.id}:${idemKey}` : '';
  if (idemScope) {
    const cached = checkIdempotency(idemScope);
    if (cached) return res.status(cached.status).json(cached.body);
  }

  syncScheduledEvents();

  if (db.platformSettings.maintenanceMode && user.role !== 'admin') {
    return res.status(503).json({ error: 'Ticketing is temporarily paused for scheduled maintenance.' });
  }

  const { eventId, quantity, paymentMethodId, transactionReference, payerName, payerPhone, proofUrl, proofFileName } = req.body || {};
  const qty = Number(quantity);

  if (!eventId || !Number.isInteger(qty) || qty < 1 || qty > db.platformSettings.maxTicketsPerOrder) {
    return res.status(400).json({ error: `Ticket quantity must be between 1 and ${db.platformSettings.maxTicketsPerOrder}.` });
  }

  const method = db.paymentMethods.find((m) => m.id === paymentMethodId && m.isActive);
  if (!method) {
    return res.status(400).json({ error: 'Selected payment method is invalid or inactive.' });
  }

  const cleanRef = String(transactionReference || '').trim();
  const cleanProofUrl = String(proofUrl || '').trim();
  if (!cleanRef || cleanRef.length < 3) {
    return res.status(400).json({ error: 'Payment transaction reference is required.' });
  }
  if (!cleanProofUrl) {
    return res.status(400).json({ error: 'Please upload your payment proof screenshot or receipt.' });
  }

  const result = await withEntityLock(`event:${eventId}`, () => {
    if (idemScope) {
      const cached = checkIdempotency(idemScope);
      if (cached) return cached;
    }

    const event = idx.eventsById.get(eventId);
    if (!event || event.status !== 'published') {
      return { status: 404, body: { error: 'This event is not currently available for ticket sales.' } };
    }
    if (isEventScheduleEnded(event)) {
      return { status: 409, body: { error: 'This event has already ended and ticket sales are closed.' } };
    }

    const remaining = Math.max(0, Number(event.totalTickets) - Number(event.soldTickets) - Number(event.pendingTickets || 0));
    if (qty > remaining) {
      return {
        status: 409,
        body: {
          error: remaining === 0
            ? 'Tickets for this event are currently sold out or reserved.'
            : `Only ${remaining} ticket(s) currently remain available.`,
        },
      };
    }

    const nowIso = new Date().toISOString();
    const totalAmount = Number(event.price) * qty;
    const order = {
      id: 'ord-' + Date.now() + '-' + crypto.randomBytes(4).toString('hex'),
      orderNumber: `DYN-${new Date().getFullYear()}-${crypto.randomInt(10000, 99999)}`,
      userId: user.id,
      userName: user.fullName,
      userEmail: user.email,
      userPhone: user.phone,
      eventId: event.id,
      eventTitle: event.title,
      eventCategory: event.category,
      eventDate: event.date,
      eventEndDate: event.endDate || event.date,
      eventTime: event.time,
      eventEndTime: event.endTime || '22:00',
      eventVenue: event.venue,
      eventCity: event.city || 'Addis Ababa',
      eventPosterUrl: event.posterUrl,
      quantity: qty,
      unitPrice: Number(event.price),
      totalAmount,
      currency: event.currency || db.platformSettings.currency,
      paymentMethodId: method.id,
      paymentMethodName: method.name,
      transactionReference: cleanRef.slice(0, 120),
      payerName: String(payerName || user.fullName).trim().slice(0, 100),
      payerPhone: String(payerPhone || user.phone).trim().slice(0, 40),
      proofUrl: cleanProofUrl,
      proofFileName: String(proofFileName || 'payment-proof').slice(0, 120),
      status: 'pending',
      adminNotes: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    event.pendingTickets = Number(event.pendingTickets || 0) + qty;
    event.updatedAt = nowIso;
    db.orders.unshift(order);
    idx.ordersById.set(order.id, order);

    createUserNotification(
      user.id,
      `Payment Submitted: ${order.orderNumber}`,
      `Your proof for ${qty}x ${event.title} (${totalAmount} ${order.currency}) via ${method.name} is awaiting admin verification.`,
      'payment',
      order.id
    );

    for (const admin of db.users.filter((u) => u.role === 'admin' && u.status === 'active')) {
      createUserNotification(
        admin.id,
        `New Payment Proof: ${order.orderNumber}`,
        `${user.fullName} submitted ${totalAmount} ${order.currency} via ${method.name} for ${qty}x ${event.title}.`,
        'payment',
        order.id
      );
    }

    logActivity(user.id, user.fullName, 'PAYMENT_PROOF_SUBMITTED', 'order', order.id, `${qty}x ${event.title} (${totalAmount} ${order.currency})`);
    saveDatabaseSync();

    // Real-time broadcasts
    broadcastToUser(user.id, { type: 'order:created', order });
    broadcastToAdmins({ type: 'order:created', order });
    broadcastEventChange('updated', event);
    scheduleAdminOverviewBroadcast();

    const payload = { status: 201, body: { order } };
    if (idemScope) storeIdempotency(idemScope, payload.status, payload.body);
    return payload;
  });

  res.status(result.status).json(result.body);
});

// ---------------------------------------------------------------------------
// Event Memories Routes
// ---------------------------------------------------------------------------
app.get('/api/memories', (req, res) => {
  const eventId = req.query.eventId ? String(req.query.eventId) : '';
  const limit = Math.min(200, Math.max(1, Number(req.query.limit || 100)));
  const offset = Math.max(0, Number(req.query.offset || 0));

  const filtered = db.memories
    .filter((m) => !m.isHidden && (!eventId || m.eventId === eventId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const list = filtered.slice(offset, offset + limit).map((m) => ({
    ...m,
    comments: [...(idx.commentsByMemoryId.get(m.id) || [])].sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt)
    ),
  }));
  res.json({ memories: list, total: filtered.length, hasMore: offset + list.length < filtered.length });
});

app.post('/api/memories', requireAuth, (req, res) => {
  const user = (req as any).user as StoredUser;
  const idemKey = getIdempotencyKey(req);
  const idemScope = idemKey ? `mem:${user.id}:${idemKey}` : '';
  if (idemScope) {
    const cached = checkIdempotency(idemScope);
    if (cached) return res.status(cached.status).json(cached.body);
  }

  if (!db.platformSettings.allowMemoriesUploads && user.role !== 'admin') {
    return res.status(403).json({ error: 'Memory uploads are currently disabled by administrator.' });
  }
  const { eventId, caption, mediaUrl, mediaType } = req.body || {};
  const event = idx.eventsById.get(eventId);
  if (!event) {
    return res.status(404).json({ error: 'Please select a valid event for your memory.' });
  }
  if (!mediaUrl || typeof mediaUrl !== 'string') {
    return res.status(400).json({ error: 'Please upload a photo or video.' });
  }

  const nowIso = new Date().toISOString();
  const memory = {
    id: 'mem-' + Date.now() + '-' + crypto.randomBytes(4).toString('hex'),
    userId: user.id,
    userName: user.fullName,
    userUsername: user.username,
    userAvatar: user.avatar,
    eventId: event.id,
    eventTitle: event.title,
    caption: String(caption || '').trim().slice(0, 1000),
    mediaUrl,
    mediaType: mediaType === 'video' ? 'video' : 'image',
    likes: [],
    commentsCount: 0,
    reports: [],
    isHidden: false,
    createdAt: nowIso,
  };

  db.memories.unshift(memory);
  const fullMemory = { ...memory, comments: [] };
  logActivity(user.id, user.fullName, 'MEMORY_POSTED', 'memory', memory.id, `Shared memory for ${event.title}`);
  saveDatabaseSync();

  broadcastPacket({ type: 'memory:created', memory: fullMemory });
  scheduleAdminOverviewBroadcast();

  const responseBody = { memory: fullMemory };
  if (idemScope) storeIdempotency(idemScope, 201, responseBody);
  res.status(201).json(responseBody);
});

app.post('/api/memories/:id/like', requireAuth, (req, res) => {
  const user = (req as any).user as StoredUser;
  const memory = db.memories.find((m) => m.id === req.params.id && !m.isHidden);
  if (!memory) return res.status(404).json({ error: 'Memory not found.' });

  if (!Array.isArray(memory.likes)) memory.likes = [];
  const i = memory.likes.indexOf(user.id);
  if (i >= 0) {
    memory.likes.splice(i, 1);
  } else {
    memory.likes.push(user.id);
  }
  saveDatabaseSync();
  broadcastPacket({ type: 'memory:liked', memoryId: memory.id, likes: [...memory.likes] });
  res.json({ likes: memory.likes });
});

app.post('/api/memories/:id/comments', requireAuth, (req, res) => {
  const user = (req as any).user as StoredUser;
  const idemKey = getIdempotencyKey(req);
  const idemScope = idemKey ? `cmt:${user.id}:${req.params.id}:${idemKey}` : '';
  if (idemScope) {
    const cached = checkIdempotency(idemScope);
    if (cached) return res.status(cached.status).json(cached.body);
  }

  const memory = db.memories.find((m) => m.id === req.params.id && !m.isHidden);
  if (!memory) return res.status(404).json({ error: 'Memory not found.' });

  const text = String(req.body?.text || '').trim();
  if (!text || text.length > 500) {
    return res.status(400).json({ error: 'Comment must be between 1 and 500 characters.' });
  }

  const comment = {
    id: 'cmt-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
    memoryId: memory.id,
    userId: user.id,
    userName: user.fullName,
    userUsername: user.username,
    userAvatar: user.avatar,
    text,
    createdAt: new Date().toISOString(),
  };

  db.memoryComments.push(comment);
  const memComments = idx.commentsByMemoryId.get(memory.id);
  if (memComments) memComments.push(comment);
  else idx.commentsByMemoryId.set(memory.id, [comment]);

  memory.commentsCount = (idx.commentsByMemoryId.get(memory.id) || []).length;
  saveDatabaseSync();

  broadcastPacket({
    type: 'memory:commented',
    memoryId: memory.id,
    comment,
    commentsCount: memory.commentsCount,
  });

  const responseBody = { comment, commentsCount: memory.commentsCount };
  if (idemScope) storeIdempotency(idemScope, 201, responseBody);
  res.status(201).json(responseBody);
});

app.post('/api/memories/:id/report', requireAuth, (req, res) => {
  const user = (req as any).user as StoredUser;
  const memory = db.memories.find((m) => m.id === req.params.id);
  if (!memory) return res.status(404).json({ error: 'Memory not found.' });

  const reason = String(req.body?.reason || 'Inappropriate content').trim().slice(0, 300);
  if (!Array.isArray(memory.reports)) memory.reports = [];
  if (!memory.reports.some((r: any) => r.userId === user.id)) {
    memory.reports.push({
      id: 'rep-' + Date.now(),
      userId: user.id,
      userName: user.fullName,
      reason,
      createdAt: new Date().toISOString(),
    });
    for (const admin of db.users.filter((u) => u.role === 'admin')) {
      createUserNotification(admin.id, 'Memory Reported', `${user.fullName} reported a memory on ${memory.eventTitle}: "${reason}"`, 'system', memory.id);
    }
    saveDatabaseSync();
    broadcastToAdmins({ type: 'memory:moderated', memory });
    scheduleAdminOverviewBroadcast();
  }
  res.json({ success: true });
});

app.delete('/api/memories/:id', requireAuth, (req, res) => {
  const user = (req as any).user as StoredUser;
  const i = db.memories.findIndex((m) => m.id === req.params.id);
  if (i === -1) return res.status(404).json({ error: 'Memory not found.' });

  const memory = db.memories[i];
  if (memory.userId !== user.id && user.role !== 'admin') {
    return res.status(403).json({ error: 'You can only delete your own memories.' });
  }

  db.memories.splice(i, 1);
  idx.commentsByMemoryId.delete(memory.id);
  db.memoryComments = db.memoryComments.filter((c) => c.memoryId !== memory.id);
  logActivity(user.id, user.fullName, 'MEMORY_DELETED', 'memory', memory.id, `Removed memory from ${memory.eventTitle}`);
  saveDatabaseSync();

  broadcastPacket({ type: 'memory:deleted', memoryId: memory.id });
  scheduleAdminOverviewBroadcast();
  res.json({ success: true });
});

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------
app.post('/api/notifications/:id/read', requireAuth, (req, res) => {
  const user = (req as any).user as StoredUser;
  const notif = db.notifications.find((n) => n.id === req.params.id && n.userId === user.id);
  if (!notif) return res.status(404).json({ error: 'Notification not found.' });
  notif.read = true;
  saveDatabaseSync();
  broadcastToUser(user.id, { type: 'notifications:read', notificationId: notif.id });
  res.json({ success: true });
});

app.post('/api/notifications/read-all', requireAuth, (req, res) => {
  const user = (req as any).user as StoredUser;
  for (const n of db.notifications) {
    if (n.userId === user.id) n.read = true;
  }
  saveDatabaseSync();
  broadcastToUser(user.id, { type: 'notifications:read_all' });
  res.json({ success: true });
});

// ---------------------------------------------------------------------------
// Admin Control Panel Routes (Single-Pass Indexed Overview & Bootstrap)
// ---------------------------------------------------------------------------
function buildAdminOverviewData() {
  const approvedOrders: any[] = [];
  let pendingPayments = 0;
  let approvedPayments = 0;
  let rejectedPayments = 0;
  let totalRevenue = 0;

  const daysMap = new Map<string, { date: string; revenue: number; tickets: number }>();
  for (let i = 9; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000).toISOString().split('T')[0];
    daysMap.set(d, { date: d.slice(5), revenue: 0, tickets: 0 });
  }
  const revenueByEventMap = new Map<string, number>();
  const pmMap = new Map<string, { name: string; count: number; amount: number }>();

  for (const o of db.orders) {
    if (o.status === 'pending') pendingPayments += 1;
    else if (o.status === 'rejected') rejectedPayments += 1;
    else if (o.status === 'approved') {
      approvedPayments += 1;
      approvedOrders.push(o);
      const amt = Number(o.totalAmount || 0);
      totalRevenue += amt;
      revenueByEventMap.set(o.eventId, (revenueByEventMap.get(o.eventId) || 0) + amt);

      const dayKey = (o.reviewedAt || o.createdAt).split('T')[0];
      const bucket = daysMap.get(dayKey);
      if (bucket) {
        bucket.revenue += amt;
        bucket.tickets += Number(o.quantity || 0);
      }
      const curPm = pmMap.get(o.paymentMethodName) || { name: o.paymentMethodName, count: 0, amount: 0 };
      curPm.count += 1;
      curPm.amount += amt;
      pmMap.set(o.paymentMethodName, curPm);
    }
  }

  const totalTicketsSold = db.tickets
    .filter((t) => t.status !== 'cancelled')
    .reduce((sum, t) => sum + Math.max(1, Number(t.quantity || 1)), 0);
  const todayStr = new Date().toISOString().split('T')[0];
  let publishedEvents = 0;
  let upcomingEvents = 0;
  const revenueByEvent = db.events.map((e) => {
    if (e.status === 'published') {
      publishedEvents += 1;
      if (e.date >= todayStr) upcomingEvents += 1;
    }
    return {
      eventId: e.id,
      title: e.title,
      sold: Number(e.soldTickets || 0),
      total: Number(e.totalTickets || 0),
      revenue: revenueByEventMap.get(e.id) || 0,
    };
  });

  return {
    metrics: {
      totalUsers: db.users.length,
      activeUsers: db.users.filter((u) => u.status === 'active').length,
      totalEvents: db.events.length,
      publishedEvents,
      upcomingEvents,
      totalTicketsSold,
      totalRevenue,
      pendingPayments,
      approvedPayments,
      rejectedPayments,
      totalMemories: db.memories.length,
      reportedMemories: db.memories.filter((m) => Array.isArray(m.reports) && m.reports.length > 0).length,
    },
    revenueByDay: Array.from(daysMap.values()),
    revenueByEvent,
    paymentMethodBreakdown: Array.from(pmMap.values()),
    recentRegistrations: [...db.users].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8).map(cleanUser),
    recentTransactions: [...db.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 10),
    activityFeed: db.activityLogs.slice(0, 20),
  };
}

function buildAdminUsersList() {
  const orderCountByUser = new Map<string, number>();
  const spentByUser = new Map<string, number>();
  const ticketCountByUser = new Map<string, number>();

  for (const o of db.orders) {
    orderCountByUser.set(o.userId, (orderCountByUser.get(o.userId) || 0) + 1);
    if (o.status === 'approved') {
      spentByUser.set(o.userId, (spentByUser.get(o.userId) || 0) + Number(o.totalAmount || 0));
    }
  }
  for (const t of db.tickets) {
    if (t.status !== 'cancelled') {
      ticketCountByUser.set(
        t.userId,
        (ticketCountByUser.get(t.userId) || 0) + Math.max(1, Number(t.quantity || 1))
      );
    }
  }

  return [...db.users]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((u) => ({
      ...cleanUser(u),
      ordersCount: orderCountByUser.get(u.id) || 0,
      ticketsCount: ticketCountByUser.get(u.id) || 0,
      totalSpent: spentByUser.get(u.id) || 0,
    }));
}

app.get('/api/admin/bootstrap', requireAuth, requireAdmin, (_req, res) => {
  syncScheduledEvents();
  res.setHeader('Cache-Control', 'private, no-cache');
  res.json({
    stateVersion: dbStateVersion,
    overview: buildAdminOverviewData(),
    events: [...db.events].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    categories: [...(db.categories || [])].sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0)),
    audiences: [...(db.audiences || [])],
    orders: [...db.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    tickets: [...db.tickets].sort((a, b) => b.issuedAt.localeCompare(a.issuedAt)),
    paymentMethods: [...db.paymentMethods].sort((a, b) => a.sortOrder - b.sortOrder),
    users: buildAdminUsersList(),
    passwordRecoveryRequests: [...(db.passwordRecoveryRequests || [])]
      .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt))
      .map(cleanRecoveryRequest),
    memories: [...db.memories].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    announcements: [...db.announcements].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  });
});

app.get('/api/admin/overview', requireAuth, requireAdmin, (_req, res) => {
  syncScheduledEvents();
  res.json(buildAdminOverviewData());
});

// Admin Events CRUD
app.get('/api/admin/events', requireAuth, requireAdmin, (_req, res) => {
  syncScheduledEvents();
  res.json({ events: [...db.events].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
});

app.post('/api/admin/events', requireAuth, requireAdmin, (req, res) => {
  const admin = (req as any).user as StoredUser;
  const body = req.body || {};
  const title = String(body.title || '').trim();
  const venue = String(body.venue || '').trim();
  const date = String(body.date || '').trim();
  const endDate = String(body.endDate || date).trim() || date;
  const time = String(body.time || '18:00').trim();
  const endTime = String(body.endTime || '22:00').trim();
  const price = Number(body.price);
  const totalTickets = Number(body.totalTickets);

  if (!title || !venue || !date || isNaN(price) || price < 0 || !Number.isInteger(totalTickets) || totalTickets < 1) {
    return res.status(400).json({ error: 'Title, venue, date, valid price, and ticket quantity are required.' });
  }
  if (endDate < date) {
    return res.status(400).json({ error: 'Event end date cannot be earlier than the start date.' });
  }
  if (endDate === date && endTime && time && endTime <= time) {
    return res.status(400).json({ error: 'For same-day events, end time must be later than start time (or select a later end date).' });
  }

  let cleanVideoUrl = '';
  let cleanVideoDuration: number | undefined = undefined;
  if (body.videoUrl !== undefined && String(body.videoUrl || '').trim() !== '') {
    const safeVideo = sanitizeEventMediaUrl(body.videoUrl);
    if (!safeVideo) {
      return res.status(400).json({ error: 'Invalid event promo video URL.' });
    }
    const dur = Number(body.videoDurationSeconds);
    if (!isNaN(dur) && dur >= 300) {
      return res.status(400).json({ error: 'Event promo video must be strictly under 5 minutes (less than 300 seconds).' });
    }
    cleanVideoUrl = safeVideo;
    if (!isNaN(dur) && dur > 0) cleanVideoDuration = Math.round(dur);
  }

  const status = ['draft', 'scheduled', 'published'].includes(body.status) ? body.status : 'published';
  const nowIso = new Date().toISOString();

  const newEvent = {
    id: 'evt-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
    title,
    subtitle: String(body.subtitle || '').trim(),
    description: String(body.description || '').trim(),
    category: String(body.category || (db.categories?.[0]?.name || 'Music & Concerts')).trim(),
    targetAudience: String(body.targetAudience || 'Everyone / Open to All').trim().slice(0, 120) || 'Everyone / Open to All',
    date,
    endDate,
    time,
    endTime,
    venue,
    city: String(body.city || 'Addis Ababa'),
    organizerName: String(body.organizerName || 'TEAM DYNAMIC').trim(),
    organizerContact: String(body.organizerContact || db.platformSettings.supportPhone).trim(),
    posterUrl: String(body.posterUrl || '/media/hero.jpg'),
    videoUrl: cleanVideoUrl,
    videoDurationSeconds: cleanVideoDuration,
    price,
    currency: db.platformSettings.currency,
    totalTickets,
    soldTickets: 0,
    pendingTickets: 0,
    status,
    scheduledPublishAt: status === 'scheduled' ? body.scheduledPublishAt || null : null,
    isFeatured: Boolean(body.isFeatured),
    createdBy: admin.id,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  db.events.unshift(newEvent);
  idx.eventsById.set(newEvent.id, newEvent);

  if (status === 'published') {
    notifyAllActiveUsers(
      `New Event Published: ${newEvent.title}`,
      `${newEvent.title} (${newEvent.targetAudience}) is now live for ${newEvent.date} at ${newEvent.venue}.`,
      'event',
      newEvent.id,
      admin.id
    );
  }
  logActivity(admin.id, admin.fullName, 'EVENT_CREATED', 'event', newEvent.id, `Created "${newEvent.title}" (${status}).`);
  saveDatabaseSync();
  broadcastEventChange('created', newEvent);
  scheduleAdminOverviewBroadcast();
  res.status(201).json({ event: newEvent });
});

app.put('/api/admin/events/:id', requireAuth, requireAdmin, async (req, res) => {
  const admin = (req as any).user as StoredUser;
  const result = await withEntityLock(`event:${req.params.id}`, () => {
    const event = idx.eventsById.get(req.params.id);
    if (!event) return { status: 404, body: { error: 'Event not found.' } };

    const body = req.body || {};
    const oldDate = event.date;
    const oldEndDate = event.endDate || event.date;
    const oldTime = event.time;
    const oldEndTime = event.endTime;
    const oldVenue = event.venue;
    const oldStatus = event.status;

    const nextDate = body.date !== undefined ? String(body.date).trim() : event.date;
    const nextEndDate =
      body.endDate !== undefined
        ? String(body.endDate || nextDate).trim() || nextDate
        : event.endDate || nextDate;
    const nextTime = body.time !== undefined ? String(body.time).trim() : event.time;
    const nextEndTime = body.endTime !== undefined ? String(body.endTime).trim() : event.endTime;

    if (nextEndDate < nextDate) {
      return { status: 400, body: { error: 'Event end date cannot be earlier than the start date.' } };
    }
    if (nextEndDate === nextDate && nextEndTime && nextTime && nextEndTime <= nextTime) {
      return { status: 400, body: { error: 'For same-day events, end time must be later than start time (or select a later end date).' } };
    }

    if (body.videoUrl !== undefined) {
      const rawVid = String(body.videoUrl || '').trim();
      if (rawVid === '') {
        event.videoUrl = '';
        event.videoDurationSeconds = undefined;
      } else {
        const safeVideo = sanitizeEventMediaUrl(rawVid);
        if (!safeVideo) {
          return { status: 400, body: { error: 'Invalid event promo video URL.' } };
        }
        const dur = Number(body.videoDurationSeconds);
        if (!isNaN(dur) && dur >= 300) {
          return { status: 400, body: { error: 'Event promo video must be strictly under 5 minutes (less than 300 seconds).' } };
        }
        event.videoUrl = safeVideo;
        if (!isNaN(dur) && dur > 0) event.videoDurationSeconds = Math.round(dur);
      }
    }

    if (body.title !== undefined) event.title = String(body.title).trim();
    if (body.subtitle !== undefined) event.subtitle = String(body.subtitle).trim();
    if (body.description !== undefined) event.description = String(body.description).trim();
    if (body.category !== undefined) event.category = String(body.category).trim();
    if (body.targetAudience !== undefined) {
      event.targetAudience = String(body.targetAudience || 'Everyone / Open to All').trim().slice(0, 120) || 'Everyone / Open to All';
    }
    event.date = nextDate;
    event.endDate = nextEndDate;
    event.time = nextTime;
    event.endTime = nextEndTime;
    if (body.venue !== undefined) event.venue = String(body.venue).trim();
    if (body.city !== undefined) event.city = String(body.city).trim();
    if (body.organizerName !== undefined) event.organizerName = String(body.organizerName).trim();
    if (body.organizerContact !== undefined) event.organizerContact = String(body.organizerContact).trim();
    if (body.posterUrl !== undefined) event.posterUrl = String(body.posterUrl);
    if (body.price !== undefined && Number(body.price) >= 0) event.price = Number(body.price);
    if (body.totalTickets !== undefined) {
      const nextTotal = Number(body.totalTickets);
      if (nextTotal < Number(event.soldTickets || 0)) {
        return { status: 400, body: { error: `Total tickets cannot be less than already sold tickets (${event.soldTickets}).` } };
      }
      event.totalTickets = nextTotal;
    }
    if (body.status !== undefined && ['draft', 'scheduled', 'published', 'cancelled', 'completed'].includes(body.status)) {
      event.status = body.status;
    }
    if (body.scheduledPublishAt !== undefined) event.scheduledPublishAt = body.scheduledPublishAt;
    if (body.isFeatured !== undefined) event.isFeatured = Boolean(body.isFeatured);
    event.updatedAt = new Date().toISOString();

    for (const ord of db.orders) {
      if (ord.eventId === event.id) {
        ord.eventTitle = event.title;
        ord.eventCategory = event.category;
        ord.eventDate = event.date;
        ord.eventEndDate = event.endDate;
        ord.eventTime = event.time;
        ord.eventEndTime = event.endTime;
        ord.eventVenue = event.venue;
        ord.eventCity = event.city;
        ord.eventPosterUrl = event.posterUrl;
        broadcastToUser(ord.userId, { type: 'order:updated', order: ord });
      }
    }
    for (const tkt of db.tickets) {
      if (tkt.eventId === event.id) {
        tkt.eventTitle = event.title;
        tkt.eventCategory = event.category;
        tkt.eventDate = event.date;
        tkt.eventEndDate = event.endDate;
        tkt.eventTime = event.time;
        tkt.eventEndTime = event.endTime;
        tkt.eventVenue = event.venue;
        tkt.eventCity = event.city;
        tkt.organizerName = event.organizerName;
        tkt.eventPosterUrl = event.posterUrl;
        tkt.qrPayload = buildTicketQrPayload(tkt);
        broadcastToUser(tkt.userId, { type: 'ticket:updated', ticket: tkt });
      }
    }

    const scheduleChanged =
      oldDate !== event.date ||
      oldEndDate !== event.endDate ||
      oldTime !== event.time ||
      oldEndTime !== event.endTime ||
      oldVenue !== event.venue;

    if (oldStatus !== 'published' && event.status === 'published') {
      notifyAllActiveUsers(
        `New Event Published: ${event.title}`,
        `${event.title} is now open for ticket bookings on ${event.date}.`,
        'event',
        event.id,
        admin.id
      );
    } else if (event.status === 'published' && scheduleChanged) {
      const holderIds = Array.from(new Set(db.tickets.filter((t) => t.eventId === event.id).map((t) => t.userId)));
      for (const uid of holderIds) {
        createUserNotification(
          uid,
          `Event Update: ${event.title}`,
          `Schedule or venue updated (${event.date} ${event.time} – ${event.endDate} ${event.endTime} at ${event.venue}). Your digital ticket & QR code have been updated automatically.`,
          'event',
          event.id
        );
      }
    }

    logActivity(admin.id, admin.fullName, 'EVENT_UPDATED', 'event', event.id, `Updated "${event.title}".`);
    saveDatabaseSync();
    broadcastEventChange('updated', event);
    scheduleAdminOverviewBroadcast();
    return { status: 200, body: { event } };
  });

  res.status(result.status).json(result.body);
});

app.delete('/api/admin/events/:id', requireAuth, requireAdmin, (req, res) => {
  const admin = (req as any).user as StoredUser;
  const i = db.events.findIndex((e) => e.id === req.params.id);
  if (i === -1) return res.status(404).json({ error: 'Event not found.' });

  const hasApprovedTickets = db.tickets.some((t) => t.eventId === req.params.id && t.status === 'valid');
  if (hasApprovedTickets) {
    return res.status(409).json({ error: 'Cannot delete an event with active issued tickets. Set status to Cancelled instead.' });
  }

  const [removed] = db.events.splice(i, 1);
  idx.eventsById.delete(removed.id);
  logActivity(admin.id, admin.fullName, 'EVENT_DELETED', 'event', removed.id, `Deleted event "${removed.title}".`);
  saveDatabaseSync();
  broadcastEventChange('deleted', removed);
  scheduleAdminOverviewBroadcast();
  res.json({ success: true });
});

// Admin Payment Verification & Atomic Ticket Issuance
app.get('/api/admin/orders', requireAuth, requireAdmin, (req, res) => {
  const status = String(req.query.status || '');
  const eventId = String(req.query.eventId || '');
  let orders = [...db.orders];
  if (status) orders = orders.filter((o) => o.status === status);
  if (eventId) orders = orders.filter((o) => o.eventId === eventId);
  orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ orders });
});

app.post('/api/admin/orders/:id/approve', requireAuth, requireAdmin, async (req, res) => {
  const admin = (req as any).user as StoredUser;
  const idemKey = getIdempotencyKey(req);
  const idemScope = idemKey ? `approve:${req.params.id}:${idemKey}` : '';
  if (idemScope) {
    const cached = checkIdempotency(idemScope);
    if (cached) return res.status(cached.status).json(cached.body);
  }

  const result = await withEntityLock(`order:${req.params.id}`, async () => {
    if (idemScope) {
      const cached = checkIdempotency(idemScope);
      if (cached) return cached;
    }

    const order = idx.ordersById.get(req.params.id);
    if (!order) return { status: 404, body: { error: 'Payment order not found.' } };

    return withEntityLock(`event:${order.eventId}`, () => {
      if (order.status !== 'pending') {
        return { status: 409, body: { error: `Order is already ${order.status}. Duplicate ticket issuance prevented.` } };
      }

      const existingForOrder = db.tickets.filter((t) => t.orderId === order.id);
      if (existingForOrder.length > 0) {
        return { status: 409, body: { error: 'A ticket pass has already been issued for this order.' } };
      }

      const event = idx.eventsById.get(order.eventId);
      if (!event) return { status: 404, body: { error: 'Associated event no longer exists.' } };

      const qty = Math.max(1, Number(order.quantity || 1));
      if (Number(event.soldTickets || 0) + qty > Number(event.totalTickets)) {
        return { status: 409, body: { error: 'Approving this order would exceed total event ticket capacity.' } };
      }

      const nowIso = new Date().toISOString();
      order.status = 'approved';
      order.adminNotes = String(req.body?.adminNotes || order.adminNotes || 'Payment verified by admin').trim();
      order.reviewedBy = admin.id;
      order.reviewedAt = nowIso;
      order.updatedAt = nowIso;

      event.pendingTickets = Math.max(0, Number(event.pendingTickets || 0) - qty);
      event.soldTickets = Number(event.soldTickets || 0) + qty;
      event.updatedAt = nowIso;

      // Consolidated single digital pass per order (regardless of ticket quantity)
      const holderUser = idx.usersById.get(order.userId);
      const ticketId = 'tkt-' + Date.now() + '-' + crypto.randomBytes(4).toString('hex');
      const ticketCode = `DYN-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

      const ticket: any = {
        id: ticketId,
        ticketCode,
        qrPayload: '',
        orderId: order.id,
        orderNumber: order.orderNumber,
        eventId: event.id,
        eventTitle: event.title,
        eventCategory: event.category || order.eventCategory || 'General',
        eventDate: event.date,
        eventEndDate: event.endDate || event.date,
        eventTime: event.time,
        eventEndTime: event.endTime || '22:00',
        eventVenue: event.venue,
        eventCity: event.city || 'Addis Ababa',
        organizerName: event.organizerName || 'TEAM DYNAMIC',
        eventPosterUrl: event.posterUrl,
        userId: order.userId,
        holderName: holderUser?.fullName || order.userName,
        holderAvatar: holderUser?.avatar || '',
        holderPhone: holderUser?.phone || order.userPhone,
        quantity: qty,
        checkedInCount: 0,
        checkInHistory: [],
        unitPrice: order.unitPrice,
        totalPrice: order.totalAmount,
        currency: order.currency,
        paymentStatus: 'approved',
        status: 'valid',
        issuedAt: nowIso,
      };
      ticket.qrPayload = buildTicketQrPayload(ticket);

      db.tickets.unshift(ticket);
      idx.ticketsById.set(ticket.id, ticket);
      idx.ticketsByCode.set(ticket.ticketCode.toLowerCase(), ticket);

      const issuedTickets = [ticket];

      createUserNotification(
        order.userId,
        `Ticket Pass Issued: ${event.title}`,
        `Your payment (${order.orderNumber}) was approved! Your ${qty > 1 ? `consolidated ${qty}-guest group` : ''} digital QR pass (${ticket.ticketCode}) is now available in My Tickets.`,
        'ticket',
        ticket.id
      );
      logActivity(
        admin.id,
        admin.fullName,
        'PAYMENT_APPROVED',
        'order',
        order.id,
        `Approved ${order.orderNumber} and issued consolidated ${qty}-ticket pass ${ticket.ticketCode}.`
      );
      saveDatabaseSync();

      broadcastToUser(order.userId, { type: 'order:updated', order });
      broadcastToAdmins({ type: 'order:updated', order });
      broadcastToUser(order.userId, { type: 'tickets:issued', tickets: issuedTickets });
      broadcastToAdmins({ type: 'tickets:issued', tickets: issuedTickets });
      broadcastEventChange('updated', event);
      scheduleAdminOverviewBroadcast();

      const body = { order, tickets: issuedTickets };
      if (idemScope) storeIdempotency(idemScope, 200, body);
      return { status: 200, body };
    });
  });

  res.status(result.status).json(result.body);
});

app.post('/api/admin/orders/:id/reject', requireAuth, requireAdmin, async (req, res) => {
  const admin = (req as any).user as StoredUser;
  const reason = String(req.body?.adminNotes || req.body?.reason || '').trim();
  if (!reason) {
    return res.status(400).json({ error: 'Please provide a rejection note explaining the reason.' });
  }

  const result = await withEntityLock(`order:${req.params.id}`, async () => {
    const order = idx.ordersById.get(req.params.id);
    if (!order) return { status: 404, body: { error: 'Payment order not found.' } };

    return withEntityLock(`event:${order.eventId}`, () => {
      if (order.status !== 'pending') {
        return { status: 409, body: { error: `Order is already ${order.status}.` } };
      }

      const event = idx.eventsById.get(order.eventId);
      const nowIso = new Date().toISOString();

      if (event) {
        event.pendingTickets = Math.max(0, Number(event.pendingTickets || 0) - Number(order.quantity));
        event.updatedAt = nowIso;
      }

      order.status = 'rejected';
      order.adminNotes = reason;
      order.reviewedBy = admin.id;
      order.reviewedAt = nowIso;
      order.updatedAt = nowIso;

      createUserNotification(
        order.userId,
        `Payment Rejected: ${order.orderNumber}`,
        `Your payment submission for ${order.eventTitle} was rejected. Reason: ${reason}`,
        'payment',
        order.id
      );
      logActivity(admin.id, admin.fullName, 'PAYMENT_REJECTED', 'order', order.id, `Rejected ${order.orderNumber}: ${reason}`);
      saveDatabaseSync();

      broadcastToUser(order.userId, { type: 'order:updated', order });
      broadcastToAdmins({ type: 'order:updated', order });
      if (event) broadcastEventChange('updated', event);
      scheduleAdminOverviewBroadcast();

      return { status: 200, body: { order } };
    });
  });

  res.status(result.status).json(result.body);
});

// Admin Ticket Management & Verification (O(1) Indexed Lookup & Atomic Check-In)
app.get('/api/admin/tickets', requireAuth, requireAdmin, (_req, res) => {
  res.json({ tickets: [...db.tickets].sort((a, b) => b.issuedAt.localeCompare(a.issuedAt)) });
});

app.post('/api/admin/tickets/verify', requireAuth, requireAdmin, async (req, res) => {
  const admin = (req as any).user as StoredUser;
  const rawInput = String(req.body?.code || '').trim();
  if (!rawInput) return res.status(400).json({ error: 'Ticket code or QR payload is required.' });

  let lookupCode = rawInput;
  let scannedSig: string | null = null;
  if (rawInput.startsWith('{')) {
    try {
      const parsed = JSON.parse(rawInput);
      if (parsed.ticketCode || parsed.code) {
        lookupCode = String(parsed.ticketCode || parsed.code);
      }
      if (parsed.sig) {
        scannedSig = String(parsed.sig);
      }
    } catch {
      return res.status(400).json({ error: 'Invalid QR payload.' });
    }
  }

  const found = idx.ticketsByCode.get(lookupCode.toLowerCase()) || idx.ticketsById.get(lookupCode);
  if (!found) {
    return res.status(404).json({ error: 'No ticket found matching that code.' });
  }

  if (scannedSig) {
    const expectedSig = computeTicketSig(found.id, found.ticketCode, found.eventId, found.userId);
    const a = Buffer.from(scannedSig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return res.status(403).json({ error: 'QR cryptographic signature mismatch. Pass may be tampered or forged.' });
    }
  }

  const holderUser = idx.usersById.get(found.userId);
  if (holderUser) {
    found.holderAvatar = holderUser.avatar || '';
    found.holderName = holderUser.fullName;
  }
  const associatedOrder = idx.ordersById.get(found.orderId) || null;
  const evt = idx.eventsById.get(found.eventId);
  if (evt && !found.eventCategory) found.eventCategory = evt.category;

  if (req.body?.markUsed) {
    const result = await withEntityLock(`ticket:${found.id}`, () => {
      if (found.status === 'cancelled') {
        return {
          status: 409,
          body: {
            error: `Ticket ${found.ticketCode} is CANCELLED and cannot be checked in.`,
            ticket: found,
            validityStatus: computeTicketValidityStatus(found, associatedOrder),
            order: associatedOrder,
          },
        };
      }
      const qty = Math.max(1, Number(found.quantity || 1));
      const alreadyIn = Number(found.checkedInCount || (found.status === 'used' ? qty : 0));
      const remaining = Math.max(0, qty - alreadyIn);
      if (remaining <= 0 || found.status === 'used') {
        return {
          status: 409,
          body: {
            error: `Ticket ${found.ticketCode} has already been fully checked in (${alreadyIn}/${qty}).`,
            ticket: found,
            validityStatus: computeTicketValidityStatus(found, associatedOrder),
            order: associatedOrder,
          },
        };
      }

      const rawCount = req.body?.checkInCount ?? req.body?.count;
      const requestedCount =
        rawCount === 'all'
          ? remaining
          : Math.min(remaining, Math.max(1, Math.floor(Number(rawCount || 1))));
      const nowIso = new Date().toISOString();
      found.checkedInCount = alreadyIn + requestedCount;
      found.checkedInAt = nowIso;
      found.checkedInBy = admin.fullName;
      if (!Array.isArray(found.checkInHistory)) found.checkInHistory = [];
      found.checkInHistory.push({ count: requestedCount, checkedInAt: nowIso, checkedInBy: admin.fullName });
      found.status = found.checkedInCount >= qty ? 'used' : 'valid';
      found.qrPayload = buildTicketQrPayload(found);

      logActivity(
        admin.id,
        admin.fullName,
        'TICKET_CHECKED_IN',
        'ticket',
        found.id,
        `Checked in ${requestedCount} guest(s) on ${found.ticketCode} (${found.checkedInCount}/${qty}, ${found.holderName}).`
      );
      saveDatabaseSync();

      broadcastToUser(found.userId, { type: 'ticket:updated', ticket: found });
      broadcastToAdmins({ type: 'ticket:updated', ticket: found });
      scheduleAdminOverviewBroadcast();
      return {
        status: 200,
        body: {
          ticket: found,
          validityStatus: computeTicketValidityStatus(found, associatedOrder),
          order: associatedOrder,
        },
      };
    });
    return res.status(result.status).json(result.body);
  }

  res.json({
    ticket: found,
    validityStatus: computeTicketValidityStatus(found, associatedOrder),
    order: associatedOrder,
  });
});

app.post('/api/admin/tickets/:id/checkin', requireAuth, requireAdmin, async (req, res) => {
  const admin = (req as any).user as StoredUser;
  const result = await withEntityLock(`ticket:${req.params.id}`, () => {
    const ticket = idx.ticketsById.get(req.params.id);
    if (!ticket) return { status: 404, body: { error: 'Ticket not found.' } };
    if (ticket.status === 'cancelled') {
      return { status: 409, body: { error: 'Ticket is CANCELLED and cannot be checked in.' } };
    }

    const qty = Math.max(1, Number(ticket.quantity || 1));
    const alreadyIn = Number(ticket.checkedInCount || (ticket.status === 'used' ? qty : 0));
    const remaining = Math.max(0, qty - alreadyIn);
    if (remaining <= 0 || ticket.status === 'used') {
      return { status: 409, body: { error: `All ${qty} guest entries on this pass are already checked in.` } };
    }

    const requestedCount =
      req.body?.count === 'all'
        ? remaining
        : Math.min(remaining, Math.max(1, Math.floor(Number(req.body?.count || 1))));
    const nowIso = new Date().toISOString();

    const holderUser = idx.usersById.get(ticket.userId);
    if (holderUser) {
      ticket.holderAvatar = holderUser.avatar || '';
      ticket.holderName = holderUser.fullName;
    }

    ticket.checkedInCount = alreadyIn + requestedCount;
    ticket.checkedInAt = nowIso;
    ticket.checkedInBy = admin.fullName;
    if (!Array.isArray(ticket.checkInHistory)) ticket.checkInHistory = [];
    ticket.checkInHistory.push({ count: requestedCount, checkedInAt: nowIso, checkedInBy: admin.fullName });
    ticket.status = ticket.checkedInCount >= qty ? 'used' : 'valid';
    ticket.qrPayload = buildTicketQrPayload(ticket);

    logActivity(
      admin.id,
      admin.fullName,
      'TICKET_CHECKED_IN',
      'ticket',
      ticket.id,
      `Checked in ${requestedCount} guest(s) on ${ticket.ticketCode} (${ticket.checkedInCount}/${qty}).`
    );
    saveDatabaseSync();

    const associatedOrder = idx.ordersById.get(ticket.orderId) || null;
    broadcastToUser(ticket.userId, { type: 'ticket:updated', ticket });
    broadcastToAdmins({ type: 'ticket:updated', ticket });
    scheduleAdminOverviewBroadcast();
    return {
      status: 200,
      body: {
        ticket,
        validityStatus: computeTicketValidityStatus(ticket, associatedOrder),
        order: associatedOrder,
      },
    };
  });
  res.status(result.status).json(result.body);
});

app.post('/api/admin/tickets/:id/cancel', requireAuth, requireAdmin, async (req, res) => {
  const admin = (req as any).user as StoredUser;
  const reason = String(req.body?.reason || 'Cancelled by administrator').trim().slice(0, 300);
  const result = await withEntityLock(`ticket:${req.params.id}`, () => {
    const ticket = idx.ticketsById.get(req.params.id);
    if (!ticket) return { status: 404, body: { error: 'Ticket not found.' } };
    const associatedOrder = idx.ordersById.get(ticket.orderId) || null;
    if (ticket.status === 'cancelled') {
      return { status: 200, body: { ticket, validityStatus: 'CANCELLED', order: associatedOrder } };
    }

    const nowIso = new Date().toISOString();
    ticket.status = 'cancelled';
    ticket.cancelledAt = nowIso;
    ticket.cancelledBy = admin.fullName;
    ticket.cancelReason = reason;
    ticket.qrPayload = buildTicketQrPayload(ticket);

    const qty = Math.max(1, Number(ticket.quantity || 1));
    const evt = idx.eventsById.get(ticket.eventId);
    if (evt && Number(evt.soldTickets) > 0) {
      evt.soldTickets = Math.max(0, Number(evt.soldTickets) - qty);
      evt.updatedAt = nowIso;
    }

    createUserNotification(
      ticket.userId,
      `Ticket Cancelled: ${ticket.ticketCode}`,
      `Your pass for ${ticket.eventTitle} was cancelled by an administrator. Reason: ${reason}`,
      'ticket',
      ticket.id
    );
    logActivity(
      admin.id,
      admin.fullName,
      'TICKET_CANCELLED',
      'ticket',
      ticket.id,
      `Cancelled ticket ${ticket.ticketCode} (${qty} guest(s)): ${reason}`
    );
    saveDatabaseSync();

    broadcastToUser(ticket.userId, { type: 'ticket:updated', ticket });
    broadcastToAdmins({ type: 'ticket:updated', ticket });
    if (evt) broadcastEventChange('updated', evt);
    scheduleAdminOverviewBroadcast();
    return { status: 200, body: { ticket, validityStatus: 'CANCELLED', order: associatedOrder } };
  });
  res.status(result.status).json(result.body);
});

// Admin Event Categories CRUD (Real-time sync, preserves historical events on deletion)
app.get('/api/admin/categories', requireAuth, requireAdmin, (_req, res) => {
  const categories = [...(db.categories || [])].sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0));
  res.json({ categories });
});

app.post('/api/admin/categories', requireAuth, requireAdmin, (req, res) => {
  const admin = (req as any).user as StoredUser;
  const name = String(req.body?.name || '').trim().slice(0, 60);
  if (!name) return res.status(400).json({ error: 'Category name is required.' });
  if (!Array.isArray(db.categories)) db.categories = [];
  if (db.categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
    return res.status(409).json({ error: 'A category with that name already exists.' });
  }
  const nowIso = new Date().toISOString();
  const maxSort = db.categories.reduce((max, c) => Math.max(max, Number(c.sortOrder || 0)), 0);
  const category = {
    id: 'cat-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
    name,
    isActive: req.body?.isActive !== false,
    sortOrder: maxSort + 1,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  db.categories.push(category);
  logActivity(admin.id, admin.fullName, 'CATEGORY_ADDED', 'category', category.id, `Added category "${category.name}".`);
  saveDatabaseSync();
  const sorted = [...db.categories].sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0));
  broadcastPacket({ type: 'categories:updated', categories: sorted.filter((c) => c.isActive) }, (c) => c.role !== 'admin');
  broadcastToAdmins({ type: 'categories:updated', categories: sorted });
  res.status(201).json({ category, categories: sorted });
});

app.put('/api/admin/categories/:id', requireAuth, requireAdmin, (req, res) => {
  const admin = (req as any).user as StoredUser;
  const cat = (db.categories || []).find((c) => c.id === req.params.id);
  if (!cat) return res.status(404).json({ error: 'Category not found.' });

  const oldName = cat.name;
  if (req.body?.name !== undefined) {
    const nextName = String(req.body.name || '').trim().slice(0, 60);
    if (!nextName) return res.status(400).json({ error: 'Category name cannot be empty.' });
    const clash = db.categories.find((c) => c.id !== cat.id && c.name.toLowerCase() === nextName.toLowerCase());
    if (clash) return res.status(409).json({ error: 'Another category already uses that name.' });
    cat.name = nextName;
    if (oldName !== nextName) {
      for (const evt of db.events) {
        if (evt.category === oldName) evt.category = nextName;
      }
      for (const tkt of db.tickets) {
        if (tkt.eventCategory === oldName) {
          tkt.eventCategory = nextName;
          tkt.qrPayload = buildTicketQrPayload(tkt);
        }
      }
    }
  }
  if (req.body?.isActive !== undefined) cat.isActive = Boolean(req.body.isActive);
  if (req.body?.sortOrder !== undefined) cat.sortOrder = Number(req.body.sortOrder);
  cat.updatedAt = new Date().toISOString();

  logActivity(admin.id, admin.fullName, 'CATEGORY_UPDATED', 'category', cat.id, `Updated category "${cat.name}".`);
  saveDatabaseSync();
  const sorted = [...db.categories].sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0));
  broadcastPacket({ type: 'categories:updated', categories: sorted.filter((c) => c.isActive) }, (c) => c.role !== 'admin');
  broadcastToAdmins({ type: 'categories:updated', categories: sorted });
  res.json({ category: cat, categories: sorted });
});

app.delete('/api/admin/categories/:id', requireAuth, requireAdmin, (req, res) => {
  const admin = (req as any).user as StoredUser;
  const idxCat = (db.categories || []).findIndex((c) => c.id === req.params.id);
  if (idxCat === -1) return res.status(404).json({ error: 'Category not found.' });
  const [removed] = db.categories.splice(idxCat, 1);
  logActivity(admin.id, admin.fullName, 'CATEGORY_DELETED', 'category', removed.id, `Deleted category "${removed.name}" (existing events preserved).`);
  saveDatabaseSync();
  const sorted = [...db.categories].sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0));
  broadcastPacket({ type: 'categories:updated', categories: sorted.filter((c) => c.isActive) }, (c) => c.role !== 'admin');
  broadcastToAdmins({ type: 'categories:updated', categories: sorted });
  res.json({ success: true, categories: sorted });
});

// Admin Event Audiences CRUD ("Who Is The Event For")
app.get('/api/admin/audiences', requireAuth, requireAdmin, (_req, res) => {
  res.json({ audiences: [...(db.audiences || [])] });
});

app.post('/api/admin/audiences', requireAuth, requireAdmin, (req, res) => {
  const admin = (req as any).user as StoredUser;
  const name = String(req.body?.name || '').trim().slice(0, 120);
  if (!name) return res.status(400).json({ error: 'Audience label is required.' });
  if (!Array.isArray(db.audiences)) db.audiences = [];
  if (db.audiences.some((a) => a.name.toLowerCase() === name.toLowerCase())) {
    return res.status(409).json({ error: 'That audience label already exists.' });
  }
  const nowIso = new Date().toISOString();
  const audience = {
    id: 'aud-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
    name,
    isActive: req.body?.isActive !== false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  db.audiences.push(audience);
  logActivity(admin.id, admin.fullName, 'AUDIENCE_ADDED', 'audience', audience.id, `Added target audience "${audience.name}".`);
  saveDatabaseSync();
  broadcastPacket({ type: 'audiences:updated', audiences: db.audiences.filter((a) => a.isActive) }, (c) => c.role !== 'admin');
  broadcastToAdmins({ type: 'audiences:updated', audiences: [...db.audiences] });
  res.status(201).json({ audience, audiences: [...db.audiences] });
});

app.put('/api/admin/audiences/:id', requireAuth, requireAdmin, (req, res) => {
  const admin = (req as any).user as StoredUser;
  const aud = (db.audiences || []).find((a) => a.id === req.params.id);
  if (!aud) return res.status(404).json({ error: 'Audience not found.' });
  if (req.body?.name !== undefined) {
    const nextName = String(req.body.name || '').trim().slice(0, 120);
    if (!nextName) return res.status(400).json({ error: 'Audience label cannot be empty.' });
    aud.name = nextName;
  }
  if (req.body?.isActive !== undefined) aud.isActive = Boolean(req.body.isActive);
  aud.updatedAt = new Date().toISOString();
  logActivity(admin.id, admin.fullName, 'AUDIENCE_UPDATED', 'audience', aud.id, `Updated target audience "${aud.name}".`);
  saveDatabaseSync();
  broadcastPacket({ type: 'audiences:updated', audiences: db.audiences.filter((a) => a.isActive) }, (c) => c.role !== 'admin');
  broadcastToAdmins({ type: 'audiences:updated', audiences: [...db.audiences] });
  res.json({ audience: aud, audiences: [...db.audiences] });
});

app.delete('/api/admin/audiences/:id', requireAuth, requireAdmin, (req, res) => {
  const admin = (req as any).user as StoredUser;
  const idxAud = (db.audiences || []).findIndex((a) => a.id === req.params.id);
  if (idxAud === -1) return res.status(404).json({ error: 'Audience not found.' });
  const [removed] = db.audiences.splice(idxAud, 1);
  logActivity(admin.id, admin.fullName, 'AUDIENCE_DELETED', 'audience', removed.id, `Deleted target audience "${removed.name}".`);
  saveDatabaseSync();
  broadcastPacket({ type: 'audiences:updated', audiences: db.audiences.filter((a) => a.isActive) }, (c) => c.role !== 'admin');
  broadcastToAdmins({ type: 'audiences:updated', audiences: [...db.audiences] });
  res.json({ success: true, audiences: [...db.audiences] });
});

// Admin-Approved Password Recovery Controls
app.get('/api/admin/password-recoveries', requireAuth, requireAdmin, (_req, res) => {
  const requests = [...(db.passwordRecoveryRequests || [])]
    .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt))
    .map(cleanRecoveryRequest);
  res.json({ requests });
});

app.post('/api/admin/password-recoveries/:id/approve', requireAuth, requireAdmin, (req, res) => {
  const admin = (req as any).user as StoredUser;
  const reqRecord = (db.passwordRecoveryRequests || []).find((r) => r.id === req.params.id);
  if (!reqRecord) return res.status(404).json({ error: 'Password recovery request not found.' });
  if (reqRecord.status === 'completed') {
    return res.status(409).json({ error: 'This recovery request has already been completed.' });
  }
  const approvalCode = String(crypto.randomInt(100000, 999999));
  reqRecord.status = 'approved';
  reqRecord.approvalCode = approvalCode;
  reqRecord.approvalCodeHash = sha256(approvalCode);
  reqRecord.reviewedAt = new Date().toISOString();
  reqRecord.reviewedBy = admin.id;
  reqRecord.reviewedByName = admin.fullName;
  reqRecord.reviewNote = String(req.body?.note || req.body?.adminNote || 'Approved for new password creation').trim().slice(0, 240);

  logActivity(
    admin.id,
    admin.fullName,
    'PASSWORD_RECOVERY_APPROVED',
    'user',
    reqRecord.userId,
    `Approved password recovery for ${reqRecord.userName} (@${reqRecord.userUsername}).`
  );
  saveDatabaseSync();
  broadcastToAdmins({ type: 'password_recovery:updated', request: cleanRecoveryRequest(reqRecord) });
  res.json({ request: cleanRecoveryRequest(reqRecord), approvalCode });
});

app.post('/api/admin/password-recoveries/:id/reject', requireAuth, requireAdmin, (req, res) => {
  const admin = (req as any).user as StoredUser;
  const reqRecord = (db.passwordRecoveryRequests || []).find((r) => r.id === req.params.id);
  if (!reqRecord) return res.status(404).json({ error: 'Password recovery request not found.' });
  if (reqRecord.status === 'completed') {
    return res.status(409).json({ error: 'This recovery request has already been completed.' });
  }
  reqRecord.status = 'rejected';
  reqRecord.approvalCode = undefined;
  reqRecord.approvalCodeHash = null;
  reqRecord.reviewedAt = new Date().toISOString();
  reqRecord.reviewedBy = admin.id;
  reqRecord.reviewedByName = admin.fullName;
  reqRecord.reviewNote = String(req.body?.note || req.body?.adminNote || 'Rejected by administrator').trim().slice(0, 240);

  logActivity(
    admin.id,
    admin.fullName,
    'PASSWORD_RECOVERY_REJECTED',
    'user',
    reqRecord.userId,
    `Rejected password recovery for ${reqRecord.userName} (@${reqRecord.userUsername}).`
  );
  saveDatabaseSync();
  broadcastToAdmins({ type: 'password_recovery:updated', request: cleanRecoveryRequest(reqRecord) });
  res.json({ request: cleanRecoveryRequest(reqRecord) });
});

// Admin Payment Methods Settings (Dynamic CRUD + Reorder)
app.get('/api/admin/payment-methods', requireAuth, requireAdmin, (_req, res) => {
  const methods = [...db.paymentMethods].sort((a, b) => a.sortOrder - b.sortOrder);
  res.json({ paymentMethods: methods });
});

app.post('/api/admin/payment-methods', requireAuth, requireAdmin, (req, res) => {
  const admin = (req as any).user as StoredUser;
  const body = req.body || {};
  const name = String(body.name || '').trim();
  const accountName = String(body.accountName || '').trim();
  const accountNumber = String(body.accountNumber || '').trim();
  if (!name || !accountName || !accountNumber) {
    return res.status(400).json({ error: 'Method name, account holder name, and account/phone number are required.' });
  }
  const nowIso = new Date().toISOString();
  const maxSort = db.paymentMethods.reduce((max, m) => Math.max(max, Number(m.sortOrder || 0)), 0);
  const method = {
    id: 'pm-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
    name,
    providerType: body.providerType || 'custom',
    accountName,
    accountNumber,
    instructions: String(body.instructions || '').trim(),
    description: String(body.description || 'Manual payment verification method').trim(),
    qrImageUrl: String(body.qrImageUrl || ''),
    isActive: body.isActive !== false,
    sortOrder: maxSort + 1,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  db.paymentMethods.push(method);
  logActivity(admin.id, admin.fullName, 'PAYMENT_METHOD_ADDED', 'paymentMethod', method.id, `Added payment method "${method.name}".`);
  saveDatabaseSync();
  const activePaymentMethods = db.paymentMethods.filter((m) => m.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
  broadcastPacket({ type: 'payment_methods:updated', paymentMethods: activePaymentMethods }, (c) => c.role !== 'admin');
  broadcastToAdmins({ type: 'payment_methods:updated', paymentMethods: [...db.paymentMethods].sort((a, b) => a.sortOrder - b.sortOrder) });
  res.status(201).json({ paymentMethod: method });
});

app.put('/api/admin/payment-methods/:id', requireAuth, requireAdmin, (req, res) => {
  const admin = (req as any).user as StoredUser;
  const method = db.paymentMethods.find((m) => m.id === req.params.id);
  if (!method) return res.status(404).json({ error: 'Payment method not found.' });

  const body = req.body || {};
  if (body.name !== undefined) method.name = String(body.name).trim();
  if (body.providerType !== undefined) method.providerType = body.providerType;
  if (body.accountName !== undefined) method.accountName = String(body.accountName).trim();
  if (body.accountNumber !== undefined) method.accountNumber = String(body.accountNumber).trim();
  if (body.instructions !== undefined) method.instructions = String(body.instructions).trim();
  if (body.description !== undefined) method.description = String(body.description).trim();
  if (body.qrImageUrl !== undefined) method.qrImageUrl = String(body.qrImageUrl);
  if (body.isActive !== undefined) method.isActive = Boolean(body.isActive);
  if (body.sortOrder !== undefined) method.sortOrder = Number(body.sortOrder);
  method.updatedAt = new Date().toISOString();

  logActivity(admin.id, admin.fullName, 'PAYMENT_METHOD_UPDATED', 'paymentMethod', method.id, `Updated "${method.name}".`);
  saveDatabaseSync();
  const activePaymentMethods = db.paymentMethods.filter((m) => m.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
  broadcastPacket({ type: 'payment_methods:updated', paymentMethods: activePaymentMethods }, (c) => c.role !== 'admin');
  broadcastToAdmins({ type: 'payment_methods:updated', paymentMethods: [...db.paymentMethods].sort((a, b) => a.sortOrder - b.sortOrder) });
  res.json({ paymentMethod: method });
});

app.post('/api/admin/payment-methods/reorder', requireAuth, requireAdmin, (req, res) => {
  const orderedIds: string[] = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : [];
  orderedIds.forEach((id, i) => {
    const m = db.paymentMethods.find((item) => item.id === id);
    if (m) m.sortOrder = i + 1;
  });
  saveDatabaseSync();
  const sorted = [...db.paymentMethods].sort((a, b) => a.sortOrder - b.sortOrder);
  broadcastPacket({ type: 'payment_methods:updated', paymentMethods: sorted.filter((m) => m.isActive) }, (c) => c.role !== 'admin');
  broadcastToAdmins({ type: 'payment_methods:updated', paymentMethods: sorted });
  res.json({ paymentMethods: sorted });
});

app.delete('/api/admin/payment-methods/:id', requireAuth, requireAdmin, (req, res) => {
  const admin = (req as any).user as StoredUser;
  const i = db.paymentMethods.findIndex((m) => m.id === req.params.id);
  if (i === -1) return res.status(404).json({ error: 'Payment method not found.' });
  const [removed] = db.paymentMethods.splice(i, 1);
  logActivity(admin.id, admin.fullName, 'PAYMENT_METHOD_DELETED', 'paymentMethod', removed.id, `Deleted payment method "${removed.name}".`);
  saveDatabaseSync();
  const sorted = [...db.paymentMethods].sort((a, b) => a.sortOrder - b.sortOrder);
  broadcastPacket({ type: 'payment_methods:updated', paymentMethods: sorted.filter((m) => m.isActive) }, (c) => c.role !== 'admin');
  broadcastToAdmins({ type: 'payment_methods:updated', paymentMethods: sorted });
  res.json({ success: true });
});

// Admin User Management
app.get('/api/admin/users', requireAuth, requireAdmin, (_req, res) => {
  res.json({ users: buildAdminUsersList() });
});

app.get('/api/admin/users/:id/history', requireAuth, requireAdmin, (req, res) => {
  const user = db.users.find((u) => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  res.json({
    user: cleanUser(user),
    orders: db.orders.filter((o) => o.userId === user.id),
    tickets: db.tickets.filter((t) => t.userId === user.id),
    memories: db.memories.filter((m) => m.userId === user.id),
  });
});

app.post('/api/admin/admins', requireAuth, requireAdmin, (req, res) => {
  const admin = (req as any).user as StoredUser;
  const { fullName, username, email, phone, password, confirmPassword } = req.body || {};

  const cleanFullName = String(fullName || '').trim();
  const cleanUsername = String(username || '').trim().replace(/^@/, '');
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPhone = String(phone || '').trim();
  const rawPassword = String(password || '');
  const rawConfirm = String(confirmPassword || '');

  if (!cleanFullName || cleanFullName.length < 2 || cleanFullName.length > 100) {
    return res.status(400).json({ error: 'Full name is required (2–100 characters).' });
  }
  if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(cleanUsername)) {
    return res.status(400).json({ error: 'Username must be 3–30 characters using letters, numbers, underscores, dots, or hyphens.' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }
  if (cleanPhone.replace(/\D/g, '').length < 9) {
    return res.status(400).json({ error: 'Please provide a valid phone number.' });
  }
  if (rawPassword.length < 6) {
    return res.status(400).json({ error: 'Admin password must be at least 6 characters.' });
  }
  if (rawPassword !== rawConfirm) {
    return res.status(400).json({ error: 'Password and confirmation do not match.' });
  }
  if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }
  if (db.users.some((u) => u.username.toLowerCase() === cleanUsername.toLowerCase())) {
    return res.status(409).json({ error: 'This username is already taken.' });
  }

  const { salt, passwordHash } = hashPassword(rawPassword);
  const nowIso = new Date().toISOString();
  const newAdmin: StoredUser = {
    id: 'usr-' + Date.now() + '-' + crypto.randomBytes(4).toString('hex'),
    fullName: cleanFullName,
    username: cleanUsername,
    email: cleanEmail,
    phone: cleanPhone,
    passwordHash,
    salt,
    role: 'admin',
    status: 'active',
    emailVerified: true,
    phoneVerified: true,
    avatar: '',
    bio: 'Platform Administrator · DYNAMIC EVENTS',
    city: 'Addis Ababa',
    preferences: { theme: 'dark', emailNotifications: true },
    createdAt: nowIso,
    lastActiveAt: nowIso,
  };

  db.users.push(newAdmin);
  indexUpsertUser(newAdmin);
  logActivity(admin.id, admin.fullName, 'ADMIN_CREATED', 'user', newAdmin.id, `Created administrator @${newAdmin.username}.`);
  saveDatabaseSync();
  broadcastToAdmins({ type: 'user:registered', user: cleanUser(newAdmin) });
  scheduleAdminOverviewBroadcast();
  res.status(201).json({ user: cleanUser(newAdmin) });
});

app.put('/api/admin/users/:id', requireAuth, requireAdmin, (req, res) => {
  const admin = (req as any).user as StoredUser;
  const target = idx.usersById.get(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found.' });

  const { fullName, username, email, phone, city, role, status, newPassword, confirmPassword } = req.body || {};

  if (fullName !== undefined) {
    const v = String(fullName).trim();
    if (v.length < 2 || v.length > 100) return res.status(400).json({ error: 'Full name must be 2–100 characters.' });
    target.fullName = v;
  }
  if (username !== undefined) {
    const v = String(username).trim().replace(/^@/, '');
    if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(v)) return res.status(400).json({ error: 'Invalid username format.' });
    const clash = idx.usersByUsername.get(v.toLowerCase());
    if (clash && clash.id !== target.id) {
      return res.status(409).json({ error: 'Username already taken.' });
    }
    idx.usersByUsername.delete(target.username.toLowerCase());
    target.username = v;
    idx.usersByUsername.set(v.toLowerCase(), target);
  }
  if (email !== undefined) {
    const v = String(email).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return res.status(400).json({ error: 'Invalid email address.' });
    const clash = idx.usersByEmail.get(v);
    if (clash && clash.id !== target.id) {
      return res.status(409).json({ error: 'Email already registered to another account.' });
    }
    idx.usersByEmail.delete(target.email.toLowerCase());
    target.email = v;
    idx.usersByEmail.set(v, target);
  }
  if (phone !== undefined) {
    const v = String(phone).trim();
    if (v.replace(/\D/g, '').length < 9) return res.status(400).json({ error: 'Invalid phone number.' });
    target.phone = v;
  }
  if (city !== undefined) {
    target.city = String(city).trim().slice(0, 80);
  }
  if (role !== undefined) {
    const nextRole = role === 'admin' ? 'admin' : 'user';
    if (target.id === admin.id && nextRole !== 'admin') {
      return res.status(400).json({ error: 'You cannot remove your own admin privileges.' });
    }
    if (target.role === 'admin' && nextRole !== 'admin') {
      const remainingActiveAdmins = db.users.filter(
        (u) => u.id !== target.id && u.role === 'admin' && u.status === 'active'
      ).length;
      if (remainingActiveAdmins < 1) {
        return res.status(400).json({ error: 'At least one active administrator must remain on the platform.' });
      }
    }
    target.role = nextRole;
  }
  if (status !== undefined) {
    const nextStatus = status === 'suspended' ? 'suspended' : 'active';
    if (target.id === admin.id && nextStatus === 'suspended') {
      return res.status(400).json({ error: 'You cannot suspend your own account.' });
    }
    if (target.role === 'admin' && nextStatus === 'suspended') {
      const remainingActiveAdmins = db.users.filter(
        (u) => u.id !== target.id && u.role === 'admin' && u.status === 'active'
      ).length;
      if (remainingActiveAdmins < 1) {
        return res.status(400).json({ error: 'Cannot suspend the last active administrator.' });
      }
    }
    target.status = nextStatus;
    if (nextStatus === 'suspended') {
      for (const s of db.sessions) {
        if (s.userId === target.id) idx.sessionsByHash.delete(s.tokenHash);
      }
      db.sessions = db.sessions.filter((s) => s.userId !== target.id);
    }
  }
  if (newPassword !== undefined && String(newPassword).length > 0) {
    const pw = String(newPassword);
    const cpw = String(confirmPassword || '');
    if (pw.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    if (pw !== cpw) return res.status(400).json({ error: 'Password and confirmation do not match.' });
    const { salt, passwordHash } = hashPassword(pw);
    target.salt = salt;
    target.passwordHash = passwordHash;
    target.passwordLastUpdatedAt = new Date().toISOString();
    const currentTokenHash = (req as any).sessionTokenHash as string | undefined;
    db.sessions = db.sessions.filter((s) => {
      const keep = s.userId !== target.id || (target.id === admin.id && currentTokenHash && s.tokenHash === currentTokenHash);
      if (!keep) idx.sessionsByHash.delete(s.tokenHash);
      return keep;
    });
  }

  for (const m of db.memories) {
    if (m.userId === target.id) {
      m.userName = target.fullName;
      m.userUsername = target.username;
    }
  }
  for (const t of db.tickets) {
    if (t.userId === target.id) {
      t.holderName = target.fullName;
      t.holderPhone = target.phone;
      t.holderAvatar = target.avatar;
      t.qrPayload = buildTicketQrPayload(t);
      broadcastToUser(target.id, { type: 'ticket:updated', ticket: t });
    }
  }

  logActivity(admin.id, admin.fullName, 'USER_UPDATED', 'user', target.id, `Updated account details for ${target.fullName}.`);
  saveDatabaseSync();
  const cleaned = cleanUser(target);
  broadcastToUser(target.id, { type: 'user:updated', user: cleaned });
  broadcastToAdmins({ type: 'user:updated', user: cleaned });
  scheduleAdminOverviewBroadcast();
  res.json({ user: cleaned });
});

app.delete('/api/admin/users/:id', requireAuth, requireAdmin, (req, res) => {
  const admin = (req as any).user as StoredUser;
  const i = db.users.findIndex((u) => u.id === req.params.id);
  if (i === -1) return res.status(404).json({ error: 'User not found.' });

  const target = db.users[i];
  if (target.id === admin.id) {
    return res.status(400).json({ error: 'You cannot delete your own currently signed-in account.' });
  }
  if (target.role === 'admin') {
    const remainingActiveAdmins = db.users.filter(
      (u) => u.id !== target.id && u.role === 'admin' && u.status === 'active'
    ).length;
    if (remainingActiveAdmins < 1) {
      return res.status(400).json({ error: 'Cannot remove the last active administrator account.' });
    }
  }

  db.users.splice(i, 1);
  idx.usersById.delete(target.id);
  idx.usersByEmail.delete(target.email.toLowerCase());
  idx.usersByUsername.delete(target.username.toLowerCase());
  for (const s of db.sessions) {
    if (s.userId === target.id) idx.sessionsByHash.delete(s.tokenHash);
  }
  db.sessions = db.sessions.filter((s) => s.userId !== target.id);
  db.notifications = db.notifications.filter((n) => n.userId !== target.id);
  logActivity(
    admin.id,
    admin.fullName,
    target.role === 'admin' ? 'ADMIN_REMOVED' : 'USER_REMOVED',
    'user',
    target.id,
    `Removed ${target.role} account ${target.fullName} (@${target.username}).`
  );
  saveDatabaseSync();
  broadcastToUser(target.id, { type: 'user:deleted', userId: target.id });
  broadcastToAdmins({ type: 'user:deleted', userId: target.id });
  scheduleAdminOverviewBroadcast();
  res.json({ success: true });
});

app.put('/api/admin/users/:id/status', requireAuth, requireAdmin, (req, res) => {
  const admin = (req as any).user as StoredUser;
  const target = idx.usersById.get(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found.' });
  if (target.id === admin.id) return res.status(400).json({ error: 'You cannot suspend your own account.' });

  const nextStatus = req.body?.status === 'suspended' ? 'suspended' : 'active';
  if (target.role === 'admin' && nextStatus === 'suspended') {
    const remainingActiveAdmins = db.users.filter(
      (u) => u.id !== target.id && u.role === 'admin' && u.status === 'active'
    ).length;
    if (remainingActiveAdmins < 1) {
      return res.status(400).json({ error: 'Cannot suspend the last active administrator.' });
    }
  }
  target.status = nextStatus;
  if (nextStatus === 'suspended') {
    for (const s of db.sessions) {
      if (s.userId === target.id) idx.sessionsByHash.delete(s.tokenHash);
    }
    db.sessions = db.sessions.filter((s) => s.userId !== target.id);
  }
  logActivity(admin.id, admin.fullName, 'USER_STATUS_CHANGED', 'user', target.id, `Set ${target.fullName} status to ${nextStatus}.`);
  saveDatabaseSync();
  const cleaned = cleanUser(target);
  broadcastToUser(target.id, { type: 'user:updated', user: cleaned });
  broadcastToAdmins({ type: 'user:updated', user: cleaned });
  scheduleAdminOverviewBroadcast();
  res.json({ user: cleaned });
});

app.put('/api/admin/users/:id/role', requireAuth, requireAdmin, (req, res) => {
  const admin = (req as any).user as StoredUser;
  const target = idx.usersById.get(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found.' });
  if (target.id === admin.id && req.body?.role !== 'admin') {
    return res.status(400).json({ error: 'You cannot remove your own admin privileges.' });
  }
  const nextRole = req.body?.role === 'admin' ? 'admin' : 'user';
  if (target.role === 'admin' && nextRole !== 'admin') {
    const remainingActiveAdmins = db.users.filter(
      (u) => u.id !== target.id && u.role === 'admin' && u.status === 'active'
    ).length;
    if (remainingActiveAdmins < 1) {
      return res.status(400).json({ error: 'At least one active administrator must remain on the platform.' });
    }
  }
  target.role = nextRole;
  createUserNotification(
    target.id,
    'Account Role Updated',
    `Your account permissions have been updated to ${nextRole.toUpperCase()}.`,
    'system'
  );
  logActivity(admin.id, admin.fullName, 'USER_ROLE_CHANGED', 'user', target.id, `Set ${target.fullName} role to ${nextRole}.`);
  saveDatabaseSync();
  const cleaned = cleanUser(target);
  broadcastToUser(target.id, { type: 'user:updated', user: cleaned });
  broadcastToAdmins({ type: 'user:updated', user: cleaned });
  res.json({ user: cleaned });
});

// Admin Memories Moderation
app.get('/api/admin/memories', requireAuth, requireAdmin, (_req, res) => {
  const list = [...db.memories].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ memories: list });
});

app.put('/api/admin/memories/:id/moderate', requireAuth, requireAdmin, (req, res) => {
  const admin = (req as any).user as StoredUser;
  const memory = db.memories.find((m) => m.id === req.params.id);
  if (!memory) return res.status(404).json({ error: 'Memory not found.' });

  if (req.body?.isHidden !== undefined) memory.isHidden = Boolean(req.body.isHidden);
  if (req.body?.clearReports) memory.reports = [];
  logActivity(admin.id, admin.fullName, 'MEMORY_MODERATED', 'memory', memory.id, `Updated moderation status on memory ${memory.id}.`);
  saveDatabaseSync();

  broadcastToAdmins({ type: 'memory:moderated', memory });
  if (memory.isHidden) {
    broadcastPacket({ type: 'memory:deleted', memoryId: memory.id }, (c) => c.role !== 'admin');
  } else {
    const fullMemory = {
      ...memory,
      comments: [...(idx.commentsByMemoryId.get(memory.id) || [])].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    };
    broadcastPacket({ type: 'memory:created', memory: fullMemory }, (c) => c.role !== 'admin');
  }
  scheduleAdminOverviewBroadcast();
  res.json({ memory });
});

// Admin Announcements
app.get('/api/admin/announcements', requireAuth, requireAdmin, (_req, res) => {
  res.json({ announcements: [...db.announcements].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
});

app.post('/api/admin/announcements', requireAuth, requireAdmin, (req, res) => {
  const admin = (req as any).user as StoredUser;
  const { title, message, priority, targetAudience, targetUserIds } = req.body || {};
  if (!title || !message) {
    return res.status(400).json({ error: 'Announcement title and message are required.' });
  }

  const audience = targetAudience === 'specific' ? 'specific' : 'all';
  const ids: string[] = audience === 'specific' && Array.isArray(targetUserIds) ? targetUserIds : [];
  const nowIso = new Date().toISOString();

  const announcement = {
    id: 'ann-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
    title: String(title).trim().slice(0, 200),
    message: String(message).trim().slice(0, 2000),
    priority: ['normal', 'important', 'urgent'].includes(priority) ? priority : 'normal',
    targetAudience: audience,
    targetUserIds: ids,
    publishedBy: admin.id,
    publishedByName: admin.fullName,
    createdAt: nowIso,
  };

  db.announcements.unshift(announcement);

  const recipients =
    audience === 'all'
      ? db.users.filter((u) => u.status === 'active')
      : db.users.filter((u) => u.status === 'active' && ids.includes(u.id));

  for (const recipient of recipients) {
    createUserNotification(recipient.id, `Announcement: ${announcement.title}`, announcement.message, 'announcement', announcement.id);
  }

  logActivity(admin.id, admin.fullName, 'ANNOUNCEMENT_PUBLISHED', 'announcement', announcement.id, `Sent "${announcement.title}" to ${recipients.length} user(s).`);
  saveDatabaseSync();

  if (audience === 'all') {
    broadcastPacket({ type: 'announcement:created', announcement });
  } else {
    const idSet = new Set(ids);
    broadcastPacket({ type: 'announcement:created', announcement }, (c) => c.role === 'admin' || (c.userId !== null && idSet.has(c.userId)));
  }
  res.status(201).json({ announcement, recipientCount: recipients.length });
});

app.delete('/api/admin/announcements/:id', requireAuth, requireAdmin, (req, res) => {
  const i = db.announcements.findIndex((a) => a.id === req.params.id);
  if (i === -1) return res.status(404).json({ error: 'Announcement not found.' });
  const [removed] = db.announcements.splice(i, 1);
  saveDatabaseSync();
  broadcastPacket({ type: 'announcement:deleted', announcementId: removed.id });
  res.json({ success: true });
});

// Admin General Platform Settings
app.get('/api/admin/settings', requireAuth, requireAdmin, (_req, res) => {
  res.json({ settings: db.platformSettings });
});

app.put('/api/admin/settings', requireAuth, requireAdmin, (req, res) => {
  const admin = (req as any).user as StoredUser;
  const body = req.body || {};

  let nextEnabledThemes = db.platformSettings.enabledThemes || Array.from(ALLOWED_THEME_PRESETS);
  if (Array.isArray(body.enabledThemes)) {
    const cleaned = body.enabledThemes
      .map((t: unknown) => sanitizeThemePreset(t))
      .filter((t: string | null): t is string => Boolean(t));
    if (cleaned.length === 0) {
      return res.status(400).json({ error: 'At least one platform theme must remain enabled.' });
    }
    nextEnabledThemes = Array.from(new Set(cleaned));
  }

  let nextDefaultTheme = db.platformSettings.defaultThemePreset || 'dynamic-original';
  if (body.defaultThemePreset !== undefined) {
    const valid = sanitizeThemePreset(body.defaultThemePreset);
    if (!valid) {
      return res.status(400).json({ error: 'Invalid default theme preset.' });
    }
    nextDefaultTheme = valid;
    if (!nextEnabledThemes.includes(valid)) {
      nextEnabledThemes = [valid, ...nextEnabledThemes];
    }
  } else if (!nextEnabledThemes.includes(nextDefaultTheme)) {
    nextDefaultTheme = nextEnabledThemes[0];
  }

  let nextBrandAccent = db.platformSettings.brandAccentColor || '';
  if (body.brandAccentColor !== undefined) {
    if (body.brandAccentColor === '' || body.brandAccentColor === null) {
      nextBrandAccent = '';
    } else {
      const validHex = sanitizeHexColor(body.brandAccentColor);
      if (!validHex) {
        return res.status(400).json({ error: 'Brand accent color must be a valid 6-digit hex color.' });
      }
      nextBrandAccent = validHex;
    }
  }

  let nextLogoUrl = db.platformSettings.brandLogoUrl || '';
  if (body.brandLogoUrl !== undefined) {
    const rawLogo = String(body.brandLogoUrl || '').trim();
    if (rawLogo === '') {
      nextLogoUrl = '';
    } else {
      const safeLogo = sanitizeBrandLogoUrl(rawLogo);
      if (!safeLogo) {
        return res.status(400).json({ error: 'Brand logo URL must be an uploaded asset or https:// URL.' });
      }
      nextLogoUrl = safeLogo;
    }
  }

  db.platformSettings = {
    ...db.platformSettings,
    platformName: String(body.platformName || db.platformSettings.platformName).trim(),
    tagline: String(body.tagline || db.platformSettings.tagline).trim(),
    currency: String(body.currency || db.platformSettings.currency).trim().slice(0, 8),
    supportEmail: String(body.supportEmail || db.platformSettings.supportEmail).trim(),
    supportPhone: String(body.supportPhone || db.platformSettings.supportPhone).trim(),
    allowMemoriesUploads: body.allowMemoriesUploads !== undefined ? Boolean(body.allowMemoriesUploads) : db.platformSettings.allowMemoriesUploads,
    requireVerificationToBuy: false,
    maintenanceMode: body.maintenanceMode !== undefined ? Boolean(body.maintenanceMode) : db.platformSettings.maintenanceMode,
    maxTicketsPerOrder: body.maxTicketsPerOrder ? Math.max(1, Math.min(50, Number(body.maxTicketsPerOrder))) : db.platformSettings.maxTicketsPerOrder,
    defaultThemePreset: nextDefaultTheme,
    defaultColorMode: body.defaultColorMode === 'light' ? 'light' : body.defaultColorMode === 'dark' ? 'dark' : (db.platformSettings.defaultColorMode || 'dark'),
    enabledThemes: nextEnabledThemes,
    brandAccentColor: nextBrandAccent,
    brandLogoUrl: nextLogoUrl,
    heroBannerMessage: body.heroBannerMessage !== undefined ? String(body.heroBannerMessage || '').trim().slice(0, 200) : (db.platformSettings.heroBannerMessage || ''),
    dashboardVideoEnabled: body.dashboardVideoEnabled !== undefined ? Boolean(body.dashboardVideoEnabled) : (db.platformSettings.dashboardVideoEnabled ?? false),
    dashboardVideoUrl: body.dashboardVideoUrl !== undefined ? sanitizeEventMediaUrl(body.dashboardVideoUrl) : (db.platformSettings.dashboardVideoUrl || ''),
    dashboardVideoPosterUrl: body.dashboardVideoPosterUrl !== undefined ? sanitizeEventMediaUrl(body.dashboardVideoPosterUrl) : (db.platformSettings.dashboardVideoPosterUrl || ''),
    dashboardVideoLibrary: Array.isArray(body.dashboardVideoLibrary) ? body.dashboardVideoLibrary : (db.platformSettings.dashboardVideoLibrary || []),
    updatedAt: new Date().toISOString(),
  };
  logActivity(admin.id, admin.fullName, 'SETTINGS_UPDATED', 'settings', 'platform', 'Updated platform configuration.');
  saveDatabaseSync();
  broadcastPacket({ type: 'settings:updated', settings: db.platformSettings });
  res.json({ settings: db.platformSettings });
});

// ---------------------------------------------------------------------------
// Admin Permanent Storage Backbone, Migrations, Backups & Recovery
// ---------------------------------------------------------------------------
function buildBackboneStatusPayload() {
  const verification = latestVerificationReport || runDeploymentVerification(STORAGE_PATHS, db);
  latestVerificationReport = verification;
  const backups = listBackupSnapshots(STORAGE_PATHS);
  return {
    environment: STORAGE_PATHS.environment,
    nonDestructiveMode: true,
    paths: {
      dataDir: STORAGE_PATHS.dataDir,
      uploadsDir: STORAGE_PATHS.uploadsDir,
      backupDir: STORAGE_PATHS.backupDir,
    },
    schemaVersion: db.schemaVersion || TARGET_SCHEMA_VERSION,
    targetSchemaVersion: TARGET_SCHEMA_VERSION,
    migrationHistory: [...(db.migrationHistory || [])].reverse(),
    mediaAssetsCount: (db.mediaAssets || []).length,
    backups,
    verification,
  };
}

app.get('/api/admin/backbone/status', requireAuth, requireAdmin, (_req, res) => {
  res.json(buildBackboneStatusPayload());
});

app.post('/api/admin/backbone/verify', requireAuth, requireAdmin, (req, res) => {
  const admin = (req as any).user as StoredUser;
  latestVerificationReport = runDeploymentVerification(STORAGE_PATHS, db);
  logActivity(
    admin.id,
    admin.fullName,
    'DEPLOYMENT_VERIFICATION_RUN',
    'system',
    'backbone',
    `Deployment verification completed with status: ${latestVerificationReport.overallStatus.toUpperCase()}.`
  );
  saveDatabaseSync(false);
  res.json(buildBackboneStatusPayload());
});

app.post('/api/admin/backbone/backup', requireAuth, requireAdmin, (req, res) => {
  const admin = (req as any).user as StoredUser;
  flushDatabaseSyncNow();
  const snapshot = createVerifiedBackupSnapshot(STORAGE_PATHS, db, 'manual');
  latestVerificationReport = runDeploymentVerification(STORAGE_PATHS, db);
  logActivity(
    admin.id,
    admin.fullName,
    'BACKUP_CREATED',
    'system',
    snapshot.filename,
    `Created verified manual snapshot ${snapshot.filename} (SHA-256: ${snapshot.sha256.slice(0, 12)}...).`
  );
  saveDatabaseSync(false);
  res.status(201).json({ snapshot, status: buildBackboneStatusPayload() });
});

app.post('/api/admin/backbone/backups/:filename/verify', requireAuth, requireAdmin, (req, res) => {
  const result = verifyBackupSnapshotFile(STORAGE_PATHS, String(req.params.filename || ''));
  if (!result.valid) {
    return res.status(400).json({ valid: false, error: result.reason || 'Backup verification failed.' });
  }
  res.json({ valid: true, info: result.info });
});

app.get('/api/admin/backbone/backups/:filename/download', requireAuth, requireAdmin, (req, res) => {
  const target = resolveSafeSnapshotPath(STORAGE_PATHS, String(req.params.filename || ''));
  if (!target || !fs.existsSync(target)) {
    return res.status(404).json({ error: 'Backup snapshot not found.' });
  }
  res.download(target, path.basename(target));
});

app.post('/api/admin/backbone/restore', requireAuth, requireAdmin, (req, res) => {
  const admin = (req as any).user as StoredUser;
  const { filename, adminPassword, confirmPhrase } = req.body || {};

  if (String(confirmPhrase || '').trim() !== 'RESTORE BACKUP') {
    return res.status(400).json({ error: 'Confirmation phrase must match "RESTORE BACKUP".' });
  }
  if (!verifyPassword(String(adminPassword || ''), admin)) {
    return res.status(401).json({ error: 'Current administrator password is incorrect.' });
  }

  const check = verifyBackupSnapshotFile(STORAGE_PATHS, String(filename || ''));
  if (!check.valid || !check.parsedDb || !check.info) {
    return res.status(400).json({ error: check.reason || 'Selected backup failed integrity verification.' });
  }

  // Create automatic safety snapshot of current live data before restoring
  flushDatabaseSyncNow();
  const safetySnap = createVerifiedBackupSnapshot(STORAGE_PATHS, db, 'pre-restore');

  // Restore verified snapshot and run safe forward migrations + media sync
  const restored = check.parsedDb;
  db = restored;
  runSafeDatabaseMigrations(STORAGE_PATHS, db, hydrateDatabaseSchedules);
  syncPersistentMediaStore(STORAGE_PATHS);
  rebuildIndexes();

  logActivity(
    admin.id,
    admin.fullName,
    'BACKUP_RESTORED',
    'system',
    check.info.filename,
    `Restored verified snapshot ${check.info.filename} (safety backup saved as ${safetySnap.filename}).`
  );
  dbStateVersion += 1;
  flushDatabaseSyncNow();
  latestVerificationReport = runDeploymentVerification(STORAGE_PATHS, db);

  broadcastPacket({ type: 'settings:updated', settings: db.platformSettings });
  scheduleAdminOverviewBroadcast();

  res.json({
    success: true,
    restoredFrom: check.info.filename,
    preRestoreBackup: safetySnap.filename,
    status: buildBackboneStatusPayload(),
  });
});

// ---------------------------------------------------------------------------
// Server Startup, WebSocket Real-Time Server & Static / Vite Middleware
// ---------------------------------------------------------------------------
async function startServer() {
  loadDatabase();
  syncScheduledEvents();
  setInterval(syncScheduledEvents, 30_000);
  setInterval(() => {
    try {
      ensureScheduledAutoBackup(STORAGE_PATHS, db);
    } catch (err) {
      console.error('Scheduled auto-backup error:', err);
    }
  }, 60 * 60 * 1000);

  const publicDir = path.join(process.cwd(), 'public');
  if (fs.existsSync(publicDir)) {
    app.use(express.static(publicDir, { maxAge: '1h' }));
  }

  fs.mkdirSync(UPLOADS_ROOT, { recursive: true });
  app.use('/uploads', express.static(UPLOADS_ROOT, { acceptRanges: true, maxAge: '7d', immutable: true }));
  if (fs.existsSync(STORAGE_PATHS.legacyUploadsDir)) {
    app.use('/uploads', express.static(STORAGE_PATHS.legacyUploadsDir, { acceptRanges: true, maxAge: '7d' }));
  }

  const pwaIconSvg = (size: number) => `
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
      <rect width="512" height="512" rx="112" fill="#09090B"/>
      <rect x="24" y="24" width="464" height="464" rx="92" fill="none" stroke="#F59E0B" stroke-width="12" opacity="0.45"/>
      <path d="M168 148 H282 C348 148 392 192 392 256 C392 320 348 364 282 364 H168 Z" fill="none" stroke="#FAFAFA" stroke-width="34" stroke-linejoin="round"/>
      <circle cx="278" cy="256" r="28" fill="#F59E0B"/>
    </svg>
  `;

  app.get('/icon-192.png', (_req, res) => {
    res.setHeader('Content-Type', 'image/svg+xml');
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.send(pwaIconSvg(192));
  });
  app.get('/icon-512.png', (_req, res) => {
    res.setHeader('Content-Type', 'image/svg+xml');
    res.setHeader('Cache-Control', 'public, max-age=604800');
    res.send(pwaIconSvg(512));
  });

  app.all('/api/*', (req, res) => {
    res.status(404).json({ error: `API endpoint ${req.method} ${req.originalUrl} not found.` });
  });

  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('Server error:', err);
    res.status(500).json({ error: err?.message || 'Internal Server Error' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(
      express.static(distPath, {
        maxAge: '1y',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true, perMessageDeflate: false });

  httpServer.on('upgrade', (req, socket, head) => {
    const urlPath = (req.url || '').split('?')[0];
    if (urlPath !== '/ws') {
      socket.destroy();
      return;
    }

    if (req.headers.origin) {
      try {
        const originHost = new URL(String(req.headers.origin)).host;
        const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
        if (expectedHost && originHost !== expectedHost) {
          socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
          socket.destroy();
          return;
        }
      } catch {
        socket.destroy();
        return;
      }
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws: WebSocket, req: http.IncomingMessage) => {
    const cookies = parseCookies(req as any);
    const initialAuth = getUserByRawToken(cookies[SESSION_COOKIE_NAME] || null);
    const initialUser = initialAuth && initialAuth.user.status !== 'suspended' ? initialAuth.user : null;

    const client: RealtimeClient = {
      id: 'ws-' + crypto.randomBytes(6).toString('hex'),
      userId: initialUser?.id || null,
      role: initialUser?.role || 'guest',
      isAlive: true,
      send: (serialized: string) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(serialized);
        }
      },
      close: () => {
        try {
          ws.terminate();
        } catch {
          // ignore
        }
      },
    };
    realtimeClients.add(client);

    ws.on('pong', () => {
      client.isAlive = true;
    });

    client.send(
      JSON.stringify({
        type: 'connected',
        transport: 'ws',
        userId: client.userId,
        role: client.role,
        stateVersion: dbStateVersion,
      })
    );

    ws.on('message', (rawData) => {
      client.isAlive = true;
      try {
        const msg = JSON.parse(String(rawData || '{}'));
        if (msg.type === 'ping') {
          client.send(JSON.stringify({ type: 'pong', stateVersion: dbStateVersion }));
          return;
        }
        if (msg.type === 'auth') {
          const auth = getUserByRawToken(msg.token ? String(msg.token) : cookies[SESSION_COOKIE_NAME] || null);
          const u = auth && auth.user.status !== 'suspended' ? auth.user : null;
          client.userId = u?.id || null;
          client.role = u?.role || 'guest';
          const sinceVersion = Number(msg.sinceVersion || 0);
          client.send(
            JSON.stringify({
              type: 'connected',
              transport: 'ws',
              userId: client.userId,
              role: client.role,
              stateVersion: dbStateVersion,
              syncRequired: sinceVersion > 0 && sinceVersion < dbStateVersion,
            })
          );
        }
      } catch {
        // ignore malformed client frame
      }
    });

    ws.on('close', () => {
      realtimeClients.delete(client);
    });
    ws.on('error', () => {
      realtimeClients.delete(client);
    });
  });

  const wsHeartbeat = setInterval(() => {
    for (const client of realtimeClients) {
      if (!client.id.startsWith('ws-')) continue;
      if (!client.isAlive) {
        realtimeClients.delete(client);
        client.close();
        continue;
      }
      client.isAlive = false;
    }
    for (const ws of wss.clients) {
      if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.ping();
        } catch {
          // ignore
        }
      }
    }
  }, 25_000);

  const shutdownFlush = () => {
    clearInterval(wsHeartbeat);
    flushDatabaseSyncNow();
    process.exit(0);
  };
  process.once('SIGINT', shutdownFlush);
  process.once('SIGTERM', shutdownFlush);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`DYNAMIC EVENTS server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup failure:', err);
  process.exit(1);
});
