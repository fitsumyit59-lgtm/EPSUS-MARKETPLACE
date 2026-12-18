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
  mirrorUploadedFileFromDisk,
  resolveSafeSnapshotPath,
  resolveStoragePaths,
  runDeploymentVerification,
  runSafeDatabaseMigrations,
  syncPersistentMediaStore,
  verifyBackupSnapshotFile,
} from './src/server/backbone.ts';
import {
  ADMIN_ROLE_DEFINITIONS,
  AdminPermission,
  AdminRoleId,
  canAccessAdminPortal,
  getAdminRoleLabel,
  hasAdminPermission,
  resolveEffectivePermissions,
} from './src/lib/adminPermissions.ts';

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

// In-memory sliding-window rate limiter (per-bucket bounded cleanup)
function createRateLimiter(
  bucketName: string,
  windowMs: number,
  maxRequests: number,
  keyExtractor?: (req: express.Request) => string
) {
  const hits = new Map<string, number[]>();
  const timer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, timestamps] of hits.entries()) {
      const fresh = timestamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) hits.delete(key);
      else hits.set(key, fresh);
    }
  }, Math.max(60_000, windowMs));
  timer.unref?.();

  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const now = Date.now();
    const cutoff = now - windowMs;
    const identity = keyExtractor
      ? keyExtractor(req)
      : String(req.ip || req.socket.remoteAddress || 'unknown');
    const storeKey = `${bucketName}:${identity}`;
    const existing = (hits.get(storeKey) || []).filter((ts) => ts > cutoff);
    if (existing.length >= maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing[0] + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        error: `Too many requests. Please try again in ${retryAfterSec}s.`,
      });
    }
    existing.push(now);
    hits.set(storeKey, existing);
    next();
  };
}

const authRateLimiter = createRateLimiter('auth', 15 * 60 * 1000, 20);
const strictRecoveryLimiter = createRateLimiter('recovery', 15 * 60 * 1000, 10);
const shareRateLimiter = createRateLimiter('share', 10 * 60 * 1000, 30);
const adTrackRateLimiter = createRateLimiter('adtrack', 60 * 1000, 120);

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
  adminRole?: AdminRoleId | null;
  customRoleGroupId?: string | null;
  customPermissions?: AdminPermission[];
  status: 'active' | 'suspended' | 'deactivated' | 'restricted';
  emailVerified: boolean;
  phoneVerified: boolean;
  isVerified?: boolean;
  accountNotes?: string;
  twoFactorEnabled?: boolean;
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
  interests?: string[];
  savedEventIds?: string[];
  followedOrganizers?: string[];
  referralCode?: string;
  referredByUserId?: string;
  referredByCode?: string;
  referralCount?: number;
  loyaltyPoints?: number;
  earnedBadges?: string[];
  createdAt: string;
  lastActiveAt: string;
  passwordLastUpdatedAt?: string;
  sessionVersion?: number;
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
  sessionId?: string;
  tokenHash: string;
  refreshTokenHash?: string;
  previousTokenHash?: string;
  previousRefreshTokenHash?: string;
  previousTokenGraceUntil?: string;
  userId: string;
  createdAt: string;
  expiresAt: string;
  lastRefreshedAt?: string;
  userAgent?: string;
}

interface RevokedSessionEntry {
  sid: string;
  expiresAt: string;
}

