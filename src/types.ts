export type UserRole = 'student' | 'seller' | 'admin' | 'owner' | 'moderator' | 'employee';

export type SellerRankTier = 'EUS Member' | 'Bronze' | 'Silver' | 'Gold' | 'Diamond';

export type ReputationBadge =
  | 'New Member'
  | 'Active Member'
  | 'Trusted Seller'
  | 'Verified Seller'
  | 'Top Seller'
  | 'Community Leader'
  | 'Top Contributor'
  | 'Campus Ambassador';

export interface DormLocation {
  block: string;
  building: string;
  room: string;
}

export interface University {
  id: string;
  name: string;
  createdAt: string;
}

export interface User {
  id: string;
  name: string;
  username?: string;
  email: string;
  phone: string;
  avatar: string;
  coverImage?: string;
  bio?: string;
  customStatus?: string;
  department?: string;
  university?: string;
  academicYear?: 'Freshman' | 'Sophomore' | 'Junior' | 'Senior' | 'Postgraduate' | 'Faculty';
  skills?: string[];
  interests?: string[];
  role: UserRole;
  dormLocation: DormLocation;
  isOnline?: boolean;
  lastActive?: string;
  sellerRank: SellerRankTier;
  verified: boolean;
  completedOrders: number;
  rating: number;
  reviewsCount: number;
  responseSpeed: string;
  complaints: number;
  isSuspended: boolean;
  isOwner?: boolean;
  rawPassword?: string;
  bannerUrl?: string;
  createdAt: string;
  // Community & Reputation
  communityReputation?: number;
  trustScore?: number; // 0 - 100
  contributionScore?: number;
  followersCount?: number;
  followingCount?: number;
  totalLikes?: number;
  badges?: ReputationBadge[];
  joinedCommunitiesCount?: number;
  sellerPaymentProfile?: SellerPaymentProfile;
  employeePaymentProfile?: EmployeePaymentProfile;
  walletBalance?: number; // Business Analytics Earnings (not real spendable money)
  // Birthday System Fields
  dob?: string;
  showBirthYear?: boolean;
  birthdayVisibility?: 'public' | 'friends' | 'private';
  birthdayPrivacySettings?: BirthdayPrivacySettings;
  birthdayAchievements?: BirthdayAchievement[];
  paymentMethods?: {
    id: string;
    type: 'bank' | 'mobile_money' | 'digital_wallet' | 'card' | 'other';
    providerName: string;
    accountHolder: string;
    accountNumber: string;
    isDefault?: boolean;
    enabled?: boolean;
  }[];
}

export interface UserRecord extends User {
  salt?: string;
  passwordHash?: string;
}

export type BirthdayVisibility = 'public' | 'friends' | 'private';

export interface BirthdayPrivacySettings {
  showBirthYear: boolean;
  visibility: BirthdayVisibility;
  allowWishes: boolean;
  allowComments: boolean;
  notifyFriends: boolean;
  autoPostBirthday: boolean;
}

export interface BirthdayGift {
  id: string;
  type: 'cake' | 'champagne' | 'balloons' | 'crown' | 'star' | 'giftbox';
  name: string;
  icon: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  message?: string;
  createdAt: string;
}

export interface BirthdayWish {
  id: string;
  recipientId: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  senderRole?: UserRole;
  text?: string;
  emojiReaction?: string;
  stickerUrl?: string;
  voiceNoteUrl?: string;
  voiceDuration?: number;
  photoUrl?: string;
  gift?: BirthdayGift;
  likesCount?: number;
  likedByMe?: boolean;
  createdAt: string;
}

export interface BirthdayAchievement {
  id: string;
  title: string;
  icon: string;
  description: string;
  dateUnlocked: string;
  isPermanent?: boolean;
}

export interface BirthdayAnalytics {
  wishesReceived: number;
  reactionsCount: number;
  profileVisitorsCount: number;
  giftsCount: number;
  voiceNotesCount: number;
  photosCount: number;
}

export interface UserBirthdayInfo {
  dob?: string;
  showBirthYear?: boolean;
  birthdayVisibility?: BirthdayVisibility;
  birthdayPrivacySettings?: BirthdayPrivacySettings;
  birthdayAchievements?: BirthdayAchievement[];
  isBirthdayToday?: boolean;
  daysUntilBirthday?: number;
}

