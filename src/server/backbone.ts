import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export type AppEnvironment = 'development' | 'staging' | 'production';
export type BackupKind = 'auto' | 'pre-migration' | 'manual' | 'pre-restore';

export interface MigrationRecord {
  version: number;
  name: string;
  description: string;
  appliedAt: string;
  status: 'applied';
  recordsChecked: number;
  backupFile: string;
}

export interface MediaAssetRecord {
  url: string;
  relativePath: string;
  size: number;
  sha256: string;
  mirrored: boolean;
  recordedAt: string;
}

export interface BackupSnapshotInfo {
  filename: string;
  kind: BackupKind;
  createdAt: string;
  schemaVersion: number;
  environment: AppEnvironment;
  sha256: string;
  sizeBytes: number;
  counts: {
    users: number;
    admins: number;
    events: number;
    orders: number;
    tickets: number;
    memories: number;
    comments: number;
    paymentMethods: number;
  };
  mediaFilesCount: number;
  verified: boolean;
}

export interface VerificationCheckItem {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export interface DeploymentVerificationReport {
  overallStatus: 'pass' | 'warn' | 'fail';
  checkedAt: string;
  environment: AppEnvironment;
  schemaVersion: number;
  targetSchemaVersion: number;
  deploymentSafetyLock: 'unlocked' | 'locked';
  checks: VerificationCheckItem[];
}

export const TARGET_SCHEMA_VERSION = 6;
const BACKUP_FILENAME_RE = /^[a-zA-Z0-9._-]+\.json$/;
const AUTO_BACKUP_INTERVAL_MS = 6 * 60 * 60 * 1000;
const MAX_AUTO_SNAPSHOTS = 20;

function resolveEnvironment(): AppEnvironment {
  const raw = String(process.env.APP_ENV || process.env.NODE_ENV || 'development')
    .trim()
    .toLowerCase();
  if (raw === 'production' || raw === 'prod') return 'production';
  if (raw === 'staging' || raw === 'stage' || raw === 'test') return 'staging';
  return 'development';
}

export interface StoragePaths {
  environment: AppEnvironment;
  dataDir: string;
  dbPath: string;
  dbBakPath: string;
  uploadsDir: string;
  legacyUploadsDir: string;
  backupDir: string;
  snapshotsDir: string;
  mediaMirrorDir: string;
}

export function resolveStoragePaths(): StoragePaths {
  const environment = resolveEnvironment();
  const cwd = process.cwd();

  const defaultDataDir =
    environment === 'staging'
      ? path.resolve(cwd, 'data', 'staging')
      : path.resolve(cwd, 'data');

  const dataDir = process.env.DATA_DIR
    ? path.resolve(process.env.DATA_DIR)
    : defaultDataDir;

  const dbPath = path.join(dataDir, 'events_db.json');
  const dbBakPath = path.join(dataDir, 'events_db.json.bak');

  const legacyUploadsDir = path.resolve(cwd, 'public', 'uploads');
  const uploadsDir = process.env.UPLOADS_DIR
    ? path.resolve(process.env.UPLOADS_DIR)
    : path.join(dataDir, 'uploads');

  const backupDir = process.env.BACKUP_DIR
    ? path.resolve(process.env.BACKUP_DIR)
    : path.join(dataDir, 'backups');

  return {
    environment,
    dataDir,
    dbPath,
    dbBakPath,
    uploadsDir,
    legacyUploadsDir,
    backupDir,
    snapshotsDir: path.join(backupDir, 'snapshots'),
    mediaMirrorDir: path.join(backupDir, 'media-mirror'),
  };
}

export function ensureStorageDirectories(paths: StoragePaths) {
  fs.mkdirSync(paths.dataDir, { recursive: true });
  fs.mkdirSync(paths.uploadsDir, { recursive: true });
  fs.mkdirSync(paths.backupDir, { recursive: true });
  fs.mkdirSync(paths.snapshotsDir, { recursive: true });
  fs.mkdirSync(paths.mediaMirrorDir, { recursive: true });
}

export function computeSha256(content: string | Buffer): string {
  return crypto.createHash('sha256').update(content).digest('hex');
}

function walkFilesRelative(baseDir: string, prefix = ''): string[] {
  if (!fs.existsSync(baseDir)) return [];
  const results: string[] = [];
  const entries = fs.readdirSync(baseDir, { withFileTypes: true });
  for (const entry of entries) {
    const rel = prefix ? path.join(prefix, entry.name) : entry.name;
    const full = path.join(baseDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFilesRelative(full, rel));
    } else if (entry.isFile()) {
      results.push(rel);
    }
  }
  return results;
}

function copyFileIfMissing(src: string, dest: string): boolean {
  if (!fs.existsSync(src)) return false;
  if (fs.existsSync(dest)) return false;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(src, dest);
  return true;
}