interface DatabaseSchema {
  schemaVersion?: number;
  environment?: string;
  migrationHistory?: MigrationRecord[];
  mediaAssets?: MediaAssetRecord[];
  ticketSecret: string;
  sessionSecret?: string;
  revokedSessionIds?: RevokedSessionEntry[];
  users: StoredUser[];
  sessions: StoredSession[];
  events: any[];
  categories?: any[];
  audiences?: any[];
  passwordRecoveryRequests?: any[];
  paymentMethods: any[];
  orders: any[];
  tickets: any[];
  refunds?: any[];
  memories: any[];
  memoryComments: any[];
  eventStories?: any[];
  sponsors?: any[];
  ads?: any[];
  adEvents?: any[];
  adReports?: any[];
  campaigns?: any[];
  notificationTemplates?: any[];
  scheduledNotifications?: any[];
  notifications: any[];
  announcements: any[];
  customRoleGroups?: any[];
  securityAlerts?: any[];
  loginAttempts?: any[];
  serverErrors?: any[];
  archivedMediaUrls?: string[];
  settingsRevisions?: any[];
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
    defaultServiceFeePercent?: number;
    refundPolicyNote?: string;
    eventApprovalRequired?: boolean;
    sessionTimeoutHours?: number;
    requireStrongAdminPasswords?: boolean;
    dataRetentionDays?: number;
    communityModerationRules?: string[];
    privacyPolicyText?: string;
    termsOfServiceText?: string;
    typographyScale?: 'compact' | 'balanced' | 'editorial';
    headingFontStyle?: 'display' | 'clean' | 'mono';
    defaultThemePreset?: string;
    defaultColorMode?: 'dark' | 'light';
    enabledThemes?: string[];
    brandAccentColor?: string;
    brandLogoUrl?: string;
    heroBannerMessage?: string;
    dashboardCopy?: Record<string, any>;
    dashboardVideoEnabled?: boolean;
    dashboardVideoUrl?: string;
    dashboardVideoPosterUrl?: string;
    dashboardVideoConfig?: {
      heightPreset?: 'compact' | 'standard' | 'cinema' | 'immersive' | 'custom';
      customHeightPx?: number;
      fitMode?: 'cover' | 'contain';
      scale?: number;
      focusX?: number;
      focusY?: number;
      opacity?: number;
      clipStartSec?: number;
      clipEndSec?: number;
    };
    dashboardVideoLibrary?: Array<{
      id: string;
      url: string;
      posterUrl?: string;
      title: string;
      sizeBytes?: number;
      durationSec?: number;
      clipStartSec?: number;
      clipEndSec?: number;
      focusX?: number;
      focusY?: number;
      scale?: number;
      fitMode?: 'cover' | 'contain';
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

function generateReferralCode(username: string): string {
  const clean = String(username || 'MEMBER')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 6) || 'DYN';
  return `DYN-${clean}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

function awardLoyaltyPoints(userId: string, delta: number, badgeId?: string) {
  const user = idx.usersById.get(userId) || db.users.find((u) => u.id === userId);
  if (!user) return;
  user.loyaltyPoints = Math.max(0, Number(user.loyaltyPoints || 0) + Number(delta || 0));
  if (!Array.isArray(user.earnedBadges)) user.earnedBadges = [];
  if (badgeId && !user.earnedBadges.includes(badgeId)) {
    user.earnedBadges.push(badgeId);
  }
  const pts = user.loyaltyPoints;
  if (pts >= 1000 && !user.earnedBadges.includes('vip-patron')) user.earnedBadges.push('vip-patron');
  if (Number(user.referralCount || 0) >= 3 && !user.earnedBadges.includes('super-connector')) {
    user.earnedBadges.push('super-connector');
  }
}

function getCustomGroupPermissionsForUser(user: StoredUser): string[] {
  if (!user.customRoleGroupId) return [];
  const grp = (db?.customRoleGroups || []).find((g: any) => g.id === user.customRoleGroupId);
  return Array.isArray(grp?.permissions) ? grp.permissions : [];
}

function getEffectiveUserPermissions(user: StoredUser | null | undefined): AdminPermission[] {
  if (!user) return [];
  return resolveEffectivePermissions(user, getCustomGroupPermissionsForUser(user));
}

function userHasPermission(
  user: StoredUser | null | undefined,
  required: AdminPermission | AdminPermission[]
): boolean {
  const effective = getEffectiveUserPermissions(user);
  if (effective.length === 0) return false;
  if (effective.includes('*')) return true;
  if (Array.isArray(required)) return required.some((perm) => effective.includes(perm));
  return effective.includes(required);
}

function cleanUser(user: StoredUser) {
  const customGroupPerms = getCustomGroupPermissionsForUser(user);
  const resolvedPermissions = resolveEffectivePermissions(user, customGroupPerms);
  return {
    id: user.id,
    fullName: user.fullName,
    username: user.username,
    email: user.email,
    phone: user.phone,
    role: user.role,
    adminRole: user.adminRole || (user.role === 'admin' ? 'super_admin' : null),
    customRoleGroupId: user.customRoleGroupId || null,
    customPermissions: Array.isArray(user.customPermissions) ? user.customPermissions : [],
    resolvedPermissions,
    status: user.status,
    emailVerified: user.emailVerified,
    phoneVerified: user.phoneVerified,
    isVerified: Boolean(user.isVerified ?? user.emailVerified),
    accountNotes: user.accountNotes || '',
    twoFactorEnabled: Boolean(user.twoFactorEnabled),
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
    interests: Array.isArray(user.interests) ? user.interests : [],
    savedEventIds: Array.isArray(user.savedEventIds) ? user.savedEventIds : [],
    followedOrganizers: Array.isArray(user.followedOrganizers) ? user.followedOrganizers : [],
    referralCode: user.referralCode || '',
    referredByUserId: user.referredByUserId,
    referredByCode: user.referredByCode,
    referralCount: Number(user.referralCount || 0),
    loyaltyPoints: Number(user.loyaltyPoints || 0),
    earnedBadges: Array.isArray(user.earnedBadges) ? user.earnedBadges : [],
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
  const generatedBootstrapPassword = envAdminPassword || crypto.randomBytes(18).toString('base64url');
  if (!envAdminPassword) {
    console.info(
      `[BOOTSTRAP] Generated initial administrator password for ${BOOTSTRAPPED_ADMIN_EMAIL}: ${generatedBootstrapPassword}`
    );
  }
  const adminCreds = hashPassword(generatedBootstrapPassword);

  const adminUser: StoredUser = {
    id: 'usr-admin-1',
    fullName: 'Fitsum Yitagesu',
    username: 'fitsum_admin',
    email: BOOTSTRAPPED_ADMIN_EMAIL,
    phone: '+251 911 000 001',
    passwordHash: adminCreds.passwordHash,
    salt: adminCreds.salt,
    role: 'admin',
    adminRole: 'super_admin',
    status: 'active',
    emailVerified: true,
    phoneVerified: true,
    isVerified: true,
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
    sessionSecret: crypto.randomBytes(32).toString('hex'),
    revokedSessionIds: [],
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
    eventStories: [],
    sponsors: [],
    ads: [],
    adEvents: [],
    adReports: [],
    campaigns: [],
    refunds: [],
    notificationTemplates: [
      {
        id: 'tpl-event-launch',
        name: 'New Flagship Event Launch',
        category: 'event',
        subject: 'New Drop: {{event}} Tickets Are Live',
        message: 'Reserve your verified digital pass early before first-tier seats sell out.',
        targetSegment: 'all',
        createdBy: adminUser.id,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'tpl-gate-reminder',
        name: 'Gate Check-in Reminder',
        category: 'ticket',
        subject: 'Doors Open Tonight — Have Your QR Pass Ready',
        message: 'Present your DYNAMIC EVENTS QR pass at the main entrance for instant gate check-in.',
        targetSegment: 'ticket-holders',
        createdBy: adminUser.id,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ],
    scheduledNotifications: [],
    customRoleGroups: [],
    securityAlerts: [],
    loginAttempts: [],
    serverErrors: [],
    archivedMediaUrls: [],
    settingsRevisions: [],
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
      defaultServiceFeePercent: 0,
      refundPolicyNote: 'Tickets are refundable if an event is cancelled or rescheduled by the organizer.',
      eventApprovalRequired: false,
      sessionTimeoutHours: 720,
      requireStrongAdminPasswords: true,
      dataRetentionDays: 365,
      communityModerationRules: [
        'Keep Event Memories respectful and directly related to DYNAMIC EVENTS experiences.',
        'Do not post spam, unauthorized commercial promotions, or misleading content.',
        'Respect attendee privacy before posting close-up photos or videos.',
      ],
      privacyPolicyText: 'Member account details, payment receipts, and digital passes are strictly protected and used exclusively for verified event ticketing and admission.',
      termsOfServiceText: 'All tickets issued through DYNAMIC EVENTS are validated cryptographically at venue gates. Reselling tampered passes is strictly prohibited.',
      typographyScale: 'balanced',
      headingFontStyle: 'display',
      defaultThemePreset: 'dynamic-original',
      defaultColorMode: 'dark',
      enabledThemes: Array.from(ALLOWED_THEME_PRESETS),
      brandAccentColor: '',
      brandLogoUrl: '',
      heroBannerMessage: '',
      dashboardCopy: {},
      dashboardVideoEnabled: false,
      dashboardVideoUrl: '',
      dashboardVideoPosterUrl: '',
      dashboardVideoConfig: {
        heightPreset: 'standard',
        customHeightPx: 300,
        fitMode: 'cover',
        scale: 1,
        focusX: 50,
        focusY: 50,
        opacity: 0.72,
        clipStartSec: 0,
        clipEndSec: 0,
      },
      dashboardVideoLibrary: [],
      updatedAt: nowIso,
    },
    activityLogs: [
      {
        id: 'log-init',
        actorId: adminUser.id,
        actorName: adminUser.fullName,
        actorRole: 'Super Administrator',
        action: 'PLATFORM_INITIALIZED',
        entityType: 'system',
        entityId: 'dynamic-events',
        details: 'Initialized DYNAMIC EVENTS marketplace catalog and manual payment methods.',
        outcome: 'success',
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
    ...(Array.isArray(ticket.sponsors) && ticket.sponsors.length > 0
      ? { sponsors: ticket.sponsors.map((s: any) => s.name).slice(0, 3) }
      : {}),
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
  if (!Array.isArray(db.eventStories)) {
    db.eventStories = [];
    changed = true;
  }
  if (!Array.isArray(db.sponsors)) {
    db.sponsors = [];
    changed = true;
  }
  if (!Array.isArray(db.ads)) {
    db.ads = [];
    changed = true;
  }
  if (!Array.isArray(db.adEvents)) {
    db.adEvents = [];
    changed = true;
  }
  if (!Array.isArray(db.adReports)) {
    db.adReports = [];
    changed = true;
  }
  if (!Array.isArray(db.campaigns)) {
    db.campaigns = [];
    changed = true;
  }
  if (!Array.isArray(db.refunds)) {
    db.refunds = [];
    changed = true;
  }
  if (!Array.isArray(db.customRoleGroups)) {
    db.customRoleGroups = [];
    changed = true;
  }
  if (!Array.isArray(db.securityAlerts)) {
    db.securityAlerts = [];
    changed = true;
  }
  if (!Array.isArray(db.loginAttempts)) {
    db.loginAttempts = [];
    changed = true;
  }
  if (!Array.isArray(db.notificationTemplates)) {
    db.notificationTemplates = [];
    changed = true;
  }
  if (!Array.isArray(db.scheduledNotifications)) {
    db.scheduledNotifications = [];
    changed = true;
  }
  if (!Array.isArray(db.serverErrors)) {
    db.serverErrors = [];
    changed = true;
  }
  if (!Array.isArray(db.archivedMediaUrls)) {
    db.archivedMediaUrls = [];
    changed = true;
  }
  if (!Array.isArray(db.settingsRevisions)) {
    db.settingsRevisions = [];
    changed = true;
  }
  for (const u of db.users || []) {
    if (u.role === 'admin' && !u.adminRole) {
      u.adminRole = 'super_admin';
      changed = true;
    }
    if (u.isVerified === undefined) {
      u.isVerified = Boolean(u.emailVerified);
      changed = true;
    }
    if (!u.referralCode) {
      u.referralCode = generateReferralCode(u.username);
      changed = true;
    }
    if (!Array.isArray(u.interests)) {
      u.interests = [];
      changed = true;
    }
    if (!Array.isArray(u.savedEventIds)) {
      u.savedEventIds = [];
      changed = true;
    }
    if (!Array.isArray(u.followedOrganizers)) {
      u.followedOrganizers = [];
      changed = true;
    }
    if (u.referralCount === undefined) {
      u.referralCount = 0;
      changed = true;
    }
    if (u.loyaltyPoints === undefined) {
      u.loyaltyPoints = 0;
      changed = true;
    }
    if (!Array.isArray(u.earnedBadges)) {
      u.earnedBadges = [];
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
  if (!db.platformSettings.dashboardCopy || typeof db.platformSettings.dashboardCopy !== 'object') {
    db.platformSettings.dashboardCopy = {};
    changed = true;
  }
  if (!db.platformSettings.typographyScale) {
    db.platformSettings.typographyScale = 'balanced';
    changed = true;
  }
  if (!db.platformSettings.headingFontStyle) {
    db.platformSettings.headingFontStyle = 'display';
    changed = true;
  }
  if (!db.platformSettings.dashboardVideoConfig || typeof db.platformSettings.dashboardVideoConfig !== 'object') {
    db.platformSettings.dashboardVideoConfig = {
      heightPreset: 'standard',
      customHeightPx: 300,
      fitMode: 'cover',
      scale: 1,
      focusX: 50,
      focusY: 50,
      opacity: 0.72,
      clipStartSec: 0,
      clipEndSec: 0,
    };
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
  sessionsById: Map<string, StoredSession>;
  revokedSessionIds: Set<string>;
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
  sessionsById: new Map(),
  revokedSessionIds: new Set(),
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
  idx.sessionsById.clear();
  idx.revokedSessionIds.clear();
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
  const nowMs = Date.now();
  for (const s of db.sessions || []) {
    if (!s.sessionId && typeof s.tokenHash === 'string' && s.tokenHash.length >= 16) {
      s.sessionId = sha256(s.tokenHash).slice(0, 24);
    }
    idx.sessionsByHash.set(s.tokenHash, s);
    if (s.refreshTokenHash) idx.sessionsByHash.set(s.refreshTokenHash, s);
    if (s.previousTokenGraceUntil && Date.parse(s.previousTokenGraceUntil) > nowMs) {
      if (s.previousTokenHash) idx.sessionsByHash.set(s.previousTokenHash, s);
      if (s.previousRefreshTokenHash) idx.sessionsByHash.set(s.previousRefreshTokenHash, s);
    } else if (s.previousTokenHash || s.previousRefreshTokenHash || s.previousTokenGraceUntil) {
      delete s.previousTokenHash;
      delete s.previousRefreshTokenHash;
      delete s.previousTokenGraceUntil;
    }
    if (s.sessionId) idx.sessionsById.set(s.sessionId, s);
  }
  if (Array.isArray(db.revokedSessionIds)) {
    db.revokedSessionIds = db.revokedSessionIds.filter(
      (entry) => entry && entry.sid && Date.parse(entry.expiresAt) > nowMs
    );
    for (const entry of db.revokedSessionIds) {
      idx.revokedSessionIds.add(entry.sid);
    }
  } else {
    db.revokedSessionIds = [];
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
  canAdminPortal: boolean;
  permissions: AdminPermission[];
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
  broadcastPacket(packet, (c) => c.canAdminPortal);
}

function broadcastToPermittedAdmins(required: AdminPermission | AdminPermission[], packet: { type: string; [key: string]: any }) {
  broadcastPacket(packet, (c) => {
    if (!c.canAdminPortal) return false;
    if (c.permissions.includes('*')) return true;
    return Array.isArray(required)
      ? required.some((p) => c.permissions.includes(p))
      : c.permissions.includes(required);
  });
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
      (c) => !c.canAdminPortal
    );
  } else if (action === 'updated') {
    broadcastPacket(
      { type: 'event:deleted', eventId: eventObj.id },
      (c) => !c.canAdminPortal
    );
  }
}

let overviewBroadcastTimer: NodeJS.Timeout | null = null;
function scheduleAdminOverviewBroadcast() {
  const hasAdmin = Array.from(realtimeClients).some((c) => c.canAdminPortal);
  if (!hasAdmin) return;
  if (overviewBroadcastTimer) return;
  overviewBroadcastTimer = setTimeout(() => {
    overviewBroadcastTimer = null;
    broadcastToPermittedAdmins(['overview.view', 'analytics.view'], {
      type: 'admin:overview',
      overview: buildAdminOverviewData(),
    });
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

  const secretInitialized = ensureSessionSigningKeyPersisted();

  if (loaded.source !== 'primary' || migrationResult.migrated || secretInitialized) {
    flushDatabaseSyncNow();
  }

  ensureScheduledAutoBackup(STORAGE_PATHS, db);
  latestVerificationReport = runDeploymentVerification(STORAGE_PATHS, db);
  if (latestVerificationReport.deploymentSafetyLock === 'locked') {
    console.warn('DEPLOYMENT VERIFICATION WARNING: Safety checks flagged an issue:', latestVerificationReport.checks);
  }
}

function logActivity(
  actorId: string,
  actorName: string,
  action: string,
  entityType: string,
  entityId: string,
  details: string,
  extras?: {
    actorRole?: string;
    outcome?: 'success' | 'failed';
    previousValues?: Record<string, any> | null;
    updatedValues?: Record<string, any> | null;
  }
) {
  const actorUser = idx.usersById.get(actorId);
  const entry = {
    id: 'log-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
    actorId,
    actorName,
    actorRole: extras?.actorRole || (actorUser ? getAdminRoleLabel(actorUser) : actorId === 'system' ? 'System' : 'Member'),
    action,
    entityType,
    entityId,
    details,
    outcome: extras?.outcome || 'success',
    previousValues: extras?.previousValues ?? null,
    updatedValues: extras?.updatedValues ?? null,
    createdAt: new Date().toISOString(),
  };
  db.activityLogs.unshift(entry);
  if (db.activityLogs.length > 1000) {
    db.activityLogs = db.activityLogs.slice(0, 1000);
  }
  broadcastToPermittedAdmins(['security.view', 'overview.view'], { type: 'admin:audit', entry });
}

function recordSecurityAlert(
  severity: 'info' | 'warning' | 'critical',
  type: 'failed_login' | 'suspended_attempt' | 'role_change' | 'session_revoked' | 'restore_event' | 'security_policy',
  title: string,
  details: string,
  opts?: { targetUserId?: string; actorName?: string }
) {
  if (!Array.isArray(db.securityAlerts)) db.securityAlerts = [];
  const alert = {
    id: 'sec-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
    severity,
    type,
    title,
    details,
    targetUserId: opts?.targetUserId,
    actorName: opts?.actorName,
    createdAt: new Date().toISOString(),
  };
  db.securityAlerts.unshift(alert);
  if (db.securityAlerts.length > 250) db.securityAlerts = db.securityAlerts.slice(0, 250);
  broadcastToPermittedAdmins(['security.view'], { type: 'security:alert', alert });
  return alert;
}

function recordLoginAttempt(identifier: string, success: boolean, opts?: { userId?: string; reason?: string }) {
  if (!Array.isArray(db.loginAttempts)) db.loginAttempts = [];
  db.loginAttempts.unshift({
    id: 'att-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
    identifier: String(identifier || '').slice(0, 120),
    userId: opts?.userId,
    success,
    reason: opts?.reason,
    createdAt: new Date().toISOString(),
  });
  if (db.loginAttempts.length > 300) db.loginAttempts = db.loginAttempts.slice(0, 300);
}

function recordServerError(route: string, method: string, statusCode: number, message: string) {
  if (!Array.isArray(db.serverErrors)) db.serverErrors = [];
  db.serverErrors.unshift({
    id: 'err-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
    route: String(route || '/').slice(0, 200),
    method: String(method || 'GET').slice(0, 12),
    statusCode: Number(statusCode || 500),
    message: String(message || 'Internal Server Error').slice(0, 260),
    createdAt: new Date().toISOString(),
  });
  if (db.serverErrors.length > 100) db.serverErrors = db.serverErrors.slice(0, 100);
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

function resolveUsersForSegment(segment: string): StoredUser[] {
  const weekAgoMs = Date.now() - 7 * 86400000;
  const ticketHolderIds = new Set(db.tickets.filter((t) => t.status !== 'cancelled').map((t) => t.userId));
  return db.users.filter((u) => {
    if (u.status !== 'active') return false;
    if (segment === 'all') return true;
    if (segment === 'ticket-holders') return ticketHolderIds.has(u.id);
    if (segment === 'high-loyalty') return Number(u.loyaltyPoints || 0) >= 150;
    if (segment === 'inactive') {
      const lastMs = Date.parse(u.lastActiveAt || u.createdAt || '');
      return !isNaN(lastMs) && lastMs < weekAgoMs;
    }
    if (segment === 'interests') {
      return (u.interests || []).length > 0;
    }
    return true;
  });
}

function syncScheduledNotifications() {
  if (!Array.isArray(db.scheduledNotifications) || db.scheduledNotifications.length === 0) return;
  const now = Date.now();
  let changed = false;
  for (const sched of db.scheduledNotifications) {
    if (sched.status === 'scheduled' && sched.scheduledFor) {
      const target = Date.parse(sched.scheduledFor);
      if (!isNaN(target) && now >= target) {
        const recipients = resolveUsersForSegment(sched.targetSegment || 'all');
        const nowIso = new Date().toISOString();
        if (sched.type === 'announcement') {
          const announcement = {
            id: 'ann-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
            title: sched.title,
            message: sched.message,
            priority: sched.priority || 'normal',
            targetAudience: 'all' as const,
            targetUserIds: [] as string[],
            publishedBy: sched.createdBy,
            publishedByName: sched.createdByName,
            createdAt: nowIso,
          };
          db.announcements.unshift(announcement);
          for (const r of recipients) {
            createUserNotification(r.id, `Announcement: ${announcement.title}`, announcement.message, 'announcement', announcement.id);
          }
          broadcastPacket({ type: 'announcement:created', announcement });
        } else {
          const promoEvt = sched.promoEventId ? idx.eventsById.get(sched.promoEventId) : undefined;
          const campaign = {
            id: 'cmp-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
            title: sched.title,
            type: 'reminder' as const,
            targetSegment: sched.targetSegment || 'all',
            targetInterests: [],
            subject: sched.subject || sched.title,
            message: sched.message,
            promoEventId: promoEvt?.id,
            promoEventTitle: promoEvt?.title,
            sentCount: recipients.length,
            status: 'sent' as const,
            createdBy: sched.createdBy,
            createdByName: sched.createdByName,
            createdAt: nowIso,
          };
          if (!Array.isArray(db.campaigns)) db.campaigns = [];
          db.campaigns.unshift(campaign);
          for (const r of recipients) {
            createUserNotification(r.id, campaign.subject, campaign.message, promoEvt ? 'event' : 'announcement', promoEvt?.id || campaign.id);
          }
        }
        sched.status = 'sent';
        sched.sentCount = recipients.length;
        sched.sentAt = nowIso;
        logActivity('system', 'Scheduler', 'SCHEDULED_NOTIFICATION_SENT', 'notification', sched.id, `Delivered scheduled ${sched.type} "${sched.title}" to ${recipients.length} member(s).`);
        changed = true;
      }
    }
  }
  if (changed) {
    saveDatabaseSync();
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
  syncScheduledNotifications();
}

// ---------------------------------------------------------------------------
// Persistent Signed Session & Refresh Token Helpers
// ---------------------------------------------------------------------------
const SESSION_COOKIE_NAME = 'dynamic_session';
const REFRESH_COOKIE_NAME = 'dynamic_refresh';
const SIGNED_TOKEN_PREFIX = 'de2';
const DEFAULT_SESSION_TIMEOUT_HOURS = 720; // 30 days

interface SignedSessionPayload {
  v: 2;
  sid: string;
  uid: string;
  sv: number;
  kind: 'access' | 'refresh';
  iat: number;
  exp: number;
}

interface AuthSessionResult {
  user: StoredUser;
  tokenHash: string;
  sessionId: string;
  expiresAt: string;
  isLegacy?: boolean;
  viaRefresh?: boolean;
  needsRotation?: boolean;
}

function parseCookies(req: express.Request): Record<string, string> {
  const header = req.headers.cookie;
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx > 0) {
      const k = part.slice(0, eqIdx).trim();
      const v = part.slice(eqIdx + 1).trim();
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

function getSessionTimeoutHours(): number {
  const configured = Number(db?.platformSettings?.sessionTimeoutHours);
  if (Number.isFinite(configured) && configured >= 1) {
    return Math.min(2160, Math.max(1, configured)); // 1 hour to 90 days
  }
  return DEFAULT_SESSION_TIMEOUT_HOURS;
}

function getSessionPolicyMs(): number {
  return getSessionTimeoutHours() * 60 * 60 * 1000;
}

const SESSION_SECRET_FILE = path.join(DATA_DIR, '.session_secret');
const SESSION_ROTATION_GRACE_MS = 5 * 60 * 1000;

function readPersistentSessionSecretFile(): string | null {
  try {
    if (!fs.existsSync(SESSION_SECRET_FILE)) return null;
    const val = fs.readFileSync(SESSION_SECRET_FILE, 'utf-8').trim();
    return val.length >= 32 ? val : null;
  } catch {
    return null;
  }
}

function writePersistentSessionSecretFileOnce(secret: string): boolean {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(SESSION_SECRET_FILE, secret, { encoding: 'utf-8', mode: 0o600, flag: 'wx' });
    return true;
  } catch {
    // File already exists or cannot be created; never overwrite an existing key file
    return false;
  }
}

function ensureSessionSigningKeyPersisted(): boolean {
  let dbModified = false;
  const fileSecret = readPersistentSessionSecretFile();
  const dbSecret =
    typeof db?.sessionSecret === 'string' && db.sessionSecret.length >= 32 ? db.sessionSecret : null;

  if (!fileSecret && dbSecret) {
    // Preserve existing DB secret on disk so zero active tokens are invalidated on upgrade
    writePersistentSessionSecretFileOnce(dbSecret);
  } else if (fileSecret && !dbSecret) {
    db.sessionSecret = fileSecret;
    dbModified = true;
  } else if (!fileSecret && !dbSecret) {
    const generated = crypto.randomBytes(32).toString('hex');
    writePersistentSessionSecretFileOnce(generated);
    db.sessionSecret = readPersistentSessionSecretFile() || generated;
    dbModified = true;
  }
  return dbModified;
}

function deriveSigningKey(label: string, secret: string): Buffer {
  return crypto.createHash('sha256').update(`${label}:${secret}`).digest();
}

function getSessionSigningKey(): Buffer {
  const envSecret = String(process.env.SESSION_SECRET || '').trim();
  if (envSecret.length >= 16) {
    return deriveSigningKey('dynamic-events-session', envSecret);
  }
  const initialized = ensureSessionSigningKeyPersisted();
  if (initialized) {
    flushDatabaseSyncNow();
  }
  const dbSecret =
    typeof db?.sessionSecret === 'string' && db.sessionSecret.length >= 32 ? db.sessionSecret : null;
  const fileSecret = readPersistentSessionSecretFile();
  const activeSecret = dbSecret || fileSecret || crypto.randomBytes(32).toString('hex');
  return deriveSigningKey('dynamic-events-db-session', activeSecret);
}

function getSessionSigningKeys(): Buffer[] {
  const keys: Buffer[] = [];
  const seenHex = new Set<string>();
  const addKey = (buf: Buffer) => {
    const hex = buf.toString('hex');
    if (!seenHex.has(hex)) {
      seenHex.add(hex);
      keys.push(buf);
    }
  };
  const envSecret = String(process.env.SESSION_SECRET || '').trim();
  if (envSecret.length >= 16) {
    addKey(deriveSigningKey('dynamic-events-session', envSecret));
  }
  const dbSecret =
    typeof db?.sessionSecret === 'string' && db.sessionSecret.length >= 32 ? db.sessionSecret : null;
  if (dbSecret) {
    addKey(deriveSigningKey('dynamic-events-db-session', dbSecret));
  }
  const fileSecret = readPersistentSessionSecretFile();
  if (fileSecret) {
    addKey(deriveSigningKey('dynamic-events-db-session', fileSecret));
  }
  if (keys.length === 0) {
    addKey(getSessionSigningKey());
  }
  return keys;
}

function signSessionToken(payload: SignedSessionPayload): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSigningKey())
    .update(`${SIGNED_TOKEN_PREFIX}.${body}`)
    .digest('base64url');
  return `${SIGNED_TOKEN_PREFIX}.${body}.${sig}`;
}

function verifySignedSessionToken(
  rawToken: string,
  expectedKind?: 'access' | 'refresh'
): SignedSessionPayload | null {
  if (!rawToken || !rawToken.startsWith(`${SIGNED_TOKEN_PREFIX}.`)) return null;
  const parts = rawToken.split('.');
  if (parts.length !== 3) return null;
  const [, body, sig] = parts;
  if (!body || !sig) return null;
  try {
    const providedSig = Buffer.from(sig, 'base64url');
    const signedContent = `${SIGNED_TOKEN_PREFIX}.${body}`;
    const candidateKeys = getSessionSigningKeys();
    const matched = candidateKeys.some((key) => {
      const expectedSig = crypto.createHmac('sha256', key).update(signedContent).digest();
      return expectedSig.length === providedSig.length && crypto.timingSafeEqual(expectedSig, providedSig);
    });
    if (!matched) return null;
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SignedSessionPayload;
    if (
      !parsed ||
      parsed.v !== 2 ||
      typeof parsed.sid !== 'string' ||
      !parsed.sid ||
      typeof parsed.uid !== 'string' ||
      !parsed.uid ||
      typeof parsed.sv !== 'number' ||
      (parsed.kind !== 'access' && parsed.kind !== 'refresh') ||
      typeof parsed.exp !== 'number'
    ) {
      return null;
    }
    if (expectedKind && parsed.kind !== expectedKind) return null;
    if (parsed.exp <= Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function buildCookieString(
  req: express.Request,
  name: string,
  value: string,
  maxAgeSec: number
): string {
  const encoded = encodeURIComponent(value);
  if (isHttpsRequest(req)) {
    return `${name}=${encoded}; Path=/; HttpOnly; SameSite=None; Secure; Partitioned; Max-Age=${maxAgeSec}`;
  }
  return `${name}=${encoded}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}`;
}

function setSessionCookie(
  req: express.Request,
  res: express.Response,
  accessToken: string,
  refreshToken?: string,
  ttlMs?: number
) {
  const maxAgeSec = Math.max(60, Math.floor((ttlMs ?? getSessionPolicyMs()) / 1000));
  const cookies = [buildCookieString(req, SESSION_COOKIE_NAME, accessToken, maxAgeSec)];
  if (refreshToken) {
    cookies.push(buildCookieString(req, REFRESH_COOKIE_NAME, refreshToken, maxAgeSec));
  }
  res.setHeader('Set-Cookie', cookies);
}

function clearSessionCookie(req: express.Request, res: express.Response) {
  res.setHeader('Set-Cookie', [
    buildCookieString(req, SESSION_COOKIE_NAME, '', 0),
    buildCookieString(req, REFRESH_COOKIE_NAME, '', 0),
  ]);
}

function pruneExpiredSessionsAndRevocations() {
  const now = Date.now();
  const expiredHashes: string[] = [];
  const expiredSids: string[] = [];
  for (const s of db.sessions) {
    if (Date.parse(s.expiresAt) <= now) {
      expiredHashes.push(s.tokenHash);
      if (s.refreshTokenHash) expiredHashes.push(s.refreshTokenHash);
      if (s.previousTokenHash) expiredHashes.push(s.previousTokenHash);
      if (s.previousRefreshTokenHash) expiredHashes.push(s.previousRefreshTokenHash);
      if (s.sessionId) expiredSids.push(s.sessionId);
    } else if (s.previousTokenGraceUntil && Date.parse(s.previousTokenGraceUntil) <= now) {
      if (s.previousTokenHash) idx.sessionsByHash.delete(s.previousTokenHash);
      if (s.previousRefreshTokenHash) idx.sessionsByHash.delete(s.previousRefreshTokenHash);
      delete s.previousTokenHash;
      delete s.previousRefreshTokenHash;
      delete s.previousTokenGraceUntil;
    }
  }
  if (expiredHashes.length > 0) {
    const expiredSet = new Set(expiredHashes);
    db.sessions = db.sessions.filter((s) => !expiredSet.has(s.tokenHash));
    for (const h of expiredHashes) idx.sessionsByHash.delete(h);
    for (const sid of expiredSids) idx.sessionsById.delete(sid);
  }
  if (Array.isArray(db.revokedSessionIds) && db.revokedSessionIds.length > 0) {
    const kept: RevokedSessionEntry[] = [];
    for (const entry of db.revokedSessionIds) {
      if (entry && entry.sid && Date.parse(entry.expiresAt) > now) {
        kept.push(entry);
      } else if (entry?.sid) {
        idx.revokedSessionIds.delete(entry.sid);
      }
    }
    db.revokedSessionIds = kept;
  }
}

function recordRevokedSessionId(sid: string | undefined, expiresAtIso?: string) {
  if (!sid) return;
  if (!Array.isArray(db.revokedSessionIds)) db.revokedSessionIds = [];
  const fallbackExp = new Date(Date.now() + getSessionPolicyMs()).toISOString();
  const exp = expiresAtIso && Date.parse(expiresAtIso) > Date.now() ? expiresAtIso : fallbackExp;
  if (!idx.revokedSessionIds.has(sid)) {
    db.revokedSessionIds.push({ sid, expiresAt: exp });
    idx.revokedSessionIds.add(sid);
  }
}

function revokeAllUserSessions(
  userId: string,
  options?: { keepSessionId?: string; keepTokenHash?: string; bumpVersion?: boolean }
) {
  const user = idx.usersById.get(userId);
  const bumpVersion = options?.bumpVersion !== false && !options?.keepSessionId && !options?.keepTokenHash;
  if (user && bumpVersion) {
    user.sessionVersion = (Number(user.sessionVersion) || 1) + 1;
  }
  const kept: StoredSession[] = [];
  for (const s of db.sessions) {
    if (s.userId !== userId) {
      kept.push(s);
      continue;
    }
    const isKept =
      Boolean(options?.keepSessionId && s.sessionId === options.keepSessionId) ||
      Boolean(options?.keepTokenHash && s.tokenHash === options.keepTokenHash);
    if (isKept) {
      kept.push(s);
    } else {
      idx.sessionsByHash.delete(s.tokenHash);
      if (s.refreshTokenHash) idx.sessionsByHash.delete(s.refreshTokenHash);
      if (s.previousTokenHash) idx.sessionsByHash.delete(s.previousTokenHash);
      if (s.previousRefreshTokenHash) idx.sessionsByHash.delete(s.previousRefreshTokenHash);
      if (s.sessionId) {
        idx.sessionsById.delete(s.sessionId);
        recordRevokedSessionId(s.sessionId, s.expiresAt);
      }
    }
  }
  db.sessions = kept;
}

function createSessionBundle(
  userId: string,
  opts?: { existingSessionId?: string; userAgent?: string; preserveLegacyHash?: string }
): { token: string; refreshToken: string; sessionId: string; expiresAt: string; ttlMs: number } {
  pruneExpiredSessionsAndRevocations();
  const user = idx.usersById.get(userId);
  const sessionVersion = Number(user?.sessionVersion) || 1;
  const now = Date.now();
  const ttlMs = getSessionPolicyMs();
  const exp = now + ttlMs;
  const expiresAt = new Date(exp).toISOString();
  const sessionId = opts?.existingSessionId || `sid-${crypto.randomBytes(12).toString('hex')}`;

  const accessToken = signSessionToken({
    v: 2,
    sid: sessionId,
    uid: userId,
    sv: sessionVersion,
    kind: 'access',
    iat: now,
    exp,
  });
  const refreshToken = signSessionToken({
    v: 2,
    sid: sessionId,
    uid: userId,
    sv: sessionVersion,
    kind: 'refresh',
    iat: now,
    exp,
  });

  const accessHash = sha256(accessToken);
  const refreshHash = sha256(refreshToken);

  const existing = idx.sessionsById.get(sessionId);
  if (existing) {
    const graceUntil = new Date(now + SESSION_ROTATION_GRACE_MS).toISOString();
    // Retain previous rotated hashes for a short grace window so concurrent tabs/requests never drop auth
    if (existing.previousTokenHash && existing.previousTokenHash !== existing.tokenHash && existing.previousTokenHash !== accessHash) {
      idx.sessionsByHash.delete(existing.previousTokenHash);
    }
    if (
      existing.previousRefreshTokenHash &&
      existing.previousRefreshTokenHash !== existing.refreshTokenHash &&
      existing.previousRefreshTokenHash !== refreshHash
    ) {
      idx.sessionsByHash.delete(existing.previousRefreshTokenHash);
    }
    if (!opts?.preserveLegacyHash && existing.tokenHash && existing.tokenHash !== accessHash) {
      existing.previousTokenHash = existing.tokenHash;
      existing.previousTokenGraceUntil = graceUntil;
      idx.sessionsByHash.set(existing.tokenHash, existing);
    }
    if (existing.refreshTokenHash && existing.refreshTokenHash !== refreshHash) {
      existing.previousRefreshTokenHash = existing.refreshTokenHash;
      existing.previousTokenGraceUntil = graceUntil;
      idx.sessionsByHash.set(existing.refreshTokenHash, existing);
    }
    // Preserve legacy hash mapping temporarily so concurrent tabs upgrade without dropping auth
    if (!opts?.preserveLegacyHash) {
      existing.tokenHash = accessHash;
    }
    existing.refreshTokenHash = refreshHash;
    existing.expiresAt = expiresAt;
    existing.lastRefreshedAt = new Date(now).toISOString();
    if (opts?.userAgent) existing.userAgent = opts.userAgent.slice(0, 160);
    idx.sessionsByHash.set(accessHash, existing);
    idx.sessionsByHash.set(refreshHash, existing);
    idx.sessionsById.set(sessionId, existing);
  } else {
    const session: StoredSession = {
      sessionId,
      tokenHash: accessHash,
      refreshTokenHash: refreshHash,
      userId,
      createdAt: new Date(now).toISOString(),
      lastRefreshedAt: new Date(now).toISOString(),
      expiresAt,
      userAgent: opts?.userAgent ? opts.userAgent.slice(0, 160) : undefined,
    };
    db.sessions.push(session);
    idx.sessionsByHash.set(accessHash, session);
    idx.sessionsByHash.set(refreshHash, session);
    idx.sessionsById.set(sessionId, session);
  }

  return { token: accessToken, refreshToken, sessionId, expiresAt, ttlMs };
}

function createSession(userId: string): string {
  return createSessionBundle(userId).token;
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

function extractRefreshToken(req: express.Request): string | null {
  const cookies = parseCookies(req);
  if (cookies[REFRESH_COOKIE_NAME]) return cookies[REFRESH_COOKIE_NAME];
  const bodyToken = req.body?.refreshToken;
  if (typeof bodyToken === 'string' && bodyToken.trim()) return bodyToken.trim();
  return null;
}

function getUserByRawToken(
  rawToken: string | null,
  expectedKind?: 'access' | 'refresh'
): AuthSessionResult | null {
  if (!rawToken) return null;

  // 1. Verify restart-safe signed v2 session/refresh token
  if (rawToken.startsWith(`${SIGNED_TOKEN_PREFIX}.`)) {
    const payload = verifySignedSessionToken(rawToken, expectedKind);
    if (!payload) return null;
    if (idx.revokedSessionIds.has(payload.sid)) return null;
    const user = idx.usersById.get(payload.uid);
    if (!user) return null;
    const userSessionVersion = Number(user.sessionVersion) || 1;
    if (payload.sv !== userSessionVersion) return null;

    const tokenHash = sha256(rawToken);
    let session = idx.sessionsById.get(payload.sid);
    if (!session) {
      // Auto-rehydrate session record if server restarted or rolled back after issuance
      session = {
        sessionId: payload.sid,
        tokenHash: payload.kind === 'access' ? tokenHash : sha256(`${payload.sid}:hydrated`),
        refreshTokenHash: payload.kind === 'refresh' ? tokenHash : undefined,
        userId: user.id,
        createdAt: new Date(payload.iat || Date.now()).toISOString(),
        lastRefreshedAt: new Date().toISOString(),
        expiresAt: new Date(payload.exp).toISOString(),
      };
      db.sessions.push(session);
      idx.sessionsById.set(payload.sid, session);
      idx.sessionsByHash.set(tokenHash, session);
      saveDatabaseSync(false);
    } else if (Date.parse(session.expiresAt) <= Date.now()) {
      return null;
    }

    const remainingMs = payload.exp - Date.now();
    const policyMs = getSessionPolicyMs();
    const needsRotation = remainingMs < Math.min(policyMs * 0.5, 14 * 24 * 60 * 60 * 1000);
    return {
      user,
      tokenHash,
      sessionId: payload.sid,
      expiresAt: new Date(payload.exp).toISOString(),
      isLegacy: false,
      needsRotation,
    };
  }

  // 2. Full backward compatibility for pre-update legacy opaque tokens (zero forced logouts!)
  if (expectedKind === 'refresh') return null;
  const tokenHash = sha256(rawToken);
  const session = idx.sessionsByHash.get(tokenHash);
  if (!session) return null;
  if (session.sessionId && idx.revokedSessionIds.has(session.sessionId)) return null;
  if (Date.parse(session.expiresAt) <= Date.now()) {
    idx.sessionsByHash.delete(tokenHash);
    if (session.sessionId) idx.sessionsById.delete(session.sessionId);
    db.sessions = db.sessions.filter((s) => s.tokenHash !== tokenHash);
    flushDatabaseSyncNow();
    return null;
  }
  const user = idx.usersById.get(session.userId);
  if (!user) return null;
  const sessionId = session.sessionId || sha256(tokenHash).slice(0, 24);
  if (!session.sessionId) {
    session.sessionId = sessionId;
    idx.sessionsById.set(sessionId, session);
  }
  return {
    user,
    tokenHash,
    sessionId,
    expiresAt: session.expiresAt,
    isLegacy: true,
    needsRotation: true,
  };
}

function getAuthenticatedUser(req: express.Request): AuthSessionResult | null {
  const accessResult = getUserByRawToken(extractSessionToken(req), 'access');
  if (accessResult) return accessResult;
  // Fallback seamlessly to valid HttpOnly refresh cookie if access cookie/token is missing or expired
  const refreshResult = getUserByRawToken(extractRefreshToken(req), 'refresh');
  if (refreshResult) {
    return { ...refreshResult, viaRefresh: true, needsRotation: true };
  }
  return null;
}

function requireAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authResult = getAuthenticatedUser(req);
  if (!authResult) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }
  if (authResult.user.status === 'suspended' || authResult.user.status === 'deactivated') {
    return res.status(403).json({
      error: authResult.user.status === 'deactivated'
        ? 'Your account has been deactivated. Contact platform support.'
        : 'Your account has been suspended. Contact platform support.',
    });
  }
  authResult.user.lastActiveAt = new Date().toISOString();
  (req as any).user = authResult.user;
  (req as any).sessionTokenHash = authResult.tokenHash;
  (req as any).sessionId = authResult.sessionId;
  next();
}

function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  const user = (req as any).user as StoredUser | undefined;
  if (!user || !canAccessAdminPortal(user)) {
    return res.status(403).json({ error: 'Authorized staff or administrator access required.' });
  }
  next();
}

function requirePermission(required: AdminPermission | AdminPermission[]) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const user = (req as any).user as StoredUser | undefined;
    if (!user || !canAccessAdminPortal(user)) {
      return res.status(403).json({ error: 'Administrator portal access required.' });
    }
    if (!userHasPermission(user, required)) {
      const label = Array.isArray(required) ? required.join(' or ') : required;
      return res.status(403).json({ error: `Permission denied: requires ${label}.` });
    }
    next();
  };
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
  const currentUser =
    authResult && authResult.user.status !== 'suspended' && authResult.user.status !== 'deactivated'
      ? authResult.user
      : null;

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
    canAdminPortal: canAccessAdminPortal(currentUser),
    permissions: getEffectiveUserPermissions(currentUser),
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
  const currentUser =
    authResult && authResult.user.status !== 'suspended' && authResult.user.status !== 'deactivated'
      ? authResult.user
      : null;
  const sinceVersion = Number(req.query.sinceVersion || 0);

  let refreshedToken: string | undefined;
  let sessionExpiresAt: string | undefined;
  if (authResult && currentUser) {
    sessionExpiresAt = authResult.expiresAt;
    if (authResult.isLegacy || authResult.viaRefresh || authResult.needsRotation) {
      const bundle = createSessionBundle(currentUser.id, {
        existingSessionId: authResult.sessionId,
        userAgent: String(req.headers['user-agent'] || ''),
        preserveLegacyHash: authResult.isLegacy ? authResult.tokenHash : undefined,
      });
      setSessionCookie(req, res, bundle.token, bundle.refreshToken, bundle.ttlMs);
      refreshedToken = bundle.token;
      sessionExpiresAt = bundle.expiresAt;
      flushDatabaseSyncNow();
    }
  }

  res.setHeader('Cache-Control', 'private, no-cache');
  if (sinceVersion > 0 && sinceVersion === dbStateVersion) {
    return res.json({
      upToDate: true,
      stateVersion: dbStateVersion,
      user: currentUser ? cleanUser(currentUser) : null,
      ...(refreshedToken ? { token: refreshedToken } : {}),
      ...(sessionExpiresAt ? { sessionExpiresAt } : {}),
    });
  }

  const isAdmin = canAccessAdminPortal(currentUser);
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
  const visibleAds = getDeliverableAds();
  const activeSponsors = getPublicSponsors();

  if (!currentUser) {
    return res.json({
      stateVersion: dbStateVersion,
      user: null,
      events: visibleEvents,
      categories: activeCategories,
      audiences: activeAudiences,
      paymentMethods: activePaymentMethods,
      memories: visibleMemories,
      ads: visibleAds,
      sponsors: activeSponsors,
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
    ...(refreshedToken ? { token: refreshedToken } : {}),
    ...(sessionExpiresAt ? { sessionExpiresAt } : {}),
    events: visibleEvents,
    categories: activeCategories,
    audiences: activeAudiences,
    paymentMethods: activePaymentMethods,
    memories: visibleMemories,
    ads: visibleAds,
    sponsors: activeSponsors,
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
  if (authResult.user.status === 'suspended' || authResult.user.status === 'deactivated') {
    return res.status(403).json({ error: authResult.user.status === 'deactivated' ? 'Account deactivated' : 'Account suspended' });
  }
  res.json({ user: cleanUser(authResult.user) });
});

app.post('/api/auth/register', authRateLimiter, (req, res) => {
  const { fullName, username, email, phone, password, confirmPassword, referralCode } = req.body || {};

  const cleanFullName = String(fullName || '').trim();
  const cleanUsername = String(username || '').trim().replace(/^@/, '');
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPhone = String(phone || '').trim();
  const rawPassword = String(password || '');
  const rawConfirm = String(confirmPassword || '');
  const cleanRefCode = String(referralCode || '').trim().toUpperCase();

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

  const referrer = cleanRefCode
    ? db.users.find((u) => String(u.referralCode || '').toUpperCase() === cleanRefCode && u.status === 'active')
    : undefined;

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
    interests: [],
    savedEventIds: [],
    followedOrganizers: [],
    referralCode: generateReferralCode(cleanUsername),
    referredByUserId: referrer?.id,
    referredByCode: referrer?.referralCode,
    referralCount: 0,
    loyaltyPoints: referrer ? 50 : 20,
    earnedBadges: referrer ? ['invited-guest'] : [],
    createdAt: nowIso,
    lastActiveAt: nowIso,
  };

  db.users.push(newUser);
  indexUpsertUser(newUser);
  if (referrer) {
    referrer.referralCount = Number(referrer.referralCount || 0) + 1;
    awardLoyaltyPoints(referrer.id, 75);
    createUserNotification(
      referrer.id,
      'Referral Reward Unlocked (+75 pts)',
      `${newUser.fullName} joined DYNAMIC EVENTS using your invite link! You earned 75 loyalty points.`,
      'system',
      newUser.id
    );
    broadcastToUser(referrer.id, { type: 'user:updated', user: cleanUser(referrer) });
  }
  createUserNotification(
    newUser.id,
    'Welcome to DYNAMIC EVENTS',
    referrer
      ? `Your account is ready with +50 referral welcome points. Explore upcoming events, book passes, and share moments.`
      : 'Your member account is ready. Explore upcoming events, book passes, and share moments.',
    'system'
  );
  logActivity(newUser.id, newUser.fullName, 'USER_REGISTERED', 'user', newUser.id, `New member @${newUser.username} registered${referrer ? ` (referred by @${referrer.username})` : ''}.`);

  const bundle = createSessionBundle(newUser.id, {
    userAgent: String(req.headers['user-agent'] || ''),
  });
  flushDatabaseSyncNow();
  setSessionCookie(req, res, bundle.token, bundle.refreshToken, bundle.ttlMs);
  broadcastToAdmins({ type: 'user:registered', user: cleanUser(newUser) });
  scheduleAdminOverviewBroadcast();

  res.status(201).json({
    user: cleanUser(newUser),
    token: bundle.token,
    sessionExpiresAt: bundle.expiresAt,
  });
});

app.post('/api/auth/login', authRateLimiter, (req, res) => {
  const { identifier, password } = req.body || {};
  const cleanId = String(identifier || '').trim().toLowerCase();
  const rawPassword = String(password || '');

  if (!cleanId || !rawPassword) {
    return res.status(400).json({ error: 'Email or username and password are required.' });
  }

  const user = idx.usersByEmail.get(cleanId) || idx.usersByUsername.get(cleanId);

  if (!user || !verifyPassword(rawPassword, user)) {
    recordLoginAttempt(cleanId, false, { userId: user?.id, reason: 'Invalid credentials' });
    if (user && canAccessAdminPortal(user)) {
      recordSecurityAlert('warning', 'failed_login', 'Failed Staff Login Attempt', `Failed password sign-in attempt on privileged account @${user.username}.`, { targetUserId: user.id });
    }
    saveDatabaseSync(false);
    return res.status(401).json({ error: 'Invalid credentials. Check your email/username and password.' });
  }

  if (user.status === 'suspended' || user.status === 'deactivated') {
    recordLoginAttempt(cleanId, false, { userId: user.id, reason: `Account ${user.status}` });
    recordSecurityAlert('warning', 'suspended_attempt', `Blocked ${user.status} Login`, `Blocked sign-in attempt for ${user.status} account @${user.username}.`, { targetUserId: user.id });
    saveDatabaseSync(false);
    return res.status(403).json({
      error: user.status === 'deactivated'
        ? 'Your account has been deactivated by an administrator.'
        : 'Your account has been suspended by an administrator.',
    });
  }

  user.lastActiveAt = new Date().toISOString();
  recordLoginAttempt(cleanId, true, { userId: user.id });
  const bundle = createSessionBundle(user.id, {
    userAgent: String(req.headers['user-agent'] || ''),
  });
  flushDatabaseSyncNow();
  setSessionCookie(req, res, bundle.token, bundle.refreshToken, bundle.ttlMs);

  res.json({ user: cleanUser(user), token: bundle.token, sessionExpiresAt: bundle.expiresAt });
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
        adminRole: cleanEmail === BOOTSTRAPPED_ADMIN_EMAIL ? 'super_admin' : null,
        status: 'active',
        emailVerified: true,
        phoneVerified: false,
        isVerified: true,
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
      if (user.status === 'suspended' || user.status === 'deactivated') {
        recordLoginAttempt(cleanEmail, false, { userId: user.id, reason: `Google login blocked (${user.status})` });
        recordSecurityAlert('warning', 'suspended_attempt', `Blocked Google Login (${user.status})`, `Blocked Google sign-in attempt for @${user.username}.`, { targetUserId: user.id });
        saveDatabaseSync(false);
        return res.status(403).json({
          error: user.status === 'deactivated'
            ? 'Your account has been deactivated by an administrator.'
            : 'Your account has been suspended by an administrator.',
        });
      }
      user.emailVerified = true;
      user.isVerified = true;
      user.lastActiveAt = nowIso;
      if (!user.avatar && decoded.picture) user.avatar = decoded.picture;
      if (cleanEmail === BOOTSTRAPPED_ADMIN_EMAIL) {
        user.role = 'admin';
        if (!user.adminRole) user.adminRole = 'super_admin';
      }
    }

    recordLoginAttempt(cleanEmail, true, { userId: user.id });
    const bundle = createSessionBundle(user.id, {
      userAgent: String(req.headers['user-agent'] || ''),
    });
    flushDatabaseSyncNow();
    setSessionCookie(req, res, bundle.token, bundle.refreshToken, bundle.ttlMs);
    res.json({ user: cleanUser(user), token: bundle.token, sessionExpiresAt: bundle.expiresAt });
  } catch {
    res.status(401).json({ error: 'Unable to verify Google Sign-In token.' });
  }
});

app.post('/api/auth/refresh', (req, res) => {
  const authResult = getAuthenticatedUser(req);
  if (!authResult) {
    return res.status(401).json({ error: 'Session expired or invalid. Please sign in.' });
  }
  if (authResult.user.status === 'suspended' || authResult.user.status === 'deactivated') {
    return res.status(403).json({
      error:
        authResult.user.status === 'deactivated'
          ? 'Your account has been deactivated. Contact platform support.'
          : 'Your account has been suspended. Contact platform support.',
    });
  }
  authResult.user.lastActiveAt = new Date().toISOString();
  const bundle = createSessionBundle(authResult.user.id, {
    existingSessionId: authResult.sessionId,
    userAgent: String(req.headers['user-agent'] || ''),
    preserveLegacyHash: authResult.isLegacy ? authResult.tokenHash : undefined,
  });
  flushDatabaseSyncNow();
  setSessionCookie(req, res, bundle.token, bundle.refreshToken, bundle.ttlMs);
  res.json({
    user: cleanUser(authResult.user),
    token: bundle.token,
    sessionExpiresAt: bundle.expiresAt,
  });
});

app.post('/api/auth/logout', (req, res) => {
  const accessToken = extractSessionToken(req);
  const refreshToken = extractRefreshToken(req);
  const authResult = getUserByRawToken(accessToken) || getUserByRawToken(refreshToken, 'refresh');
  if (authResult) {
    recordRevokedSessionId(authResult.sessionId, authResult.expiresAt);
    const existing = idx.sessionsById.get(authResult.sessionId);
    if (existing) {
      idx.sessionsByHash.delete(existing.tokenHash);
      if (existing.refreshTokenHash) idx.sessionsByHash.delete(existing.refreshTokenHash);
      if (existing.previousTokenHash) idx.sessionsByHash.delete(existing.previousTokenHash);
      if (existing.previousRefreshTokenHash) idx.sessionsByHash.delete(existing.previousRefreshTokenHash);
      idx.sessionsById.delete(authResult.sessionId);
    }
    db.sessions = db.sessions.filter(
      (s) => s.sessionId !== authResult.sessionId && s.tokenHash !== authResult.tokenHash
    );
  }
  for (const raw of [accessToken, refreshToken]) {
    if (!raw) continue;
    const hash = sha256(raw);
    const match = idx.sessionsByHash.get(hash);
    if (match?.sessionId) {
      recordRevokedSessionId(match.sessionId, match.expiresAt);
      idx.sessionsByHash.delete(match.tokenHash);
      if (match.refreshTokenHash) idx.sessionsByHash.delete(match.refreshTokenHash);
      if (match.previousTokenHash) idx.sessionsByHash.delete(match.previousTokenHash);
      if (match.previousRefreshTokenHash) idx.sessionsByHash.delete(match.previousRefreshTokenHash);
      idx.sessionsById.delete(match.sessionId);
    }
    idx.sessionsByHash.delete(hash);
    db.sessions = db.sessions.filter(
      (s) =>
        s.tokenHash !== hash &&
        s.refreshTokenHash !== hash &&
        s.previousTokenHash !== hash &&
        s.previousRefreshTokenHash !== hash
    );
  }
  flushDatabaseSyncNow();
  clearSessionCookie(req, res);
  res.json({ success: true });
});

app.post('/api/auth/verify/send', requireAuth, authRateLimiter, (req, res) => {
  const user = (req as any).user as StoredUser;
  const code = String(crypto.randomInt(100000, 999999));
  user.verificationCodeHash = sha256(code);
  user.verificationExpiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  saveDatabaseSync();
  res.json({
    success: true,
    message: 'A 6-digit verification code has been generated.',
  });
});

app.post('/api/auth/verify/confirm', requireAuth, authRateLimiter, (req, res) => {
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

app.post('/api/auth/forgot-password', strictRecoveryLimiter, (req, res) => {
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


  for (const admin of db.users.filter((u) => canAccessAdminPortal(u) && u.status === 'active')) {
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

app.post('/api/auth/reset-password', strictRecoveryLimiter, (req, res) => {
  const { requestId, requesterKey, identifier, code, newPassword, confirmPassword } = req.body || {};
  const rawNew = String(newPassword || '');
  const rawConfirm = String(confirmPassword || '');

  if (rawNew.length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters long.' });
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

  revokeAllUserSessions(user.id, { bumpVersion: true });

  logActivity(user.id, user.fullName, 'PASSWORD_RESET', 'user', user.id, 'Completed admin-approved password reset.');
  flushDatabaseSyncNow();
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
  if (avatar !== undefined) {
    const rawAvatar = String(avatar || '').trim();
    if (rawAvatar === '') {
      user.avatar = '';
    } else {
      const safeAvatar = sanitizeEventMediaUrl(rawAvatar);
      if (!safeAvatar) {
        return res.status(400).json({ error: 'Invalid avatar image URL.' });
      }
      user.avatar = safeAvatar;
    }
  }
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
  if (!newPassword || String(newPassword).length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters.' });
  }
  if (newPassword !== confirmPassword) {
    return res.status(400).json({ error: 'Passwords do not match.' });
  }
  const { salt, passwordHash } = hashPassword(String(newPassword));
  user.salt = salt;
  user.passwordHash = passwordHash;
  user.passwordLastUpdatedAt = new Date().toISOString();
  const currentSessionId = (req as any).sessionId as string | undefined;
  user.sessionVersion = (Number(user.sessionVersion) || 1) + 1;
  revokeAllUserSessions(user.id, { keepSessionId: currentSessionId, bumpVersion: false });
  // Re-issue signed tokens carrying the new sessionVersion so the user's current device stays signed in
  const freshBundle = createSessionBundle(user.id, {
    existingSessionId: currentSessionId,
    userAgent: String(req.headers['user-agent'] || ''),
  });
  setSessionCookie(req, res, freshBundle.token, freshBundle.refreshToken, freshBundle.ttlMs);
  logActivity(user.id, user.fullName, 'PASSWORD_UPDATED', 'user', user.id, 'Updated account password.');
  flushDatabaseSyncNow();
  res.json({ success: true, token: freshBundle.token, sessionExpiresAt: freshBundle.expiresAt });
});

// ---------------------------------------------------------------------------
// Secure Upload Endpoints (Base64 + Large Binary Video Upload)
// ---------------------------------------------------------------------------
const UPLOADS_ROOT = STORAGE_PATHS.uploadsDir;
const ALLOWED_FOLDERS = new Set([
  'posters',
  'proofs',
  'payment-qr',
  'memories',
  'avatars',
  'videos',
  'ads',
  'sponsors',
  'documents',
  'audio',
]);
const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/svg+xml': '.svg',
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
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/aac': '.aac',
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/flac': '.flac',
  'audio/ogg': '.ogg',
  'application/pdf': '.pdf',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
  'application/vnd.ms-excel': '.xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'application/vnd.ms-powerpoint': '.ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx',
  'application/zip': '.zip',
  'application/x-zip-compressed': '.zip',
  'text/plain': '.txt',
  'text/csv': '.csv',
};
const ALLOWED_BINARY_EXT = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.svg',
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.zip',
  '.txt',
  '.csv',
  '.mp3',
  '.wav',
  '.aac',
  '.m4a',
  '.flac',
  '.ogg',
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

function sanitizeDisplayFileName(rawName: string, fallbackExt: string): string {
  const base = path.basename(String(rawName || '')).replace(/[\r\n\0"<>:|?*\\]+/g, '_').trim();
  const clean = base.replace(/\s+/g, ' ').slice(0, 140);
  if (!clean || clean === '.' || clean === '..') return `dynamic-events-file${fallbackExt}`;
  return clean;
}

function isSafeSvgContent(buf: Buffer): boolean {
  const sample = buf.toString('utf8').toLowerCase();
  if (!sample.includes('<svg')) return false;
  if (
    /<script\b|<foreignobject\b|<iframe\b|<object\b|<embed\b|javascript:|vbscript:|\bon[a-z]+\s*=/.test(
      sample
    )
  ) {
    return false;
  }
  return true;
}

function hasValidFileSignature(buf: Buffer, ext: string): boolean {
  if (buf.length < 4) return false;
  const h = buf.subarray(0, 16);
  switch (ext) {
    case '.png':
      return h[0] === 0x89 && h[1] === 0x50 && h[2] === 0x4e && h[3] === 0x47;
    case '.jpg':
    case '.jpeg':
      return h[0] === 0xff && h[1] === 0xd8 && h[2] === 0xff;
    case '.gif':
      return h.subarray(0, 3).toString('ascii') === 'GIF';
    case '.webp':
      return h.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
    case '.pdf':
      return h.subarray(0, 4).toString('ascii') === '%PDF';
    case '.svg':
      return isSafeSvgContent(buf);
    case '.zip':
    case '.docx':
    case '.xlsx':
    case '.pptx':
      return h[0] === 0x50 && h[1] === 0x4b; // PK archive magic
    case '.doc':
    case '.xls':
    case '.ppt':
      return h[0] === 0xd0 && h[1] === 0xcf && h[2] === 0x11 && h[3] === 0xe0;
    case '.flac':
      return h.subarray(0, 4).toString('ascii') === 'fLaC';
    case '.wav':
      return h.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WAVE';
    case '.ogg':
    case '.ogv':
      return h.subarray(0, 4).toString('ascii') === 'OggS';
    case '.mp3':
      return h.subarray(0, 3).toString('ascii') === 'ID3' || (h[0] === 0xff && (h[1] & 0xe0) === 0xe0);
    case '.aac':
      return h[0] === 0xff && (h[1] & 0xf0) === 0xf0;
    case '.mp4':
    case '.mov':
    case '.m4v':
    case '.m4a':
    case '.3gp':
      return buf.length >= 8 && (buf.subarray(4, 8).toString('ascii') === 'ftyp' || buf.subarray(4, 8).toString('ascii') === 'moov' || buf.subarray(4, 8).toString('ascii') === 'wide');
    case '.webm':
    case '.mkv':
      return h[0] === 0x1a && h[1] === 0x45 && h[2] === 0xdf && h[3] === 0xa3;
    case '.avi':
      return h.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'AVI ';
    case '.txt':
    case '.csv':
    case '.mpeg':
      return true;
    default:
      return false;
  }
}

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
  if (!hasValidFileSignature(buffer, ext)) {
    return res.status(400).json({ error: 'File content does not match the declared format or failed safety verification.' });
  }

  const originalName = sanitizeDisplayFileName(String(req.body?.fileName || ''), ext);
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
  const assetRecord = {
    ...mirrorUploadedFile(STORAGE_PATHS, `${targetFolder}/${safeName}`, buffer),
    originalName,
    mimeType: mime,
  };
  if (!Array.isArray(db.mediaAssets)) db.mediaAssets = [];
  db.mediaAssets.unshift(assetRecord);

  saveDatabaseSync(false);

  res.setHeader('X-Content-SHA256', assetRecord.sha256);
  res.status(201).json({
    url: `/uploads/${targetFolder}/${safeName}`,
    mimeType: mime,
    size: buffer.length,
    sha256: assetRecord.sha256,
    originalName,
  });
});

const MAX_BINARY_UPLOAD_BYTES = 500 * 1024 * 1024; // 500 MB streaming video/media uploads

app.post('/api/uploads/binary', requireAuth, (req, res) => {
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

  const contentLengthHeader = Number(req.headers['content-length'] || 0);
  if (contentLengthHeader > MAX_BINARY_UPLOAD_BYTES) {
    return res.status(413).json({ error: 'File exceeds the 500MB upload limit.' });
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

  const writeStream = fs.createWriteStream(destination);
  const hash = crypto.createHash('sha256');
  let totalBytes = 0;
  let aborted = false;

  const cleanupTempFile = () => {
    try {
      if (fs.existsSync(destination)) fs.unlinkSync(destination);
    } catch {
      // ignore cleanup failure
    }
  };

  req.on('data', (chunk: Buffer) => {
    if (aborted) return;
    totalBytes += chunk.length;
    if (totalBytes > MAX_BINARY_UPLOAD_BYTES) {
      aborted = true;
      req.pause();
      writeStream.destroy();
      cleanupTempFile();
      if (!res.headersSent) {
        res.status(413).json({ error: 'File exceeds the 500MB upload limit.' });
      }
      return;
    }
    hash.update(chunk);
    if (!writeStream.write(chunk)) {
      req.pause();
      writeStream.once('drain', () => {
        if (!aborted) req.resume();
      });
    }
  });

  req.on('aborted', () => {
    aborted = true;
    writeStream.destroy();
    cleanupTempFile();
  });

  req.on('error', () => {
    if (aborted) return;
    aborted = true;
    writeStream.destroy();
    cleanupTempFile();
    if (!res.headersSent) {
      res.status(500).json({ error: 'Upload stream interrupted.' });
    }
  });

  writeStream.on('error', () => {
    if (aborted) return;
    aborted = true;
    cleanupTempFile();
    if (!res.headersSent) {
      res.status(500).json({ error: 'Could not save uploaded file to disk.' });
    }
  });

  req.on('end', () => {
    if (aborted) return;
    writeStream.end(() => {
      if (aborted) return;
      if (totalBytes === 0) {
        cleanupTempFile();
        if (!res.headersSent) {
          res.status(400).json({ error: 'Uploaded file is empty.' });
        }
        return;
      }

      const headerSampleLen = Math.min(totalBytes, 8192);
      const fd = fs.openSync(destination, 'r');
      const headerBuf = Buffer.alloc(headerSampleLen);
      try {
        fs.readSync(fd, headerBuf, 0, headerSampleLen, 0);
      } finally {
        fs.closeSync(fd);
      }
      if (!hasValidFileSignature(headerBuf, ext)) {
        cleanupTempFile();
        if (!res.headersSent) {
          res.status(400).json({ error: 'Uploaded file signature failed verification for the declared format.' });
        }
        return;
      }

      const originalName = sanitizeDisplayFileName(decodedName, ext);
      const sha256Hex = hash.digest('hex');
      const assetRecord = {
        ...mirrorUploadedFileFromDisk(
          STORAGE_PATHS,
          `${targetFolder}/${safeName}`,
          destination,
          totalBytes,
          sha256Hex
        ),
        originalName,
        mimeType: rawMime || inferMimeFromUrl(`/uploads/${targetFolder}/${safeName}`),
      };
      if (!Array.isArray(db.mediaAssets)) db.mediaAssets = [];
      db.mediaAssets.unshift(assetRecord);
      if (db.mediaAssets.length > 5000) {
        db.mediaAssets = db.mediaAssets.slice(0, 5000);
      }
      saveDatabaseSync(false);

      if (!res.headersSent) {
        res.setHeader('X-Content-SHA256', assetRecord.sha256);
        res.status(201).json({
          url: `/uploads/${targetFolder}/${safeName}`,
          mimeType: assetRecord.mimeType,
          size: totalBytes,
          sha256: assetRecord.sha256,
          originalName,
        });
      }
    });
  });
});

// Original-Quality Authenticated Download Route (Range-aware, SHA-256 verified, safe confinement)
app.get('/api/media/download', (req, res) => {
  const rawUrl = String(req.query.url || '').trim();
  if (!rawUrl.startsWith('/uploads/')) {
    return res.status(400).json({ error: 'Invalid media path.' });
  }
  const rel = rawUrl.slice('/uploads/'.length);
  const segments = rel.split('/').filter(Boolean);
  if (segments.length !== 2 || segments.some((s) => s.includes('..') || s.includes('\\'))) {
    return res.status(400).json({ error: 'Invalid file reference.' });
  }
  const [folder, filename] = segments;
  if (!ALLOWED_FOLDERS.has(folder)) {
    return res.status(403).json({ error: 'Access to requested folder is not permitted.' });
  }

  // Enforce authentication & ownership checks on private payment proof downloads
  if (folder === 'proofs') {
    const authResult = getAuthenticatedUser(req);
    if (!authResult || authResult.user.status === 'suspended' || authResult.user.status === 'deactivated') {
      return res.status(401).json({ error: 'Authentication required to download payment proofs.' });
    }
    if (!userHasPermission(authResult.user, ['payments.view', 'payments.manage'])) {
      const isOwner = db.orders.some(
        (o) => o.userId === authResult.user.id && String(o.proofUrl || '').trim() === rawUrl
      );
      if (!isOwner) {
        return res.status(403).json({ error: 'Access denied to another member payment proof.' });
      }
    }
    res.setHeader('Cache-Control', 'private, no-store');
  } else {
    res.setHeader('Cache-Control', 'public, max-age=86400');
  }

  const filePath = path.resolve(UPLOADS_ROOT, folder, filename);
  if (!filePath.startsWith(UPLOADS_ROOT + path.sep) || !fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Original file not found in persistent storage.' });
  }

  const stat = fs.statSync(filePath);
  const ext = path.extname(filename).toLowerCase();
  const assetMeta = (db.mediaAssets || []).find((a: any) => a.url === rawUrl) as any;
  const downloadName = sanitizeDisplayFileName(
    String(req.query.filename || assetMeta?.originalName || filename),
    ext
  );
  const contentType = assetMeta?.mimeType || inferMimeFromUrl(rawUrl) || 'application/octet-stream';

  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${downloadName.replace(/"/g, '')}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Accept-Ranges', 'bytes');
  if (assetMeta?.sha256) {
    res.setHeader('X-Content-SHA256', assetMeta.sha256);
    res.setHeader('Access-Control-Expose-Headers', 'X-Content-SHA256, Content-Length, Content-Disposition');
  }

  const range = req.headers.range;
  if (range) {
    const match = String(range).match(/^bytes=(\d*)-(\d*)$/);
    if (match) {
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(stat.size - 1, Number(match[2])) : stat.size - 1;
      if (start <= end && start < stat.size) {
        res.status(206);
        res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
        res.setHeader('Content-Length', String(end - start + 1));
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }
  }

  res.setHeader('Content-Length', String(stat.size));
  fs.createReadStream(filePath).pipe(res);
});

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

  if (user.status === 'restricted') {
    return res.status(403).json({ error: 'Your account is currently restricted from placing new orders.' });
  }
  if (db.platformSettings.maintenanceMode && !canAccessAdminPortal(user)) {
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
  const rawProofUrl = String(proofUrl || '').trim();
  if (!cleanRef || cleanRef.length < 3) {
    return res.status(400).json({ error: 'Payment transaction reference is required.' });
  }
  if (!rawProofUrl) {
    return res.status(400).json({ error: 'Please upload your payment proof screenshot or receipt.' });
  }
  const cleanProofUrl = sanitizeEventMediaUrl(rawProofUrl);
  if (!cleanProofUrl) {
    return res.status(400).json({ error: 'Invalid payment proof URL.' });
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

  if (user.status === 'restricted') {
    return res.status(403).json({ error: 'Your account is currently restricted from posting memories.' });
  }
  if (!db.platformSettings.allowMemoriesUploads && !canAccessAdminPortal(user)) {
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
  const cleanMediaUrl = sanitizeEventMediaUrl(mediaUrl);
  if (!cleanMediaUrl) {
    return res.status(400).json({ error: 'Invalid memory media URL.' });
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
    mediaUrl: cleanMediaUrl,
    mediaType: mediaType === 'video' ? 'video' : 'image',
    likes: [],
    commentsCount: 0,
    reports: [],
    isHidden: false,
    createdAt: nowIso,
  };

  db.memories.unshift(memory);
  awardLoyaltyPoints(user.id, 40, 'storyteller');
  const fullMemory = { ...memory, comments: [] };
  logActivity(user.id, user.fullName, 'MEMORY_POSTED', 'memory', memory.id, `Shared memory for ${event.title}`);
  saveDatabaseSync();

  broadcastToUser(user.id, { type: 'user:updated', user: cleanUser(user) });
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
    for (const admin of db.users.filter((u) => canAccessAdminPortal(u) && u.status === 'active')) {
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
  if (memory.userId !== user.id && !userHasPermission(user, 'memories.manage')) {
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
function buildAdminOverviewData(daysWindow = 10) {
  const safeDays = daysWindow === 0 ? 0 : Math.min(365, Math.max(7, Math.floor(Number(daysWindow) || 10)));
  const bucketCount = safeDays === 0 ? 30 : Math.min(90, safeDays);
  const windowCutoffMs = safeDays === 0 ? 0 : Date.now() - safeDays * 86400000;

  const approvedOrders: any[] = [];
  let pendingPayments = 0;
  let approvedPayments = 0;
  let rejectedPayments = 0;
  let totalRevenue = 0;

  const daysMap = new Map<string, { date: string; revenue: number; tickets: number }>();
  for (let i = bucketCount - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000).toISOString().split('T')[0];
    daysMap.set(d, { date: d.slice(5), revenue: 0, tickets: 0 });
  }
  const revenueByEventMap = new Map<string, number>();
  const pmMap = new Map<string, { name: string; count: number; amount: number }>();

  for (const o of db.orders) {
    const createdMs = Date.parse(o.reviewedAt || o.createdAt || '');
    const inWindow = windowCutoffMs === 0 || (!isNaN(createdMs) && createdMs >= windowCutoffMs);
    if (!inWindow) continue;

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
  const totalCheckedInTickets = db.tickets
    .filter((t) => t.status !== 'cancelled')
    .reduce((sum, t) => sum + Math.max(0, Number(t.checkedInCount ?? (t.status === 'used' ? (t.quantity || 1) : 0))), 0);
  const totalRefundedAmount = (db.refunds || [])
    .filter((r: any) => windowCutoffMs === 0 || Date.parse(r.createdAt || '') >= windowCutoffMs)
    .reduce((sum: number, r: any) => sum + Number(r.amount || 0), 0);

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

  const activeAdsCount = (db.ads || []).filter((a) => computeEffectiveAdStatus(a) === 'active').length;
  const activeSponsorsCount = (db.sponsors || []).filter((s) => s.isActive).length;
  const pendingRecoveriesCount = (db.passwordRecoveryRequests || []).filter((r) => r.status === 'pending').length;
  const pendingAdReportsCount = (db.adReports || []).filter((r) => r.status === 'pending').length;

  return {
    metrics: {
      totalUsers: db.users.length,
      activeUsers: db.users.filter((u) => u.status === 'active').length,
      totalEvents: db.events.length,
      publishedEvents,
      upcomingEvents,
      totalTicketsSold,
      totalCheckedInTickets,
      totalRevenue,
      pendingPayments,
      approvedPayments,
      rejectedPayments,
      totalRefundedAmount,
      totalMemories: db.memories.length,
      reportedMemories: db.memories.filter((m) => Array.isArray(m.reports) && m.reports.length > 0).length,
      activeAdsCount,
      activeSponsorsCount,
      pendingRecoveriesCount,
      pendingAdReportsCount,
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

app.get('/api/admin/bootstrap', requireAuth, requireAdmin, (req, res) => {
  syncScheduledEvents();
  const actor = (req as any).user as StoredUser;
  const canOverview = userHasPermission(actor, ['overview.view', 'analytics.view']);
  const canEvents = userHasPermission(actor, ['events.view', 'events.manage', 'tickets.view', 'tickets.checkin']);
  const canOrders = userHasPermission(actor, ['payments.view', 'payments.manage', 'payments.refund']);
  const canTickets = userHasPermission(actor, ['tickets.view', 'tickets.manage', 'tickets.checkin']);
  const canPaymentSettings = userHasPermission(actor, ['payment_settings.manage', 'payments.view']);
  const canUsers = userHasPermission(actor, ['users.view', 'users.manage', 'security.view', 'security.manage']);
  const canMemories = userHasPermission(actor, ['memories.view', 'memories.manage']);
  const canComms = userHasPermission(actor, ['notifications.view', 'notifications.manage']);
  const canSponsors = userHasPermission(actor, ['sponsors.view', 'sponsors.manage']);
  const canAds = userHasPermission(actor, ['ads.view', 'ads.manage', 'ads.moderate']);

  res.setHeader('Cache-Control', 'private, no-cache');
  res.json({
    stateVersion: dbStateVersion,
    overview: canOverview ? buildAdminOverviewData() : {
      metrics: {
        totalUsers: 0, activeUsers: 0, totalEvents: 0, publishedEvents: 0, upcomingEvents: 0,
        totalTicketsSold: 0, totalCheckedInTickets: 0, totalRevenue: 0, pendingPayments: 0,
        approvedPayments: 0, rejectedPayments: 0, totalRefundedAmount: 0, totalMemories: 0,
        reportedMemories: 0, activeAdsCount: 0, activeSponsorsCount: 0, pendingRecoveriesCount: 0, pendingAdReportsCount: 0,
      },
      revenueByDay: [], revenueByEvent: [], paymentMethodBreakdown: [],
      recentRegistrations: [], recentTransactions: [], activityFeed: [],
    },
    events: canEvents ? [...db.events].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : [],
    categories: [...(db.categories || [])].sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0)),
    audiences: [...(db.audiences || [])],
    orders: canOrders ? [...db.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : [],
    tickets: canTickets
      ? [...db.tickets].sort((a, b) => b.issuedAt.localeCompare(a.issuedAt)).map(sanitizeTicketForGate)
      : [],
    refunds: canOrders ? [...(db.refunds || [])].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))) : [],
    paymentMethods: canPaymentSettings ? [...db.paymentMethods].sort((a, b) => a.sortOrder - b.sortOrder) : [],
    users: canUsers ? buildAdminUsersList() : [],
    passwordRecoveryRequests: userHasPermission(actor, ['users.view', 'users.manage'])
      ? [...(db.passwordRecoveryRequests || [])]
          .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt))
          .map(cleanRecoveryRequest)
      : [],
    memories: canMemories ? [...db.memories].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : [],
    announcements: canComms ? [...db.announcements].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : [],
    sponsors: canSponsors ? [...(db.sponsors || [])].sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0)) : [],
    ads: canAds ? [...(db.ads || [])].map(withEffectiveAdStatus).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))) : [],
    adReports: canAds ? [...(db.adReports || [])].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))) : [],
  });
});

app.get('/api/admin/overview', requireAuth, requirePermission(['overview.view', 'analytics.view']), (req, res) => {
  syncScheduledEvents();
  const rawDays = req.query.days;
  const days = rawDays === 'all' ? 0 : rawDays ? Number(rawDays) : 10;
  res.json(buildAdminOverviewData(isNaN(days) ? 10 : days));
});

// Admin Events CRUD + Enterprise Duplicate & Bulk Operations
app.get('/api/admin/events', requireAuth, requirePermission(['events.view', 'events.manage', 'tickets.view']), (_req, res) => {
  syncScheduledEvents();
  res.json({ events: [...db.events].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
});

app.post('/api/admin/events', requireAuth, requirePermission('events.manage'), (req, res) => {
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

  let cleanPosterUrl = '/media/hero.jpg';
  if (body.posterUrl !== undefined && String(body.posterUrl || '').trim() !== '') {
    const safePoster = sanitizeEventMediaUrl(body.posterUrl);
    if (!safePoster) {
      return res.status(400).json({ error: 'Invalid event poster image URL.' });
    }
    cleanPosterUrl = safePoster;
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
    posterUrl: cleanPosterUrl,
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
    isSponsored: Boolean(body.isSponsored),
    sponsorLabel: body.sponsorLabel ? String(body.sponsorLabel).trim().slice(0, 60) : '',
    sponsors: resolveSponsorsForTicket('__new__', String(body.category || (db.categories?.[0]?.name || 'Music & Concerts')).trim()),
    serviceFeePercent: body.serviceFeePercent !== undefined ? Math.max(0, Math.min(25, Number(body.serviceFeePercent) || 0)) : 0,
    viewsCount: 0,
    sharesCount: 0,
    savesCount: 0,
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

app.put('/api/admin/events/:id', requireAuth, requirePermission('events.manage'), async (req, res) => {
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
    if (body.posterUrl !== undefined) {
      const rawPoster = String(body.posterUrl || '').trim();
      if (rawPoster === '') {
        event.posterUrl = '/media/hero.jpg';
      } else {
        const safePoster = sanitizeEventMediaUrl(rawPoster);
        if (!safePoster) {
          return { status: 400, body: { error: 'Invalid event poster image URL.' } };
        }
        event.posterUrl = safePoster;
      }
    }
    if (body.price !== undefined && Number(body.price) >= 0) event.price = Number(body.price);
    if (body.totalTickets !== undefined) {
      const nextTotal = Number(body.totalTickets);
      if (nextTotal < Number(event.soldTickets || 0)) {
        return { status: 400, body: { error: `Total tickets cannot be less than already sold tickets (${event.soldTickets}).` } };
      }
      event.totalTickets = nextTotal;
    }
    if (body.status !== undefined && ['draft', 'scheduled', 'published', 'cancelled', 'completed', 'archived'].includes(body.status)) {
      event.status = body.status;
    }
    if (body.scheduledPublishAt !== undefined) event.scheduledPublishAt = body.scheduledPublishAt;
    if (body.isFeatured !== undefined) event.isFeatured = Boolean(body.isFeatured);
    if (body.isSponsored !== undefined) event.isSponsored = Boolean(body.isSponsored);
    if (body.sponsorLabel !== undefined) event.sponsorLabel = String(body.sponsorLabel || '').trim().slice(0, 60);
    if (body.serviceFeePercent !== undefined) {
      event.serviceFeePercent = Math.max(0, Math.min(25, Number(body.serviceFeePercent) || 0));
    }
    event.sponsors = resolveSponsorsForTicket(event.id, event.category);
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

app.delete('/api/admin/events/:id', requireAuth, requirePermission('events.delete'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const i = db.events.findIndex((e) => e.id === req.params.id);
  if (i === -1) return res.status(404).json({ error: 'Event not found.' });

  const hasActiveOrders = db.orders.some(
    (o) => o.eventId === req.params.id && (o.status === 'pending' || o.status === 'approved')
  );
  const hasIssuedTickets = db.tickets.some(
    (t) => t.eventId === req.params.id && t.status !== 'cancelled'
  );
  if (hasActiveOrders || hasIssuedTickets) {
    return res.status(409).json({
      error:
        'Cannot delete an event with pending/approved orders or issued passes. Set status to Cancelled or Archived instead.',
    });
  }

  const [removed] = db.events.splice(i, 1);
  idx.eventsById.delete(removed.id);
  logActivity(admin.id, admin.fullName, 'EVENT_DELETED', 'event', removed.id, `Deleted event "${removed.title}".`);
  saveDatabaseSync();
  broadcastEventChange('deleted', removed);
  scheduleAdminOverviewBroadcast();
  res.json({ success: true });
});

app.post('/api/admin/events/:id/duplicate', requireAuth, requirePermission('events.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const src = idx.eventsById.get(req.params.id);
  if (!src) return res.status(404).json({ error: 'Event not found.' });

  const nowIso = new Date().toISOString();
  const duplicate = {
    ...JSON.parse(JSON.stringify(src)),
    id: 'evt-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
    title: `${src.title} (Copy)`.slice(0, 120),
    soldTickets: 0,
    pendingTickets: 0,
    viewsCount: 0,
    sharesCount: 0,
    savesCount: 0,
    status: 'draft',
    scheduledPublishAt: null,
    createdBy: admin.id,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  db.events.unshift(duplicate);
  idx.eventsById.set(duplicate.id, duplicate);
  logActivity(admin.id, admin.fullName, 'EVENT_DUPLICATED', 'event', duplicate.id, `Duplicated "${src.title}" as draft "${duplicate.title}".`);
  saveDatabaseSync();
  broadcastEventChange('created', duplicate);
  scheduleAdminOverviewBroadcast();
  res.status(201).json({ event: duplicate });
});

app.post('/api/admin/events/bulk', requireAuth, requirePermission('events.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const ids: string[] = Array.isArray(req.body?.eventIds) ? req.body.eventIds.map((x: unknown) => String(x)) : [];
  const actionMap: Record<string, string> = {
    publish: 'published',
    draft: 'draft',
    archive: 'archived',
    cancel: 'cancelled',
    complete: 'completed',
  };
  const rawActionOrStatus = String(req.body?.status || req.body?.action || '').trim().toLowerCase();
  const nextStatus = actionMap[rawActionOrStatus] || rawActionOrStatus;
  if (ids.length === 0) return res.status(400).json({ error: 'Select at least one event.' });
  if (!['draft', 'published', 'cancelled', 'completed', 'archived'].includes(nextStatus)) {
    return res.status(400).json({ error: 'Invalid bulk event status.' });
  }
  const nowIso = new Date().toISOString();
  const updatedEvents: any[] = [];
  for (const id of ids) {
    const evt = idx.eventsById.get(id);
    if (evt && evt.status !== nextStatus) {
      evt.status = nextStatus;
      evt.updatedAt = nowIso;
      updatedEvents.push(evt);
      broadcastEventChange('updated', evt);
    }
  }
  logActivity(admin.id, admin.fullName, 'EVENTS_BULK_UPDATED', 'event', ids.join(','), `Set status of ${updatedEvents.length} event(s) to ${nextStatus}.`);
  saveDatabaseSync();
  scheduleAdminOverviewBroadcast();
  res.json({ updatedCount: updatedEvents.length, events: updatedEvents });
});

// Admin Payment Verification & Atomic Ticket Issuance
app.get('/api/admin/orders', requireAuth, requirePermission(['payments.view', 'payments.manage', 'payments.refund']), (req, res) => {
  const status = String(req.query.status || '');
  const eventId = String(req.query.eventId || '');
  let orders = [...db.orders];
  if (status) orders = orders.filter((o) => o.status === status);
  if (eventId) orders = orders.filter((o) => o.eventId === eventId);
  orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  res.json({ orders });
});

app.post('/api/admin/orders/:id/approve', requireAuth, requirePermission('payments.manage'), async (req, res) => {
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
        sponsors: resolveSponsorsForTicket(event.id, event.category || order.eventCategory),
        issuedAt: nowIso,
      };
      ticket.qrPayload = buildTicketQrPayload(ticket);

      db.tickets.unshift(ticket);
      idx.ticketsById.set(ticket.id, ticket);
      idx.ticketsByCode.set(ticket.ticketCode.toLowerCase(), ticket);

      const issuedTickets = [ticket];

      awardLoyaltyPoints(order.userId, 100 * qty, 'verified-attendee');
      if (holderUser) {
        broadcastToUser(order.userId, { type: 'user:updated', user: cleanUser(holderUser) });
      }

      createUserNotification(
        order.userId,
        `Ticket Pass Issued: ${event.title}`,
        `Your payment (${order.orderNumber}) was approved! Your ${qty > 1 ? `consolidated ${qty}-guest group` : ''} digital QR pass (${ticket.ticketCode}) is now available in My Tickets (+${100 * qty} loyalty pts).`,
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

app.post('/api/admin/orders/:id/reject', requireAuth, requirePermission('payments.manage'), async (req, res) => {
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

app.post('/api/admin/orders/:id/refund', requireAuth, requirePermission('payments.refund'), async (req, res) => {
  const admin = (req as any).user as StoredUser;
  const reason = String(req.body?.reason || '').trim().slice(0, 300);
  const method = String(req.body?.method || 'Manual Bank / Wallet Refund').trim().slice(0, 100);
  if (!reason) {
    return res.status(400).json({ error: 'Please provide a refund reason.' });
  }

  const result = await withEntityLock(`order:${req.params.id}`, async () => {
    const order = idx.ordersById.get(req.params.id);
    if (!order) return { status: 404, body: { error: 'Order not found.' } };
    if (order.status !== 'approved') {
      return { status: 409, body: { error: 'Only approved paid orders can be refunded.' } };
    }
    if (!Array.isArray(db.refunds)) db.refunds = [];
    if (db.refunds.some((r: any) => r.orderId === order.id)) {
      return { status: 409, body: { error: 'A refund has already been recorded for this order.' } };
    }

    const amount = req.body?.amount !== undefined
      ? Math.min(Number(order.totalAmount || 0), Math.max(1, Number(req.body.amount)))
      : Number(order.totalAmount || 0);
    const nowIso = new Date().toISOString();

    const refund = {
      id: 'ref-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
      orderId: order.id,
      orderNumber: order.orderNumber,
      eventId: order.eventId,
      eventTitle: order.eventTitle,
      userId: order.userId,
      userName: order.userName,
      amount,
      currency: order.currency || db.platformSettings.currency || 'ETB',
      reason,
      method,
      status: 'completed' as const,
      processedBy: admin.id,
      processedByName: admin.fullName,
      createdAt: nowIso,
    };
    db.refunds.unshift(refund);

    const cancelTickets = req.body?.cancelTickets !== false;
    const evt = idx.eventsById.get(order.eventId);
    if (cancelTickets) {
      for (const tkt of db.tickets) {
        if (tkt.orderId === order.id && tkt.status !== 'cancelled') {
          tkt.status = 'cancelled';
          tkt.cancelledAt = nowIso;
          tkt.cancelledBy = admin.fullName;
          tkt.cancelReason = `Refunded: ${reason}`;
          tkt.qrPayload = buildTicketQrPayload(tkt);
          if (evt && Number(evt.soldTickets) > 0) {
            evt.soldTickets = Math.max(0, Number(evt.soldTickets) - Math.max(1, Number(tkt.quantity || 1)));
            evt.updatedAt = nowIso;
          }
          broadcastToUser(tkt.userId, { type: 'ticket:updated', ticket: tkt });
          broadcastToAdmins({ type: 'ticket:updated', ticket: sanitizeTicketForGate(tkt) });
        }
      }
    }

    order.adminNotes = `${order.adminNotes ? `${order.adminNotes} · ` : ''}Refunded ${amount} ${refund.currency} (${reason})`;
    order.updatedAt = nowIso;

    createUserNotification(
      order.userId,
      `Refund Recorded: ${order.orderNumber}`,
      `A refund of ${amount} ${refund.currency} for ${order.eventTitle} was processed (${method}). Reason: ${reason}`,
      'payment',
      order.id
    );
    logActivity(
      admin.id,
      admin.fullName,
      'PAYMENT_REFUNDED',
      'order',
      order.id,
      `Processed ${amount} ${refund.currency} refund for ${order.orderNumber}: ${reason}`,
      { previousValues: { status: 'approved', totalAmount: order.totalAmount }, updatedValues: { refundId: refund.id, refundAmount: amount, cancelTickets } }
    );
    saveDatabaseSync();
    broadcastToUser(order.userId, { type: 'order:updated', order });
    broadcastToAdmins({ type: 'order:updated', order });
    if (evt) broadcastEventChange('updated', evt);
    scheduleAdminOverviewBroadcast();
    return { status: 201, body: { refund, order } };
  });

  res.status(result.status).json(result.body);
});

app.get('/api/admin/finance/summary', requireAuth, requirePermission(['payments.view', 'analytics.view']), (_req, res) => {
  const approvedOrders = db.orders.filter((o) => o.status === 'approved');
  const pendingOrders = db.orders.filter((o) => o.status === 'pending');
  const rejectedOrders = db.orders.filter((o) => o.status === 'rejected');
  const refunds = [...(db.refunds || [])].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

  const grossRevenue = approvedOrders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
  const refundedTotal = refunds.reduce((s, r) => s + Number(r.amount || 0), 0);
  const pendingValue = pendingOrders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);

  let estimatedFees = 0;
  for (const o of approvedOrders) {
    const evt = idx.eventsById.get(o.eventId);
    const feePct = Number(evt?.serviceFeePercent ?? db.platformSettings.defaultServiceFeePercent ?? 0);
    estimatedFees += Math.round((Number(o.totalAmount || 0) * feePct) / 100);
  }

  const byMethod = new Map<string, { method: string; count: number; volume: number }>();
  for (const o of approvedOrders) {
    const k = o.paymentMethodName || 'Manual Payment';
    const cur = byMethod.get(k) || { method: k, count: 0, volume: 0 };
    cur.count += 1;
    cur.volume += Number(o.totalAmount || 0);
    byMethod.set(k, cur);
  }

  res.json({
    currency: db.platformSettings.currency || 'ETB',
    grossRevenue,
    refundedTotal,
    netRevenue: Math.max(0, grossRevenue - refundedTotal),
    estimatedFees,
    pendingValue,
    counts: {
      approved: approvedOrders.length,
      pending: pendingOrders.length,
      rejected: rejectedOrders.length,
      refunds: refunds.length,
    },
    byMethod: Array.from(byMethod.values()),
    refunds,
  });
});

// Admin Ticket Management & Verification (O(1) Indexed Lookup & Atomic Check-In)
function sanitizeTicketForGate(ticket: any) {
  if (!ticket) return ticket;
  const copy = { ...ticket };
  delete copy.holderEmail;
  return copy;
}

function sanitizeOrderForGate(order: any) {
  if (!order) return null;
  const copy = { ...order };
  delete copy.userEmail;
  return copy;
}

function buildAdmissionSummary(ticket: any) {
  const total = Math.max(1, Number(ticket?.quantity || 1));
  const checkedIn = Math.max(
    0,
    Math.min(total, Number(ticket?.checkedInCount ?? (ticket?.status === 'used' ? total : 0)))
  );
  const remaining = Math.max(0, total - checkedIn);
  return { total, checkedIn, remaining };
}

app.get('/api/admin/tickets', requireAuth, requirePermission(['tickets.view', 'tickets.manage', 'tickets.checkin']), (_req, res) => {
  res.json({
    tickets: [...db.tickets]
      .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt))
      .map(sanitizeTicketForGate),
  });
});

app.post('/api/admin/tickets/verify', requireAuth, requirePermission(['tickets.checkin', 'tickets.manage', 'tickets.view']), async (req, res) => {
  const admin = (req as any).user as StoredUser;
  const rawInput = String(req.body?.code || '').trim();
  if (!rawInput) {
    return res.status(400).json({ error: 'Ticket code or QR payload is required.', validityStatus: 'INVALID' });
  }

  let lookupCode = rawInput;
  let scannedSig: string | null = null;
  if (rawInput.startsWith('{')) {
    try {
      const parsed = JSON.parse(rawInput);
      if (parsed.ticketCode || parsed.code || parsed.orderNumber) {
        lookupCode = String(parsed.ticketCode || parsed.code || parsed.orderNumber);
      }
      if (parsed.sig) {
        scannedSig = String(parsed.sig);
      }
    } catch {
      return res.status(400).json({ error: 'Malformed QR payload. Could not parse pass data.', validityStatus: 'INVALID' });
    }
  }

  let found = idx.ticketsByCode.get(lookupCode.toLowerCase()) || idx.ticketsById.get(lookupCode);

  if (!found && !scannedSig) {
    const normalizedLookup = lookupCode.toLowerCase();
    const matchedOrder = (db.orders || []).find(
      (o: any) =>
        String(o.orderNumber || '').toLowerCase() === normalizedLookup ||
        String(o.id || '') === lookupCode
    );
    if (matchedOrder) {
      const issuedForOrder = (db.tickets || []).find((t: any) => t.orderId === matchedOrder.id);
      if (issuedForOrder) {
        found = issuedForOrder;
      } else {
        const holderUser = idx.usersById.get(matchedOrder.userId);
        const evt = idx.eventsById.get(matchedOrder.eventId);
        const previewStatus = matchedOrder.status === 'pending' ? 'PENDING' : 'INVALID';
        const previewPass = {
          id: matchedOrder.id,
          ticketCode: matchedOrder.orderNumber || matchedOrder.id,
          qrPayload: '',
          orderId: matchedOrder.id,
          orderNumber: matchedOrder.orderNumber,
          eventId: matchedOrder.eventId,
          eventTitle: matchedOrder.eventTitle || evt?.title || 'Event Pass',
          eventCategory: matchedOrder.eventCategory || evt?.category || 'General Admission',
          eventDate: matchedOrder.eventDate || evt?.date || '',
          eventEndDate: matchedOrder.eventEndDate || evt?.endDate || '',
          eventTime: matchedOrder.eventTime || evt?.time || '',
          eventEndTime: matchedOrder.eventEndTime || evt?.endTime || '',
          eventVenue: matchedOrder.eventVenue || evt?.venue || '',
          eventCity: matchedOrder.eventCity || evt?.city || '',
          organizerName: evt?.organizerName || 'TEAM DYNAMIC',
          eventPosterUrl: matchedOrder.eventPosterUrl || evt?.posterUrl || '',
          userId: matchedOrder.userId,
          holderName: holderUser?.fullName || matchedOrder.userName || 'Guest',
          holderAvatar: holderUser?.avatar || '',
          holderPhone: matchedOrder.userPhone || matchedOrder.payerPhone || '',
          quantity: Math.max(1, Number(matchedOrder.quantity || 1)),
          checkedInCount: 0,
          checkInHistory: [],
          unitPrice: matchedOrder.unitPrice || 0,
          totalPrice: matchedOrder.totalAmount || 0,
          currency: matchedOrder.currency || 'ETB',
          paymentStatus: matchedOrder.status,
          status: 'valid',
          issuedAt: matchedOrder.createdAt,
        };
        const admissionSummary = buildAdmissionSummary(previewPass);
        const reason =
          previewStatus === 'PENDING'
            ? 'Payment verification is pending admin approval. Admission cannot be granted yet.'
            : 'Payment submission was rejected. This booking reference is invalid for entry.';
        if (req.body?.markUsed) {
          return res.status(409).json({
            error: reason,
            ticket: sanitizeTicketForGate(previewPass),
            validityStatus: previewStatus,
            order: sanitizeOrderForGate(matchedOrder),
            admissionSummary,
            isOrderPreview: true,
            reason,
          });
        }
        return res.json({
          ticket: sanitizeTicketForGate(previewPass),
          validityStatus: previewStatus,
          order: sanitizeOrderForGate(matchedOrder),
          admissionSummary,
          isOrderPreview: true,
          reason,
        });
      }
    }
  }

  if (!found) {
    return res.status(404).json({
      error: 'No ticket or booking reference found matching that QR code or ID.',
      validityStatus: 'INVALID',
    });
  }

  if (scannedSig) {
    const expectedSig = computeTicketSig(found.id, found.ticketCode, found.eventId, found.userId);
    const a = Buffer.from(scannedSig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return res.status(403).json({
        error: 'QR cryptographic signature mismatch. Pass may be tampered or forged.',
        validityStatus: 'INVALID',
      });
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

  const currentValidity = computeTicketValidityStatus(found, associatedOrder);

  if (req.body?.markUsed) {
    const result = await withEntityLock(`ticket:${found.id}`, () => {
      const latestValidity = computeTicketValidityStatus(found, associatedOrder);
      const summary = buildAdmissionSummary(found);
      if (found.status === 'cancelled' || latestValidity === 'CANCELLED') {
        return {
          status: 409,
          body: {
            error: `Ticket ${found.ticketCode} is CANCELLED and cannot be checked in.`,
            ticket: sanitizeTicketForGate(found),
            validityStatus: 'CANCELLED',
            order: sanitizeOrderForGate(associatedOrder),
            admissionSummary: summary,
          },
        };
      }
      if (latestValidity === 'PENDING') {
        return {
          status: 409,
          body: {
            error: `Ticket ${found.ticketCode} payment is PENDING approval and cannot be admitted yet.`,
            ticket: sanitizeTicketForGate(found),
            validityStatus: 'PENDING',
            order: sanitizeOrderForGate(associatedOrder),
            admissionSummary: summary,
          },
        };
      }
      if (latestValidity === 'INVALID') {
        return {
          status: 409,
          body: {
            error: `Ticket ${found.ticketCode} is INVALID and cannot be admitted.`,
            ticket: sanitizeTicketForGate(found),
            validityStatus: 'INVALID',
            order: sanitizeOrderForGate(associatedOrder),
            admissionSummary: summary,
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
            ticket: sanitizeTicketForGate(found),
            validityStatus: computeTicketValidityStatus(found, associatedOrder),
            order: sanitizeOrderForGate(associatedOrder),
            admissionSummary: summary,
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

      const updatedValidity = computeTicketValidityStatus(found, associatedOrder);
      broadcastToUser(found.userId, { type: 'ticket:updated', ticket: found });
      broadcastToAdmins({ type: 'ticket:updated', ticket: sanitizeTicketForGate(found) });
      scheduleAdminOverviewBroadcast();
      return {
        status: 200,
        body: {
          ticket: sanitizeTicketForGate(found),
          validityStatus: updatedValidity,
          order: sanitizeOrderForGate(associatedOrder),
          admissionSummary: buildAdmissionSummary(found),
        },
      };
    });
    return res.status(result.status).json(result.body);
  }

  res.json({
    ticket: sanitizeTicketForGate(found),
    validityStatus: currentValidity,
    order: sanitizeOrderForGate(associatedOrder),
    admissionSummary: buildAdmissionSummary(found),
  });
});

app.post('/api/admin/tickets/:id/checkin', requireAuth, requirePermission(['tickets.checkin', 'tickets.manage']), async (req, res) => {
  const admin = (req as any).user as StoredUser;
  const result = await withEntityLock(`ticket:${req.params.id}`, () => {
    const ticket = idx.ticketsById.get(req.params.id);
    if (!ticket) return { status: 404, body: { error: 'Ticket not found.' } };
    const associatedOrder = idx.ordersById.get(ticket.orderId) || null;
    const latestValidity = computeTicketValidityStatus(ticket, associatedOrder);
    if (ticket.status === 'cancelled' || latestValidity === 'CANCELLED') {
      return { status: 409, body: { error: 'Ticket is CANCELLED and cannot be checked in.' } };
    }
    if (latestValidity === 'PENDING') {
      return { status: 409, body: { error: 'Payment for this ticket is still PENDING approval.' } };
    }
    if (latestValidity === 'INVALID') {
      return { status: 409, body: { error: 'Ticket is INVALID and cannot be checked in.' } };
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

    const updatedValidity = computeTicketValidityStatus(ticket, associatedOrder);
    broadcastToUser(ticket.userId, { type: 'ticket:updated', ticket });
    broadcastToAdmins({ type: 'ticket:updated', ticket: sanitizeTicketForGate(ticket) });
    scheduleAdminOverviewBroadcast();
    return {
      status: 200,
      body: {
        ticket: sanitizeTicketForGate(ticket),
        validityStatus: updatedValidity,
        order: sanitizeOrderForGate(associatedOrder),
        admissionSummary: buildAdmissionSummary(ticket),
      },
    };
  });
  res.status(result.status).json(result.body);
});

app.post('/api/admin/tickets/issue', requireAuth, requirePermission('tickets.manage'), async (req, res) => {
  const admin = (req as any).user as StoredUser;
  const { eventId, userId, holderName, holderEmail, holderPhone, quantity, note } = req.body || {};
  const evt = idx.eventsById.get(String(eventId || ''));
  if (!evt) return res.status(404).json({ error: 'Selected event not found.' });
  if (evt.status === 'cancelled') {
    return res.status(409).json({ error: 'Cannot issue tickets for a cancelled event.' });
  }
  const trimmedUserId = String(userId || '').trim();
  const holder = trimmedUserId ? idx.usersById.get(trimmedUserId) : undefined;
  if (trimmedUserId && !holder) {
    return res.status(404).json({ error: 'Recipient member account not found.' });
  }
  const resolvedHolderName = holder ? holder.fullName : String(holderName || '').trim().slice(0, 120);
  if (!resolvedHolderName) {
    return res.status(400).json({ error: 'Please select a member account or provide a guest full name.' });
  }
  const resolvedUserId = holder ? holder.id : `guest-${crypto.randomBytes(4).toString('hex')}`;
  const resolvedPhone = holder ? holder.phone : String(holderPhone || '').trim().slice(0, 40);
  const resolvedEmail = holder ? holder.email : String(holderEmail || '').trim().slice(0, 160);
  const qty = Math.max(1, Math.min(50, Math.floor(Number(quantity || 1))));

  const result = await withEntityLock(`event:${evt.id}`, () => {
    const remaining = Math.max(0, Number(evt.totalTickets || 0) - Number(evt.soldTickets || 0) - Number(evt.pendingTickets || 0));
    if (qty > remaining) {
      return { status: 409, body: { error: `Only ${remaining} pass(es) remain available on this event.` } };
    }
    const nowIso = new Date().toISOString();
    const orderId = 'ord-comp-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex');
    const orderNumber = `COMP-${new Date().getFullYear()}-${crypto.randomInt(10000, 99999)}`;
    const ticketId = 'tkt-' + Date.now() + '-' + crypto.randomBytes(4).toString('hex');
    const ticketCode = `DYN-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const ticket: any = {
      id: ticketId,
      ticketCode,
      qrPayload: '',
      orderId,
      orderNumber,
      eventId: evt.id,
      eventTitle: evt.title,
      eventCategory: evt.category || 'General',
      eventDate: evt.date,
      eventEndDate: evt.endDate || evt.date,
      eventTime: evt.time,
      eventEndTime: evt.endTime || '22:00',
      eventVenue: evt.venue,
      eventCity: evt.city || 'Addis Ababa',
      organizerName: evt.organizerName || 'TEAM DYNAMIC',
      eventPosterUrl: evt.posterUrl,
      userId: resolvedUserId,
      holderName: resolvedHolderName,
      holderAvatar: holder?.avatar || '',
      holderPhone: resolvedPhone,
      holderEmail: resolvedEmail || undefined,
      quantity: qty,
      checkedInCount: 0,
      checkInHistory: [],
      unitPrice: 0,
      totalPrice: 0,
      currency: evt.currency || db.platformSettings.currency || 'ETB',
      paymentStatus: 'approved',
      status: 'valid',
      sponsors: resolveSponsorsForTicket(evt.id, evt.category),
      issuedAt: nowIso,
    };
    ticket.qrPayload = buildTicketQrPayload(ticket);
    evt.soldTickets = Number(evt.soldTickets || 0) + qty;
    evt.updatedAt = nowIso;