export type CommunityCategory =
  | 'General'
  | 'Freshmen'
  | 'Sophomore'
  | 'Junior'
  | 'Senior'
  | 'Departments'
  | 'Dormitories'
  | 'Clubs'
  | 'Sports'
  | 'Business'
  | 'Technology'
  | 'Music'
  | 'Art'
  | 'Jobs'
  | 'Academic'
  | 'Events'
  | 'Lost & Found'
  | 'Marketplace Updates';

export type PostType =
  | 'discussion'
  | 'event'
  | 'poll'
  | 'lost_found'
  | 'academic'
  | 'study_group'
  | 'club'
  | 'announcement'
  | 'social'
  | 'repost'
  | 'marketplace_share';

export interface StoryViewer {
  userId: string;
  userName: string;
  userAvatar: string;
  viewedAt: string;
}

export interface Story {
  id: string;
  userId: string;
  userName: string;
  userAvatar: string;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  duration?: number; // for videos
  caption?: string;
  mentions?: string[]; // userIds
  viewers: StoryViewer[];
  expiresAt: string;
  createdAt: string;
}

export interface ClipComment {
  id: string;
  clipId: string;
  reelId?: string;
  userId: string;
  userName: string;
  userAvatar: string;
  userRole?: UserRole;
  userVerified?: boolean;
  text: string;
  createdAt: string;
  likesCount: number;
  likedByMe?: boolean;
  isPinned?: boolean;
  parentCommentId?: string;
  replies?: ClipComment[];
}

export type ReelComment = ClipComment;

export interface ClipAnalytics {
  watchTimeSeconds: number;
  avgWatchDuration: number;
  completionRatePercent: number;
  reach: number;
  impressions: number;
  visibilityScore?: number;
  retentionCurve?: number[];
  uniqueViewers?: number;
  todayViews?: number;
  weeklyViews?: number;
  monthlyViews?: number;
  lifetimeViews?: number;
  engagementRatePercent?: number;
  trafficSources?: Record<string, number>;
  deviceTypes?: Record<string, number>;
  topRegions?: { country: string; city: string; count: number }[];
  peakViewingTimes?: number[];
  newFollowers?: number;
  profileVisits?: number;
}

export interface Clip {
  id: string;
  userId: string;
  userName: string;
  userAvatar: string;
  userRole?: UserRole;
  userVerified?: boolean;
  videoUrl: string;
  thumbnailUrl: string;
  previewUrl?: string;
  caption: string;
  hashtags: string[];
  mentions: string[];
  soundTitle?: string;
  soundAuthor?: string;
  location?: string;
  category?: string;
  visibility?: 'public' | 'followers' | 'private';
  allowComments?: boolean;
  allowDuet?: boolean;
  allowDownloads?: boolean;
  status?: 'active' | 'processing' | 'flagged' | 'hidden' | 'rejected';
  processingState?: 'uploading' | 'processing' | 'ready' | 'failed';
  moderationStatus?: 'clean' | 'flagged' | 'reviewed' | 'approved' | 'rejected';
  duration?: number;
  width?: number;
  height?: number;
  resolution?: string;
  aspectRatio?: '9:16' | '4:5' | '16:9' | '1:1' | '4:3';
  size?: number;
  codec?: string;
  bitrate?: number;
  rotation?: number;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  savesCount: number;
  viewsCount: number;
  repostsCount?: number;
  uniqueViewersCount?: number;
  todayViewsCount?: number;
  weeklyViewsCount?: number;
  monthlyViewsCount?: number;
  lifetimeViewsCount?: number;
  reportsCount?: number;
  likedByMe?: boolean;
  savedByMe?: boolean;
  repostedByMe?: boolean;
  followedCreatorByMe?: boolean;
  createdAt: string;
  updatedAt?: string;
  featured?: boolean;
  pinned?: boolean;
  comments?: ClipComment[];
  analytics?: ClipAnalytics;
}

export type Reel = Clip;

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  authorRole: UserRole;
  authorVerified?: boolean;
  text: string;
  timestamp: string;
  likesCount: number;
  likedByMe?: boolean;
  replies?: PostComment[];
}

export interface PollOption {
  id: string;
  text: string;
  votes: number;
  voterIds?: string[];
}

export interface EventDetails {
  title: string;
  date: string;
  time: string;
  location: string;
  organizer: string;
  rsvpCount: number;
  rsvpedUserIds?: string[];
  userRSVPd?: boolean;
}

export interface LostFoundDetails {
  status: 'lost' | 'found';
  item: string;
  location: string;
  date: string;
  contactPhone?: string;
  resolved?: boolean;
}