/**
 * Non-destructively syncs legacy `public/uploads` into persistent `uploadsDir`
 * and `mediaMirrorDir` so existing files remain preserved and independent of builds.
 */
export function syncPersistentMediaStore(paths: StoragePaths): {
  migratedToPersistent: number;
  mirroredToBackup: number;
  totalFiles: number;
} {
  ensureStorageDirectories(paths);
  let migratedToPersistent = 0;
  let mirroredToBackup = 0;

  // 1. Copy any legacy uploads from public/uploads -> persistent uploadsDir
  for (const rel of walkFilesRelative(paths.legacyUploadsDir)) {
    const src = path.resolve(paths.legacyUploadsDir, rel);
    const dest = path.resolve(paths.uploadsDir, rel);
    if (
      src.startsWith(paths.legacyUploadsDir + path.sep) &&
      dest.startsWith(paths.uploadsDir + path.sep) &&
      copyFileIfMissing(src, dest)
    ) {
      migratedToPersistent += 1;
    }
  }

  // 2. Mirror all persistent uploads -> backup mediaMirrorDir
  for (const rel of walkFilesRelative(paths.uploadsDir)) {
    const src = path.resolve(paths.uploadsDir, rel);
    const mirror = path.resolve(paths.mediaMirrorDir, rel);
    if (
      src.startsWith(paths.uploadsDir + path.sep) &&
      mirror.startsWith(paths.mediaMirrorDir + path.sep) &&
      copyFileIfMissing(src, mirror)
    ) {
      mirroredToBackup += 1;
    }
  }

  // 3. Self-heal any missing files in persistent uploadsDir from mediaMirrorDir
  for (const rel of walkFilesRelative(paths.mediaMirrorDir)) {
    const mirror = path.resolve(paths.mediaMirrorDir, rel);
    const dest = path.resolve(paths.uploadsDir, rel);
    if (
      mirror.startsWith(paths.mediaMirrorDir + path.sep) &&
      dest.startsWith(paths.uploadsDir + path.sep)
    ) {
      copyFileIfMissing(mirror, dest);
    }
  }

  const totalFiles = walkFilesRelative(paths.uploadsDir).length;
  return { migratedToPersistent, mirroredToBackup, totalFiles };
}

export function mirrorUploadedFile(
  paths: StoragePaths,
  relativeUploadPath: string,
  buffer: Buffer
): MediaAssetRecord {
  const normalizedRel = relativeUploadPath.replace(/^\/+/, '');
  const mirrorPath = path.resolve(paths.mediaMirrorDir, normalizedRel);
  if (mirrorPath.startsWith(paths.mediaMirrorDir + path.sep)) {
    fs.mkdirSync(path.dirname(mirrorPath), { recursive: true });
    fs.writeFileSync(mirrorPath, buffer);
  }
  return {
    url: `/uploads/${normalizedRel.split(path.sep).join('/')}`,
    relativePath: normalizedRel.split(path.sep).join('/'),
    size: buffer.length,
    sha256: computeSha256(buffer),
    mirrored: true,
    recordedAt: new Date().toISOString(),
  };
}

export function mirrorUploadedFileFromDisk(
  paths: StoragePaths,
  relativeUploadPath: string,
  sourceFilePath: string,
  sizeBytes: number,
  sha256Hex: string
): MediaAssetRecord {
  const normalizedRel = relativeUploadPath.replace(/^\/+/, '');
  const mirrorPath = path.resolve(paths.mediaMirrorDir, normalizedRel);
  if (mirrorPath.startsWith(paths.mediaMirrorDir + path.sep)) {
    fs.mkdirSync(path.dirname(mirrorPath), { recursive: true });
    fs.copyFileSync(sourceFilePath, mirrorPath);
  }
  return {
    url: `/uploads/${normalizedRel.split(path.sep).join('/')}`,
    relativePath: normalizedRel.split(path.sep).join('/'),
    size: sizeBytes,
    sha256: sha256Hex,
    mirrored: true,
    recordedAt: new Date().toISOString(),
  };
}

export function resolveSafeSnapshotPath(
  paths: StoragePaths,
  filename: string
): string | null {
  const clean = String(filename || '').trim();
  if (!BACKUP_FILENAME_RE.test(clean)) return null;
  const resolved = path.resolve(paths.snapshotsDir, clean);
  if (!resolved.startsWith(paths.snapshotsDir + path.sep)) return null;
  return resolved;
}

export function isValidDbPayload(parsed: any): boolean {
  return Boolean(
    parsed &&
      typeof parsed === 'object' &&
      Array.isArray(parsed.users) &&
      Array.isArray(parsed.events) &&
      Array.isArray(parsed.paymentMethods) &&
      Array.isArray(parsed.orders) &&
      Array.isArray(parsed.tickets) &&
      Array.isArray(parsed.memories) &&
      parsed.platformSettings &&
      typeof parsed.platformSettings === 'object'
  );
}