    db.tickets.unshift(ticket);
    idx.ticketsById.set(ticket.id, ticket);
    idx.ticketsByCode.set(ticket.ticketCode.toLowerCase(), ticket);

    if (holder) {
      createUserNotification(
        holder.id,
        `Complimentary Pass Issued: ${evt.title}`,
        `${admin.fullName} issued you a complimentary ${qty}-guest pass (${ticket.ticketCode}) for ${evt.title}.${note ? ` Note: ${String(note).slice(0, 120)}` : ''}`,
        'ticket',
        ticket.id
      );
      broadcastToUser(holder.id, { type: 'tickets:issued', tickets: [ticket] });
    }
    const recipientLabel = holder ? `@${holder.username}` : `${resolvedHolderName} (Guest)`;
    logActivity(
      admin.id,
      admin.fullName,
      'TICKET_ISSUED_MANUAL',
      'ticket',
      ticket.id,
      `Issued complimentary ${qty}x pass ${ticket.ticketCode} for ${evt.title} to ${recipientLabel}.${note ? ` Note: ${String(note).slice(0, 120)}` : ''}`,
      { updatedValues: { ticketCode: ticket.ticketCode, eventId: evt.id, quantity: qty, recipient: recipientLabel } }
    );
    saveDatabaseSync();
    broadcastToAdmins({ type: 'tickets:issued', tickets: [sanitizeTicketForGate(ticket)] });
    broadcastEventChange('updated', evt);
    scheduleAdminOverviewBroadcast();
    return { status: 201, body: { ticket: sanitizeTicketForGate(ticket) } };
  });
  res.status(result.status).json(result.body);
});