export interface CommunityPost {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  authorRole: UserRole;
  authorRank?: SellerRankTier;
  authorVerified?: boolean;
  authorReputation?: number;
  communityId?: string;
  communityName?: string;
  communityLogo?: string;
  title?: string;
  content: string;
  postType: PostType;
  category: CommunityCategory;
  photos?: string[];
  videoUrl?: string;
  attachments?: { name: string; url: string; size?: string }[];
  pollOptions?: PollOption[];
  myPollVoteId?: string;
  eventDetails?: EventDetails;
  lostFoundDetails?: LostFoundDetails;
  marketplaceItem?: Product; // For marketplace sharing
  sharedPostId?: string; // For reposts
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  savesCount: number;
  likedByMe?: boolean;
  savedByMe?: boolean;
  comments?: PostComment[];
  tags: string[];
  isPinned?: boolean;
  isArchived?: boolean;
  createdAt: string;
}

export type GroupRole =
  | 'Owner'
  | 'Chief Owner'
  | 'Admin'
  | 'Moderator'
  | 'Verified Leader'
  | 'Verified Seller'
  | 'Trusted Member'
  | 'Verified Member'
  | 'Member'
  | 'Restricted Member'
  | 'Muted Member'
  | 'Banned Member'
  | 'Guest';

export type GroupPermission =
  | 'send_messages'
  | 'upload_files'
  | 'pin_messages'
  | 'delete_messages'
  | 'delete_posts'
  | 'pin_posts'
  | 'create_announcements'
  | 'mute_members'
  | 'ban_users'
  | 'kick_members'
  | 'approve_join_requests'
  | 'manage_events'
  | 'edit_group_info'
  | 'assign_roles'
  | 'delete_media'
  | 'manage_reports'
  | 'create_polls'
  | 'invite_users'
  | 'manage_stories'
  | 'manage_live_streams'
  | 'manage_bots'
  | 'manage_marketplace';

export type GroupPrivacy = 'public' | 'private' | 'invite_only' | 'hidden';

export type GroupType = 'group' | 'channel';

export type GroupSubType = 
  | 'standard'
  | 'business'
  | 'marketplace_seller'
  | 'study'
  | 'department'
  | 'club'
  | 'verified_channel'
  | 'official_marketplace'
  | 'brand_channel';

export type GroupMemberStatus = 'active' | 'muted' | 'banned' | 'pending';

export interface GroupMember {
  userId: string;
  name: string;
  avatar: string;
  role: GroupRole;
  status: GroupMemberStatus;
  joinedAt: string;
  nickname?: string;
  warningsCount: number;
  mutedUntil?: string;
  bioInGroup?: string;
  department?: string;
  verified?: boolean;
}

export interface GroupJoinRequest {
  id: string;
  groupId: string;
  userId: string;
  userName: string;
  userAvatar: string;
  message?: string;
  requestedAt: string;
  status: 'pending' | 'approved' | 'declined';
}

export interface GroupInvitation {
  id: string;
  groupId: string;
  groupName: string;
  inviteCode: string;
  createdBy: string;
  expiresAt?: string;
  maxUses?: number;
  usesCount: number;
}

export interface GroupAnnouncement {
  id: string;
  groupId: string;
  title: string;
  content: string;
  authorName: string;
  authorAvatar: string;
  isPinned: boolean;
  createdAt: string;
}

export interface GroupChatMessage {
  id: string;
  groupId: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  senderRole: GroupRole;
  text?: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video' | 'voice' | 'file';
  fileName?: string;
  fileSize?: string;
  replyToId?: string;
  replyToText?: string;
  replyToSender?: string;
  isPinned?: boolean;
  reactions?: Record<string, string[]>; // emoji -> array of userIds
  createdAt: string;
  isEdited?: boolean;
  sharedItem?: ShareableItem;
}

export interface GroupResourceFile {
  id: string;
  groupId: string;
  name: string;
  fileUrl: string;
  fileType: 'pdf' | 'doc' | 'xls' | 'ppt' | 'zip' | 'image' | 'video' | 'audio';
  fileSize: string;
  uploadedBy: string;
  uploadedByName: string;
  downloadsCount: number;
  version: string;
  createdAt: string;
  description?: string;
}