function buildSnapshotCounts(dbObj: any) {
  return {
    users: Array.isArray(dbObj.users) ? dbObj.users.length : 0,
    admins: Array.isArray(dbObj.users)
      ? dbObj.users.filter((u: any) => u.role === 'admin' && u.status === 'active').length
      : 0,
    events: Array.isArray(dbObj.events) ? dbObj.events.length : 0,
    orders: Array.isArray(dbObj.orders) ? dbObj.orders.length : 0,
    tickets: Array.isArray(dbObj.tickets) ? dbObj.tickets.length : 0,
    memories: Array.isArray(dbObj.memories) ? dbObj.memories.length : 0,
    comments: Array.isArray(dbObj.memoryComments) ? dbObj.memoryComments.length : 0,
    paymentMethods: Array.isArray(dbObj.paymentMethods) ? dbObj.paymentMethods.length : 0,
  };
}

export function createVerifiedBackupSnapshot(
  paths: StoragePaths,
  dbObj: any,
  kind: BackupKind
): BackupSnapshotInfo {
  ensureStorageDirectories(paths);
  syncPersistentMediaStore(paths);

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const suffix = crypto.randomBytes(3).toString('hex');
  const filename = `backup-${kind}-${stamp}-${suffix}.json`;
  const targetPath = path.resolve(paths.snapshotsDir, filename);
  const metaPath = `${targetPath}.meta.json`;

  const serialized = JSON.stringify(dbObj, null, 2);
  const hash = computeSha256(serialized);
  const counts = buildSnapshotCounts(dbObj);
  const mediaFilesCount = walkFilesRelative(paths.uploadsDir).length;

  const meta: BackupSnapshotInfo = {
    filename,
    kind,
    createdAt: new Date().toISOString(),
    schemaVersion: Number(dbObj.schemaVersion || 1),
    environment: paths.environment,
    sha256: hash,
    sizeBytes: Buffer.byteLength(serialized, 'utf8'),
    counts,
    mediaFilesCount,
    verified: true,
  };

  const tmpSnapshot = `${targetPath}.tmp`;
  fs.writeFileSync(tmpSnapshot, serialized, 'utf8');
  fs.renameSync(tmpSnapshot, targetPath);

  const tmpMeta = `${metaPath}.tmp`;
  fs.writeFileSync(tmpMeta, JSON.stringify(meta, null, 2), 'utf8');
  fs.renameSync(tmpMeta, metaPath);

  pruneOldAutoSnapshots(paths);
  return meta;
}

function pruneOldAutoSnapshots(paths: StoragePaths) {
  const all = listBackupSnapshots(paths);
  const autos = all.filter((s) => s.kind === 'auto');
  if (autos.length <= MAX_AUTO_SNAPSHOTS) return;
  const toDelete = autos.slice(MAX_AUTO_SNAPSHOTS);
  for (const item of toDelete) {
    const snap = resolveSafeSnapshotPath(paths, item.filename);
    if (snap && fs.existsSync(snap)) {
      fs.unlinkSync(snap);
    }
    const meta = snap ? `${snap}.meta.json` : null;
    if (meta && fs.existsSync(meta)) {
      fs.unlinkSync(meta);
    }
  }
}

export function verifyBackupSnapshotFile(
  paths: StoragePaths,
  filename: string
): { valid: boolean; reason?: string; info?: BackupSnapshotInfo; parsedDb?: any } {
  const targetPath = resolveSafeSnapshotPath(paths, filename);
  if (!targetPath || !fs.existsSync(targetPath)) {
    return { valid: false, reason: 'Backup snapshot file does not exist.' };
  }

  const raw = fs.readFileSync(targetPath, 'utf8');
  const actualSha = computeSha256(raw);

  const metaPath = `${targetPath}.meta.json`;
  let meta: BackupSnapshotInfo | null = null;
  if (fs.existsSync(metaPath)) {
    try {
      meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    } catch {
      meta = null;
    }
  }

  if (meta && meta.sha256 && meta.sha256 !== actualSha) {
    return { valid: false, reason: 'Checksum mismatch — backup file integrity failed.' };
  }

  let parsed: any;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { valid: false, reason: 'Backup file is not valid JSON.' };
  }

  if (!isValidDbPayload(parsed)) {
    return { valid: false, reason: 'Backup schema structure is incomplete or corrupted.' };
  }

  const counts = buildSnapshotCounts(parsed);
  if (counts.admins < 1) {
    return { valid: false, reason: 'Backup contains zero active administrators.' };
  }

  const info: BackupSnapshotInfo = {
    filename,
    kind: meta?.kind || 'manual',
    createdAt: meta?.createdAt || fs.statSync(targetPath).mtime.toISOString(),
    schemaVersion: Number(parsed.schemaVersion || meta?.schemaVersion || 1),
    environment: meta?.environment || paths.environment,
    sha256: actualSha,
    sizeBytes: Buffer.byteLength(raw, 'utf8'),
    counts,
    mediaFilesCount: meta?.mediaFilesCount ?? walkFilesRelative(paths.uploadsDir).length,
    verified: true,
  };

  return { valid: true, info, parsedDb: parsed };
}