app.post('/api/admin/tickets/:id/transfer', requireAuth, requirePermission('tickets.manage'), async (req, res) => {
  const admin = (req as any).user as StoredUser;
  const targetUserId = String(req.body?.targetUserId || '').trim();
  const recipient = idx.usersById.get(targetUserId);
  if (!recipient) return res.status(404).json({ error: 'Target recipient member not found.' });

  const result = await withEntityLock(`ticket:${req.params.id}`, () => {
    const ticket = idx.ticketsById.get(req.params.id);
    if (!ticket) return { status: 404, body: { error: 'Ticket not found.' } };
    if (ticket.status === 'cancelled') {
      return { status: 409, body: { error: 'Cancelled tickets cannot be transferred.' } };
    }
    const previousUserId = ticket.userId;
    const previousName = ticket.holderName;
    if (previousUserId === recipient.id) {
      return { status: 400, body: { error: 'Ticket already belongs to that member.' } };
    }

    ticket.userId = recipient.id;
    ticket.holderName = recipient.fullName;
    ticket.holderAvatar = recipient.avatar || '';
    ticket.holderPhone = recipient.phone;
    ticket.qrPayload = buildTicketQrPayload(ticket);

    createUserNotification(
      recipient.id,
      `Pass Transferred To You: ${ticket.ticketCode}`,
      `Ticket pass ${ticket.ticketCode} for ${ticket.eventTitle} was transferred to your account.`,
      'ticket',
      ticket.id
    );
    createUserNotification(
      previousUserId,
      `Pass Transferred: ${ticket.ticketCode}`,
      `Your ticket pass ${ticket.ticketCode} for ${ticket.eventTitle} was transferred to ${recipient.fullName}.`,
      'ticket',
      ticket.id
    );
    logActivity(
      admin.id,
      admin.fullName,
      'TICKET_TRANSFERRED',
      'ticket',
      ticket.id,
      `Transferred ${ticket.ticketCode} from ${previousName} to ${recipient.fullName}.`,
      { previousValues: { userId: previousUserId, holderName: previousName }, updatedValues: { userId: recipient.id, holderName: recipient.fullName } }
    );
    saveDatabaseSync();
    broadcastToUser(previousUserId, { type: 'ticket:updated', ticket });
    broadcastToUser(recipient.id, { type: 'tickets:issued', tickets: [ticket] });
    broadcastToAdmins({ type: 'ticket:updated', ticket: sanitizeTicketForGate(ticket) });
    return { status: 200, body: { ticket: sanitizeTicketForGate(ticket) } };
  });
  res.status(result.status).json(result.body);
});

app.post('/api/admin/tickets/:id/cancel', requireAuth, requirePermission('tickets.manage'), async (req, res) => {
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
app.get('/api/admin/categories', requireAuth, requirePermission(['events.view', 'events.manage', 'settings.view']), (_req, res) => {
  const categories = [...(db.categories || [])].sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0));
  res.json({ categories });
});

app.post('/api/admin/categories', requireAuth, requirePermission(['events.manage', 'settings.manage']), (req, res) => {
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
  logActivity(admin.id, admin.fullName, 'CATEGORY_ADDED', 'category', category.id, `Added category "${category.name}".`, {
    updatedValues: { name: category.name, isActive: category.isActive },
  });
  saveDatabaseSync();
  const sorted = [...db.categories].sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0));
  broadcastPacket({ type: 'categories:updated', categories: sorted.filter((c) => c.isActive) }, (c) => !c.canAdminPortal);
  broadcastToAdmins({ type: 'categories:updated', categories: sorted });
  res.status(201).json({ category, categories: sorted });
});

app.put('/api/admin/categories/:id', requireAuth, requirePermission(['events.manage', 'settings.manage']), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const cat = (db.categories || []).find((c) => c.id === req.params.id);
  if (!cat) return res.status(404).json({ error: 'Category not found.' });

  const oldName = cat.name;
  const prevSnap = { name: cat.name, isActive: cat.isActive, sortOrder: cat.sortOrder };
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

  logActivity(admin.id, admin.fullName, 'CATEGORY_UPDATED', 'category', cat.id, `Updated category "${cat.name}".`, {
    previousValues: prevSnap,
    updatedValues: { name: cat.name, isActive: cat.isActive, sortOrder: cat.sortOrder },
  });
  saveDatabaseSync();
  const sorted = [...db.categories].sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0));
  broadcastPacket({ type: 'categories:updated', categories: sorted.filter((c) => c.isActive) }, (c) => !c.canAdminPortal);
  broadcastToAdmins({ type: 'categories:updated', categories: sorted });
  res.json({ category: cat, categories: sorted });
});

app.delete('/api/admin/categories/:id', requireAuth, requirePermission(['events.manage', 'settings.manage']), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const idxCat = (db.categories || []).findIndex((c) => c.id === req.params.id);
  if (idxCat === -1) return res.status(404).json({ error: 'Category not found.' });
  const [removed] = db.categories.splice(idxCat, 1);
  logActivity(admin.id, admin.fullName, 'CATEGORY_DELETED', 'category', removed.id, `Deleted category "${removed.name}" (existing events preserved).`, {
    previousValues: { name: removed.name },
  });
  saveDatabaseSync();
  const sorted = [...db.categories].sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0));
  broadcastPacket({ type: 'categories:updated', categories: sorted.filter((c) => c.isActive) }, (c) => !c.canAdminPortal);
  broadcastToAdmins({ type: 'categories:updated', categories: sorted });
  res.json({ success: true, categories: sorted });
});

// Admin Event Audiences CRUD ("Who Is The Event For")
app.get('/api/admin/audiences', requireAuth, requirePermission(['events.view', 'events.manage', 'settings.view']), (_req, res) => {
  res.json({ audiences: [...(db.audiences || [])] });
});

app.post('/api/admin/audiences', requireAuth, requirePermission(['events.manage', 'settings.manage']), (req, res) => {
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
    description: req.body?.description ? String(req.body.description).trim().slice(0, 200) : '',
    isActive: req.body?.isActive !== false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  db.audiences.push(audience);
  logActivity(admin.id, admin.fullName, 'AUDIENCE_ADDED', 'audience', audience.id, `Added target audience "${audience.name}".`);
  saveDatabaseSync();
  broadcastPacket({ type: 'audiences:updated', audiences: db.audiences.filter((a) => a.isActive) }, (c) => !c.canAdminPortal);
  broadcastToAdmins({ type: 'audiences:updated', audiences: [...db.audiences] });
  res.status(201).json({ audience, audiences: [...db.audiences] });
});

app.put('/api/admin/audiences/:id', requireAuth, requirePermission(['events.manage', 'settings.manage']), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const aud = (db.audiences || []).find((a) => a.id === req.params.id);
  if (!aud) return res.status(404).json({ error: 'Audience not found.' });
  if (req.body?.name !== undefined) {
    const nextName = String(req.body.name || '').trim().slice(0, 120);
    if (!nextName) return res.status(400).json({ error: 'Audience label cannot be empty.' });
    aud.name = nextName;
  }
  if (req.body?.description !== undefined) aud.description = String(req.body.description || '').trim().slice(0, 200);
  if (req.body?.isActive !== undefined) aud.isActive = Boolean(req.body.isActive);
  aud.updatedAt = new Date().toISOString();
  logActivity(admin.id, admin.fullName, 'AUDIENCE_UPDATED', 'audience', aud.id, `Updated target audience "${aud.name}".`);
  saveDatabaseSync();
  broadcastPacket({ type: 'audiences:updated', audiences: db.audiences.filter((a) => a.isActive) }, (c) => !c.canAdminPortal);
  broadcastToAdmins({ type: 'audiences:updated', audiences: [...db.audiences] });
  res.json({ audience: aud, audiences: [...db.audiences] });
});

app.delete('/api/admin/audiences/:id', requireAuth, requirePermission(['events.manage', 'settings.manage']), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const idxAud = (db.audiences || []).findIndex((a) => a.id === req.params.id);
  if (idxAud === -1) return res.status(404).json({ error: 'Audience not found.' });
  const [removed] = db.audiences.splice(idxAud, 1);
  logActivity(admin.id, admin.fullName, 'AUDIENCE_DELETED', 'audience', removed.id, `Deleted target audience "${removed.name}".`);
  saveDatabaseSync();
  broadcastPacket({ type: 'audiences:updated', audiences: db.audiences.filter((a) => a.isActive) }, (c) => !c.canAdminPortal);
  broadcastToAdmins({ type: 'audiences:updated', audiences: [...db.audiences] });
  res.json({ success: true, audiences: [...db.audiences] });
});

// Admin-Approved Password Recovery Controls
app.get('/api/admin/password-recoveries', requireAuth, requirePermission('users.view'), (_req, res) => {
  const requests = [...(db.passwordRecoveryRequests || [])]
    .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt))
    .map(cleanRecoveryRequest);
  res.json({ requests });
});

app.post('/api/admin/password-recoveries/:id/approve', requireAuth, requirePermission('users.manage'), (req, res) => {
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
    `Approved password recovery for ${reqRecord.userName} (@${reqRecord.userUsername}).`,
    { previousValues: { status: 'pending' }, updatedValues: { status: 'approved', reviewNote: reqRecord.reviewNote } }
  );
  saveDatabaseSync();
  broadcastToAdmins({ type: 'password_recovery:updated', request: cleanRecoveryRequest(reqRecord) });
  res.json({ request: cleanRecoveryRequest(reqRecord), approvalCode });
});

app.post('/api/admin/password-recoveries/:id/reject', requireAuth, requirePermission('users.manage'), (req, res) => {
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
    `Rejected password recovery for ${reqRecord.userName} (@${reqRecord.userUsername}).`,
    { previousValues: { status: 'pending' }, updatedValues: { status: 'rejected', reviewNote: reqRecord.reviewNote } }
  );
  saveDatabaseSync();
  broadcastToAdmins({ type: 'password_recovery:updated', request: cleanRecoveryRequest(reqRecord) });
  res.json({ request: cleanRecoveryRequest(reqRecord) });
});

// Admin Payment Methods Settings (Dynamic CRUD + Reorder)
app.get('/api/admin/payment-methods', requireAuth, requirePermission(['payments.view', 'payment_settings.manage']), (_req, res) => {
  const methods = [...db.paymentMethods].sort((a, b) => a.sortOrder - b.sortOrder);
  res.json({ paymentMethods: methods });
});