export interface GroupEvent {
  id: string;
  groupId: string;
  title: string;
  description: string;
  date: string;
  time: string;
  location: string;
  organizerName: string;
  organizerAvatar?: string;
  rsvpCount: number;
  rsvpedUserIds: string[];
  maxAttendees?: number;
  eventType: 'Meeting' | 'Campus Event' | 'Study Session' | 'Deadline' | 'Competition';
  createdAt: string;
}

export interface GroupModerationReport {
  id: string;
  groupId: string;
  reporterId: string;
  reporterName: string;
  targetType: 'post' | 'message' | 'member';
  targetId: string;
  reason: string;
  status: 'pending' | 'resolved';
  actionTaken?: string;
  createdAt: string;
}

export interface GroupAuditLog {
  id: string;
  groupId: string;
  actorName: string;
  action: string;
  details: string;
  timestamp: string;
}

export interface CommunityGroup {
  id: string;
  name: string;
  type: GroupType;
  subType?: GroupSubType;
  username: string; // Unique handle e.g. @techguild
  slug: string;
  logo: string;
  banner: string;
  description: string;
  category: CommunityCategory;
  tags: string[];
  privacy: GroupPrivacy;
  approvalRequired: boolean;
  welcomeMessage?: string;
  rules: string[];
  location?: string;
  maxMembers?: number;
  customThemeColor?: string;
  customLinks?: { id: string; title: string; url: string }[];
  featureToggles?: { enableChat: boolean; enableFiles: boolean; enableEvents: boolean; enableMarketplace: boolean };
  isSuspended?: boolean;
  suspendedReason?: string;
  ownerId: string;
  ownerName: string;
  ownerAvatar: string;
  memberCount: number;
  postCount: number;
  fileCount?: number;
  eventCount?: number;
  isJoined?: boolean;
  userRole?: GroupRole;
  userMemberStatus?: GroupMemberStatus;
  userPermissions?: GroupPermission[];
  members?: GroupMember[];
  joinRequests?: GroupJoinRequest[];
  announcements?: GroupAnnouncement[];
  chatMessages?: GroupChatMessage[];
  files?: GroupResourceFile[];
  events?: GroupEvent[];
  auditLogs?: GroupAuditLog[];
  reports?: GroupModerationReport[];
  pinnedPostIds?: string[];
  verified?: boolean;
  verificationRequested?: boolean;
  createdAt: string;
}

export type ProductCategory =
  | 'Products'
  | 'Services'
  | 'Food'
  | 'Food & Drinks'
  | 'Books'
  | 'Education'
  | 'Electronics'
  | 'Fashion'
  | 'Housing'
  | 'Transportation'
  | 'Jobs'
  | 'Tutoring'
  | 'Digital Services'
  | 'Requests'
  | 'Stationery'
  | 'Other';

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number; // in ETB
  category: ProductCategory;
  photos: string[];
  sellerId: string;
  sellerName: string;
  sellerAvatar: string;
  sellerRank: SellerRankTier;
  sellerVerified: boolean;
  dormLocation: string;
  negotiable: boolean;
  isApproved: boolean;
  isFeatured: boolean;
  isAdminOfficial?: boolean;
  officialBadgeText?: string;
  availability: 'In Stock' | 'Out of Stock' | 'Reserved';
  createdAt: string;
  tags: string[];
  condition?: 'Brand New' | 'Like New' | 'Good' | 'Fair' | 'Refurbished';
  deliveryOptions?: string[];
  viewsCount?: number;
  likesCount?: number;
  originalPrice?: number;
  specifications?: { label: string; value: string }[];
}

export type OrderStatus =
  | 'Pending'
  | 'Accepted'
  | 'Preparing'
  | 'Out for delivery'
  | 'Completed'
  | 'Cancelled';

export interface Order {
  id: string;
  buyerId: string;
  buyerName: string;
  buyerPhone: string;
  sellerId: string;
  sellerName: string;
  sellerPhone?: string;
  sellerDorm?: string;
  productId: string;
  productName: string;
  productPhoto: string;
  price: number;
  deliveryType: 'Dorm-to-door' | 'Campus Pickup';
  deliveryLocation: DormLocation;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
  notes?: string;
  rating?: number;
  reviewComment?: string;
  feedbackApproved?: boolean;
}

export type ChatType = 'direct' | 'group' | 'channel';

export interface ChatParticipant {
  userId: string;
  role?: 'admin' | 'member';
  joinedAt: string;
}

export interface ChatThread {
  id: string;
  type: ChatType;
  participants: ChatParticipant[];
  name?: string; // For groups/channels
  avatar?: string;
  description?: string;
  isPinned?: boolean;
  lastMessage?: string;
  updatedAt: string;
  createdBy?: string;
  isGroup?: boolean;
  createdAt?: string;
  