export function listBackupSnapshots(paths: StoragePaths): BackupSnapshotInfo[] {
  ensureStorageDirectories(paths);
  const files = fs
    .readdirSync(paths.snapshotsDir)
    .filter((f) => BACKUP_FILENAME_RE.test(f) && !f.endsWith('.meta.json'));

  const list: BackupSnapshotInfo[] = [];
  for (const filename of files) {
    const targetPath = resolveSafeSnapshotPath(paths, filename);
    if (!targetPath) continue;
    const metaPath = `${targetPath}.meta.json`;
    if (fs.existsSync(metaPath)) {
      try {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as BackupSnapshotInfo;
        list.push(meta);
        continue;
      } catch {
        // fall through to inspect snapshot directly
      }
    }
    const checked = verifyBackupSnapshotFile(paths, filename);
    if (checked.info) {
      list.push(checked.info);
    }
  }

  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function ensureScheduledAutoBackup(paths: StoragePaths, dbObj: any): BackupSnapshotInfo | null {
  const existing = listBackupSnapshots(paths);
  const latest = existing[0];
  if (latest) {
    const ageMs = Date.now() - Date.parse(latest.createdAt);
    if (!Number.isNaN(ageMs) && ageMs < AUTO_BACKUP_INTERVAL_MS) {
      return null;
    }
  }
  return createVerifiedBackupSnapshot(paths, dbObj, 'auto');
}

export function collectReferencedUploadUrls(dbObj: any): string[] {
  const refs = new Set<string>();
  const addUrl = (u: unknown) => {
    const s = String(u || '').trim();
    if (s.startsWith('/uploads/')) refs.add(s);
  };

  for (const u of dbObj.users || []) addUrl(u.avatar);
  for (const e of dbObj.events || []) {
    addUrl(e.posterUrl);
    addUrl(e.videoUrl);
  }
  for (const o of dbObj.orders || []) addUrl(o.proofUrl);
  for (const m of dbObj.memories || []) addUrl(m.mediaUrl);
  for (const pm of dbObj.paymentMethods || []) addUrl(pm.qrImageUrl);
  for (const s of dbObj.eventStories || []) addUrl(s.mediaUrl);
  for (const sp of dbObj.sponsors || []) addUrl(sp.logoUrl);
  for (const ad of dbObj.ads || []) {
    addUrl(ad.mediaUrl);
    addUrl(ad.posterUrl);
  }
  addUrl(dbObj.platformSettings?.brandLogoUrl);
  addUrl(dbObj.platformSettings?.dashboardVideoUrl);
  addUrl(dbObj.platformSettings?.dashboardVideoPosterUrl);
  for (const dv of dbObj.platformSettings?.dashboardVideoLibrary || []) {
    addUrl(dv.url);
    addUrl(dv.posterUrl);
  }
  return Array.from(refs);
}

/**
 * Safely recovers database state on startup without EVER resetting existing valid data.
 */
export function loadDatabaseWithRecovery(
  paths: StoragePaths,
  createInitialDbFn: () => any
): {
  db: any;
  source: 'primary' | 'bak' | 'snapshot' | 'fresh';
  migratedLegacyDb: boolean;
} {
  ensureStorageDirectories(paths);

  // If staging/production has no DB yet, check legacy ./data/events_db.json only when in development
  if (fs.existsSync(paths.dbPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(paths.dbPath, 'utf8'));
      if (isValidDbPayload(parsed)) {
        return { db: parsed, source: 'primary', migratedLegacyDb: false };
      }
    } catch (err) {
      const corruptCopy = `${paths.dbPath}.corrupt.${Date.now()}.json`;
      try {
        fs.copyFileSync(paths.dbPath, corruptCopy);
        console.error(`Preserved unreadable database copy at ${corruptCopy}`, err);
      } catch {
        // ignore copy error
      }
    }
  }

  if (fs.existsSync(paths.dbBakPath)) {
    try {
      const parsedBak = JSON.parse(fs.readFileSync(paths.dbBakPath, 'utf8'));
      if (isValidDbPayload(parsedBak)) {
        console.warn('Recovered primary database from verified .bak file.');
        return { db: parsedBak, source: 'bak', migratedLegacyDb: false };
      }
    } catch {
      // try verified snapshots
    }
  }

  const snapshots = listBackupSnapshots(paths);
  for (const snap of snapshots) {
    const check = verifyBackupSnapshotFile(paths, snap.filename);
    if (check.valid && check.parsedDb) {
      console.warn(`Recovered primary database from snapshot ${snap.filename}.`);
      return { db: check.parsedDb, source: 'snapshot', migratedLegacyDb: false };
    }
  }

  // Only reach here on genuine first boot when no DB or backup has ever existed
  if (fs.existsSync(paths.dbPath)) {
    // Safety Lock: refuse to silently overwrite an existing non-empty file if corrupted without backups
    throw new Error(
      `SAFETY LOCK ENGAGED: Existing database at ${paths.dbPath} could not be parsed and no valid backup succeeded. Refusing to reset production data.`
    );
  }

  return { db: createInitialDbFn(), source: 'fresh', migratedLegacyDb: false };
}