app.post('/api/admin/payment-methods', requireAuth, requirePermission('payment_settings.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const body = req.body || {};
  const name = String(body.name || '').trim();
  const accountName = String(body.accountName || '').trim();
  const accountNumber = String(body.accountNumber || '').trim();
  if (!name || !accountName || !accountNumber) {
    return res.status(400).json({ error: 'Method name, account holder name, and account/phone number are required.' });
  }
  let cleanQrImageUrl = '';
  if (body.qrImageUrl !== undefined && String(body.qrImageUrl || '').trim() !== '') {
    const safeQr = sanitizeEventMediaUrl(body.qrImageUrl);
    if (!safeQr) {
      return res.status(400).json({ error: 'Invalid payment QR image URL.' });
    }
    cleanQrImageUrl = safeQr;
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
    qrImageUrl: cleanQrImageUrl,
    isActive: body.isActive !== false,
    sortOrder: maxSort + 1,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  db.paymentMethods.push(method);
  logActivity(admin.id, admin.fullName, 'PAYMENT_METHOD_ADDED', 'paymentMethod', method.id, `Added payment method "${method.name}".`, {
    updatedValues: { name: method.name, accountName: method.accountName, isActive: method.isActive },
  });
  saveDatabaseSync();
  const activePaymentMethods = db.paymentMethods.filter((m) => m.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
  broadcastPacket({ type: 'payment_methods:updated', paymentMethods: activePaymentMethods }, (c) => !c.canAdminPortal);
  broadcastToAdmins({ type: 'payment_methods:updated', paymentMethods: [...db.paymentMethods].sort((a, b) => a.sortOrder - b.sortOrder) });
  res.status(201).json({ paymentMethod: method });
});

app.put('/api/admin/payment-methods/:id', requireAuth, requirePermission('payment_settings.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const method = db.paymentMethods.find((m) => m.id === req.params.id);
  if (!method) return res.status(404).json({ error: 'Payment method not found.' });

  const prevSnap = { name: method.name, accountNumber: method.accountNumber, isActive: method.isActive };
  const body = req.body || {};
  if (body.name !== undefined) method.name = String(body.name).trim();
  if (body.providerType !== undefined) method.providerType = body.providerType;
  if (body.accountName !== undefined) method.accountName = String(body.accountName).trim();
  if (body.accountNumber !== undefined) method.accountNumber = String(body.accountNumber).trim();
  if (body.instructions !== undefined) method.instructions = String(body.instructions).trim();
  if (body.description !== undefined) method.description = String(body.description).trim();
  if (body.qrImageUrl !== undefined) {
    const rawQr = String(body.qrImageUrl || '').trim();
    if (rawQr === '') {
      method.qrImageUrl = '';
    } else {
      const safeQr = sanitizeEventMediaUrl(rawQr);
      if (!safeQr) {
        return res.status(400).json({ error: 'Invalid payment QR image URL.' });
      }
      method.qrImageUrl = safeQr;
    }
  }
  if (body.isActive !== undefined) method.isActive = Boolean(body.isActive);
  if (body.sortOrder !== undefined) method.sortOrder = Number(body.sortOrder);
  method.updatedAt = new Date().toISOString();

  logActivity(admin.id, admin.fullName, 'PAYMENT_METHOD_UPDATED', 'paymentMethod', method.id, `Updated "${method.name}".`, {
    previousValues: prevSnap,
    updatedValues: { name: method.name, accountNumber: method.accountNumber, isActive: method.isActive },
  });
  saveDatabaseSync();
  const activePaymentMethods = db.paymentMethods.filter((m) => m.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
  broadcastPacket({ type: 'payment_methods:updated', paymentMethods: activePaymentMethods }, (c) => !c.canAdminPortal);
  broadcastToAdmins({ type: 'payment_methods:updated', paymentMethods: [...db.paymentMethods].sort((a, b) => a.sortOrder - b.sortOrder) });
  res.json({ paymentMethod: method });
});

app.post('/api/admin/payment-methods/reorder', requireAuth, requirePermission('payment_settings.manage'), (req, res) => {
  const orderedIds: string[] = Array.isArray(req.body?.orderedIds) ? req.body.orderedIds : [];
  orderedIds.forEach((id, i) => {
    const m = db.paymentMethods.find((item) => item.id === id);
    if (m) m.sortOrder = i + 1;
  });
  saveDatabaseSync();
  const sorted = [...db.paymentMethods].sort((a, b) => a.sortOrder - b.sortOrder);
  broadcastPacket({ type: 'payment_methods:updated', paymentMethods: sorted.filter((m) => m.isActive) }, (c) => !c.canAdminPortal);
  broadcastToAdmins({ type: 'payment_methods:updated', paymentMethods: sorted });
  res.json({ paymentMethods: sorted });
});

app.delete('/api/admin/payment-methods/:id', requireAuth, requirePermission('payment_settings.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const i = db.paymentMethods.findIndex((m) => m.id === req.params.id);
  if (i === -1) return res.status(404).json({ error: 'Payment method not found.' });
  const [removed] = db.paymentMethods.splice(i, 1);
  logActivity(admin.id, admin.fullName, 'PAYMENT_METHOD_DELETED', 'paymentMethod', removed.id, `Deleted payment method "${removed.name}".`, {
    previousValues: { name: removed.name },
  });
  saveDatabaseSync();
  const sorted = [...db.paymentMethods].sort((a, b) => a.sortOrder - b.sortOrder);
  broadcastPacket({ type: 'payment_methods:updated', paymentMethods: sorted.filter((m) => m.isActive) }, (c) => !c.canAdminPortal);
  broadcastToAdmins({ type: 'payment_methods:updated', paymentMethods: sorted });
  res.json({ success: true });
});

// Admin User Management & RBAC Access Controls
const VALID_ACCOUNT_STATUSES = new Set(['active', 'suspended', 'deactivated', 'restricted']);

function countRemainingSuperAdmins(excludeUserId: string): number {
  return db.users.filter((u) => {
    if (u.id === excludeUserId) return false;
    if (u.status !== 'active') return false;
    return userHasPermission(u, '*');
  }).length;
}

app.get('/api/admin/users', requireAuth, requirePermission(['users.view', 'security.view', 'notifications.view', 'tickets.manage']), (_req, res) => {
  res.json({ users: buildAdminUsersList() });
});

app.get('/api/admin/users/:id/history', requireAuth, requirePermission('users.view'), (req, res) => {
  const user = db.users.find((u) => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  res.json({
    user: cleanUser(user),
    orders: db.orders.filter((o) => o.userId === user.id),
    tickets: db.tickets.filter((t) => t.userId === user.id),
    memories: db.memories.filter((m) => m.userId === user.id),
  });
});

app.post('/api/admin/users/bulk', requireAuth, requirePermission('users.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const userIds: string[] = Array.isArray(req.body?.userIds) ? req.body.userIds.map((x: unknown) => String(x)) : [];
  const action = String(req.body?.action || '').trim();
  if (userIds.length === 0 || !['activate', 'suspend', 'verify'].includes(action)) {
    return res.status(400).json({ error: 'Provide userIds and action (activate, suspend, or verify).' });
  }

  let affected = 0;
  for (const uid of userIds) {
    const target = idx.usersById.get(uid);
    if (!target) continue;
    if (action === 'suspend') {
      if (target.id === admin.id) continue;
      if (userHasPermission(target, '*') && countRemainingSuperAdmins(target.id) < 1) continue;
      target.status = 'suspended';
      revokeAllUserSessions(target.id, { bumpVersion: true });
      affected += 1;
    } else if (action === 'activate') {
      target.status = 'active';
      affected += 1;
    } else if (action === 'verify') {
      target.isVerified = true;
      target.emailVerified = true;
      affected += 1;
    }
    const cleaned = cleanUser(target);
    broadcastToUser(target.id, { type: 'user:updated', user: cleaned });
    broadcastToAdmins({ type: 'user:updated', user: cleaned });
  }

  logActivity(admin.id, admin.fullName, 'USER_BULK_ACTION', 'user', userIds.join(','), `Applied "${action}" to ${affected} member account(s).`, {
    updatedValues: { action, count: affected },
  });
  saveDatabaseSync();
  scheduleAdminOverviewBroadcast();
  res.json({ affected, users: buildAdminUsersList() });
});

app.put('/api/admin/users/:id/verify', requireAuth, requirePermission('users.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const target = idx.usersById.get(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found.' });
  const prev = Boolean(target.isVerified ?? target.emailVerified);
  const next = req.body?.verified !== undefined ? Boolean(req.body.verified) : !prev;
  target.isVerified = next;
  target.emailVerified = next;
  logActivity(admin.id, admin.fullName, 'USER_VERIFICATION_UPDATED', 'user', target.id, `${next ? 'Verified' : 'Unverified'} @${target.username}.`, {
    previousValues: { isVerified: prev },
    updatedValues: { isVerified: next },
  });
  saveDatabaseSync();
  const cleaned = cleanUser(target);
  broadcastToUser(target.id, { type: 'user:updated', user: cleaned });
  broadcastToAdmins({ type: 'user:updated', user: cleaned });
  res.json({ user: cleaned });
});

app.post('/api/admin/admins', requireAuth, requirePermission('security.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const { fullName, username, email, phone, password, confirmPassword, adminRole, customRoleGroupId } = req.body || {};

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
  if (rawPassword.length < 8) {
    return res.status(400).json({ error: 'Admin password must be at least 8 characters.' });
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

  const chosenRole: AdminRoleId =
    adminRole && String(adminRole) in ADMIN_ROLE_DEFINITIONS ? (String(adminRole) as AdminRoleId) : 'admin';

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
    adminRole: chosenRole,
    customRoleGroupId: customRoleGroupId ? String(customRoleGroupId) : null,
    status: 'active',
    emailVerified: true,
    phoneVerified: true,
    isVerified: true,
    avatar: '',
    bio: `${ADMIN_ROLE_DEFINITIONS[chosenRole].label} · DYNAMIC EVENTS`,
    city: 'Addis Ababa',
    preferences: { theme: 'dark', emailNotifications: true },
    createdAt: nowIso,
    lastActiveAt: nowIso,
  };

  db.users.push(newAdmin);
  indexUpsertUser(newAdmin);
  logActivity(admin.id, admin.fullName, 'ADMIN_CREATED', 'user', newAdmin.id, `Created staff account @${newAdmin.username} (${chosenRole}).`, {
    updatedValues: { username: newAdmin.username, adminRole: chosenRole },
  });
  recordSecurityAlert('info', 'role_change', 'Staff Account Provisioned', `${admin.fullName} created @${newAdmin.username} with role ${ADMIN_ROLE_DEFINITIONS[chosenRole].label}.`, {
    targetUserId: newAdmin.id,
    actorName: admin.fullName,
  });
  saveDatabaseSync();
  broadcastToAdmins({ type: 'user:registered', user: cleanUser(newAdmin) });
  scheduleAdminOverviewBroadcast();
  res.status(201).json({ user: cleanUser(newAdmin) });
});

app.put('/api/admin/users/:id', requireAuth, requirePermission('users.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const target = idx.usersById.get(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found.' });

  const {
    fullName,
    username,
    email,
    phone,
    city,
    role,
    adminRole,
    customRoleGroupId,
    customPermissions,
    status,
    isVerified,
    accountNotes,
    twoFactorEnabled,
    newPassword,
    confirmPassword,
  } = req.body || {};

  const wantsPrivilegeChange =
    role !== undefined ||
    adminRole !== undefined ||
    customRoleGroupId !== undefined ||
    customPermissions !== undefined ||
    twoFactorEnabled !== undefined;

  if (wantsPrivilegeChange && !userHasPermission(admin, 'security.manage')) {
    return res.status(403).json({ error: 'Permission denied: requires security.manage to alter roles or security overrides.' });
  }

  const prevSnap = {
    fullName: target.fullName,
    username: target.username,
    role: target.role,
    adminRole: target.adminRole || null,
    status: target.status,
    isVerified: Boolean(target.isVerified ?? target.emailVerified),
  };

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
  if (city !== undefined) target.city = String(city).trim().slice(0, 80);
  if (accountNotes !== undefined) target.accountNotes = String(accountNotes || '').trim().slice(0, 600);
  if (isVerified !== undefined) {
    target.isVerified = Boolean(isVerified);
    target.emailVerified = Boolean(isVerified);
  }
  if (twoFactorEnabled !== undefined) target.twoFactorEnabled = Boolean(twoFactorEnabled);

  if (role !== undefined || adminRole !== undefined) {
    const nextRole = role === 'admin' || (adminRole && String(adminRole) in ADMIN_ROLE_DEFINITIONS) ? 'admin' : 'user';
    if (target.id === admin.id && nextRole !== 'admin') {
      return res.status(400).json({ error: 'You cannot remove your own admin portal access.' });
    }
    const nextAdminRole: AdminRoleId | null =
      nextRole === 'user'
        ? null
        : adminRole && String(adminRole) in ADMIN_ROLE_DEFINITIONS
          ? (String(adminRole) as AdminRoleId)
          : target.adminRole || 'admin';

    const wasSuper = userHasPermission(target, '*');
    const willBeSuper = nextRole === 'admin' && nextAdminRole === 'super_admin';
    if (wasSuper && !willBeSuper && countRemainingSuperAdmins(target.id) < 1) {
      return res.status(400).json({ error: 'At least one active Super Administrator must remain on the platform.' });
    }
    target.role = nextRole;
    target.adminRole = nextAdminRole;
  }

  if (customRoleGroupId !== undefined) {
    target.customRoleGroupId = customRoleGroupId ? String(customRoleGroupId) : null;
  }
  if (Array.isArray(customPermissions)) {
    target.customPermissions = customPermissions.map((p: unknown) => String(p) as AdminPermission);
  }

  if (status !== undefined) {
    const nextStatus = VALID_ACCOUNT_STATUSES.has(String(status)) ? (String(status) as StoredUser['status']) : 'active';
    if (target.id === admin.id && (nextStatus === 'suspended' || nextStatus === 'deactivated')) {
      return res.status(400).json({ error: 'You cannot suspend or deactivate your own account.' });
    }
    if (userHasPermission(target, '*') && (nextStatus === 'suspended' || nextStatus === 'deactivated')) {
      if (countRemainingSuperAdmins(target.id) < 1) {
        return res.status(400).json({ error: 'Cannot suspend or deactivate the last active Super Administrator.' });
      }
    }
    target.status = nextStatus;
    if (nextStatus === 'suspended' || nextStatus === 'deactivated') {
      revokeAllUserSessions(target.id, { bumpVersion: true });
    }
  }

  if (newPassword !== undefined && String(newPassword).length > 0) {
    const pw = String(newPassword);
    const cpw = String(confirmPassword || '');
    if (pw.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    if (pw !== cpw) return res.status(400).json({ error: 'Password and confirmation do not match.' });
    const { salt, passwordHash } = hashPassword(pw);
    target.salt = salt;
    target.passwordHash = passwordHash;
    target.passwordLastUpdatedAt = new Date().toISOString();
    const currentSessionId = (req as any).sessionId as string | undefined;
    target.sessionVersion = (Number(target.sessionVersion) || 1) + 1;
    if (target.id === admin.id && currentSessionId) {
      revokeAllUserSessions(target.id, { keepSessionId: currentSessionId, bumpVersion: false });
      const freshBundle = createSessionBundle(target.id, {
        existingSessionId: currentSessionId,
        userAgent: String(req.headers['user-agent'] || ''),
      });
      setSessionCookie(req, res, freshBundle.token, freshBundle.refreshToken, freshBundle.ttlMs);
    } else {
      revokeAllUserSessions(target.id, { bumpVersion: false });
    }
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

  const nextSnap = {
    fullName: target.fullName,
    username: target.username,
    role: target.role,
    adminRole: target.adminRole || null,
    status: target.status,
    isVerified: Boolean(target.isVerified ?? target.emailVerified),
  };
  logActivity(admin.id, admin.fullName, 'USER_UPDATED', 'user', target.id, `Updated account details for ${target.fullName}.`, {
    previousValues: prevSnap,
    updatedValues: nextSnap,
  });
  if (wantsPrivilegeChange) {
    recordSecurityAlert('warning', 'role_change', 'Privilege Update Applied', `${admin.fullName} updated access privileges for @${target.username} (${nextSnap.adminRole || nextSnap.role}).`, {
      targetUserId: target.id,
      actorName: admin.fullName,
    });
  }
  saveDatabaseSync();
  const cleaned = cleanUser(target);
  broadcastToUser(target.id, { type: 'user:updated', user: cleaned });
  broadcastToAdmins({ type: 'user:updated', user: cleaned });
  scheduleAdminOverviewBroadcast();
  res.json({ user: cleaned });
});

app.delete('/api/admin/users/:id', requireAuth, requirePermission('users.delete'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const i = db.users.findIndex((u) => u.id === req.params.id);
  if (i === -1) return res.status(404).json({ error: 'User not found.' });

  const target = db.users[i];
  if (target.id === admin.id) {
    return res.status(400).json({ error: 'You cannot delete your own currently signed-in account.' });
  }
  if (userHasPermission(target, '*') && countRemainingSuperAdmins(target.id) < 1) {
    return res.status(400).json({ error: 'Cannot remove the last active Super Administrator account.' });
  }

  db.users.splice(i, 1);
  idx.usersById.delete(target.id);
  idx.usersByEmail.delete(target.email.toLowerCase());
  idx.usersByUsername.delete(target.username.toLowerCase());
  revokeAllUserSessions(target.id, { bumpVersion: true });
  db.notifications = db.notifications.filter((n) => n.userId !== target.id);
  logActivity(
    admin.id,
    admin.fullName,
    target.role === 'admin' ? 'ADMIN_REMOVED' : 'USER_REMOVED',
    'user',
    target.id,
    `Removed ${target.role} account ${target.fullName} (@${target.username}).`,
    { previousValues: { username: target.username, email: target.email, role: target.role } }
  );
  flushDatabaseSyncNow();
  broadcastToUser(target.id, { type: 'user:deleted', userId: target.id });
  broadcastToAdmins({ type: 'user:deleted', userId: target.id });
  scheduleAdminOverviewBroadcast();
  res.json({ success: true });
});

app.put('/api/admin/users/:id/status', requireAuth, requirePermission('users.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const target = idx.usersById.get(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found.' });
  const raw = String(req.body?.status || '').trim();
  const nextStatus = VALID_ACCOUNT_STATUSES.has(raw) ? (raw as StoredUser['status']) : 'active';
  if (target.id === admin.id && (nextStatus === 'suspended' || nextStatus === 'deactivated')) {
    return res.status(400).json({ error: 'You cannot suspend or deactivate your own account.' });
  }
  if (userHasPermission(target, '*') && (nextStatus === 'suspended' || nextStatus === 'deactivated')) {
    if (countRemainingSuperAdmins(target.id) < 1) {
      return res.status(400).json({ error: 'Cannot suspend or deactivate the last active Super Administrator.' });
    }
  }
  const prevStatus = target.status;
  target.status = nextStatus;
  if (nextStatus === 'suspended' || nextStatus === 'deactivated') {
    revokeAllUserSessions(target.id, { bumpVersion: true });
  }
  logActivity(admin.id, admin.fullName, 'USER_STATUS_CHANGED', 'user', target.id, `Set ${target.fullName} status to ${nextStatus}.`, {
    previousValues: { status: prevStatus },
    updatedValues: { status: nextStatus },
  });
  if (nextStatus === 'suspended' || nextStatus === 'deactivated') {
    flushDatabaseSyncNow();
  } else {
    saveDatabaseSync();
  }
  const cleaned = cleanUser(target);
  broadcastToUser(target.id, { type: 'user:updated', user: cleaned });
  broadcastToAdmins({ type: 'user:updated', user: cleaned });
  scheduleAdminOverviewBroadcast();
  res.json({ user: cleaned });
});

app.put('/api/admin/users/:id/role', requireAuth, requirePermission('security.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const target = idx.usersById.get(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found.' });
  const requestedAdminRole = req.body?.adminRole;
  const nextRole: 'user' | 'admin' =
    req.body?.role === 'admin' || (requestedAdminRole && String(requestedAdminRole) in ADMIN_ROLE_DEFINITIONS)
      ? 'admin'
      : 'user';

  if (target.id === admin.id && nextRole !== 'admin') {
    return res.status(400).json({ error: 'You cannot remove your own admin portal privileges.' });
  }
  const nextAdminRole: AdminRoleId | null =
    nextRole === 'user'
      ? null
      : requestedAdminRole && String(requestedAdminRole) in ADMIN_ROLE_DEFINITIONS
        ? (String(requestedAdminRole) as AdminRoleId)
        : target.adminRole || 'admin';

  if (userHasPermission(target, '*') && !(nextRole === 'admin' && nextAdminRole === 'super_admin')) {
    if (countRemainingSuperAdmins(target.id) < 1) {
      return res.status(400).json({ error: 'At least one active Super Administrator must remain on the platform.' });
    }
  }

  const prev = { role: target.role, adminRole: target.adminRole || null };
  target.role = nextRole;
  target.adminRole = nextAdminRole;
  createUserNotification(
    target.id,
    'Account Role Updated',
    `Your account permissions have been updated to ${getAdminRoleLabel(target)}.`,
    'system'
  );
  logActivity(admin.id, admin.fullName, 'USER_ROLE_CHANGED', 'user', target.id, `Set ${target.fullName} role to ${getAdminRoleLabel(target)}.`, {
    previousValues: prev,
    updatedValues: { role: nextRole, adminRole: nextAdminRole },
  });
  recordSecurityAlert('warning', 'role_change', 'Staff Role Modified', `${admin.fullName} changed @${target.username} role to ${getAdminRoleLabel(target)}.`, {
    targetUserId: target.id,
    actorName: admin.fullName,
  });
  saveDatabaseSync();
  const cleaned = cleanUser(target);
  broadcastToUser(target.id, { type: 'user:updated', user: cleaned });
  broadcastToAdmins({ type: 'user:updated', user: cleaned });
  res.json({ user: cleaned });
});

// Admin Memories Moderation
app.get('/api/admin/memories', requireAuth, requirePermission('memories.view'), (_req, res) => {
  const list = [...db.memories].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((m) => ({
    ...m,
    comments: [...(idx.commentsByMemoryId.get(m.id) || [])].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  }));
  res.json({ memories: list });
});

app.put('/api/admin/memories/:id/moderate', requireAuth, requirePermission('memories.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const memory = db.memories.find((m) => m.id === req.params.id);
  if (!memory) return res.status(404).json({ error: 'Memory not found.' });

  const prev = { isHidden: Boolean(memory.isHidden), reportsCount: (memory.reports || []).length };
  if (req.body?.isHidden !== undefined) memory.isHidden = Boolean(req.body.isHidden);
  if (req.body?.clearReports) memory.reports = [];
  logActivity(admin.id, admin.fullName, 'MEMORY_MODERATED', 'memory', memory.id, `Updated moderation status on memory ${memory.id}.`, {
    previousValues: prev,
    updatedValues: { isHidden: Boolean(memory.isHidden), reportsCount: (memory.reports || []).length },
  });
  saveDatabaseSync();

  broadcastToAdmins({ type: 'memory:moderated', memory });
  if (memory.isHidden) {
    broadcastPacket({ type: 'memory:deleted', memoryId: memory.id }, (c) => !c.canAdminPortal);
  } else {
    const fullMemory = {
      ...memory,
      comments: [...(idx.commentsByMemoryId.get(memory.id) || [])].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    };
    broadcastPacket({ type: 'memory:created', memory: fullMemory }, (c) => !c.canAdminPortal);
  }
  scheduleAdminOverviewBroadcast();
  res.json({ memory });
});

app.delete('/api/admin/memories/:id/comments/:commentId', requireAuth, requirePermission('memories.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const memory = db.memories.find((m) => m.id === req.params.id);
  if (!memory) return res.status(404).json({ error: 'Memory not found.' });
  const beforeLen = db.memoryComments.length;
  db.memoryComments = db.memoryComments.filter((c) => c.id !== req.params.commentId);
  if (db.memoryComments.length === beforeLen) return res.status(404).json({ error: 'Comment not found.' });
  const nextComments = (idx.commentsByMemoryId.get(memory.id) || []).filter((c) => c.id !== req.params.commentId);
  idx.commentsByMemoryId.set(memory.id, nextComments);
  memory.commentsCount = nextComments.length;
  logActivity(admin.id, admin.fullName, 'COMMENT_MODERATED', 'memory', memory.id, `Removed comment ${req.params.commentId} on memory ${memory.id}.`);
  saveDatabaseSync();
  broadcastToAdmins({ type: 'memory:moderated', memory: { ...memory, comments: nextComments } });
  res.json({ success: true, commentsCount: memory.commentsCount });
});