  // Legacy Marketplace Support
  productId?: string;
  productName?: string;
  productPhoto?: string;
  productPrice?: number;
  buyerId?: string;
  buyerName?: string;
  sellerId?: string;
  sellerName?: string;
  
  // Service Support
  requestId?: string;
  serviceTitle?: string;
  servicePrice?: number | string;
  
  // Enriched frontend fields
  unreadCount?: number;
  otherUser?: User; // for direct chats
}

export type ShareableType =
  | 'product'
  | 'post'
  | 'clip'
  | 'reel'
  | 'service'
  | 'profile'
  | 'comment'
  | 'announcement'
  | 'event'
  | 'file'
  | 'image'
  | 'group';

export interface ShareableItem {
  type: ShareableType;
  id: string;
  title: string;
  description?: string;
  imageUrl?: string;
  thumbnailUrl?: string;
  url?: string;
  price?: number | string;
  category?: string;
  authorName?: string;
  authorAvatar?: string;
  targetId?: string;
  targetRoute?: string;
  extraData?: Record<string, any>;
  createdAt?: string;
}

export interface ChatMessage {
  id: string;
  chatId: string;
  senderId: string;
  senderName?: string;
  senderAvatar?: string;
  receiverId?: string;
  text: string;
  mediaUrl?: string;
  imageUrl?: string;
  mediaType?: 'image' | 'video' | 'audio' | 'document';
  replyToId?: string;
  isReadBy?: string[]; 
  isRead?: boolean;
  status?: 'sending' | 'sent' | 'delivered' | 'read';
  timestamp: string;
  isEdited?: boolean;
  orderId?: string;
  sharedItem?: ShareableItem;
}

export interface Review {
  id: string;
  sellerId: string;
  buyerId: string;
  buyerName: string;
  buyerAvatar: string;
  productId: string;
  rating: number;
  comment: string;
  categoryScores: {
    quality: number;
    communication: number;
    delivery: number;
  };
  createdAt: string;
}

export type NotificationCategory =
  | 'all'
  | 'community'
  | 'marketplace'
  | 'messaging'
  | 'social'
  | 'wallet'
  | 'security'
  | 'creator'
  | 'system'
  | 'admin'
  | 'achievement'
  | 'reminder'
  | 'mention';

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type:
    | 'order'
    | 'approval'
    | 'chat'
    | 'message'
    | 'rank'
    | 'system'
    | 'like'
    | 'announcement'
    | 'comment'
    | 'community'
    | 'mention'
    | 'follow'
    | 'share'
    | 'save'
    | 'repost'
    | 'story_reply'
    | 'clip_like'
    | 'reel_like'
    | 'wallet'
    | 'transfer'
    | 'escrow'
    | 'security'
    | 'admin'
    | 'creator'
    | 'achievement'
    | 'reminder'
    | 'service';
  category?: NotificationCategory;
  read: boolean;
  createdAt: string;
  actionUrl?: string;
  targetId?: string;
  senderId?: string;
  senderName?: string;
  senderAvatar?: string;
  icon?: string;
  // Enterprise fields
  priority?: 'Low' | 'Normal' | 'Important' | 'Critical' | 'Emergency';
  isPinned?: boolean;
  snoozedUntil?: string;
  scheduledFor?: string;
  bannerUrl?: string;
  actionButtonLabel?: string;
  metadata?: Record<string, any>;
}

export interface NotificationPreferences {
  soundEnabled: boolean;
  selectedSound?: string;
  categorySounds?: Record<string, string>;
  toastEnabled: boolean;
  emailEnabled: boolean;
  pushEnabled: boolean;
  dndEnabled: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  categories: {
    marketplace: boolean;
    messaging: boolean;
    social: boolean;
    wallet: boolean;
    security: boolean;
    community: boolean;
    creator: boolean;
    system: boolean;
    admin: boolean;
    achievement: boolean;
    reminder: boolean;
  };
}

export interface AdminAnalytics {
  totalUsers: number;
  activeListings: number;
  totalPostsCount: number;
  totalCommunitiesCount: number;
  ordersToday: number;
  monthlyRevenueEtb: number;
  pendingApprovalsCount: number;
  pendingReportsCount: number;
  growthStats: {
    usersGrowth: string;
    listingsGrowth: string;
    ordersGrowth: string;
    revenueGrowth: string;
    communityGrowth: string;
  };
}