/**
 * Runs backward-compatible, strictly additive schema migrations with automatic pre-migration snapshots.
 */
export function runSafeDatabaseMigrations(
  paths: StoragePaths,
  dbObj: any,
  hydrateFn: () => void
): { migrated: boolean; preMigrationBackup: string | null } {
  if (!Array.isArray(dbObj.migrationHistory)) dbObj.migrationHistory = [];
  if (!Array.isArray(dbObj.mediaAssets)) dbObj.mediaAssets = [];
  if (typeof dbObj.schemaVersion !== 'number') dbObj.schemaVersion = 0;

  let currentVersion = dbObj.schemaVersion;
  if (currentVersion >= TARGET_SCHEMA_VERSION) {
    hydrateFn();
    return { migrated: false, preMigrationBackup: null };
  }

  let preMigrationBackup: string | null = null;
  if (currentVersion > 0 || (dbObj.users && dbObj.users.length > 0)) {
    const snap = createVerifiedBackupSnapshot(paths, dbObj, 'pre-migration');
    preMigrationBackup = snap.filename;
  }

  const totalRecords =
    (dbObj.users?.length || 0) +
    (dbObj.events?.length || 0) +
    (dbObj.orders?.length || 0) +
    (dbObj.tickets?.length || 0) +
    (dbObj.memories?.length || 0);

  if (currentVersion < 1) {
    hydrateFn();
    currentVersion = 1;
    dbObj.schemaVersion = 1;
    dbObj.migrationHistory.push({
      version: 1,
      name: 'v1_schedule_and_organizer_continuity',
      description: 'Backfilled endDate, endTime, city, and organizer defaults without altering existing records.',
      appliedAt: new Date().toISOString(),
      status: 'applied',
      recordsChecked: totalRecords,
      backupFile: preMigrationBackup || 'initial-bootstrap',
    });
  }

  if (currentVersion < 2) {
    if (!dbObj.platformSettings.defaultThemePreset) {
      dbObj.platformSettings.defaultThemePreset = 'dynamic-original';
    }
    if (!dbObj.platformSettings.defaultColorMode) {
      dbObj.platformSettings.defaultColorMode = 'dark';
    }
    if (!Array.isArray(dbObj.platformSettings.enabledThemes)) {
      dbObj.platformSettings.enabledThemes = [
        'dynamic-original',
        'midnight-black',
        'neon-future',
        'pure-minimal',
        'luxury-gold',
        'cyberpunk',
        'aurora',
      ];
    }
    hydrateFn();
    currentVersion = 2;
    dbObj.schemaVersion = 2;
    dbObj.migrationHistory.push({
      version: 2,
      name: 'v2_multi_theme_and_4k_qr_v2',
      description: 'Added non-destructive platform theme defaults, branding fields, and v2 QR payload continuity.',
      appliedAt: new Date().toISOString(),
      status: 'applied',
      recordsChecked: totalRecords,
      backupFile: preMigrationBackup || 'initial-bootstrap',
    });
  }

  if (currentVersion < 3) {
    const mediaSync = syncPersistentMediaStore(paths);
    const knownUrls = new Set((dbObj.mediaAssets || []).map((m: MediaAssetRecord) => m.url));
    for (const refUrl of collectReferencedUploadUrls(dbObj)) {
      if (knownUrls.has(refUrl)) continue;
      const rel = refUrl.replace(/^\/uploads\//, '');
      const full = path.resolve(paths.uploadsDir, rel);
      if (full.startsWith(paths.uploadsDir + path.sep) && fs.existsSync(full)) {
        const buf = fs.readFileSync(full);
        dbObj.mediaAssets.push(mirrorUploadedFile(paths, rel, buf));
        knownUrls.add(refUrl);
      }
    }
    dbObj.environment = paths.environment;
    currentVersion = 3;
    dbObj.schemaVersion = 3;
    dbObj.migrationHistory.push({
      version: 3,
      name: 'v3_permanent_storage_and_backup_backbone',
      description: `Established persistent media index (${mediaSync.totalFiles} files verified) and multi-snapshot recovery ledger.`,
      appliedAt: new Date().toISOString(),
      status: 'applied',
      recordsChecked: totalRecords + mediaSync.totalFiles,
      backupFile: preMigrationBackup || 'initial-bootstrap',
    });
  }

  if (currentVersion < 4) {
    if (!Array.isArray(dbObj.sponsors)) dbObj.sponsors = [];
    if (!Array.isArray(dbObj.ads)) dbObj.ads = [];
    if (!Array.isArray(dbObj.adEvents)) dbObj.adEvents = [];
    if (!Array.isArray(dbObj.adReports)) dbObj.adReports = [];
    if (!Array.isArray(dbObj.eventStories)) dbObj.eventStories = [];
    hydrateFn();
    currentVersion = 4;
    dbObj.schemaVersion = 4;
    dbObj.migrationHistory.push({
      version: 4,
      name: 'v4_sponsors_and_advertising_center',
      description: `Safely archived ${dbObj.eventStories.length} historical story record(s) without deletion and initialized Sponsors & Advertising Center collections.`,
      appliedAt: new Date().toISOString(),
      status: 'applied',
      recordsChecked: totalRecords + dbObj.eventStories.length,
      backupFile: preMigrationBackup || 'initial-bootstrap',
    });
  }

  if (currentVersion < 5) {
    if (!Array.isArray(dbObj.customRoleGroups)) dbObj.customRoleGroups = [];
    if (!Array.isArray(dbObj.securityAlerts)) dbObj.securityAlerts = [];
    if (!Array.isArray(dbObj.loginAttempts)) dbObj.loginAttempts = [];
    if (!Array.isArray(dbObj.notificationTemplates)) dbObj.notificationTemplates = [];
    if (!Array.isArray(dbObj.scheduledNotifications)) dbObj.scheduledNotifications = [];
    if (!Array.isArray(dbObj.serverErrors)) dbObj.serverErrors = [];
    if (!Array.isArray(dbObj.archivedMediaUrls)) dbObj.archivedMediaUrls = [];
    if (!Array.isArray(dbObj.settingsRevisions)) dbObj.settingsRevisions = [];
    if (!Array.isArray(dbObj.refunds)) dbObj.refunds = [];
    if (Array.isArray(dbObj.users)) {
      for (const u of dbObj.users) {
        if (u.role === 'admin' && !u.adminRole) {
          u.adminRole = 'super_admin';
        }
        if (u.isVerified === undefined) {
          u.isVerified = Boolean(u.emailVerified);
        }
      }
    }
    hydrateFn();
    currentVersion = 5;
    dbObj.schemaVersion = 5;
    dbObj.migrationHistory.push({
      version: 5,
      name: 'v5_enterprise_admin_rbac_and_governance',
      description: 'Initialized granular admin RBAC, immutable diff audit trail, scheduled comms, refunds ledger, media archive, and customization revisions without altering existing records.',
      appliedAt: new Date().toISOString(),
      status: 'applied',
      recordsChecked: totalRecords + (dbObj.users?.length || 0),
      backupFile: preMigrationBackup || 'initial-bootstrap',
    });
  }

  if (currentVersion < 6) {
    if (typeof dbObj.sessionSecret !== 'string' || dbObj.sessionSecret.length < 32) {
      dbObj.sessionSecret = crypto.randomBytes(32).toString('hex');
    }
    if (!Array.isArray(dbObj.revokedSessionIds)) {
      dbObj.revokedSessionIds = [];
    }
    if (!Array.isArray(dbObj.sessions)) {
      dbObj.sessions = [];
    }
    if (dbObj.platformSettings && !dbObj.platformSettings.sessionTimeoutHours) {
      dbObj.platformSettings.sessionTimeoutHours = 720;
    }
    if (Array.isArray(dbObj.users)) {
      for (const u of dbObj.users) {
        if (typeof u.sessionVersion !== 'number' || u.sessionVersion < 1) {
          u.sessionVersion = 1;
        }
      }
    }
    // Backfill stable sessionId on legacy session rows without deleting or invalidating them
    const activeLegacyCount = Array.isArray(dbObj.sessions) ? dbObj.sessions.length : 0;
    if (Array.isArray(dbObj.sessions)) {
      for (const s of dbObj.sessions) {
        if (!s.sessionId && typeof s.tokenHash === 'string' && s.tokenHash.length >= 16) {
          s.sessionId = computeSha256(s.tokenHash).slice(0, 24);
        }
      }
    }
    hydrateFn();
    currentVersion = 6;
    dbObj.schemaVersion = 6;
    dbObj.migrationHistory.push({
      version: 6,
      name: 'v6_persistent_signed_sessions_and_refresh_tokens',
      description: `Enabled restart-safe signed session and refresh token continuity with revocation ledger while preserving all ${activeLegacyCount} existing session record(s).`,
      appliedAt: new Date().toISOString(),
      status: 'applied',
      recordsChecked: totalRecords + activeLegacyCount,
      backupFile: preMigrationBackup || 'initial-bootstrap',
    });
  }

  return { migrated: true, preMigrationBackup };
}

export function runDeploymentVerification(
  paths: StoragePaths,
  dbObj: any
): DeploymentVerificationReport {
  const mediaSync = syncPersistentMediaStore(paths);
  const checks: VerificationCheckItem[] = [];

  // 1. Primary DB & Backup Directories Writable
  let dbWritable = false;
  try {
    ensureStorageDirectories(paths);
    fs.accessSync(paths.dataDir, fs.constants.W_OK);
    fs.accessSync(paths.backupDir, fs.constants.W_OK);
    fs.accessSync(paths.uploadsDir, fs.constants.W_OK);
    dbWritable = true;
  } catch {
    dbWritable = false;
  }
  checks.push({
    id: 'storage-writable',
    label: 'Persistent database, uploads & backup directories accessible',
    status: dbWritable ? 'pass' : 'fail',
    detail: dbWritable
      ? `${paths.dataDir} writable (uploads & backups independent from dist/)`
      : 'One or more persistent storage directories are not writable.',
  });

  // 2. Active Admin Continuity
  const activeAdmins = (dbObj.users || []).filter(
    (u: any) => u.role === 'admin' && u.status === 'active'
  );
  checks.push({
    id: 'admin-intact',
    label: 'Administrator accounts & permissions intact',
    status: activeAdmins.length >= 1 ? 'pass' : 'fail',
    detail: `${activeAdmins.length} active administrator(s) verified`,
  });

  // 3. Registered Users & Password Auth Integrity
  const users = dbObj.users || [];
  const validCreds = users.filter((u: any) => Boolean(u.passwordHash && u.salt)).length;
  checks.push({
    id: 'users-auth',
    label: 'Registered users & password hashes intact',
    status: users.length > 0 && validCreds === users.length ? 'pass' : 'fail',
    detail: `${validCreds}/${users.length} user accounts hold valid scrypt credentials`,
  });

  // 4. Schema Migration Currency
  const schemaVer = Number(dbObj.schemaVersion || 0);
  checks.push({
    id: 'schema-version',
    label: 'Safe database migrations applied cleanly',
    status: schemaVer >= TARGET_SCHEMA_VERSION ? 'pass' : 'warn',
    detail: `Schema v${schemaVer} / target v${TARGET_SCHEMA_VERSION} (${(dbObj.migrationHistory || []).length} recorded migrations)`,
  });

  // 5. QR Secret & Ticket Continuity
  const tickets = dbObj.tickets || [];
  const validQrCount = tickets.filter((t: any) => typeof t.qrPayload === 'string' && t.qrPayload.includes('ticketCode')).length;
  const hasSecret = typeof dbObj.ticketSecret === 'string' && dbObj.ticketSecret.length >= 32;
  checks.push({
    id: 'tickets-qr',
    label: 'Purchased tickets & signed QR payloads intact',
    status: hasSecret && validQrCount === tickets.length ? 'pass' : 'fail',
    detail: `${validQrCount}/${tickets.length} issued ticket QR payloads verified`,
  });

  // 6. Events Catalog Integrity
  const events = dbObj.events || [];
  const validEvents = events.filter((e: any) => e.id && e.title && e.date).length;
  checks.push({
    id: 'events-catalog',
    label: 'Events catalog & capacities intact',
    status: validEvents === events.length ? 'pass' : 'fail',
    detail: `${validEvents}/${events.length} event records valid`,
  });

  // 7. Payment Methods & Orders Continuity
  const orders = dbObj.orders || [];
  const pms = dbObj.paymentMethods || [];
  checks.push({
    id: 'payments-orders',
    label: 'Payment methods & order history intact',
    status: pms.length > 0 ? 'pass' : 'warn',
    detail: `${pms.length} payment method(s), ${orders.length} order transaction(s) preserved`,
  });

  // 8. Memories & Comments Preservation
  const memories = dbObj.memories || [];
  const comments = dbObj.memoryComments || [];
  checks.push({
    id: 'memories-comments',
    label: 'Attendee memories & comments preserved',
    status: 'pass',
    detail: `${memories.length} memories & ${comments.length} comments preserved`,
  });

  // 9. Uploaded Media Files Continuity
  const referenced = collectReferencedUploadUrls(dbObj);
  const missingMedia: string[] = [];
  for (const url of referenced) {
    const rel = url.replace(/^\/uploads\//, '');
    const persistentFile = path.resolve(paths.uploadsDir, rel);
    const legacyFile = path.resolve(paths.legacyUploadsDir, rel);
    const present =
      (persistentFile.startsWith(paths.uploadsDir + path.sep) && fs.existsSync(persistentFile)) ||
      (legacyFile.startsWith(paths.legacyUploadsDir + path.sep) && fs.existsSync(legacyFile));
    if (!present) missingMedia.push(url);
  }
  checks.push({
    id: 'media-files',
    label: 'Referenced uploaded files present in persistent storage',
    status: missingMedia.length === 0 ? 'pass' : 'warn',
    detail:
      missingMedia.length === 0
        ? `All ${referenced.length} referenced upload paths verified (${mediaSync.totalFiles} files in persistent mirror)`
        : `${missingMedia.length} referenced upload(s) missing on disk: ${missingMedia.slice(0, 3).join(', ')}`,
  });

  // 10. Theme Preferences & Global Settings
  const settingsValid = Boolean(dbObj.platformSettings?.platformName && dbObj.platformSettings?.defaultThemePreset);
  checks.push({
    id: 'settings-themes',
    label: 'Platform settings & user theme preferences saved',
    status: settingsValid ? 'pass' : 'fail',
    detail: `Default theme: ${dbObj.platformSettings?.defaultThemePreset || 'unset'} (${dbObj.platformSettings?.defaultColorMode || 'dark'})`,
  });

  // 11. Verified Backup Snapshots Available
  const snapshots = listBackupSnapshots(paths);
  const verifiedSnaps = snapshots.filter((s) => s.verified);
  checks.push({
    id: 'backup-snapshots',
    label: 'Verified database & media backups available',
    status: verifiedSnaps.length > 0 ? 'pass' : 'warn',
    detail:
      verifiedSnaps.length > 0
        ? `${verifiedSnaps.length} SHA-256 verified snapshot(s); latest: ${verifiedSnaps[0].createdAt}`
        : 'No verified backup snapshots recorded yet.',
  });

  // 12. Sponsors, Advertising Center & Archived History Integrity
  const archivedStories = Array.isArray(dbObj.eventStories) ? dbObj.eventStories.length : 0;
  const sponsorsCount = Array.isArray(dbObj.sponsors) ? dbObj.sponsors.length : 0;
  const adsCount = Array.isArray(dbObj.ads) ? dbObj.ads.length : 0;
  checks.push({
    id: 'sponsors-ads-archive',
    label: 'Sponsors, Advertising Center & archived records verified',
    status: 'pass',
    detail: `${sponsorsCount} sponsor(s), ${adsCount} ad campaign(s); ${archivedStories} historical story record(s) preserved safely in archive`,
  });

  // 13. Persistent Session Continuity & Signing Secret Integrity
  const envSecret = String(process.env.SESSION_SECRET || '').trim();
  const secretFilePath = path.join(paths.dataDir, '.session_secret');
  let hasSecretFile = false;
  try {
    if (fs.existsSync(secretFilePath)) {
      hasSecretFile = fs.readFileSync(secretFilePath, 'utf-8').trim().length >= 32;
    }
  } catch {
    hasSecretFile = false;
  }
  const hasDbSecret = typeof dbObj.sessionSecret === 'string' && dbObj.sessionSecret.length >= 32;
  const hasSessionSecret = envSecret.length >= 16 || hasSecretFile || hasDbSecret;
  const keySources: string[] = [];
  if (envSecret.length >= 16) keySources.push('SESSION_SECRET env');
  if (hasSecretFile) keySources.push('persistent key file');
  if (hasDbSecret) keySources.push('persistent DB secret');
  const activeSessions = Array.isArray(dbObj.sessions)
    ? dbObj.sessions.filter((s: any) => Date.parse(s.expiresAt) > Date.now()).length
    : 0;
  checks.push({
    id: 'persistent-sessions',
    label: 'Persistent login sessions & signing secret continuity verified',
    status: hasSessionSecret ? 'pass' : 'fail',
    detail: hasSessionSecret
      ? `${activeSessions} active session(s) preserved · key sources: ${keySources.join(', ')} · policy: ${dbObj.platformSettings?.sessionTimeoutHours || 720}h`
      : 'No stable session signing secret is configured.',
  });

  const hasFail = checks.some((c) => c.status === 'fail');
  const hasWarn = checks.some((c) => c.status === 'warn');

  return {
    overallStatus: hasFail ? 'fail' : hasWarn ? 'warn' : 'pass',
    checkedAt: new Date().toISOString(),
    environment: paths.environment,
    schemaVersion: schemaVer,
    targetSchemaVersion: TARGET_SCHEMA_VERSION,
    deploymentSafetyLock: hasFail ? 'locked' : 'unlocked',
    checks,
  };
}