// Admin Announcements & Comms
app.get('/api/admin/announcements', requireAuth, requirePermission('notifications.view'), (_req, res) => {
  res.json({ announcements: [...db.announcements].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
});

app.post('/api/admin/announcements', requireAuth, requirePermission('notifications.manage'), (req, res) => {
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
    broadcastPacket({ type: 'announcement:created', announcement }, (c) => c.canAdminPortal || (c.userId !== null && idSet.has(c.userId)));
  }
  res.status(201).json({ announcement, recipientCount: recipients.length });
});

app.delete('/api/admin/announcements/:id', requireAuth, requirePermission('notifications.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const i = db.announcements.findIndex((a) => a.id === req.params.id);
  if (i === -1) return res.status(404).json({ error: 'Announcement not found.' });
  const [removed] = db.announcements.splice(i, 1);
  logActivity(admin.id, admin.fullName, 'ANNOUNCEMENT_DELETED', 'announcement', removed.id, `Removed announcement "${removed.title}".`);
  saveDatabaseSync();
  broadcastPacket({ type: 'announcement:deleted', announcementId: removed.id });
  res.json({ success: true });
});

// Admin General Platform Settings & Customization
app.get('/api/admin/settings', requireAuth, requirePermission(['settings.view', 'customization.view']), (_req, res) => {
  res.json({ settings: db.platformSettings });
});

app.put('/api/admin/settings', requireAuth, requirePermission(['settings.manage', 'customization.manage']), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const body = req.body || {};

  const prevSettings = { ...db.platformSettings };
  if (!Array.isArray(db.settingsRevisions)) db.settingsRevisions = [];
  db.settingsRevisions.unshift({
    id: 'rev-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
    savedBy: admin.id,
    savedByName: admin.fullName,
    summary: String(body.revisionSummary || 'Saved configuration & customization snapshot').slice(0, 140),
    createdAt: new Date().toISOString(),
    snapshot: {
      platformName: prevSettings.platformName,
      tagline: prevSettings.tagline,
      defaultThemePreset: prevSettings.defaultThemePreset,
      defaultColorMode: prevSettings.defaultColorMode,
      enabledThemes: prevSettings.enabledThemes,
      brandAccentColor: prevSettings.brandAccentColor,
      brandLogoUrl: prevSettings.brandLogoUrl,
      heroBannerMessage: prevSettings.heroBannerMessage,
      typographyScale: prevSettings.typographyScale,
      headingFontStyle: prevSettings.headingFontStyle,
      dashboardCopy: prevSettings.dashboardCopy,
      dashboardVideoEnabled: prevSettings.dashboardVideoEnabled,
      dashboardVideoUrl: prevSettings.dashboardVideoUrl,
      dashboardVideoPosterUrl: prevSettings.dashboardVideoPosterUrl,
      dashboardVideoConfig: prevSettings.dashboardVideoConfig,
    },
  });
  if (db.settingsRevisions.length > 30) db.settingsRevisions = db.settingsRevisions.slice(0, 30);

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

  const nextDashboardCopy =
    body.dashboardCopy && typeof body.dashboardCopy === 'object'
      ? {
          ...(db.platformSettings.dashboardCopy || {}),
          heroEyebrow:
            body.dashboardCopy.heroEyebrow !== undefined
              ? String(body.dashboardCopy.heroEyebrow).slice(0, 80)
              : db.platformSettings.dashboardCopy?.heroEyebrow,
          heroTitle:
            body.dashboardCopy.heroTitle !== undefined
              ? String(body.dashboardCopy.heroTitle).slice(0, 140)
              : db.platformSettings.dashboardCopy?.heroTitle,
          heroCtaLabel:
            body.dashboardCopy.heroCtaLabel !== undefined
              ? String(body.dashboardCopy.heroCtaLabel).slice(0, 50)
              : db.platformSettings.dashboardCopy?.heroCtaLabel,
          showGreeting:
            body.dashboardCopy.showGreeting !== undefined
              ? Boolean(body.dashboardCopy.showGreeting)
              : db.platformSettings.dashboardCopy?.showGreeting,
          showStats:
            body.dashboardCopy.showStats !== undefined
              ? Boolean(body.dashboardCopy.showStats)
              : db.platformSettings.dashboardCopy?.showStats,
          statPassesLabel:
            body.dashboardCopy.statPassesLabel !== undefined
              ? String(body.dashboardCopy.statPassesLabel).slice(0, 40)
              : db.platformSettings.dashboardCopy?.statPassesLabel,
          statPendingLabel:
            body.dashboardCopy.statPendingLabel !== undefined
              ? String(body.dashboardCopy.statPendingLabel).slice(0, 40)
              : db.platformSettings.dashboardCopy?.statPendingLabel,
          statMemoriesLabel:
            body.dashboardCopy.statMemoriesLabel !== undefined
              ? String(body.dashboardCopy.statMemoriesLabel).slice(0, 40)
              : db.platformSettings.dashboardCopy?.statMemoriesLabel,
          statAlertsLabel:
            body.dashboardCopy.statAlertsLabel !== undefined
              ? String(body.dashboardCopy.statAlertsLabel).slice(0, 40)
              : db.platformSettings.dashboardCopy?.statAlertsLabel,
          showFeatured:
            body.dashboardCopy.showFeatured !== undefined
              ? Boolean(body.dashboardCopy.showFeatured)
              : db.platformSettings.dashboardCopy?.showFeatured,
          featuredLabel:
            body.dashboardCopy.featuredLabel !== undefined
              ? String(body.dashboardCopy.featuredLabel).slice(0, 50)
              : db.platformSettings.dashboardCopy?.featuredLabel,
          featuredCtaLabel:
            body.dashboardCopy.featuredCtaLabel !== undefined
              ? String(body.dashboardCopy.featuredCtaLabel).slice(0, 40)
              : db.platformSettings.dashboardCopy?.featuredCtaLabel,
          showAnnouncements:
            body.dashboardCopy.showAnnouncements !== undefined
              ? Boolean(body.dashboardCopy.showAnnouncements)
              : db.platformSettings.dashboardCopy?.showAnnouncements,
          showRecommended:
            body.dashboardCopy.showRecommended !== undefined
              ? Boolean(body.dashboardCopy.showRecommended)
              : db.platformSettings.dashboardCopy?.showRecommended,
          recommendedTitle:
            body.dashboardCopy.recommendedTitle !== undefined
              ? String(body.dashboardCopy.recommendedTitle).slice(0, 60)
              : db.platformSettings.dashboardCopy?.recommendedTitle,
          recommendedSubtitle:
            body.dashboardCopy.recommendedSubtitle !== undefined
              ? String(body.dashboardCopy.recommendedSubtitle).slice(0, 120)
              : db.platformSettings.dashboardCopy?.recommendedSubtitle,
          showTrending:
            body.dashboardCopy.showTrending !== undefined
              ? Boolean(body.dashboardCopy.showTrending)
              : db.platformSettings.dashboardCopy?.showTrending,
          trendingTitle:
            body.dashboardCopy.trendingTitle !== undefined
              ? String(body.dashboardCopy.trendingTitle).slice(0, 60)
              : db.platformSettings.dashboardCopy?.trendingTitle,
          trendingSubtitle:
            body.dashboardCopy.trendingSubtitle !== undefined
              ? String(body.dashboardCopy.trendingSubtitle).slice(0, 120)
              : db.platformSettings.dashboardCopy?.trendingSubtitle,
          showCurated:
            body.dashboardCopy.showCurated !== undefined
              ? Boolean(body.dashboardCopy.showCurated)
              : db.platformSettings.dashboardCopy?.showCurated,
          curatedTitle:
            body.dashboardCopy.curatedTitle !== undefined
              ? String(body.dashboardCopy.curatedTitle).slice(0, 60)
              : db.platformSettings.dashboardCopy?.curatedTitle,
          curatedSubtitle:
            body.dashboardCopy.curatedSubtitle !== undefined
              ? String(body.dashboardCopy.curatedSubtitle).slice(0, 120)
              : db.platformSettings.dashboardCopy?.curatedSubtitle,
          showMemories:
            body.dashboardCopy.showMemories !== undefined
              ? Boolean(body.dashboardCopy.showMemories)
              : db.platformSettings.dashboardCopy?.showMemories,
          memoriesTitle:
            body.dashboardCopy.memoriesTitle !== undefined
              ? String(body.dashboardCopy.memoriesTitle).slice(0, 60)
              : db.platformSettings.dashboardCopy?.memoriesTitle,
          memoriesSubtitle:
            body.dashboardCopy.memoriesSubtitle !== undefined
              ? String(body.dashboardCopy.memoriesSubtitle).slice(0, 120)
              : db.platformSettings.dashboardCopy?.memoriesSubtitle,
          showRecent:
            body.dashboardCopy.showRecent !== undefined
              ? Boolean(body.dashboardCopy.showRecent)
              : db.platformSettings.dashboardCopy?.showRecent,
          recentTitle:
            body.dashboardCopy.recentTitle !== undefined
              ? String(body.dashboardCopy.recentTitle).slice(0, 60)
              : db.platformSettings.dashboardCopy?.recentTitle,
          ordersTitle:
            body.dashboardCopy.ordersTitle !== undefined
              ? String(body.dashboardCopy.ordersTitle).slice(0, 60)
              : db.platformSettings.dashboardCopy?.ordersTitle,
        }
      : db.platformSettings.dashboardCopy || {};

  const rawVConfig = body.dashboardVideoConfig && typeof body.dashboardVideoConfig === 'object'
    ? body.dashboardVideoConfig
    : null;
  const prevVConfig = db.platformSettings.dashboardVideoConfig || {};
  const nextDashboardVideoConfig = rawVConfig
    ? {
        heightPreset: (['compact', 'standard', 'cinema', 'immersive', 'custom'].includes(rawVConfig.heightPreset)
          ? rawVConfig.heightPreset
          : prevVConfig.heightPreset || 'standard') as 'compact' | 'standard' | 'cinema' | 'immersive' | 'custom',
        customHeightPx:
          rawVConfig.customHeightPx !== undefined
            ? Math.max(140, Math.min(720, Number(rawVConfig.customHeightPx) || 300))
            : prevVConfig.customHeightPx ?? 300,
        fitMode: (rawVConfig.fitMode === 'contain' ? 'contain' : 'cover') as 'cover' | 'contain',
        scale:
          rawVConfig.scale !== undefined
            ? Math.max(1, Math.min(2.5, Number(rawVConfig.scale) || 1))
            : prevVConfig.scale ?? 1,
        focusX:
          rawVConfig.focusX !== undefined
            ? Math.max(0, Math.min(100, Number(rawVConfig.focusX) ?? 50))
            : prevVConfig.focusX ?? 50,
        focusY:
          rawVConfig.focusY !== undefined
            ? Math.max(0, Math.min(100, Number(rawVConfig.focusY) ?? 50))
            : prevVConfig.focusY ?? 50,
        opacity:
          rawVConfig.opacity !== undefined
            ? Math.max(0.25, Math.min(1, Number(rawVConfig.opacity) ?? 0.72))
            : prevVConfig.opacity ?? 0.72,
        clipStartSec:
          rawVConfig.clipStartSec !== undefined
            ? Math.max(0, Number(rawVConfig.clipStartSec) || 0)
            : prevVConfig.clipStartSec ?? 0,
        clipEndSec:
          rawVConfig.clipEndSec !== undefined
            ? Math.max(0, Number(rawVConfig.clipEndSec) || 0)
            : prevVConfig.clipEndSec ?? 0,
      }
    : prevVConfig;

  const sanitizeVideoLibraryItem = (item: any) => {
    const safeUrl = sanitizeEventMediaUrl(item?.url);
    if (!safeUrl) return null;
    return {
      id: String(item?.id || `dvid-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`),
      url: safeUrl,
      posterUrl: sanitizeEventMediaUrl(item?.posterUrl),
      title: String(item?.title || 'Dashboard Video').trim().slice(0, 100),
      sizeBytes: item?.sizeBytes !== undefined ? Number(item.sizeBytes) : undefined,
      durationSec: item?.durationSec !== undefined ? Number(item.durationSec) : undefined,
      clipStartSec: item?.clipStartSec !== undefined ? Math.max(0, Number(item.clipStartSec) || 0) : 0,
      clipEndSec: item?.clipEndSec !== undefined ? Math.max(0, Number(item.clipEndSec) || 0) : 0,
      focusX: item?.focusX !== undefined ? Math.max(0, Math.min(100, Number(item.focusX) ?? 50)) : 50,
      focusY: item?.focusY !== undefined ? Math.max(0, Math.min(100, Number(item.focusY) ?? 50)) : 50,
      scale: item?.scale !== undefined ? Math.max(1, Math.min(2.5, Number(item.scale) || 1)) : 1,
      fitMode: (item?.fitMode === 'contain' ? 'contain' : 'cover') as 'cover' | 'contain',
      createdAt: String(item?.createdAt || new Date().toISOString()),
      isActive: Boolean(item?.isActive),
    };
  };

  db.platformSettings = {
    ...db.platformSettings,
    platformName: body.platformName !== undefined ? String(body.platformName).slice(0, 80) : db.platformSettings.platformName,
    tagline: body.tagline !== undefined ? String(body.tagline).slice(0, 160) : db.platformSettings.tagline,
    currency: String(body.currency || db.platformSettings.currency).trim().slice(0, 8),
    supportEmail: String(body.supportEmail ?? db.platformSettings.supportEmail).trim(),
    supportPhone: String(body.supportPhone ?? db.platformSettings.supportPhone).trim(),
    allowMemoriesUploads: body.allowMemoriesUploads !== undefined ? Boolean(body.allowMemoriesUploads) : db.platformSettings.allowMemoriesUploads,
    requireVerificationToBuy: body.requireVerificationToBuy !== undefined ? Boolean(body.requireVerificationToBuy) : Boolean(db.platformSettings.requireVerificationToBuy),
    maintenanceMode: body.maintenanceMode !== undefined ? Boolean(body.maintenanceMode) : db.platformSettings.maintenanceMode,
    maxTicketsPerOrder: body.maxTicketsPerOrder ? Math.max(1, Math.min(50, Number(body.maxTicketsPerOrder))) : db.platformSettings.maxTicketsPerOrder,
    defaultServiceFeePercent:
      body.defaultServiceFeePercent !== undefined
        ? Math.max(0, Math.min(50, Number(body.defaultServiceFeePercent) || 0))
        : db.platformSettings.defaultServiceFeePercent ?? 0,
    refundPolicyNote:
      body.refundPolicyNote !== undefined
        ? String(body.refundPolicyNote).slice(0, 600)
        : db.platformSettings.refundPolicyNote || '',
    eventApprovalRequired:
      body.eventApprovalRequired !== undefined
        ? Boolean(body.eventApprovalRequired)
        : Boolean(db.platformSettings.eventApprovalRequired),
    sessionTimeoutHours:
      body.sessionTimeoutHours !== undefined
        ? Math.max(1, Math.min(2160, Number(body.sessionTimeoutHours) || DEFAULT_SESSION_TIMEOUT_HOURS))
        : db.platformSettings.sessionTimeoutHours ?? DEFAULT_SESSION_TIMEOUT_HOURS,
    requireStrongAdminPasswords:
      body.requireStrongAdminPasswords !== undefined
        ? Boolean(body.requireStrongAdminPasswords)
        : db.platformSettings.requireStrongAdminPasswords ?? true,
    dataRetentionDays:
      body.dataRetentionDays !== undefined
        ? Math.max(30, Math.min(3650, Number(body.dataRetentionDays) || 365))
        : db.platformSettings.dataRetentionDays ?? 365,
    communityModerationRules: Array.isArray(body.communityModerationRules)
      ? body.communityModerationRules.map((r: unknown) => String(r || '').trim().slice(0, 240)).filter(Boolean).slice(0, 20)
      : db.platformSettings.communityModerationRules || [],
    privacyPolicyText:
      body.privacyPolicyText !== undefined
        ? String(body.privacyPolicyText).slice(0, 4000)
        : db.platformSettings.privacyPolicyText || '',
    termsOfServiceText:
      body.termsOfServiceText !== undefined
        ? String(body.termsOfServiceText).slice(0, 4000)
        : db.platformSettings.termsOfServiceText || '',
    typographyScale: ['compact', 'balanced', 'editorial'].includes(body.typographyScale)
      ? body.typographyScale
      : db.platformSettings.typographyScale || 'balanced',
    headingFontStyle: ['display', 'clean', 'mono'].includes(body.headingFontStyle)
      ? body.headingFontStyle
      : db.platformSettings.headingFontStyle || 'display',
    defaultThemePreset: nextDefaultTheme,
    defaultColorMode: body.defaultColorMode === 'light' ? 'light' : body.defaultColorMode === 'dark' ? 'dark' : (db.platformSettings.defaultColorMode || 'dark'),
    enabledThemes: nextEnabledThemes,
    brandAccentColor: nextBrandAccent,
    brandLogoUrl: nextLogoUrl,
    heroBannerMessage: body.heroBannerMessage !== undefined ? String(body.heroBannerMessage || '').slice(0, 200) : (db.platformSettings.heroBannerMessage || ''),
    dashboardCopy: nextDashboardCopy,
    dashboardVideoEnabled: body.dashboardVideoEnabled !== undefined ? Boolean(body.dashboardVideoEnabled) : (db.platformSettings.dashboardVideoEnabled ?? false),
    dashboardVideoUrl: body.dashboardVideoUrl !== undefined ? sanitizeEventMediaUrl(body.dashboardVideoUrl) : (db.platformSettings.dashboardVideoUrl || ''),
    dashboardVideoPosterUrl: body.dashboardVideoPosterUrl !== undefined ? sanitizeEventMediaUrl(body.dashboardVideoPosterUrl) : (db.platformSettings.dashboardVideoPosterUrl || ''),
    dashboardVideoConfig: nextDashboardVideoConfig,
    dashboardVideoLibrary: Array.isArray(body.dashboardVideoLibrary)
      ? body.dashboardVideoLibrary.map(sanitizeVideoLibraryItem).filter(Boolean)
      : (db.platformSettings.dashboardVideoLibrary || []),
    updatedAt: new Date().toISOString(),
  };

  logActivity(admin.id, admin.fullName, 'SETTINGS_UPDATED', 'settings', 'platform', 'Updated platform configuration.', {
    previousValues: { platformName: prevSettings.platformName, maintenanceMode: prevSettings.maintenanceMode, defaultThemePreset: prevSettings.defaultThemePreset },
    updatedValues: { platformName: db.platformSettings.platformName, maintenanceMode: db.platformSettings.maintenanceMode, defaultThemePreset: db.platformSettings.defaultThemePreset },
  });
  saveDatabaseSync();
  broadcastPacket({ type: 'settings:updated', settings: db.platformSettings });
  res.json({ settings: db.platformSettings });
});

app.get('/api/admin/customization/revisions', requireAuth, requirePermission(['customization.view', 'settings.view']), (_req, res) => {
  res.json({ revisions: db.settingsRevisions || [] });
});

app.post('/api/admin/customization/revisions/:id/revert', requireAuth, requirePermission(['customization.manage', 'settings.manage']), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const rev = (db.settingsRevisions || []).find((r: any) => r.id === req.params.id);
  if (!rev) return res.status(404).json({ error: 'Configuration revision not found.' });

  db.platformSettings = {
    ...db.platformSettings,
    ...rev.snapshot,
    updatedAt: new Date().toISOString(),
  };
  logActivity(admin.id, admin.fullName, 'SETTINGS_REVERTED', 'settings', rev.id, `Reverted customization & identity to snapshot from ${rev.createdAt}.`);
  saveDatabaseSync();
  broadcastPacket({ type: 'settings:updated', settings: db.platformSettings });
  res.json({ settings: db.platformSettings });
});

app.delete('/api/admin/dashboard-videos/:id', requireAuth, requirePermission(['customization.manage', 'settings.manage']), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const list = Array.isArray(db.platformSettings.dashboardVideoLibrary)
    ? db.platformSettings.dashboardVideoLibrary
    : [];
  const target = list.find((v) => v.id === req.params.id);
  if (!target) {
    return res.status(404).json({ error: 'Saved dashboard video not found.' });
  }
  const nextList = list.filter((v) => v.id !== req.params.id);
  const wasPlaying = db.platformSettings.dashboardVideoUrl === target.url;
  db.platformSettings.dashboardVideoLibrary = nextList;
  if (wasPlaying) {
    db.platformSettings.dashboardVideoUrl = '';
    db.platformSettings.dashboardVideoEnabled = false;
  }
  db.platformSettings.updatedAt = new Date().toISOString();
  logActivity(admin.id, admin.fullName, 'DASHBOARD_VIDEO_DELETED', 'settings', target.id, `Removed saved dashboard video "${target.title}".`);
  saveDatabaseSync();
  broadcastPacket({ type: 'settings:updated', settings: db.platformSettings });
  res.json({ settings: db.platformSettings });
});

// ---------------------------------------------------------------------------
// Growth, Personalization, Social Virality, Stories, Loyalty & Analytics Routes
// ---------------------------------------------------------------------------
app.post('/api/events/:id/view', (req, res) => {
  const evt = idx.eventsById.get(req.params.id);
  if (!evt) return res.status(404).json({ error: 'Event not found.' });
  evt.viewsCount = Number(evt.viewsCount || 0) + 1;
  saveDatabaseSync(false);
  res.json({ viewsCount: evt.viewsCount });
});

app.post('/api/events/:id/share', shareRateLimiter, (req, res) => {
  const evt = idx.eventsById.get(req.params.id);
  if (!evt) return res.status(404).json({ error: 'Event not found.' });
  evt.sharesCount = Number(evt.sharesCount || 0) + 1;
  let pointsAwarded = 0;
  const auth = getAuthenticatedUser(req);
  if (auth?.user) {
    if (!Array.isArray(evt.sharedByUserIds)) evt.sharedByUserIds = [];
    if (!evt.sharedByUserIds.includes(auth.user.id)) {
      evt.sharedByUserIds.push(auth.user.id);
      awardLoyaltyPoints(auth.user.id, 5);
      pointsAwarded = 5;
      broadcastToUser(auth.user.id, { type: 'user:updated', user: cleanUser(auth.user) });
    }
  }
  saveDatabaseSync();
  broadcastEventChange('updated', evt);
  res.json({ sharesCount: evt.sharesCount, pointsAwarded });
});

app.post('/api/user/wishlist/:eventId', requireAuth, (req, res) => {
  const user = (req as any).user as StoredUser;
  const evt = idx.eventsById.get(req.params.eventId);
  if (!evt) return res.status(404).json({ error: 'Event not found.' });
  if (!Array.isArray(user.savedEventIds)) user.savedEventIds = [];
  const existingIdx = user.savedEventIds.indexOf(evt.id);
  let saved = false;
  if (existingIdx >= 0) {
    user.savedEventIds.splice(existingIdx, 1);
    evt.savesCount = Math.max(0, Number(evt.savesCount || 1) - 1);
  } else {
    user.savedEventIds.push(evt.id);
    evt.savesCount = Number(evt.savesCount || 0) + 1;
    saved = true;
  }
  saveDatabaseSync();
  const cleaned = cleanUser(user);
  broadcastToUser(user.id, { type: 'user:updated', user: cleaned });
  broadcastEventChange('updated', evt);
  res.json({ saved, savedEventIds: cleaned.savedEventIds, savesCount: evt.savesCount, user: cleaned });
});

app.post('/api/user/follow-organizer', requireAuth, (req, res) => {
  const user = (req as any).user as StoredUser;
  const organizerName = String(req.body?.organizerName || '').trim().slice(0, 120);
  if (!organizerName) return res.status(400).json({ error: 'Organizer name is required.' });
  if (!Array.isArray(user.followedOrganizers)) user.followedOrganizers = [];
  const i = user.followedOrganizers.indexOf(organizerName);
  let following = false;
  if (i >= 0) {
    user.followedOrganizers.splice(i, 1);
  } else {
    user.followedOrganizers.push(organizerName);
    following = true;
  }
  saveDatabaseSync();
  const cleaned = cleanUser(user);
  broadcastToUser(user.id, { type: 'user:updated', user: cleaned });
  res.json({ following, followedOrganizers: cleaned.followedOrganizers, user: cleaned });
});

app.put('/api/user/interests', requireAuth, (req, res) => {
  const user = (req as any).user as StoredUser;
  const raw = Array.isArray(req.body?.interests) ? req.body.interests : [];
  user.interests = Array.from(
    new Set(raw.map((s: unknown) => String(s || '').trim()).filter((s: string) => s.length > 0).slice(0, 15))
  );
  saveDatabaseSync();
  const cleaned = cleanUser(user);
  broadcastToUser(user.id, { type: 'user:updated', user: cleaned });
  res.json({ interests: cleaned.interests, user: cleaned });
});

// ---------------------------------------------------------------------------
// Sponsors & Advertising Center (Non-Destructive + Real Telemetry Engine)
// ---------------------------------------------------------------------------
const VALID_SPONSOR_TIERS = new Set(['title', 'presenting', 'gold', 'partner']);
const VALID_SPONSOR_PLACEMENTS = new Set(['header_seal', 'footer_plate', 'both']);
const VALID_SPONSOR_TARGET_MODES = new Set(['all', 'events', 'categories']);
const VALID_AD_FORMATS = new Set(['landscape', 'portrait', 'square', 'banner', 'video', 'sponsored_card']);
const VALID_AD_PLACEMENTS = new Set([
  'dashboard_hero',
  'dashboard_banner',
  'explore_feed',
  'explore_between',
  'event_detail',
  'memories_feed',
  'search_results',
  'category_page',
  'notifications_area',
  'offers_showcase',
]);
const VALID_AD_LABELS = new Set(['AD', 'SPONSORED', 'PROMOTED', 'SPONSORED BY']);

function sanitizeDestinationUrl(val: unknown): string {
  const s = String(val || '').trim().slice(0, 600);
  if (!s) return '';
  if (s.startsWith('/') || s.startsWith('#') || s.startsWith('https://') || s.startsWith('http://')) {
    return s;
  }
  return '';
}

function getPublicSponsors() {
  return [...(db.sponsors || [])]
    .filter((s) => s.isActive !== false)
    .sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0));
}

function resolveSponsorsForTicket(eventId: string, category?: string) {
  const active = getPublicSponsors();
  const catLower = String(category || '').trim().toLowerCase();
  return active
    .filter((sp) => {
      const mode = sp.targetMode || 'all';
      if (mode === 'all') return true;
      if (mode === 'events') {
        return Array.isArray(sp.targetEventIds) && sp.targetEventIds.includes(eventId);
      }
      if (mode === 'categories') {
        return (
          catLower.length > 0 &&
          Array.isArray(sp.targetCategories) &&
          sp.targetCategories.some((c: string) => String(c).trim().toLowerCase() === catLower)
        );
      }
      return false;
    })
    .slice(0, 4)
    .map((sp) => ({
      sponsorId: sp.id,
      name: sp.name,
      logoUrl: sp.logoUrl,
      accentColor: sp.accentColor || '#F59E0B',
      tier: sp.tier || 'partner',
      placement: sp.placement || 'both',
      tagline: sp.tagline || '',
      promoOffer: sp.promoOffer || '',
    }));
}

function syncEventSponsorSnapshots() {
  for (const evt of db.events || []) {
    evt.sponsors = resolveSponsorsForTicket(evt.id, evt.category);
  }
}

function computeEffectiveAdStatus(ad: any): 'active' | 'paused' | 'scheduled' | 'ended' {
  if (!ad) return 'paused';
  if (ad.status === 'paused') return 'paused';
  if (ad.status === 'ended') return 'ended';

  const now = new Date();
  const todayStr = now.toISOString().split('T')[0];
  if (ad.startDate && todayStr < String(ad.startDate)) return 'scheduled';
  if (ad.endDate && todayStr > String(ad.endDate)) return 'ended';

  const impCap = Number(ad.impressionLimit || 0);
  if (impCap > 0 && Number(ad.impressions || 0) >= impCap) return 'ended';

  const clkCap = Number(ad.clickLimit || 0);
  if (clkCap > 0 && Number(ad.clicks || 0) >= clkCap) return 'ended';

  return 'active';
}

function withEffectiveAdStatus(ad: any) {
  return {
    ...ad,
    status: computeEffectiveAdStatus(ad),
  };
}

function isWithinDailyAdWindow(ad: any): boolean {
  const startH = ad.dailyStartHour;
  const endH = ad.dailyEndHour;
  if (startH === undefined || endH === undefined || startH === null || endH === null) return true;
  const h = new Date().getHours();
  if (Number(startH) <= Number(endH)) {
    return h >= Number(startH) && h <= Number(endH);
  }
  return h >= Number(startH) || h <= Number(endH);
}

