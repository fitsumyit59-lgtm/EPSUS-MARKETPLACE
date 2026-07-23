export type UserRole = 'student' | 'seller' | 'admin';

export type SellerRankTier = 'Bronze' | 'Silver' | 'Gold' | 'Diamond';

export interface DormLocation {
  block: string;
  building: string;
  room: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar: string;
  role: UserRole;
  dormLocation: DormLocation;
  sellerRank: SellerRankTier;
  verified: boolean;
  completedOrders: number;
  rating: number;
  reviewsCount: number;
  responseSpeed: string;
  complaints: number;
  isSuspended: boolean;
  createdAt: string;
}

export type ProductCategory =
  | 'Electronics'
  | 'Education'
  | 'Fashion'
  | 'Food & Drinks'
  | 'Services'
  | 'Books'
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

export interface ChatMessage {
  id: string;
  chatId: string;
  senderId: string;
  senderName: string;
  receiverId: string;
  text: string;
  imageUrl?: string;
  orderId?: string;
  timestamp: string;
}

export interface ChatThread {
  id: string;
  productId: string;
  productName: string;
  productPhoto: string;
  productPrice: number;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  sellerName: string;
  lastMessage: string;
  updatedAt: string;
  unreadCount: number;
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

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'order' | 'approval' | 'chat' | 'rank' | 'system';
  read: boolean;
  createdAt: string;
}

export interface AdminAnalytics {
  totalUsers: number;
  activeListings: number;
  ordersToday: number;
  monthlyRevenueEtb: number;
  pendingApprovalsCount: number;
  growthStats: {
    usersGrowth: string;
    listingsGrowth: string;
    ordersGrowth: string;
    revenueGrowth: string;
  };
}

export type ThemeMode = 'night' | 'day';

export type ThemeId =
  | 'dark-emerald'
  | 'dark-amber'
  | 'dark-purple'
  | 'dark-ocean'
  | 'light-day'
  | 'light-epsu'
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