export type ThemeMode = 'night' | 'day';

export type ThemeId =
  | 'dark-emerald'
  | 'dark-amber'
  | 'dark-purple'
  | 'dark-ocean'
  | 'light-day'
  | 'light-eus'
  | 'light-rose';

export interface ThemeOption {
  id: ThemeId;
  name: string;
  mode: ThemeMode;
  description: string;
  badge: string;
  previewBg: string;
  previewCard: string;
  accentColor: string;
  accentBorder: string;
  icon: string;
}


export interface ServiceProposal {
  id: string;
  requestId: string;
  providerId: string;
  providerUserId: string;
  providerName: string;
  providerAvatar: string;
  providerRating: number;
  providerCompletedJobs: number;
  providerTier: string;
  quotedPrice: number;
  estimatedTime: string;
  message: string;
  portfolioUrls?: string[];
  status: 'pending' | 'accepted' | 'declined' | 'withdrawn';
  createdAt: string;
}

export interface ServiceProvider {
  id: string;
  userId: string;
  user?: User;
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  personalInfo: {
    department: string;
    yearLevel: string;
    location: string;
  };
  skills: {
    category: string;
    subSkills: string[];
  }[];
  bio: string;
  proofs: {
    type: 'image' | 'video' | 'audio' | 'text' | 'document';
    url: string;
    description?: string;
  }[];
  rating: number;
  completedJobs: number;
  tier: 'New' | 'Bronze' | 'Silver' | 'Gold' | 'Elite';
  metrics: {
    reliability: number;
    communication: number;
    speed: number;
    quality: number;
    professionalism: number;
  };
  responseSpeed?: string;
  successRate?: number;
  isFeatured?: boolean;
  isPromoted?: boolean;
  availabilityStatus?: 'available' | 'busy' | 'offline';
  
  // NEW ENHANCED STATS
  stats: {
    totalCompletedServices: number;
    activeServices: number;
    completionRate: number;
    successRate: number;
    averageRating: number;
    totalReviews: number;
    responseTimeMinutes: number;
    repeatCustomers: number;
    totalEarningsETB: number;
    totalCommissionsPaidETB: number;
    experienceLevel: 'Novice' | 'Intermediate' | 'Expert' | 'Elite';
    badges: string[];
  };
  portfolio: {
    id: string;
    title: string;
    description: string;
    imageUrl: string;
    date: string;
    rating: number;
  }[];
  certificates: {
    name: string;
    issuer: string;
    year: string;
    imageUrl?: string;
  }[];
  featuredProjects: string[]; // ids or titles
  
  createdAt: string;
}

export interface ServiceRequest {
  id: string;
  customerId: string;
  customerName?: string;
  customerAvatar?: string;
  title: string;
  serviceType: string;
  subcategory?: string;
  description: string;
  location: string;
  onlineOrPhysical?: 'online' | 'physical' | 'hybrid';
  deadline: string;
  budget?: string;
  budgetMin?: number;
  budgetMax?: number;
  paymentMethod?: 'Escrow' | 'Cash on Completion' | 'Mobile Money' | 'Wallet';
  urgencyLevel?: 'low' | 'medium' | 'high' | 'urgent';
  requiredExperience?: 'Any' | 'Beginner' | 'Intermediate' | 'Expert';
  requiredSkills?: string[];
  numProvidersNeeded?: number;
  notes?: string;
  visibility?: 'public' | 'invite_only';
  attachments?: string[];
  providerId?: string;
  providerUserId?: string;
  providerName?: string;
  escrowStatus: 'none' | 'funded' | 'released' | 'refunded' | 'disputed';
  escrowAmount?: number;
  platformCommissionRate?: number;
  platformFeeAmount?: number;
  providerNetAmount?: number;
  paidAt?: string;
  releasedAt?: string;
  completionApprovedAt?: string;
  status: 'pending' | 'providers_notified' | 'proposals_received' | 'accepted' | 'in_progress' | 'waiting_customer' | 'completed' | 'cancelled' | 'disputed' | 'admin_review';
  proposals?: ServiceProposal[];
  selectedProposalId?: string;
  milestones?: {
    id: string;
    title: string;
    status: 'completed' | 'in_progress' | 'pending';
    updatedAt?: string;
  }[];
  disputeReason?: string;
  totalAmountPaid?: number;
  transactionReference?: string;
  paymentMethodId?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt?: string;
  rating?: {
    overall: number;
    reliability: number;
    communication: number;
    speed: number;
    quality: number;
    professionalism: number;
    comment?: string;
  };
  paymentStatus?: 'none' | 'pending_verification' | 'verified' | 'rejected';
  payoutStatus?: 'none' | 'waiting_admin' | 'verified' | 'preparing_transfer' | 'transfer_in_progress' | 'awaiting_confirmation' | 'sent' | 'completed';
  payoutTxRef?: string;
  payoutAdminNote?: string;
  customerPaymentDetails?: any;
  auditTrail?: {
    action: string;
    timestamp: string;
    actor: string;
    details: string;
  }[];
  complaints?: {
    id: string;
    status: 'pending' | 'resolved';
    reason: string;
    description: string;
    priority: 'low' | 'medium' | 'high';
    createdAt: string;
    replies: {
      sender: string;
      text: string;
      timestamp: string;
    }[];
  }[];
}