function getDeliverableAds(placement?: string) {
  return (db.ads || [])
    .map(withEffectiveAdStatus)
    .filter((ad) => {
      if (ad.status !== 'active') return false;
      if (!isWithinDailyAdWindow(ad)) return false;
      if (placement && (!Array.isArray(ad.placements) || !ad.placements.includes(placement))) {
        return false;
      }
      return true;
    })
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

function buildAdAnalyticsSummary() {
  const ads = (db.ads || []).map(withEffectiveAdStatus);
  const events = Array.isArray(db.adEvents) ? db.adEvents : [];
  const pendingReports = (db.adReports || []).filter((r) => r.status === 'pending').length;

  const uniqueByAd = new Map<string, Set<string>>();
  const uniqueByPlacement = new Map<string, Set<string>>();
  const placementStats = new Map<
    string,
    { placement: string; impressions: number; clicks: number; videoViews: number }
  >();
  const dayStats = new Map<string, { date: string; impressions: number; clicks: number; videoViews: number }>();

  const globalUniqueViewers = new Set<string>();

  for (const ev of events) {
    const viewerKey = String(ev.viewerKey || ev.id);
    const adId = String(ev.adId || '');
    const placement = String(ev.placement || 'dashboard_banner');
    const day = String(ev.day || String(ev.createdAt || '').slice(0, 10));

    if (!uniqueByAd.has(adId)) uniqueByAd.set(adId, new Set());
    if (!uniqueByPlacement.has(placement)) uniqueByPlacement.set(placement, new Set());

    const pRow = placementStats.get(placement) || {
      placement,
      impressions: 0,
      clicks: 0,
      videoViews: 0,
    };
    const dRow = dayStats.get(day) || { date: day, impressions: 0, clicks: 0, videoViews: 0 };

    if (ev.eventType === 'impression') {
      globalUniqueViewers.add(viewerKey);
      uniqueByAd.get(adId)!.add(viewerKey);
      uniqueByPlacement.get(placement)!.add(viewerKey);
      pRow.impressions += 1;
      dRow.impressions += 1;
    } else if (ev.eventType === 'click') {
      pRow.clicks += 1;
      dRow.clicks += 1;
    } else if (ev.eventType === 'video_view') {
      pRow.videoViews += 1;
      dRow.videoViews += 1;
    }

    placementStats.set(placement, pRow);
    if (day) dayStats.set(day, dRow);
  }

  let totalImpressions = 0;
  let totalClicks = 0;
  let totalVideoViews = 0;
  let totalVideoCompletions = 0;
  let totalBudget = 0;
  let activeCampaigns = 0;

  const advertiserMap = new Map<
    string,
    {
      advertiserName: string;
      campaignsCount: number;
      impressions: number;
      uniqueReach: number;
      clicks: number;
      totalBudget: number;
      viewers: Set<string>;
    }
  >();

  const byCampaign = ads.map((ad) => {
    const imps = Number(ad.impressions || 0);
    const clks = Number(ad.clicks || 0);
    const vViews = Number(ad.videoViews || 0);
    const vComps = Number(ad.videoCompletions || 0);
    const reach = uniqueByAd.get(ad.id)?.size || Number(ad.uniqueReach || 0);
    const budget = Number(ad.budgetAmount || 0);

    totalImpressions += imps;
    totalClicks += clks;
    totalVideoViews += vViews;
    totalVideoCompletions += vComps;
    totalBudget += budget;
    if (ad.status === 'active') activeCampaigns += 1;

    const advName = ad.advertiserName || 'Partner Brand';
    const advCur = advertiserMap.get(advName) || {
      advertiserName: advName,
      campaignsCount: 0,
      impressions: 0,
      uniqueReach: 0,
      clicks: 0,
      totalBudget: 0,
      viewers: new Set<string>(),
    };
    advCur.campaignsCount += 1;
    advCur.impressions += imps;
    advCur.clicks += clks;
    advCur.totalBudget += budget;
    for (const v of uniqueByAd.get(ad.id) || []) advCur.viewers.add(v);
    advertiserMap.set(advName, advCur);

    return {
      id: ad.id,
      title: ad.title,
      advertiserName: advName,
      format: ad.format,
      status: ad.status,
      impressions: imps,
      uniqueReach: reach,
      clicks: clks,
      ctr: imps > 0 ? Math.round((clks / imps) * 1000) / 10 : 0,
      videoViews: vViews,
      videoCompletions: vComps,
      videoCompletionRate: vViews > 0 ? Math.round((vComps / vViews) * 1000) / 10 : 0,
      budgetAmount: budget,
      startDate: ad.startDate,
      endDate: ad.endDate,
    };
  });

  const byPlacement = Array.from(placementStats.values())
    .map((p) => ({
      placement: p.placement,
      impressions: p.impressions,
      uniqueReach: uniqueByPlacement.get(p.placement)?.size || 0,
      clicks: p.clicks,
      ctr: p.impressions > 0 ? Math.round((p.clicks / p.impressions) * 1000) / 10 : 0,
      videoViews: p.videoViews,
    }))
    .sort((a, b) => b.impressions - a.impressions);

  const byAdvertiser = Array.from(advertiserMap.values())
    .map((a) => ({
      advertiserName: a.advertiserName,
      campaignsCount: a.campaignsCount,
      impressions: a.impressions,
      uniqueReach: a.viewers.size,
      clicks: a.clicks,
      ctr: a.impressions > 0 ? Math.round((a.clicks / a.impressions) * 1000) / 10 : 0,
      totalBudget: a.totalBudget,
    }))
    .sort((a, b) => b.impressions - a.impressions);

  const byDay = Array.from(dayStats.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-14);

  return {
    totals: {
      totalCampaigns: ads.length,
      activeCampaigns,
      impressions: totalImpressions,
      uniqueReach: globalUniqueViewers.size,
      clicks: totalClicks,
      ctr: totalImpressions > 0 ? Math.round((totalClicks / totalImpressions) * 1000) / 10 : 0,
      videoViews: totalVideoViews,
      videoCompletions: totalVideoCompletions,
      videoCompletionRate:
        totalVideoViews > 0 ? Math.round((totalVideoCompletions / totalVideoViews) * 1000) / 10 : 0,
      totalBudget,
      pendingReports,
    },
    byCampaign,
    byPlacement,
    byAdvertiser,
    byDay,
  };
}

// Public & Authenticated Ad/Sponsor Delivery + Real Telemetry
app.get('/api/sponsors', (_req, res) => {
  res.json({ sponsors: getPublicSponsors() });
});

app.get('/api/ads', (req, res) => {
  const placement = req.query.placement ? String(req.query.placement) : undefined;
  res.json({ ads: getDeliverableAds(placement) });
});

app.post('/api/ads/:id/track', adTrackRateLimiter, (req, res) => {
  const ad = (db.ads || []).find((a) => a.id === req.params.id);
  if (!ad) return res.status(404).json({ error: 'Advertisement not found.' });

  const eventType = String(req.body?.eventType || '').trim();
  if (!['impression', 'click', 'video_view', 'video_complete'].includes(eventType)) {
    return res.status(400).json({ error: 'Unsupported ad tracking event type.' });
  }

  const effStatusBefore = computeEffectiveAdStatus(ad);
  if (effStatusBefore !== 'active') {
    return res.json({ tracked: false, status: effStatusBefore });
  }
  if (eventType === 'impression' && !isWithinDailyAdWindow(ad)) {
    return res.json({ tracked: false, status: effStatusBefore });
  }

  const rawPlacement = String(req.body?.placement || 'dashboard_banner').trim();
  const placement = VALID_AD_PLACEMENTS.has(rawPlacement) ? rawPlacement : 'dashboard_banner';
  const auth = getAuthenticatedUser(req);
  const viewerSeed = auth?.user?.id || String(req.body?.sessionKey || req.ip || 'anon');
  const viewerKey = sha256(`ad-viewer:${viewerSeed}`).slice(0, 16);

  if (!Array.isArray(db.adEvents)) db.adEvents = [];
  const nowIso = new Date().toISOString();
  const today = nowIso.split('T')[0];

  if (eventType === 'impression') {
    ad.impressions = Number(ad.impressions || 0) + 1;
    const seenBefore = db.adEvents.some(
      (ev) => ev.adId === ad.id && ev.eventType === 'impression' && ev.viewerKey === viewerKey
    );
    if (!seenBefore) {
      ad.uniqueReach = Number(ad.uniqueReach || 0) + 1;
    }
  } else if (eventType === 'click') {
    ad.clicks = Number(ad.clicks || 0) + 1;
  } else if (eventType === 'video_view') {
    ad.videoViews = Number(ad.videoViews || 0) + 1;
  } else if (eventType === 'video_complete') {
    ad.videoCompletions = Number(ad.videoCompletions || 0) + 1;
  }

  db.adEvents.push({
    id: 'adev-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
    adId: ad.id,
    eventType,
    placement,
    viewerKey,
    day: today,
    createdAt: nowIso,
  });

  // Cap raw granular telemetry log safely at 25,000 events while preserving aggregate counters on ad
  if (db.adEvents.length > 25000) {
    db.adEvents = db.adEvents.slice(-20000);
  }

  const nextEffective = computeEffectiveAdStatus(ad);
  if (nextEffective !== ad.status) {
    ad.status = nextEffective;
    ad.updatedAt = nowIso;
    broadcastPacket({ type: 'ads:updated', ads: getDeliverableAds() });
  }

  saveDatabaseSync(false);
  res.json({
    tracked: true,
    impressions: ad.impressions || 0,
    uniqueReach: ad.uniqueReach || 0,
    clicks: ad.clicks || 0,
    videoViews: ad.videoViews || 0,
    videoCompletions: ad.videoCompletions || 0,
    status: nextEffective,
  });
});

app.post('/api/ads/:id/report', requireAuth, (req, res) => {
  const user = (req as any).user as StoredUser;
  const ad = (db.ads || []).find((a) => a.id === req.params.id);
  if (!ad) return res.status(404).json({ error: 'Advertisement not found.' });

  const reason = String(req.body?.reason || '').trim().slice(0, 300);
  if (!reason || reason.length < 3) {
    return res.status(400).json({ error: 'Please explain why you are reporting this advertisement.' });
  }
  const placement = String(req.body?.placement || 'feed').trim().slice(0, 60);

  if (!Array.isArray(db.adReports)) db.adReports = [];
  const report = {
    id: 'adr-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
    adId: ad.id,
    adTitle: ad.title,
    advertiserName: ad.advertiserName,
    placement,
    userId: user.id,
    userName: user.fullName,
    reason,
    status: 'pending' as const,
    createdAt: new Date().toISOString(),
  };
  db.adReports.unshift(report);
  for (const adminUser of db.users.filter((u) => canAccessAdminPortal(u) && u.status === 'active')) {
    createUserNotification(
      adminUser.id,
      `Ad Reported: ${ad.title}`,
      `${user.fullName} reported "${ad.title}" (${ad.advertiserName}): ${reason}`,
      'system',
      report.id
    );
  }
  logActivity(user.id, user.fullName, 'AD_REPORTED', 'ad', ad.id, `Reported ad "${ad.title}": ${reason}`);
  saveDatabaseSync();
  broadcastToAdmins({ type: 'ad-report:created', report });
  res.status(201).json({ report });
});

// Admin Sponsors Management (Never alters historical issued ticket snapshots)
app.get('/api/admin/sponsors', requireAuth, requirePermission('sponsors.view'), (_req, res) => {
  const sponsors = [...(db.sponsors || [])].sort(
    (a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0)
  );
  res.json({ sponsors });
});

app.post('/api/admin/sponsors', requireAuth, requirePermission('sponsors.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const body = req.body || {};
  const name = String(body.name || '').trim().slice(0, 90);
  const logoUrl = sanitizeEventMediaUrl(body.logoUrl);
  if (!name) return res.status(400).json({ error: 'Sponsor brand name is required.' });
  if (!logoUrl) return res.status(400).json({ error: 'Please upload or provide a valid sponsor logo image.' });

  const tier = VALID_SPONSOR_TIERS.has(body.tier) ? body.tier : 'partner';
  const placement = VALID_SPONSOR_PLACEMENTS.has(body.placement) ? body.placement : 'both';
  const targetMode = VALID_SPONSOR_TARGET_MODES.has(body.targetMode) ? body.targetMode : 'all';
  const accentColor = sanitizeHexColor(body.accentColor) || '#F59E0B';
  const nowIso = new Date().toISOString();

  if (!Array.isArray(db.sponsors)) db.sponsors = [];
  const sponsor = {
    id: 'spn-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
    name,
    logoUrl,
    accentColor,
    tier,
    placement,
    tagline: String(body.tagline || '').trim().slice(0, 120),
    promoOffer: String(body.promoOffer || '').trim().slice(0, 140),
    websiteUrl: sanitizeDestinationUrl(body.websiteUrl),
    contactName: String(body.contactName || '').trim().slice(0, 90),
    contactEmail: String(body.contactEmail || '').trim().slice(0, 120),
    contractValue: body.contractValue !== undefined ? Math.max(0, Number(body.contractValue) || 0) : 0,
    contractStartDate: String(body.contractStartDate || '').trim().slice(0, 20),
    contractEndDate: String(body.contractEndDate || '').trim().slice(0, 20),
    agreementNotes: String(body.agreementNotes || '').trim().slice(0, 600),
    targetMode,
    targetEventIds: Array.isArray(body.targetEventIds)
      ? body.targetEventIds.map((x: unknown) => String(x)).filter(Boolean)
      : [],
    targetCategories: Array.isArray(body.targetCategories)
      ? body.targetCategories.map((x: unknown) => String(x)).filter(Boolean)
      : [],
    isActive: body.isActive !== false,
    sortOrder: Number(body.sortOrder ?? db.sponsors.length + 1),
    createdBy: admin.id,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  db.sponsors.push(sponsor);
  syncEventSponsorSnapshots();
  logActivity(admin.id, admin.fullName, 'SPONSOR_CREATED', 'sponsor', sponsor.id, `Added ticket sponsor "${sponsor.name}" (${sponsor.tier}).`, {
    updatedValues: { name: sponsor.name, tier: sponsor.tier, contractValue: sponsor.contractValue },
  });
  saveDatabaseSync();
  broadcastPacket({ type: 'sponsors:updated', sponsors: getPublicSponsors() });
  res.status(201).json({ sponsor });
});

app.put('/api/admin/sponsors/:id', requireAuth, requirePermission('sponsors.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const sponsor = (db.sponsors || []).find((s) => s.id === req.params.id);
  if (!sponsor) return res.status(404).json({ error: 'Sponsor not found.' });

  const prev = { name: sponsor.name, tier: sponsor.tier, isActive: sponsor.isActive, contractValue: sponsor.contractValue || 0 };
  const body = req.body || {};
  if (body.name !== undefined) {
    const cleanName = String(body.name || '').trim().slice(0, 90);
    if (!cleanName) return res.status(400).json({ error: 'Sponsor name cannot be empty.' });
    sponsor.name = cleanName;
  }
  if (body.logoUrl !== undefined) {
    const safeLogo = sanitizeEventMediaUrl(body.logoUrl);
    if (!safeLogo) return res.status(400).json({ error: 'Valid sponsor logo URL is required.' });
    sponsor.logoUrl = safeLogo;
  }
  if (body.accentColor !== undefined) {
    sponsor.accentColor = sanitizeHexColor(body.accentColor) || sponsor.accentColor || '#F59E0B';
  }
  if (body.tier !== undefined && VALID_SPONSOR_TIERS.has(body.tier)) sponsor.tier = body.tier;
  if (body.placement !== undefined && VALID_SPONSOR_PLACEMENTS.has(body.placement)) sponsor.placement = body.placement;
  if (body.targetMode !== undefined && VALID_SPONSOR_TARGET_MODES.has(body.targetMode)) sponsor.targetMode = body.targetMode;
  if (body.tagline !== undefined) sponsor.tagline = String(body.tagline || '').trim().slice(0, 120);
  if (body.promoOffer !== undefined) sponsor.promoOffer = String(body.promoOffer || '').trim().slice(0, 140);
  if (body.websiteUrl !== undefined) sponsor.websiteUrl = sanitizeDestinationUrl(body.websiteUrl);
  if (body.contactName !== undefined) sponsor.contactName = String(body.contactName || '').trim().slice(0, 90);
  if (body.contactEmail !== undefined) sponsor.contactEmail = String(body.contactEmail || '').trim().slice(0, 120);
  if (body.contractValue !== undefined) sponsor.contractValue = Math.max(0, Number(body.contractValue) || 0);
  if (body.contractStartDate !== undefined) sponsor.contractStartDate = String(body.contractStartDate || '').trim().slice(0, 20);
  if (body.contractEndDate !== undefined) sponsor.contractEndDate = String(body.contractEndDate || '').trim().slice(0, 20);
  if (body.agreementNotes !== undefined) sponsor.agreementNotes = String(body.agreementNotes || '').trim().slice(0, 600);
  if (Array.isArray(body.targetEventIds)) {
    sponsor.targetEventIds = body.targetEventIds.map((x: unknown) => String(x)).filter(Boolean);
  }
  if (Array.isArray(body.targetCategories)) {
    sponsor.targetCategories = body.targetCategories.map((x: unknown) => String(x)).filter(Boolean);
  }
  if (body.isActive !== undefined) sponsor.isActive = Boolean(body.isActive);
  if (body.sortOrder !== undefined) sponsor.sortOrder = Number(body.sortOrder || 0);
  sponsor.updatedAt = new Date().toISOString();

  syncEventSponsorSnapshots();
  logActivity(admin.id, admin.fullName, 'SPONSOR_UPDATED', 'sponsor', sponsor.id, `Updated sponsor "${sponsor.name}" (previously issued tickets remain unchanged).`, {
    previousValues: prev,
    updatedValues: { name: sponsor.name, tier: sponsor.tier, isActive: sponsor.isActive, contractValue: sponsor.contractValue || 0 },
  });
  saveDatabaseSync();
  broadcastPacket({ type: 'sponsors:updated', sponsors: getPublicSponsors() });
  res.json({ sponsor });
});

app.delete('/api/admin/sponsors/:id', requireAuth, requirePermission('sponsors.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const list = db.sponsors || [];
  const i = list.findIndex((s) => s.id === req.params.id);
  if (i === -1) return res.status(404).json({ error: 'Sponsor not found.' });
  const [removed] = list.splice(i, 1);
  syncEventSponsorSnapshots();
  logActivity(admin.id, admin.fullName, 'SPONSOR_DELETED', 'sponsor', removed.id, `Removed sponsor "${removed.name}" (historical ticket passes preserved).`, {
    previousValues: { name: removed.name, tier: removed.tier },
  });
  saveDatabaseSync();
  broadcastPacket({ type: 'sponsors:updated', sponsors: getPublicSponsors() });
  res.json({ success: true });
});

// Admin Advertising Center CRUD, Status & Real Analytics
app.get('/api/admin/ads', requireAuth, requirePermission('ads.view'), (_req, res) => {
  const ads = [...(db.ads || [])]
    .map(withEffectiveAdStatus)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  res.json({ ads });
});

app.post('/api/admin/ads', requireAuth, requirePermission('ads.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const body = req.body || {};
  const advertiserName = String(body.advertiserName || '').trim().slice(0, 90);
  const title = String(body.title || '').trim().slice(0, 120);
  const headline = String(body.headline || '').trim().slice(0, 140);
  const description = String(body.description || '').trim().slice(0, 320);
  const ctaLabel = String(body.ctaLabel || 'Learn More').trim().slice(0, 40) || 'Learn More';
  const linkedEventId = body.linkedEventId ? String(body.linkedEventId).trim() : '';
  const destinationUrl =
    sanitizeDestinationUrl(body.destinationUrl) ||
    (linkedEventId ? `#/explore?event=${encodeURIComponent(linkedEventId)}` : '');

  const format = VALID_AD_FORMATS.has(body.format) ? body.format : 'landscape';
  const mediaType = format === 'video' || body.mediaType === 'video' ? 'video' : 'image';
  const mediaUrl = sanitizeEventMediaUrl(body.mediaUrl);
  const posterUrl = sanitizeEventMediaUrl(body.posterUrl);
  const brandLogoUrl = sanitizeEventMediaUrl(body.brandLogoUrl);

  if (!advertiserName || !title || !headline) {
    return res.status(400).json({ error: 'Advertiser brand name, campaign title, and headline are required.' });
  }
  if (!mediaUrl) {
    return res.status(400).json({ error: 'Please upload or provide valid advertisement media (image or video).' });
  }
  if (!destinationUrl) {
    return res.status(400).json({ error: 'Please provide a destination URL or select a promoted event.' });
  }

  const placements = (Array.isArray(body.placements) ? body.placements : [])
    .map((p: unknown) => String(p))
    .filter((p: string) => VALID_AD_PLACEMENTS.has(p));
  if (placements.length === 0) {
    return res.status(400).json({ error: 'Select at least one advertising placement.' });
  }

  const startDate = String(body.startDate || new Date().toISOString().split('T')[0]).trim();
  const endDate = String(body.endDate || addDaysIso(30)).trim();
  if (endDate < startDate) {
    return res.status(400).json({ error: 'Campaign end date cannot be earlier than start date.' });
  }

  const labelType = VALID_AD_LABELS.has(body.labelType) ? body.labelType : 'SPONSORED';
  const manualStatus = body.status === 'paused' ? 'paused' : 'active';
  const nowIso = new Date().toISOString();

  if (!Array.isArray(db.ads)) db.ads = [];
  const ad: any = {
    id: 'ad-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
    advertiserName,
    advertiserContact: String(body.advertiserContact || '').trim().slice(0, 120),
    brandLogoUrl,
    accentColor: sanitizeHexColor(body.accentColor) || '#F59E0B',
    title,
    headline,
    description,
    ctaLabel,
    destinationUrl,
    linkedEventId,
    format,
    mediaType,
    mediaUrl,
    posterUrl,
    placements,
    labelType,
    startDate,
    endDate,
    dailyStartHour: body.dailyStartHour !== undefined && body.dailyStartHour !== '' ? Math.max(0, Math.min(23, Number(body.dailyStartHour))) : undefined,
    dailyEndHour: body.dailyEndHour !== undefined && body.dailyEndHour !== '' ? Math.max(0, Math.min(23, Number(body.dailyEndHour))) : undefined,
    status: manualStatus,
    impressionLimit: body.impressionLimit ? Math.max(0, Number(body.impressionLimit)) : undefined,
    clickLimit: body.clickLimit ? Math.max(0, Number(body.clickLimit)) : undefined,
    budgetAmount: body.budgetAmount ? Math.max(0, Number(body.budgetAmount)) : 0,
    budgetCurrency: String(body.budgetCurrency || db.platformSettings.currency || 'ETB').slice(0, 8),
    impressions: 0,
    uniqueReach: 0,
    clicks: 0,
    videoViews: 0,
    videoCompletions: 0,
    createdBy: admin.id,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  ad.status = computeEffectiveAdStatus(ad);

  db.ads.unshift(ad);
  logActivity(admin.id, admin.fullName, 'AD_CAMPAIGN_CREATED', 'ad', ad.id, `Published "${ad.title}" for ${ad.advertiserName}.`);
  saveDatabaseSync();
  broadcastPacket({ type: 'ads:updated', ads: getDeliverableAds() });
  res.status(201).json({ ad });
});

app.put('/api/admin/ads/:id', requireAuth, requirePermission('ads.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const ad = (db.ads || []).find((a) => a.id === req.params.id);
  if (!ad) return res.status(404).json({ error: 'Ad campaign not found.' });

  const body = req.body || {};
  if (body.advertiserName !== undefined) ad.advertiserName = String(body.advertiserName || '').trim().slice(0, 90) || ad.advertiserName;
  if (body.advertiserContact !== undefined) ad.advertiserContact = String(body.advertiserContact || '').trim().slice(0, 120);
  if (body.brandLogoUrl !== undefined) ad.brandLogoUrl = sanitizeEventMediaUrl(body.brandLogoUrl);
  if (body.accentColor !== undefined) ad.accentColor = sanitizeHexColor(body.accentColor) || ad.accentColor || '#F59E0B';
  if (body.title !== undefined) ad.title = String(body.title || '').trim().slice(0, 120) || ad.title;
  if (body.headline !== undefined) ad.headline = String(body.headline || '').trim().slice(0, 140) || ad.headline;
  if (body.description !== undefined) ad.description = String(body.description || '').trim().slice(0, 320);
  if (body.ctaLabel !== undefined) ad.ctaLabel = String(body.ctaLabel || 'Learn More').trim().slice(0, 40) || 'Learn More';
  if (body.linkedEventId !== undefined) ad.linkedEventId = String(body.linkedEventId || '').trim();
  if (body.destinationUrl !== undefined) {
    const dest = sanitizeDestinationUrl(body.destinationUrl);
    if (!dest && !ad.linkedEventId) {
      return res.status(400).json({ error: 'Valid destination URL or linked event is required.' });
    }
    ad.destinationUrl = dest || `#/explore?event=${encodeURIComponent(ad.linkedEventId)}`;
  }
  if (body.format !== undefined && VALID_AD_FORMATS.has(body.format)) ad.format = body.format;
  if (body.mediaType !== undefined) ad.mediaType = body.mediaType === 'video' ? 'video' : 'image';
  if (body.mediaUrl !== undefined) {
    const safeM = sanitizeEventMediaUrl(body.mediaUrl);
    if (!safeM) return res.status(400).json({ error: 'Valid advertisement media URL is required.' });
    ad.mediaUrl = safeM;
  }
  if (body.posterUrl !== undefined) ad.posterUrl = sanitizeEventMediaUrl(body.posterUrl);
  if (Array.isArray(body.placements)) {
    const cleanedP = body.placements.map((p: unknown) => String(p)).filter((p: string) => VALID_AD_PLACEMENTS.has(p));
    if (cleanedP.length === 0) return res.status(400).json({ error: 'At least one placement must be selected.' });
    ad.placements = cleanedP;
  }
  if (body.labelType !== undefined && VALID_AD_LABELS.has(body.labelType)) ad.labelType = body.labelType;
  if (body.startDate !== undefined) ad.startDate = String(body.startDate || '').trim() || ad.startDate;
  if (body.endDate !== undefined) ad.endDate = String(body.endDate || '').trim() || ad.endDate;
  if (ad.endDate < ad.startDate) {
    return res.status(400).json({ error: 'End date cannot be earlier than start date.' });
  }
  if (body.dailyStartHour !== undefined) {
    ad.dailyStartHour = body.dailyStartHour === '' || body.dailyStartHour === null ? undefined : Math.max(0, Math.min(23, Number(body.dailyStartHour)));
  }
  if (body.dailyEndHour !== undefined) {
    ad.dailyEndHour = body.dailyEndHour === '' || body.dailyEndHour === null ? undefined : Math.max(0, Math.min(23, Number(body.dailyEndHour)));
  }
  if (body.impressionLimit !== undefined) {
    ad.impressionLimit = body.impressionLimit ? Math.max(0, Number(body.impressionLimit)) : undefined;
  }
  if (body.clickLimit !== undefined) {
    ad.clickLimit = body.clickLimit ? Math.max(0, Number(body.clickLimit)) : undefined;
  }
  if (body.budgetAmount !== undefined) ad.budgetAmount = Math.max(0, Number(body.budgetAmount || 0));
  if (body.status !== undefined && ['active', 'paused', 'scheduled', 'ended'].includes(body.status)) {
    ad.status = body.status;
  }
  ad.status = computeEffectiveAdStatus(ad);
  ad.updatedAt = new Date().toISOString();

  logActivity(admin.id, admin.fullName, 'AD_CAMPAIGN_UPDATED', 'ad', ad.id, `Updated ad campaign "${ad.title}".`);
  saveDatabaseSync();
  broadcastPacket({ type: 'ads:updated', ads: getDeliverableAds() });
  res.json({ ad });
});

app.patch('/api/admin/ads/:id/status', requireAuth, requirePermission('ads.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const ad = (db.ads || []).find((a) => a.id === req.params.id);
  if (!ad) return res.status(404).json({ error: 'Ad campaign not found.' });

  const requested = String(req.body?.status || '').trim();
  if (!['active', 'paused', 'ended'].includes(requested)) {
    return res.status(400).json({ error: 'Status must be active, paused, or ended.' });
  }
  ad.status = requested;
  if (requested === 'active') {
    ad.status = computeEffectiveAdStatus({ ...ad, status: 'active' });
  }
  ad.updatedAt = new Date().toISOString();
  logActivity(admin.id, admin.fullName, 'AD_STATUS_CHANGED', 'ad', ad.id, `Set "${ad.title}" status to ${ad.status}.`);
  saveDatabaseSync();
  broadcastPacket({ type: 'ads:updated', ads: getDeliverableAds() });
  res.json({ ad });
});

app.delete('/api/admin/ads/:id', requireAuth, requirePermission('ads.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const list = db.ads || [];
  const i = list.findIndex((a) => a.id === req.params.id);
  if (i === -1) return res.status(404).json({ error: 'Ad campaign not found.' });
  const [removed] = list.splice(i, 1);
  logActivity(admin.id, admin.fullName, 'AD_CAMPAIGN_DELETED', 'ad', removed.id, `Deleted ad campaign "${removed.title}".`);
  saveDatabaseSync();
  broadcastPacket({ type: 'ads:updated', ads: getDeliverableAds() });
  res.json({ success: true });
});

app.get('/api/admin/ads/analytics', requireAuth, requirePermission(['ads.view', 'analytics.view']), (_req, res) => {
  res.json(buildAdAnalyticsSummary());
});

app.get('/api/admin/ad-reports', requireAuth, requirePermission(['ads.view', 'ads.moderate']), (_req, res) => {
  const reports = [...(db.adReports || [])].sort((a, b) =>
    String(b.createdAt).localeCompare(String(a.createdAt))
  );
  res.json({ reports });
});

app.put('/api/admin/ad-reports/:id', requireAuth, requirePermission('ads.moderate'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const report = (db.adReports || []).find((r) => r.id === req.params.id);
  if (!report) return res.status(404).json({ error: 'Ad report not found.' });

  const action = String(req.body?.action || '').trim();
  if (!['dismiss', 'pause_ad', 'review'].includes(action)) {
    return res.status(400).json({ error: 'Action must be dismiss, pause_ad, or review.' });
  }
  const nowIso = new Date().toISOString();
  report.status = action === 'dismiss' ? 'dismissed' : 'reviewed';
  report.reviewedAt = nowIso;
  report.reviewedBy = admin.fullName;

  if (action === 'pause_ad') {
    const ad = (db.ads || []).find((a) => a.id === report.adId);
    if (ad) {
      ad.status = 'paused';
      ad.updatedAt = nowIso;
      broadcastPacket({ type: 'ads:updated', ads: getDeliverableAds() });
    }
  }
  logActivity(admin.id, admin.fullName, 'AD_REPORT_HANDLED', 'ad_report', report.id, `Action "${action}" applied to report for "${report.adTitle}".`);
  saveDatabaseSync();
  res.json({ report });
});

app.get('/api/admin/growth-analytics', requireAuth, requirePermission(['analytics.view', 'overview.view']), (_req, res) => {
  const now = Date.now();
  const dayMs = 86400000;
  let dau = 0;
  let wau = 0;
  let mau = 0;
  let referralSignups = 0;

  for (const u of db.users) {
    const lastMs = Date.parse(u.lastActiveAt || u.createdAt || '');
    if (!isNaN(lastMs)) {
      const age = now - lastMs;
      if (age <= dayMs) dau += 1;
      if (age <= 7 * dayMs) wau += 1;
      if (age <= 30 * dayMs) mau += 1;
    }
    if (u.referredByUserId) referralSignups += 1;
  }

  const approvedOrders = db.orders.filter((o) => o.status === 'approved');
  const buyerOrderCounts = new Map<string, number>();
  let referralConversions = 0;
  for (const o of approvedOrders) {
    buyerOrderCounts.set(o.userId, (buyerOrderCounts.get(o.userId) || 0) + 1);
    const buyer = idx.usersById.get(o.userId);
    if (buyer?.referredByUserId) referralConversions += 1;
  }
  const totalBuyers = buyerOrderCounts.size;
  const repeatBuyers = Array.from(buyerOrderCounts.values()).filter((c) => c >= 2).length;
  const repeatBuyerRate = totalBuyers > 0 ? Math.round((repeatBuyers / totalBuyers) * 100) : 0;

  let totalEventViews = 0;
  let totalEventShares = 0;
  let totalSavedEvents = 0;
  let estimatedCommissionRevenue = 0;

  const orgMap = new Map<string, { organizerName: string; eventsCount: number; ticketsSold: number; followers: number; revenue: number }>();
  const followerCounts = new Map<string, number>();
  for (const u of db.users) {
    for (const org of u.followedOrganizers || []) {
      followerCounts.set(org, (followerCounts.get(org) || 0) + 1);
    }
  }

  const topEvents = db.events.map((e) => {
    const views = Number(e.viewsCount || 0);
    const shares = Number(e.sharesCount || 0);
    const saves = Number(e.savesCount || 0);
    const sold = Number(e.soldTickets || 0);
    totalEventViews += views;
    totalEventShares += shares;
    totalSavedEvents += saves;

    const evtRevenue = approvedOrders
      .filter((o) => o.eventId === e.id)
      .reduce((s, o) => s + Number(o.totalAmount || 0), 0);
    const feePct = Number(e.serviceFeePercent || 0);
    estimatedCommissionRevenue += Math.round((evtRevenue * feePct) / 100);

    const orgName = e.organizerName || 'TEAM DYNAMIC';
    const curOrg = orgMap.get(orgName) || {
      organizerName: orgName,
      eventsCount: 0,
      ticketsSold: 0,
      followers: followerCounts.get(orgName) || 0,
      revenue: 0,
    };
    curOrg.eventsCount += 1;
    curOrg.ticketsSold += sold;
    curOrg.revenue += evtRevenue;
    orgMap.set(orgName, curOrg);

    return {
      id: e.id,
      title: e.title,
      category: e.category,
      views,
      saves,
      shares,
      sold,
      conversionRate: views > 0 ? Math.round((sold / views) * 1000) / 10 : 0,
    };
  });

  topEvents.sort((a, b) => (b.sold * 3 + b.views) - (a.sold * 3 + a.views));
  const topOrganizers = Array.from(orgMap.values()).sort((a, b) => b.revenue - a.revenue || b.ticketsSold - a.ticketsSold);

  const loyaltyLeaderboard = [...db.users]
    .map((u) => {
      const pts = Number(u.loyaltyPoints || 0);
      const tier = pts >= 1000 ? 'VIP Patron' : pts >= 500 ? 'Gold Circle' : pts >= 150 ? 'Insider' : 'Member';
      return {
        userId: u.id,
        fullName: u.fullName,
        username: u.username,
        points: pts,
        tier,
        referrals: Number(u.referralCount || 0),
      };
    })
    .sort((a, b) => b.points - a.points)
    .slice(0, 10);

  const viewToOrderConversionRate =
    totalEventViews > 0 ? Math.round((approvedOrders.length / totalEventViews) * 1000) / 10 : 0;

  const activeAdsCount = (db.ads || []).filter((a) => computeEffectiveAdStatus(a) === 'active').length;
  const totalAdImpressions = (db.ads || []).reduce((s, a) => s + Number(a.impressions || 0), 0);

  res.json({
    dau,
    wau,
    mau,
    totalRegistrations: db.users.length,
    repeatBuyerRate,
    totalEventViews,
    totalEventShares,
    totalSavedEvents,
    viewToOrderConversionRate,
    referralConversions,
    referralSignups,
    activeAdsCount,
    totalAdImpressions,
    campaignsSent: (db.campaigns || []).length,
    estimatedCommissionRevenue,
    topEvents: topEvents.slice(0, 8),
    topOrganizers: topOrganizers.slice(0, 6),
    loyaltyLeaderboard,
  });
});

app.get('/api/admin/campaigns', requireAuth, requirePermission('notifications.view'), (_req, res) => {
  const campaigns = [...(db.campaigns || [])].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  res.json({ campaigns });
});

app.post('/api/admin/campaigns', requireAuth, requirePermission('notifications.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const { title, type, targetSegment, targetInterests, subject, message, promoEventId } = req.body || {};
  if (!title || !subject || !message) {
    return res.status(400).json({ error: 'Campaign title, subject, and message are required.' });
  }

  const seg = ['all', 'interests', 'inactive', 'ticket-holders', 'high-loyalty'].includes(targetSegment)
    ? targetSegment
    : 'all';
  const interestList: string[] = Array.isArray(targetInterests) ? targetInterests.map((s: unknown) => String(s)) : [];
  const promoEvt = promoEventId ? idx.eventsById.get(String(promoEventId)) : undefined;

  const weekAgoMs = Date.now() - 7 * 86400000;
  const ticketHolderIds = new Set(db.tickets.filter((t) => t.status !== 'cancelled').map((t) => t.userId));

  const recipients = db.users.filter((u) => {
    if (u.status !== 'active') return false;
    if (seg === 'all') return true;
    if (seg === 'ticket-holders') return ticketHolderIds.has(u.id);
    if (seg === 'high-loyalty') return Number(u.loyaltyPoints || 0) >= 150;
    if (seg === 'inactive') {
      const lastMs = Date.parse(u.lastActiveAt || u.createdAt || '');
      return !isNaN(lastMs) && lastMs < weekAgoMs;
    }
    if (seg === 'interests') {
      if (interestList.length === 0) return (u.interests || []).length > 0;
      return (u.interests || []).some((i) => interestList.includes(i));
    }
    return true;
  });

  const nowIso = new Date().toISOString();
  const campaign = {
    id: 'cmp-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
    title: String(title).trim().slice(0, 120),
    type: ['launch', 'early-bird', 'reminder', 'referral', 'loyalty', 're-engagement'].includes(type) ? type : 'launch',
    targetSegment: seg,
    targetInterests: interestList,
    subject: String(subject).trim().slice(0, 160),
    message: String(message).trim().slice(0, 1500),
    promoEventId: promoEvt?.id,
    promoEventTitle: promoEvt?.title,
    sentCount: recipients.length,
    status: 'sent' as const,
    createdBy: admin.id,
    createdByName: admin.fullName,
    createdAt: nowIso,
  };

  if (!Array.isArray(db.campaigns)) db.campaigns = [];
  db.campaigns.unshift(campaign);

  for (const r of recipients) {
    createUserNotification(
      r.id,
      campaign.subject,
      campaign.message,
      promoEvt ? 'event' : 'announcement',
      promoEvt?.id || campaign.id
    );
  }

  logActivity(
    admin.id,
    admin.fullName,
    'CAMPAIGN_LAUNCHED',
    'campaign',
    campaign.id,
    `Sent "${campaign.title}" (${campaign.targetSegment}) to ${recipients.length} member(s).`
  );
  saveDatabaseSync();
  res.status(201).json({ campaign, recipientCount: recipients.length });
});

// Admin Notification Templates & Scheduled Notifications
app.get('/api/admin/notifications/templates', requireAuth, requirePermission('notifications.view'), (_req, res) => {
  res.json({ templates: db.notificationTemplates || [] });
});

app.post('/api/admin/notifications/templates', requireAuth, requirePermission('notifications.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const { name, category, subject, message, targetSegment } = req.body || {};
  if (!name || !subject || !message) {
    return res.status(400).json({ error: 'Template name, subject, and message are required.' });
  }
  const nowIso = new Date().toISOString();
  const tpl = {
    id: 'tpl-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
    name: String(name).trim().slice(0, 80),
    category: ['event', 'payment', 'ticket', 'announcement', 'system'].includes(category) ? category : 'announcement',
    subject: String(subject).trim().slice(0, 160),
    message: String(message).trim().slice(0, 1500),
    targetSegment: ['all', 'interests', 'inactive', 'ticket-holders', 'high-loyalty'].includes(targetSegment) ? targetSegment : 'all',
    createdBy: admin.id,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  if (!Array.isArray(db.notificationTemplates)) db.notificationTemplates = [];
  db.notificationTemplates.unshift(tpl);
  logActivity(admin.id, admin.fullName, 'NOTIFICATION_TEMPLATE_CREATED', 'notification', tpl.id, `Created notification template "${tpl.name}".`);
  saveDatabaseSync();
  res.status(201).json({ template: tpl });
});

app.delete('/api/admin/notifications/templates/:id', requireAuth, requirePermission('notifications.manage'), (req, res) => {
  const list = db.notificationTemplates || [];
  const i = list.findIndex((t: any) => t.id === req.params.id);
  if (i === -1) return res.status(404).json({ error: 'Template not found.' });
  list.splice(i, 1);
  saveDatabaseSync();
  res.json({ success: true });
});

app.get('/api/admin/notifications/scheduled', requireAuth, requirePermission('notifications.view'), (_req, res) => {
  const scheduled = [...(db.scheduledNotifications || [])].sort((a, b) => String(a.scheduledFor).localeCompare(String(b.scheduledFor)));
  res.json({ scheduled });
});

app.post('/api/admin/notifications/scheduled', requireAuth, requirePermission('notifications.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const { title, subject, message, type, priority, targetSegment, promoEventId, scheduledFor } = req.body || {};
  if (!title || !message || !scheduledFor) {
    return res.status(400).json({ error: 'Title, message, and scheduled date/time are required.' });
  }
  const ts = Date.parse(String(scheduledFor));
  if (isNaN(ts)) return res.status(400).json({ error: 'Invalid schedule timestamp.' });
  const item = {
    id: 'snotif-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
    title: String(title).trim().slice(0, 140),
    subject: String(subject || title).trim().slice(0, 160),
    message: String(message).trim().slice(0, 1500),
    type: type === 'campaign' ? 'campaign' : 'announcement',
    priority: ['normal', 'important', 'urgent'].includes(priority) ? priority : 'normal',
    targetSegment: ['all', 'interests', 'inactive', 'ticket-holders', 'high-loyalty'].includes(targetSegment) ? targetSegment : 'all',
    promoEventId: promoEventId ? String(promoEventId) : undefined,
    scheduledFor: new Date(ts).toISOString(),
    status: 'scheduled',
    createdBy: admin.id,
    createdByName: admin.fullName,
    createdAt: new Date().toISOString(),
  };
  if (!Array.isArray(db.scheduledNotifications)) db.scheduledNotifications = [];
  db.scheduledNotifications.unshift(item);
  logActivity(admin.id, admin.fullName, 'NOTIFICATION_SCHEDULED', 'notification', item.id, `Scheduled ${item.type} "${item.title}" for ${item.scheduledFor}.`);
  saveDatabaseSync();
  res.status(201).json({ scheduledNotification: item });
});

app.post('/api/admin/notifications/scheduled/:id/cancel', requireAuth, requirePermission('notifications.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const item = (db.scheduledNotifications || []).find((s: any) => s.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Scheduled notification not found.' });
  if (item.status === 'sent') return res.status(409).json({ error: 'This scheduled broadcast has already been sent.' });
  item.status = 'cancelled';
  logActivity(admin.id, admin.fullName, 'NOTIFICATION_SCHEDULE_CANCELLED', 'notification', item.id, `Cancelled scheduled broadcast "${item.title}".`);
  saveDatabaseSync();
  res.json({ scheduledNotification: item });
});

// Admin Media & Content Library Inventory
function inferMediaCategory(
  url: string
):
  | 'posters'
  | 'videos'
  | 'sponsors'
  | 'ads'
  | 'memories'
  | 'proofs'
  | 'payment-qr'
  | 'avatars'
  | 'documents'
  | 'audio'
  | 'other' {
  if (url.includes('/posters/')) return 'posters';
  if (url.includes('/videos/')) return 'videos';
  if (url.includes('/sponsors/')) return 'sponsors';
  if (url.includes('/ads/')) return 'ads';
  if (url.includes('/memories/')) return 'memories';
  if (url.includes('/proofs/')) return 'proofs';
  if (url.includes('/payment-qr/')) return 'payment-qr';
  if (url.includes('/avatars/')) return 'avatars';
  if (url.includes('/documents/')) return 'documents';
  if (url.includes('/audio/')) return 'audio';
  return 'other';
}

function inferMimeFromUrl(url: string): string {
  const lower = url.toLowerCase();
  if (lower.endsWith('.mp4') || lower.endsWith('.m4v')) return 'video/mp4';
  if (lower.endsWith('.webm')) return 'video/webm';
  if (lower.endsWith('.mov')) return 'video/quicktime';
  if (lower.endsWith('.mkv')) return 'video/x-matroska';
  if (lower.endsWith('.avi')) return 'video/x-msvideo';
  if (lower.endsWith('.ogv')) return 'video/ogg';
  if (lower.endsWith('.3gp')) return 'video/3gpp';
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.aac')) return 'audio/aac';
  if (lower.endsWith('.m4a')) return 'audio/mp4';
  if (lower.endsWith('.flac')) return 'audio/flac';
  if (lower.endsWith('.ogg')) return 'audio/ogg';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.doc')) return 'application/msword';
  if (lower.endsWith('.docx')) return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  if (lower.endsWith('.xls')) return 'application/vnd.ms-excel';
  if (lower.endsWith('.xlsx')) return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  if (lower.endsWith('.ppt')) return 'application/vnd.ms-powerpoint';
  if (lower.endsWith('.pptx')) return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
  if (lower.endsWith('.zip')) return 'application/zip';
  if (lower.endsWith('.txt')) return 'text/plain';
  if (lower.endsWith('.csv')) return 'text/csv';
  return 'application/octet-stream';
}

function collectUnifiedMediaAssets() {
  const map = new Map<string, any>();
  const archivedSet = new Set(db.archivedMediaUrls || []);

  const ensureAsset = (
    url: string,
    partial?: { sizeBytes?: number; recordedAt?: string; sha256?: string; originalName?: string }
  ) => {
    if (!url || !url.startsWith('/uploads/')) return null;
    if (!map.has(url)) {
      const filename = url.split('/').pop() || url;
      map.set(url, {
        id: sha256(url).slice(0, 16),
        url,
        category: inferMediaCategory(url),
        filename,
        originalName: partial?.originalName || filename,
        sizeBytes: partial?.sizeBytes || 0,
        mimeType: inferMimeFromUrl(url),
        sha256: partial?.sha256,
        referencedBy: [] as string[],
        isArchived: archivedSet.has(url),
        recordedAt: partial?.recordedAt || new Date().toISOString(),
      });
    } else {
      const existing = map.get(url);
      if (partial?.sizeBytes && !existing.sizeBytes) existing.sizeBytes = partial.sizeBytes;
      if (partial?.sha256 && !existing.sha256) existing.sha256 = partial.sha256;
      if (partial?.originalName && !existing.originalName) existing.originalName = partial.originalName;
    }
    return map.get(url);
  };

  for (const a of db.mediaAssets || []) {
    const meta = a as any;
    ensureAsset(a.url, {
      sizeBytes: a.size,
      recordedAt: a.recordedAt,
      sha256: meta.sha256,
      originalName: meta.originalName,
    });
  }

  // Scan UPLOADS_ROOT on disk so mirrored/existing files appear even without mediaAssets row
  const folders = [
    'posters',
    'videos',
    'sponsors',
    'ads',
    'memories',
    'proofs',
    'payment-qr',
    'avatars',
    'documents',
    'audio',
  ];
  for (const folder of folders) {
    const dir = path.join(UPLOADS_ROOT, folder);
    if (!fs.existsSync(dir)) continue;
    try {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (!entry.isFile()) continue;
        const full = path.join(dir, entry.name);
        const stat = fs.statSync(full);
        ensureAsset(`/uploads/${folder}/${entry.name}`, {
          sizeBytes: stat.size,
          recordedAt: stat.mtime.toISOString(),
        });
      }
    } catch {
      // ignore unreadable folder
    }
  }

  const addRef = (url: string | undefined, label: string) => {
    if (!url) return;
    const item = map.get(url);
    if (item && !item.referencedBy.includes(label)) {
      item.referencedBy.push(label);
    }
  };

  for (const e of db.events || []) {
    addRef(e.posterUrl, `Event: ${e.title}`);
    addRef(e.videoUrl, `Event Video: ${e.title}`);
  }
  for (const s of db.sponsors || []) addRef(s.logoUrl, `Sponsor: ${s.name}`);
  for (const a of db.ads || []) {
    addRef(a.mediaUrl, `Ad: ${a.title}`);
    addRef(a.posterUrl, `Ad Poster: ${a.title}`);
    addRef(a.brandLogoUrl, `Ad Brand: ${a.advertiserName}`);
  }
  for (const m of db.memories || []) addRef(m.mediaUrl, `Memory by ${m.userName}`);
  for (const o of db.orders || []) addRef(o.proofUrl, `Order: ${o.orderNumber}`);
  for (const pm of db.paymentMethods || []) addRef(pm.qrImageUrl, `Payment QR: ${pm.name}`);
  for (const u of db.users || []) addRef(u.avatar, `Avatar: @${u.username}`);
  addRef(db.platformSettings.brandLogoUrl, 'Platform Brand Logo');
  addRef(db.platformSettings.dashboardVideoUrl, 'Dashboard Hero Video');
  addRef(db.platformSettings.dashboardVideoPosterUrl, 'Dashboard Video Poster');
  for (const v of db.platformSettings.dashboardVideoLibrary || []) {
    addRef(v.url, `Hero Video Library: ${v.title}`);
  }

  const assets = Array.from(map.values()).sort((a, b) => String(b.recordedAt).localeCompare(String(a.recordedAt)));
  const totalBytes = assets.reduce((s, a) => s + Number(a.sizeBytes || 0), 0);
  return { assets, totalBytes };
}

app.get('/api/admin/media', requireAuth, requirePermission('media.view'), (_req, res) => {
  res.json(collectUnifiedMediaAssets());
});

app.post('/api/admin/media/archive', requireAuth, requirePermission('media.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const url = String(req.body?.url || '').trim();
  if (!url.startsWith('/uploads/')) return res.status(400).json({ error: 'Invalid asset URL.' });
  if (!Array.isArray(db.archivedMediaUrls)) db.archivedMediaUrls = [];
  if (!db.archivedMediaUrls.includes(url)) db.archivedMediaUrls.push(url);
  logActivity(admin.id, admin.fullName, 'MEDIA_ARCHIVED', 'media', url, `Archived media asset ${url} (links preserved).`);
  saveDatabaseSync();
  res.json(collectUnifiedMediaAssets());
});

app.post('/api/admin/media/restore', requireAuth, requirePermission('media.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const url = String(req.body?.url || '').trim();
  db.archivedMediaUrls = (db.archivedMediaUrls || []).filter((u) => u !== url);
  logActivity(admin.id, admin.fullName, 'MEDIA_RESTORED', 'media', url, `Restored archived media asset ${url}.`);
  saveDatabaseSync();
  res.json(collectUnifiedMediaAssets());
});

// Admin Security, RBAC, Sessions & Audit Log
app.get('/api/admin/security/overview', requireAuth, requirePermission('security.view'), (req, res) => {
  const currentHash = (req as any).sessionTokenHash as string | undefined;
  const currentSid = (req as any).sessionId as string | undefined;
  const now = Date.now();
  const activeSessions = db.sessions
    .filter((s) => Date.parse(s.expiresAt) > now && (!s.sessionId || !idx.revokedSessionIds.has(s.sessionId)))
    .map((s) => {
      const u = idx.usersById.get(s.userId);
      const displayId = s.sessionId || sha256(s.tokenHash).slice(0, 16);
      return {
        id: displayId,
        userId: s.userId,
        userName: u?.fullName || 'Unknown User',
        userUsername: u?.username || 'unknown',
        userEmail: u?.email || '',
        userRole: u?.role || 'user',
        adminRole: u?.adminRole || null,
        createdAt: s.createdAt,
        expiresAt: s.expiresAt,
        lastActiveAt: u?.lastActiveAt || s.createdAt,
        isCurrent: Boolean(
          (currentSid && s.sessionId && s.sessionId === currentSid) ||
            (currentHash && s.tokenHash === currentHash)
        ),
      };
    })
    .sort((a, b) => b.lastActiveAt.localeCompare(a.lastActiveAt));

  const staffUsers = db.users
    .filter((u) => canAccessAdminPortal(u))
    .map(cleanUser)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  res.json({
    roleDefinitions: Object.values(ADMIN_ROLE_DEFINITIONS),
    customRoleGroups: db.customRoleGroups || [],
    sessions: activeSessions,
    alerts: db.securityAlerts || [],
    loginAttempts: (db.loginAttempts || []).slice(0, 120),
    auditLogs: db.activityLogs || [],
    staffUsers,
  });
});

app.post('/api/admin/security/sessions/:id/revoke', requireAuth, requirePermission('security.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const targetSessionId = String(req.params.id || '');
  const currentHash = (req as any).sessionTokenHash as string | undefined;
  const currentSid = (req as any).sessionId as string | undefined;
  const match = db.sessions.find(
    (s) => s.sessionId === targetSessionId || sha256(s.tokenHash).slice(0, 16) === targetSessionId
  );
  if (!match) return res.status(404).json({ error: 'Active session not found.' });
  if (
    (currentSid && match.sessionId && match.sessionId === currentSid) ||
    (currentHash && match.tokenHash === currentHash)
  ) {
    return res.status(400).json({ error: 'Cannot revoke your own active session from this panel. Use Sign Out instead.' });
  }
  idx.sessionsByHash.delete(match.tokenHash);
  if (match.refreshTokenHash) idx.sessionsByHash.delete(match.refreshTokenHash);
  if (match.sessionId) {
    idx.sessionsById.delete(match.sessionId);
    recordRevokedSessionId(match.sessionId, match.expiresAt);
  }
  db.sessions = db.sessions.filter(
    (s) => s.tokenHash !== match.tokenHash && (!match.sessionId || s.sessionId !== match.sessionId)
  );
  const targetUser = idx.usersById.get(match.userId);
  logActivity(admin.id, admin.fullName, 'SESSION_REVOKED', 'session', targetSessionId, `Revoked active session for ${targetUser?.fullName || match.userId}.`);
  recordSecurityAlert('info', 'session_revoked', 'Session Revoked', `${admin.fullName} terminated a session belonging to @${targetUser?.username || match.userId}.`, {
    targetUserId: match.userId,
    actorName: admin.fullName,
  });
  flushDatabaseSyncNow();
  res.json({ success: true });
});

app.post('/api/admin/security/role-groups', requireAuth, requirePermission('security.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const name = String(req.body?.name || '').trim().slice(0, 60);
  const description = String(req.body?.description || '').trim().slice(0, 220);
  const permissions = Array.isArray(req.body?.permissions)
    ? req.body.permissions.map((p: unknown) => String(p)).filter(Boolean)
    : [];
  if (!name || permissions.length === 0) {
    return res.status(400).json({ error: 'Group name and at least one permission are required.' });
  }
  if (!Array.isArray(db.customRoleGroups)) db.customRoleGroups = [];
  const nowIso = new Date().toISOString();
  const group = {
    id: 'grp-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex'),
    name,
    description,
    permissions,
    createdBy: admin.id,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  db.customRoleGroups.push(group);
  logActivity(admin.id, admin.fullName, 'ROLE_GROUP_CREATED', 'security', group.id, `Created custom role group "${group.name}" (${permissions.length} permissions).`);
  saveDatabaseSync();
  res.status(201).json({ roleGroup: group });
});

app.put('/api/admin/security/role-groups/:id', requireAuth, requirePermission('security.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const group = (db.customRoleGroups || []).find((g: any) => g.id === req.params.id);
  if (!group) return res.status(404).json({ error: 'Custom role group not found.' });
  if (req.body?.name !== undefined) group.name = String(req.body.name || '').trim().slice(0, 60) || group.name;
  if (req.body?.description !== undefined) group.description = String(req.body.description || '').trim().slice(0, 220);
  if (Array.isArray(req.body?.permissions)) {
    group.permissions = req.body.permissions.map((p: unknown) => String(p)).filter(Boolean);
  }
  group.updatedAt = new Date().toISOString();
  logActivity(admin.id, admin.fullName, 'ROLE_GROUP_UPDATED', 'security', group.id, `Updated custom role group "${group.name}".`);
  saveDatabaseSync();
  res.json({ roleGroup: group });
});

app.delete('/api/admin/security/role-groups/:id', requireAuth, requirePermission('security.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const list = db.customRoleGroups || [];
  const i = list.findIndex((g: any) => g.id === req.params.id);
  if (i === -1) return res.status(404).json({ error: 'Custom role group not found.' });
  const [removed] = list.splice(i, 1);
  for (const u of db.users) {
    if (u.customRoleGroupId === removed.id) u.customRoleGroupId = null;
  }
  logActivity(admin.id, admin.fullName, 'ROLE_GROUP_DELETED', 'security', removed.id, `Deleted custom role group "${removed.name}".`);
  saveDatabaseSync();
  res.json({ success: true });
});

app.put('/api/admin/security/users/:id/access', requireAuth, requirePermission('security.manage'), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const target = idx.usersById.get(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found.' });
  const { role, adminRole, customRoleGroupId, customPermissions, twoFactorEnabled } = req.body || {};

  const prev = { role: target.role, adminRole: target.adminRole || null, customRoleGroupId: target.customRoleGroupId || null };
  const nextRole: 'user' | 'admin' =
    role === 'admin' || (adminRole && String(adminRole) in ADMIN_ROLE_DEFINITIONS) ? 'admin' : 'user';
  if (target.id === admin.id && nextRole !== 'admin') {
    return res.status(400).json({ error: 'You cannot remove your own admin access.' });
  }
  const nextAdminRole: AdminRoleId | null =
    nextRole === 'user'
      ? null
      : adminRole && String(adminRole) in ADMIN_ROLE_DEFINITIONS
        ? (String(adminRole) as AdminRoleId)
        : target.adminRole || 'admin';

  if (userHasPermission(target, '*') && !(nextRole === 'admin' && nextAdminRole === 'super_admin')) {
    if (countRemainingSuperAdmins(target.id) < 1) {
      return res.status(400).json({ error: 'At least one active Super Administrator must remain.' });
    }
  }

  target.role = nextRole;
  target.adminRole = nextAdminRole;
  if (customRoleGroupId !== undefined) target.customRoleGroupId = customRoleGroupId ? String(customRoleGroupId) : null;
  if (Array.isArray(customPermissions)) target.customPermissions = customPermissions.map((p: unknown) => String(p) as AdminPermission);
  if (twoFactorEnabled !== undefined) target.twoFactorEnabled = Boolean(twoFactorEnabled);

  logActivity(admin.id, admin.fullName, 'ACCESS_CONTROL_UPDATED', 'user', target.id, `Updated RBAC access profile for @${target.username}.`, {
    previousValues: prev,
    updatedValues: { role: target.role, adminRole: target.adminRole, customRoleGroupId: target.customRoleGroupId },
  });
  recordSecurityAlert('warning', 'role_change', 'Staff Access Updated', `${admin.fullName} updated RBAC assignments for @${target.username}.`, {
    targetUserId: target.id,
    actorName: admin.fullName,
  });
  saveDatabaseSync();
  const cleaned = cleanUser(target);
  broadcastToUser(target.id, { type: 'user:updated', user: cleaned });
  broadcastToAdmins({ type: 'user:updated', user: cleaned });
  res.json({ user: cleaned });
});

// Admin System Telemetry, Maintenance Toggle & Permission-Filtered Global Search
app.get('/api/admin/system/telemetry', requireAuth, requirePermission('system.view'), (_req, res) => {
  const mem = process.memoryUsage();
  let dbSizeBytes = 0;
  try {
    if (fs.existsSync(DB_PATH)) dbSizeBytes = fs.statSync(DB_PATH).size;
  } catch {
    // ignore
  }
  const { totalBytes: uploadsSizeBytes, assets } = collectUnifiedMediaAssets();
  const activeAdminsOnline = Array.from(realtimeClients).filter((c) => c.canAdminPortal).length;

  res.json({
    uptimeSeconds: Math.floor(process.uptime()),
    nodeVersion: process.version,
    platform: process.platform,
    memoryRssMb: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
    heapUsedMb: Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10,
    heapTotalMb: Math.round((mem.heapTotal / 1024 / 1024) * 10) / 10,
    activeRealtimeClients: realtimeClients.size,
    activeAdminClients: activeAdminsOnline,
    activeSessionsCount: db.sessions.filter((s) => Date.parse(s.expiresAt) > Date.now()).length,
    dbSizeBytes,
    uploadsSizeBytes,
    totalMediaFiles: assets.length,
    maintenanceMode: Boolean(db.platformSettings.maintenanceMode),
    stateVersion: dbStateVersion,
    serverErrors: (db.serverErrors || []).slice(0, 50),
  });
});

app.post('/api/admin/system/maintenance', requireAuth, requirePermission(['system.manage', 'settings.manage']), (req, res) => {
  const admin = (req as any).user as StoredUser;
  const enabled = Boolean(req.body?.maintenanceMode);
  const prev = Boolean(db.platformSettings.maintenanceMode);
  db.platformSettings.maintenanceMode = enabled;
  db.platformSettings.updatedAt = new Date().toISOString();
  logActivity(admin.id, admin.fullName, 'MAINTENANCE_MODE_TOGGLED', 'system', 'platform', `${enabled ? 'Enabled' : 'Disabled'} platform Maintenance Mode.`, {
    previousValues: { maintenanceMode: prev },
    updatedValues: { maintenanceMode: enabled },
  });
  saveDatabaseSync();
  broadcastPacket({ type: 'settings:updated', settings: db.platformSettings });
  res.json({ maintenanceMode: enabled, settings: db.platformSettings });
});

app.get('/api/admin/search', requireAuth, requireAdmin, (req, res) => {
  const caller = (req as any).user as StoredUser;
  const q = String(req.query.q || '').trim().toLowerCase();
  if (!q) {
    return res.json({ users: [], events: [], orders: [], tickets: [], sponsors: [], ads: [] });
  }

  const users = userHasPermission(caller, 'users.view')
    ? db.users
        .filter((u) => u.fullName.toLowerCase().includes(q) || u.username.toLowerCase().includes(q) || u.email.toLowerCase().includes(q) || u.phone.toLowerCase().includes(q))
        .slice(0, 6)
        .map(cleanUser)
    : [];

  const events = userHasPermission(caller, 'events.view')
    ? db.events
        .filter((e) => e.title.toLowerCase().includes(q) || String(e.venue || '').toLowerCase().includes(q) || String(e.category || '').toLowerCase().includes(q))
        .slice(0, 6)
    : [];

  const orders = userHasPermission(caller, 'payments.view')
    ? db.orders
        .filter((o) => o.orderNumber.toLowerCase().includes(q) || o.userName.toLowerCase().includes(q) || String(o.transactionReference || '').toLowerCase().includes(q))
        .slice(0, 6)
    : [];

  const tickets = userHasPermission(caller, ['tickets.view', 'tickets.checkin', 'tickets.manage'])
    ? db.tickets
        .filter((t) => t.ticketCode.toLowerCase().includes(q) || t.holderName.toLowerCase().includes(q) || t.eventTitle.toLowerCase().includes(q))
        .slice(0, 6)
        .map(sanitizeTicketForGate)
    : [];

  const sponsors = userHasPermission(caller, 'sponsors.view')
    ? (db.sponsors || []).filter((s) => s.name.toLowerCase().includes(q)).slice(0, 4)
    : [];

  const ads = userHasPermission(caller, 'ads.view')
    ? (db.ads || []).filter((a) => a.title.toLowerCase().includes(q) || a.advertiserName.toLowerCase().includes(q)).slice(0, 4)
    : [];

  res.json({ users, events, orders, tickets, sponsors, ads });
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

app.get('/api/admin/backbone/status', requireAuth, requirePermission('system.view'), (_req, res) => {
  res.json(buildBackboneStatusPayload());
});

app.post('/api/admin/backbone/verify', requireAuth, requirePermission('system.view'), (req, res) => {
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

app.post('/api/admin/backbone/backup', requireAuth, requirePermission('system.manage'), (req, res) => {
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

app.post('/api/admin/backbone/backups/:filename/verify', requireAuth, requirePermission('system.view'), (req, res) => {
  const result = verifyBackupSnapshotFile(STORAGE_PATHS, String(req.params.filename || ''));
  if (!result.valid) {
    return res.status(400).json({ valid: false, error: result.reason || 'Backup verification failed.' });
  }
  res.json({ valid: true, info: result.info });
});

app.get('/api/admin/backbone/backups/:filename/download', requireAuth, requirePermission('system.manage'), (req, res) => {
  const target = resolveSafeSnapshotPath(STORAGE_PATHS, String(req.params.filename || ''));
  if (!target || !fs.existsSync(target)) {
    return res.status(404).json({ error: 'Backup snapshot not found.' });
  }
  res.download(target, path.basename(target));
});

app.post('/api/admin/backbone/restore', requireAuth, requirePermission('system.manage'), (req, res) => {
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

  // Capture active session continuity state so restore never logs out active users or resurrects revoked sessions
  const liveSessionSecret =
    typeof db.sessionSecret === 'string' && db.sessionSecret.length >= 32 ? db.sessionSecret : undefined;
  const liveSessions = Array.isArray(db.sessions) ? [...db.sessions] : [];
  const liveRevocations = Array.isArray(db.revokedSessionIds) ? [...db.revokedSessionIds] : [];

  // Restore verified snapshot and run safe forward migrations + media sync
  const restored = check.parsedDb;
  db = restored;
  runSafeDatabaseMigrations(STORAGE_PATHS, db, hydrateDatabaseSchedules);
  if (liveSessionSecret) {
    db.sessionSecret = liveSessionSecret;
  }
  ensureSessionSigningKeyPersisted();

  // Merge active revocation records (never resurrect logged-out or revoked sessions)
  const nowMsRestore = Date.now();
  const mergedRevMap = new Map<string, RevokedSessionEntry>();
  for (const entry of [...(db.revokedSessionIds || []), ...liveRevocations]) {
    if (entry?.sid && Date.parse(entry.expiresAt) > nowMsRestore) {
      mergedRevMap.set(entry.sid, entry);
    }
  }
  db.revokedSessionIds = Array.from(mergedRevMap.values());

  // Preserve non-expired, non-revoked sessions for accounts that exist in the restored snapshot
  const restoredUserIds = new Set((db.users || []).map((u: StoredUser) => u.id));
  const mergedSessionsMap = new Map<string, StoredSession>();
  for (const s of [...(db.sessions || []), ...liveSessions]) {
    const sid = s?.sessionId || (s?.tokenHash ? sha256(s.tokenHash).slice(0, 24) : '');
    if (!sid || mergedRevMap.has(sid)) continue;
    if (!restoredUserIds.has(s.userId)) continue;
    if (Date.parse(s.expiresAt) <= nowMsRestore) continue;
    mergedSessionsMap.set(sid, { ...s, sessionId: sid });
  }
  db.sessions = Array.from(mergedSessionsMap.values());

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
  recordSecurityAlert('critical', 'restore_event', 'Database Snapshot Restored', `${admin.fullName} restored snapshot ${check.info.filename}. Pre-restore safety snapshot: ${safetySnap.filename}.`, {
    actorName: admin.fullName,
  });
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
  // Restrict private payment receipts (/uploads/proofs/*) to the submitting user or payment reviewers
  app.use('/uploads/proofs', (req, res, next) => {
    const authResult = getAuthenticatedUser(req);
    if (!authResult || authResult.user.status === 'suspended' || authResult.user.status === 'deactivated') {
      return res.status(401).json({ error: 'Authentication required to view payment proofs.' });
    }
    const relPath = String(req.path || '').replace(/^\/+/, '');
    if (!relPath || relPath.includes('..') || relPath.includes('/') || relPath.includes('\\')) {
      return res.status(403).json({ error: 'Invalid payment proof path.' });
    }
    if (!userHasPermission(authResult.user, ['payments.view', 'payments.manage'])) {
      const targetUrl = `/uploads/proofs/${relPath}`;
      const isOwner = db.orders.some(
        (o) =>
          o.userId === authResult.user.id &&
          String(o.proofUrl || '').trim() === targetUrl
      );
      if (!isOwner) {
        return res.status(403).json({ error: 'Access denied to another member payment proof.' });
      }
    }
    res.setHeader('Cache-Control', 'private, no-store');
    next();
  });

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

  app.use((err: any, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('Server error:', err);
    recordServerError(req.originalUrl || '/', req.method || 'GET', Number(err?.status || 500), err?.message || 'Internal Server Error');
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
  httpServer.requestTimeout = 30 * 60 * 1000;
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
    const initialUser =
      initialAuth && initialAuth.user.status !== 'suspended' && initialAuth.user.status !== 'deactivated'
        ? initialAuth.user
        : null;

    const client: RealtimeClient = {
      id: 'ws-' + crypto.randomBytes(6).toString('hex'),
      userId: initialUser?.id || null,
      role: initialUser?.role || 'guest',
      canAdminPortal: canAccessAdminPortal(initialUser),
      permissions: getEffectiveUserPermissions(initialUser),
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
          const u =
            auth && auth.user.status !== 'suspended' && auth.user.status !== 'deactivated'
              ? auth.user
              : null;
          client.userId = u?.id || null;
          client.role = u?.role || 'guest';
          client.canAdminPortal = canAccessAdminPortal(u);
          client.permissions = getEffectiveUserPermissions(u);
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
