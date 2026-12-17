export type UserRole = 'user' | 'admin';
export type AccountStatus = 'active' | 'suspended';

export type ThemePresetId =
  | 'dynamic-original'
  | 'midnight-black'
  | 'neon-future'
  | 'pure-minimal'
  | 'luxury-gold'
  | 'cyberpunk'
  | 'aurora';

export interface User {
  id: string;
  fullName: string;
  username: string;
  email: string;
  phone: string;
  role: UserRole;
  status: AccountStatus;
  emailVerified: boolean;
  phoneVerified: boolean;
  avatar: string;
  bio: string;
  city: string;
  preferences: {
    theme: 'dark' | 'light';
    themePreset?: ThemePresetId | null;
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
}

export type EventCategory =
  | 'Music & Concerts'
  | 'Tech & Innovation'
  | 'Art & Culture'
  | 'Sports & Fitness'
  | 'Business & Gala'
  | 'Festivals & Nightlife'
  | 'Workshops';

export interface EventCategoryItem {
  id: string;
  name: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface EventAudienceItem {
  id: string;
  name: string;
  description?: string;
  isActive: boolean;
  createdAt: string;
}

export type PasswordRecoveryStatus = 'pending' | 'approved' | 'rejected' | 'completed';

export interface PasswordRecoveryRequest {
  id: string;
  userId: string;
  userName: string;
  userUsername: string;
  userEmail: string;
  userPhone?: string;
  status: PasswordRecoveryStatus;
  requestedAt: string;
  expiresAt: string;
  reviewedBy?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  reviewNote?: string;
  approvalCode?: string;
}

export type EventStatus = 'draft' | 'scheduled' | 'published' | 'cancelled' | 'completed';

export interface EventItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  category: EventCategory | string;
  targetAudience?: string;
  date: string; // YYYY-MM-DD (Start Date)
  endDate?: string; // YYYY-MM-DD (End Date, defaults to date)
  time: string; // HH:mm (Start Time)
  endTime: string; // HH:mm (End Time)
  venue: string;
  city: string;
  organizerName: string;
  organizerContact: string;
  posterUrl: string;
  videoUrl?: string;
  videoDurationSeconds?: number;
  price: number;
  currency: string;
  totalTickets: number;
  soldTickets: number;
  pendingTickets: number;
  status: EventStatus;
  scheduledPublishAt?: string | null;
  isFeatured: boolean;
  isSponsored?: boolean;
  sponsorLabel?: string;
  sponsors?: TicketSponsorSnapshot[];
  serviceFeePercent?: number;
  viewsCount?: number;
  sharesCount?: number;
  savesCount?: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type SponsorTier = 'title' | 'presenting' | 'gold' | 'partner';
export type SponsorPlacementMode = 'header_seal' | 'footer_plate' | 'both';
export type SponsorTargetMode = 'all' | 'events' | 'categories';

export interface TicketSponsorSnapshot {
  sponsorId: string;
  name: string;
  logoUrl: string;
  accentColor: string;
  tier: SponsorTier;
  placement: SponsorPlacementMode;
  tagline?: string;
  promoOffer?: string;
}

export interface SponsorItem {
  id: string;
  name: string;
  logoUrl: string;
  accentColor: string;
  tier: SponsorTier;
  placement: SponsorPlacementMode;
  tagline?: string;
  promoOffer?: string;
  websiteUrl?: string;
  targetMode: SponsorTargetMode;
  targetEventIds: string[];
  targetCategories: string[];
  isActive: boolean;
  sortOrder: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type PaymentProviderType = 'telebirr' | 'cbe_birr' | 'cbe_bank' | 'abyssinia' | 'custom';

export interface PaymentMethod {
  id: string;
  name: string;
  providerType: PaymentProviderType;
  accountName: string;
  accountNumber: string;
  instructions: string;
  description: string;
  qrImageUrl: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export type OrderStatus = 'pending' | 'approved' | 'rejected';

export interface TicketOrder {
  id: string;
  orderNumber: string;
  userId: string;
  userName: string;
  userEmail: string;
  userPhone: string;
  eventId: string;
  eventTitle: string;
  eventCategory?: string;
  eventDate: string;
  eventEndDate?: string;
  eventTime: string;
  eventEndTime?: string;
  eventVenue: string;
  eventCity?: string;
  eventPosterUrl: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  currency: string;
  paymentMethodId: string;
  paymentMethodName: string;
  transactionReference: string;
  payerName: string;
  payerPhone: string;
  proofUrl: string;
  proofFileName: string;
  status: OrderStatus;
  adminNotes: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type TicketStatus = 'valid' | 'used' | 'cancelled';
export type TicketValidityStatus =
  | 'VALID'
  | 'CANCELLED'
  | 'USED'
  | 'PARTIALLY USED'
  | 'PENDING'
  | 'INVALID';

export interface TicketCheckInEntry {
  count: number;
  checkedInAt: string;
  checkedInBy: string;
}

export interface DigitalTicket {
  id: string;
  ticketCode: string;
  qrPayload: string;
  orderId: string;
  orderNumber?: string;
  eventId: string;
  eventTitle: string;
  eventCategory?: string;
  eventDate: string;
  eventEndDate?: string;
  eventTime: string;
  eventEndTime?: string;
  eventVenue: string;
  eventCity?: string;
  organizerName?: string;
  eventPosterUrl: string;
  userId: string;
  holderName: string;
  holderAvatar?: string;
  holderEmail?: string;
  holderPhone: string;
  quantity?: number;
  checkedInCount?: number;
  checkInHistory?: TicketCheckInEntry[];
  unitPrice: number;
  totalPrice?: number;
  currency: string;
  paymentStatus?: OrderStatus;
  status: TicketStatus;
  sponsors?: TicketSponsorSnapshot[];
  checkedInAt?: string;
  checkedInBy?: string;
  cancelledAt?: string;
  cancelledBy?: string;
  cancelReason?: string;
  issuedAt: string;
}

export interface MemoryComment {
  id: string;
  memoryId: string;
  userId: string;
  userName: string;
  userUsername: string;
  userAvatar: string;
  text: string;
  createdAt: string;
}

export interface MemoryReport {
  id: string;
  userId: string;
  userName: string;
  reason: string;
  createdAt: string;
}

export interface EventMemory {
  id: string;
  userId: string;
  userName: string;
  userUsername: string;
  userAvatar: string;
  eventId: string;
  eventTitle: string;
  caption: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  likes: string[];
  commentsCount: number;
  comments?: MemoryComment[];
  reports: MemoryReport[];
  isHidden: boolean;
  createdAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  category: 'event' | 'payment' | 'ticket' | 'announcement' | 'system';
  relatedId?: string;
  read: boolean;
  createdAt: string;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  priority: 'normal' | 'important' | 'urgent';
  targetAudience: 'all' | 'specific';
  targetUserIds: string[];
  publishedBy: string;
  publishedByName: string;
  createdAt: string;
}

export interface DashboardCopyConfig {
  heroEyebrow?: string;
  heroTitle?: string;
  heroCtaLabel?: string;
  showGreeting?: boolean;
  showStats?: boolean;
  statPassesLabel?: string;
  statPendingLabel?: string;
  statMemoriesLabel?: string;
  statAlertsLabel?: string;
  showFeatured?: boolean;
  featuredLabel?: string;
  featuredCtaLabel?: string;
  showAnnouncements?: boolean;
  showRecommended?: boolean;
  recommendedTitle?: string;
  recommendedSubtitle?: string;
  showTrending?: boolean;
  trendingTitle?: string;
  trendingSubtitle?: string;
  showCurated?: boolean;
  curatedTitle?: string;
  curatedSubtitle?: string;
  showMemories?: boolean;
  memoriesTitle?: string;
  memoriesSubtitle?: string;
  showRecent?: boolean;
  recentTitle?: string;
  ordersTitle?: string;
}

export type DashboardVideoHeightPreset = 'compact' | 'standard' | 'cinema' | 'immersive' | 'custom';

export interface DashboardVideoDisplayConfig {
  heightPreset?: DashboardVideoHeightPreset;
  customHeightPx?: number;
  fitMode?: 'cover' | 'contain';
  scale?: number;
  focusX?: number;
  focusY?: number;
  opacity?: number;
  clipStartSec?: number;
  clipEndSec?: number;
}

export interface DashboardVideoLibraryItem {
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
}

export type AdFormat =
  | 'landscape'
  | 'portrait'
  | 'square'
  | 'banner'
  | 'video'
  | 'sponsored_card';

export type AdPlacement =
  | 'dashboard_hero'
  | 'dashboard_banner'
  | 'explore_feed'
  | 'explore_between'
  | 'event_detail'
  | 'memories_feed'
  | 'search_results'
  | 'category_page'
  | 'notifications_area'
  | 'offers_showcase';

export type AdLabelType = 'AD' | 'SPONSORED' | 'PROMOTED' | 'SPONSORED BY';
export type AdCampaignStatus = 'active' | 'paused' | 'scheduled' | 'ended';

export interface AdCampaignItem {
  id: string;
  advertiserName: string;
  advertiserContact?: string;
  brandLogoUrl?: string;
  accentColor?: string;
  title: string;
  headline: string;
  description: string;
  ctaLabel: string;
  destinationUrl: string;
  linkedEventId?: string;
  format: AdFormat;
  mediaType: 'image' | 'video';
  mediaUrl: string;
  posterUrl?: string;
  placements: AdPlacement[];
  labelType: AdLabelType;
  startDate: string;
  endDate: string;
  dailyStartHour?: number;
  dailyEndHour?: number;
  status: AdCampaignStatus;
  impressionLimit?: number;
  clickLimit?: number;
  budgetAmount?: number;
  budgetCurrency?: string;
  impressions: number;
  uniqueReach: number;
  clicks: number;
  videoViews: number;
  videoCompletions: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type AdReportStatus = 'pending' | 'reviewed' | 'dismissed';

export interface AdReportItem {
  id: string;
  adId: string;
  adTitle: string;
  advertiserName: string;
  placement: string;
  userId: string;
  userName: string;
  reason: string;
  status: AdReportStatus;
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export interface AdAnalyticsSummary {
  totals: {
    totalCampaigns: number;
    activeCampaigns: number;
    impressions: number;
    uniqueReach: number;
    clicks: number;
    ctr: number;
    videoViews: number;
    videoCompletions: number;
    videoCompletionRate: number;
    totalBudget: number;
    pendingReports: number;
  };
  byCampaign: Array<{
    id: string;
    title: string;
    advertiserName: string;
    format: AdFormat;
    status: AdCampaignStatus;
    impressions: number;
    uniqueReach: number;
    clicks: number;
    ctr: number;
    videoViews: number;
    videoCompletions: number;
    videoCompletionRate: number;
    budgetAmount: number;
    startDate: string;
    endDate: string;
  }>;
  byPlacement: Array<{
    placement: AdPlacement;
    impressions: number;
    uniqueReach: number;
    clicks: number;
    ctr: number;
    videoViews: number;
  }>;
  byAdvertiser: Array<{
    advertiserName: string;
    campaignsCount: number;
    impressions: number;
    uniqueReach: number;
    clicks: number;
    ctr: number;
    totalBudget: number;
  }>;
  byDay: Array<{
    date: string;
    impressions: number;
    clicks: number;
    videoViews: number;
  }>;
}

export type CampaignSegment =
  | 'all'
  | 'interests'
  | 'inactive'
  | 'ticket-holders'
  | 'high-loyalty';

export interface MarketingCampaign {
  id: string;
  title: string;
  type: 'launch' | 'early-bird' | 'reminder' | 'referral' | 'loyalty' | 're-engagement';
  targetSegment: CampaignSegment;
  targetInterests?: string[];
  subject: string;
  message: string;
  promoEventId?: string;
  promoEventTitle?: string;
  sentCount: number;
  status: 'sent';
  createdBy: string;
  createdByName: string;
  createdAt: string;
}

export interface AdminGrowthAnalytics {
  dau: number;
  wau: number;
  mau: number;
  totalRegistrations: number;
  repeatBuyerRate: number;
  totalEventViews: number;
  totalEventShares: number;
  totalSavedEvents: number;
  viewToOrderConversionRate: number;
  referralConversions: number;
  referralSignups: number;
  activeAdsCount: number;
  totalAdImpressions: number;
  campaignsSent: number;
  estimatedCommissionRevenue: number;
  topEvents: Array<{
    id: string;
    title: string;
    category: string;
    views: number;
    saves: number;
    shares: number;
    sold: number;
    conversionRate: number;
  }>;
  topOrganizers: Array<{
    organizerName: string;
    eventsCount: number;
    ticketsSold: number;
    followers: number;
    revenue: number;
  }>;
  loyaltyLeaderboard: Array<{
    userId: string;
    fullName: string;
    username: string;
    points: number;
    tier: string;
    referrals: number;
  }>;
}

export interface PlatformSettings {
  platformName: string;
  tagline: string;
  currency: string;
  supportEmail: string;
  supportPhone: string;
  allowMemoriesUploads: boolean;
  requireVerificationToBuy: boolean;
  maintenanceMode: boolean;
  maxTicketsPerOrder: number;
  defaultThemePreset?: ThemePresetId;
  defaultColorMode?: 'dark' | 'light';
  enabledThemes?: ThemePresetId[];
  brandAccentColor?: string;
  brandLogoUrl?: string;
  heroBannerMessage?: string;
  dashboardCopy?: DashboardCopyConfig;
  dashboardVideoEnabled?: boolean;
  dashboardVideoUrl?: string;
  dashboardVideoPosterUrl?: string;
  dashboardVideoConfig?: DashboardVideoDisplayConfig;
  dashboardVideoLibrary?: DashboardVideoLibraryItem[];
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  createdAt: string;
}

export interface AdminOverviewData {
  metrics: {
    totalUsers: number;
    activeUsers: number;
    totalEvents: number;
    publishedEvents: number;
    upcomingEvents: number;
    totalTicketsSold: number;
    totalRevenue: number;
    pendingPayments: number;
    approvedPayments: number;
    rejectedPayments: number;
    totalMemories: number;
    reportedMemories: number;
  };
  revenueByDay: Array<{ date: string; revenue: number; tickets: number }>;
  revenueByEvent: Array<{ eventId: string; title: string; sold: number; total: number; revenue: number }>;
  paymentMethodBreakdown: Array<{ name: string; count: number; amount: number }>;
  recentRegistrations: User[];
  recentTransactions: TicketOrder[];
  activityFeed: ActivityLog[];
}

export type UserTabId = 'home' | 'explore' | 'tickets' | 'memories' | 'notifications' | 'profile' | 'settings';
export type AdminTabId =
  | 'overview'
  | 'events'
  | 'publish'
  | 'tickets'
  | 'payments'
  | 'payment-settings'
  | 'users'
  | 'memories'
  | 'announcements'
  | 'ads'
  | 'analytics'
  | 'settings'
  | 'backbone';

export interface BackboneMigrationRecord {
  version: number;
  name: string;
  description: string;
  appliedAt: string;
  status: 'applied';
  recordsChecked: number;
  backupFile: string;
}

export interface BackboneBackupInfo {
  filename: string;
  kind: 'auto' | 'pre-migration' | 'manual' | 'pre-restore';
  createdAt: string;
  schemaVersion: number;
  environment: 'development' | 'staging' | 'production';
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

export interface BackboneVerificationCheck {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export interface BackboneVerificationReport {
  overallStatus: 'pass' | 'warn' | 'fail';
  checkedAt: string;
  environment: 'development' | 'staging' | 'production';
  schemaVersion: number;
  targetSchemaVersion: number;
  deploymentSafetyLock: 'unlocked' | 'locked';
  checks: BackboneVerificationCheck[];
}

export interface BackboneStatusData {
  environment: 'development' | 'staging' | 'production';
  nonDestructiveMode: boolean;
  paths: {
    dataDir: string;
    uploadsDir: string;
    backupDir: string;
  };
  schemaVersion: number;
  targetSchemaVersion: number;
  migrationHistory: BackboneMigrationRecord[];
  mediaAssetsCount: number;
  backups: BackboneBackupInfo[];
  verification: BackboneVerificationReport;
}