// ============================================================================
// EUS NEXUS FINANCIAL & MONETIZATION INFRASTRUCTURE TYPES
// ============================================================================

export interface OwnerPaymentMethod {
  id: string;
  providerName: string; // e.g., "CBE Bank", "Telebirr", "Awash Bank", "CBE Birr"
  accountHolder: string;
  accountNumber: string;
  instructions: string;
  status: 'active' | 'disabled';
  isDefault?: boolean;
  applicableFor?: 'both' | 'services' | 'marketplace';
  updatedAt: string;
}

export interface SellerPaymentProfile {
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  mobileMoney: string;
  preferredMethod: 'bank' | 'mobile_money';
  updatedAt?: string;
}

export interface EmployeePaymentProfile {
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  otherMethods?: string;
  updatedAt?: string;
}

export interface ServiceFeeConfig {
  defaultCommissionRate: number; // e.g., 15 for 15%
  minimumFee: number;
  marketplaceDefaultRate: number;
  categoryOverrides: Record<string, number>; // serviceCategory -> rate
  promotionalRates: {
    providerId: string;
    rate: number;
    expiryDate: string;
  }[];
  isCommissionEnabled: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface FinancialAuditLog {
  id: string;
  type: 'commission_change' | 'escrow_fund' | 'escrow_release' | 'escrow_refund' | 'payout_processed' | 'admin_override';
  amount?: number;
  currency: string;
  actorId: string;
  targetId?: string;
  details: string;
  timestamp: string;
}

export type TransactionType =
  | 'marketplace_order'
  | 'employee_service'
  | 'featured_listing'
  | 'promoted_seller'
  | 'premium_verification'
  | 'business_subscription'
  | 'delivery_fee'
  | 'ad_campaign'
  | 'payout'
  | 'refund'
  | 'wallet_deposit'
  | 'peer_transfer';

export type TransactionStatus =
  | 'pending_payment'
  | 'verification'
  | 'completed'
  | 'held_in_escrow'
  | 'paid_out'
  | 'refunded'
  | 'disputed';

export interface Transaction {
  id: string; // e.g. TXN-2026-948102
  type: TransactionType;
  status: TransactionStatus;
  grossAmount: number; // in ETB
  commissionRate: number; // percentage
  commissionAmount: number; // in ETB
  netAmount: number; // Payout to seller/worker
  currency: 'ETB';
  payerId: string;
  payerName: string;
  payeeId: string;
  payeeName: string;
  referenceId?: string; // Order ID or Service Request ID
  paymentMethodUsed?: string;
  createdAt: string;
  updatedAt?: string;
  notes?: string;
  isFlagged?: boolean;
  flagReason?: string;
}

export interface PayoutRequest {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  amount: number;
  paymentMethod: SellerPaymentProfile | EmployeePaymentProfile;
  status: 'pending' | 'approved' | 'rejected' | 'completed';
  requestedAt: string;
  processedAt?: string;
  transactionReference?: string;
  adminNote?: string;
}

export interface SellerWallet {
  totalEarnings: number;
  pendingPayments: number;
  completedPayments: number;
  totalEussFees: number;
  withdrawalHistory: PayoutRequest[];
  transactions: Transaction[];
}

export interface EmployeeWallet {
  completedJobs: number;
  totalEarnings: number;
  pendingPayouts: number;
  totalServiceFees: number;
  paymentHistory: Transaction[];
  withdrawalHistory: PayoutRequest[];
}

export interface EussRevenueWallet {
  totalCommissions: number;
  marketplaceRevenue: number;
  serviceRevenue: number;
  featuredListingsRevenue: number;
  promotionsRevenue: number;
  subscriptionRevenue: number;
  heldInEscrow: number;
  pendingPayoutsTotal: number;
  disputesCount: number;
}

export interface DisputeRecord {
  id: string;
  transactionId: string;
  orderOrRequestId: string;
  complainantId: string;
  complainantName: string;
  respondentId: string;
  respondentName: string;
  reason: string;
  amount: number;
  status: 'pending' | 'investigating' | 'resolved_refund' | 'resolved_payout' | 'dismissed';
  adminNotes?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface AdCampaign {
  id: string;
  advertiserId: string;
  advertiserName: string;
  title: string;
  bannerUrl: string;
  targetLink: string;
  budget: number;
  status: 'pending_approval' | 'active' | 'paused' | 'completed';
  impressions: number;
  clicks: number;
  startDate: string;
  endDate: string;
}

export interface MonetizationPlan {
  id: string;
  type: 'featured_product' | 'promoted_seller' | 'premium_verification' | 'business_subscription' | 'ad_banner';
  title: string;
  price: number;
  durationDays: number;
  features: string[];
}

// ============================================================================
// FIND FRIENDS COMMUNITY INFRASTRUCTURE TYPES
// ============================================================================

export type FindFriendsGoal =
  | 'New Friends'
  | 'Study Partner'
  | 'Gym Partner'
  | 'Business Partner'
  | 'Coding Partner'
  | 'Startup Co-founder'
  | 'Music Producer'
  | 'DJ Partner'
  | 'Sports Partner'
  | 'Gaming Friend'
  | 'Travel Buddy'
  | 'Creative Collaborator'
  | 'Networking'
  | 'Mentor'
  | 'Mentor Wanted'
  | 'Language Exchange'
  | 'Event Companion'
  | 'Project Team'
  | 'Club Members'
  | 'Research Projects'
  | 'General Chat';

export interface FindFriendsMatchingPreferences {
  preferredGenders: string[]; // 'Male' | 'Female' | 'Non-binary' | 'Any'
  ageMin: number;
  ageMax: number;
  universityPref: 'any' | 'same' | 'nearby';
  departmentPref: 'any' | 'same' | 'different';
  campusPref?: string;
  languages: string[];
  availability: 'any' | 'evenings' | 'weekends' | 'mornings' | 'online_now';
  onlineOnly: boolean;
  verifiedOnly: boolean;
  withPhotoOnly: boolean;
}

export interface FindFriendsPrivacySettings {
  whoCanMessage: 'everyone' | 'friends' | 'matches';
  whoCanFindMe: 'everyone' | 'campus' | 'nobody';
  hideAge: boolean;
  hideUniversity: boolean;
  hideLocation: boolean;
  hideOnlineStatus: boolean;
  privateProfile: boolean;
  limitMessagesToFriends: boolean;
}

export interface FindFriendsProfile {
  userId: string;
  displayName: string;
  avatar: string;
  age?: number;
  gender?: string;
  university: string;
  campus: string;
  department: string;
  academicYear: string;
  languages: string[];
  location?: string;
  photos: string[];
  bio: string;
  voiceIntroUrl?: string;
  lookingFor: FindFriendsGoal[];
  interests: string[];
  personality: string[];
  personalGoals: string[];
  preferences: FindFriendsMatchingPreferences;
  privacy: FindFriendsPrivacySettings;
  badges: string[];
  isOnline: boolean;
  lastActive: string;
  verified: boolean;
  completedOnboarding: boolean;
  achievements?: string[];
  socialLinks?: { github?: string; instagram?: string; linkedin?: string; twitter?: string; spotify?: string };
}

export interface FindFriendRequest {
  id: string;
  senderId: string;
  receiverId: string;
  senderProfile?: FindFriendsProfile;
  receiverProfile?: FindFriendsProfile;
  status: 'pending' | 'accepted' | 'declined';
  message?: string;
  createdAt: string;
}

export interface FindFriendRelation {
  id: string;
  userId: string;
  friendId: string;
  isFavorite: boolean;
  isPinned: boolean;
  friendProfile?: FindFriendsProfile;
  createdAt: string;
}

export interface FindFriendsCommunitySpace {
  id: string;
  name: string;
  category: string;
  icon: string;
  description: string;
  membersCount: number;
  onlineCount: number;
  tags: string[];
  isJoined?: boolean;
}


