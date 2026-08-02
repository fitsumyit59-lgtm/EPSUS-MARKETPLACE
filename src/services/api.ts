import {
  User,
  Product,
  Order,
  ChatThread,
  ChatMessage,
  Review,
  NotificationItem,
  AdminAnalytics,
  UserRole,
  CommunityPost,
  CommunityGroup,
  PostComment,
  PollOption,
  EventDetails,
  LostFoundDetails,
  GroupChatMessage,
  GroupResourceFile,
  GroupEvent,
  GroupMember,
  GroupRole,
  ServiceProvider,
  ServiceRequest,
  Story,
  Clip,
  ClipComment,
  Reel,
  ReelComment,
  ShareableItem,
  FindFriendsProfile,
  FindFriendRequest,
  FindFriendsGoal,
  FindFriendsCommunitySpace,
} from '../types';

const TOKEN_KEY = 'eus_auth_token';
const USER_CACHE_KEY = 'eus_cached_user';

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function cacheUserSession(user: User | null) {
  if (user) {
    localStorage.setItem(USER_CACHE_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(USER_CACHE_KEY);
  }
}

export function getCachedUser(): User | null {
  try {
    const data = localStorage.getItem(USER_CACHE_KEY);
    return data ? JSON.parse(data) : null;
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function fetchJSON<T>(url: string, options?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options?.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    ...options,
    headers,
    cache: 'no-cache',
  });

  if (!res.ok) {
    if (res.status === 401) {
      setAuthToken(null);
      cacheUserSession(null);
    }
    let errorText = await res.text();
    try {
      const parsed = JSON.parse(errorText);
      if (parsed.error) errorText = parsed.error;
    } catch {
      // Keep raw string if not JSON
    }
    throw new Error(errorText || `API Error (${res.status})`);
  }

  const data = await res.json();
  if (Array.isArray(data)) return data.filter(Boolean) as T;
  return data;
}

export const api = {
  // Auth
  isAuthenticated(): boolean {
    return !!getAuthToken() || !!getCachedUser();
  },
  
  async getCurrentUser(): Promise<User | null> {
    try {
      const u = await fetchJSON<User>('/api/auth/me');
      if (u) {
        cacheUserSession(u);
        return u;
      }
    } catch {
      // Return cached user session to avoid logging out users on customer phones during updates
      const cached = getCachedUser();
      if (cached) return cached;
    }
    return getCachedUser();
  },

  async login(credentials: { email?: string; username?: string; password?: string }): Promise<{ user: User; token: string }> {
    const res = await fetchJSON<{ user: User; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
    if (res.token) {
      setAuthToken(res.token);
    }
    if (res.user) {
      cacheUserSession(res.user);
    }
    return res;
  },

  async registerUser(data: any): Promise<{ user: User; token: string }> {
    const res = await fetchJSON<{ user: User; token: string }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res.token) {
      setAuthToken(res.token);
    }
    if (res.user) {
      cacheUserSession(res.user);
    }
    return res;
  },

  async authWithGoogle(googleData: { email: string; name: string; avatar?: string; uid: string; registrationData?: any }): Promise<{ exists: boolean; user?: User; token?: string; email?: string; name?: string; avatar?: string; uid?: string }> {
    const res = await fetchJSON<any>('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify(googleData),
    });
    if (res.token) {
      setAuthToken(res.token);
    }
    if (res.user) {
      cacheUserSession(res.user);
    }
    return res;
  },

  async loginRole(role?: UserRole, email?: string): Promise<User> {
    const res = await fetchJSON<{ user: User; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ role, email }),
    });
    if (res.token) {
      setAuthToken(res.token);
    }
    if (res.user) {
      cacheUserSession(res.user);
    }
    return res.user;
  },

  async logout(): Promise<void> {
    try {
      await fetchJSON('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore
    } finally {
      setAuthToken(null);
      cacheUserSession(null);
    }
  },

  async heartbeat(): Promise<{ lastActive: string }> {
    return fetchJSON<{ lastActive: string }>('/api/auth/heartbeat', {
      method: 'POST',
    });
  },

  async updateProfile(updates: Partial<User>): Promise<User> {
    const updated = await fetchJSON<User>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
    if (updated) {
      cacheUserSession(updated);
    }
    return updated;
  },

  async requestPasswordReset(email: string): Promise<{ success: boolean; message: string }> {
    return fetchJSON('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  async checkPasswordResetStatus(email: string): Promise<{ hasRequest: boolean; status: string; newPassword?: string; currentPassword?: string }> {
    return fetchJSON(`/api/auth/password-reset-status?email=${encodeURIComponent(email)}`);
  },

  async changePassword(data: { currentPassword?: string; newPassword: string }): Promise<{ success: boolean; message: string }> {
    return fetchJSON('/api/auth/change-password', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async getUserById(id: string): Promise<User> {
    return fetchJSON<User>(`/api/users/${id}`);
  },

  async getAllUsers(): Promise<User[]> {
    return fetchJSON<User[]>('/api/users');
  },

  // Products
  async getProducts(params?: {
    category?: string;
    search?: string;
    verifiedOnly?: boolean;
    minPrice?: number;
    maxPrice?: number;
    adminMode?: boolean;
    sellerId?: string;
  }): Promise<Product[]> {
    const query = new URLSearchParams();
    if (params?.category) query.append('category', params.category);
    if (params?.search) query.append('search', params.search);
    if (params?.verifiedOnly) query.append('verifiedOnly', 'true');
    if (params?.minPrice) query.append('minPrice', String(params.minPrice));
    if (params?.maxPrice) query.append('maxPrice', String(params.maxPrice));
    if (params?.adminMode) query.append('adminMode', 'true');
    if (params?.sellerId) query.append('sellerId', params.sellerId);

    return fetchJSON<Product[]>(`/api/products?${query.toString()}`);
  },

  async getProductById(id: string): Promise<Product> {
    return fetchJSON<Product>(`/api/products/${id}`);
  },

  async createProduct(data: Partial<Product>): Promise<Product> {
    return fetchJSON<Product>('/api/products', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateProduct(id: string, updates: Partial<Product>): Promise<Product> {
    return fetchJSON<Product>(`/api/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  },

  async deleteProduct(id: string): Promise<{ message: string; product: Product }> {
    return fetchJSON<{ message: string; product: Product }>(`/api/products/${id}`, {
      method: 'DELETE',
    });
  },

  // Orders
  async getOrders(): Promise<Order[]> {
    return fetchJSON<Order[]>('/api/orders');
  },

  async createOrder(data: {
    productId: string;
    deliveryType: 'Dorm-to-door' | 'Campus Pickup';
    deliveryLocation: { block: string; building: string; room: string };
    notes?: string;
  }): Promise<Order> {
    return fetchJSON<Order>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateOrderStatus(orderId: string, status: string): Promise<Order> {
    return fetchJSON<Order>(`/api/orders/${orderId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
  },

  async rateOrder(orderId: string, rating: number, reviewComment: string): Promise<Order> {
    return fetchJSON<Order>(`/api/orders/${orderId}/rate`, {
      method: 'POST',
      body: JSON.stringify({ rating, reviewComment }),
    });
  },

  async approveOrderFeedback(orderId: string): Promise<Order> {
    return fetchJSON<Order>(`/api/orders/${orderId}/approve-feedback`, {
      method: 'PUT',
    });
  },

  // Chats
  async getChats(): Promise<ChatThread[]> {
    return fetchJSON<ChatThread[]>('/api/chats');
  },

  async getChatMessages(chatId: string, since?: string): Promise<ChatMessage[]> {
    let url = `/api/chats/${chatId}/messages`;
    if (since) url += `?since=${encodeURIComponent(since)}`;
    return fetchJSON<ChatMessage[]>(url);
  },

  

  async startDirectChat(targetUserId: string, initialMessage?: string, context?: any): Promise<ChatThread> {
    const res = await fetchJSON<any>('/api/chats/start', {
      method: 'POST',
      body: JSON.stringify({ type: 'direct', targetUserId, initialMessage, ...context }),
    });
    return res.chat || res;
  },

  async pinChat(chatId: string): Promise<void> {
    await fetchJSON<void>(`/api/chats/${chatId}/pin`, { method: 'POST' });
  },

  async deleteChat(chatId: string): Promise<{ success: boolean }> {
    return fetchJSON<{ success: boolean }>(`/api/chats/${chatId}`, { method: 'DELETE' });
  },

  async sendMessage(
    chatId: string,
    data: { text: string; imageUrl?: string; attachments?: string[]; orderId?: string }
  ): Promise<ChatMessage> {
    const res = await fetchJSON<any>(`/api/chats/${chatId}/messages`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return res.message || res;
  },

  // Reviews
  async getSellerReviews(sellerId: string): Promise<Review[]> {
    return fetchJSON<Review[]>(`/api/reviews/seller/${sellerId}`);
  },

  async submitReview(data: Partial<Review>): Promise<Review> {
    return fetchJSON<Review>('/api/reviews', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  // Notifications
  async getNotifications(): Promise<NotificationItem[]> {
    return fetchJSON<NotificationItem[]>('/api/notifications');
  },

  async getAnnouncements(): Promise<NotificationItem[]> {
    return fetchJSON<NotificationItem[]>('/api/announcements');
  },

  async markNotificationsRead(): Promise<{ success: boolean }> {
    return fetchJSON<{ success: boolean }>('/api/notifications/read', {
      method: 'PUT',
    });
  },

  // Admin
  async getAdminStats(): Promise<AdminAnalytics> {
    return fetchJSON<AdminAnalytics>('/api/admin/stats');
  },

  async getAdminUsers(): Promise<User[]> {
    return fetchJSON<User[]>('/api/admin/users');
  },

  async getAdminAccounts(): Promise<User[]> {
    return fetchJSON<User[]>('/api/admin/accounts');
  },

  async createAdminAccount(data: { name: string; email: string; password: string; phone?: string }): Promise<{ message: string; user: User }> {
    return fetchJSON<{ message: string; user: User }>('/api/admin/create-admin', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateAdminPassword(userId: string, newPassword: string): Promise<{ success: boolean; message: string }> {
    return fetchJSON<{ success: boolean; message: string }>('/api/admin/update-password', {
      method: 'PUT',
      body: JSON.stringify({ userId, newPassword }),
    });
  },

  async updateUserAdmin(id: string, updates: Partial<User>): Promise<User> {
    return fetchJSON<User>(`/api/admin/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  },

  async adminUpdateUserPassword(userId: string, newPassword: string): Promise<{ success: boolean; message: string }> {
    return fetchJSON(`/api/admin/users/${userId}/password`, {
      method: 'PUT',
      body: JSON.stringify({ newPassword }),
    });
  },

  async getPasswordResets(): Promise<any[]> {
    return fetchJSON('/api/admin/password-resets');
  },

  async getUniversities(): Promise<{ id: string; name: string }[]> {
    return fetchJSON<{ id: string; name: string }[]>('/api/universities');
  },

  async adminAddUniversity(name: string): Promise<{ id: string; name: string }> {
    return fetchJSON<{ id: string; name: string }>('/api/admin/universities', {
      method: 'POST',
      body: JSON.stringify({ name }),
    });
  },

  async adminDeleteUniversity(id: string): Promise<{ success: boolean }> {
    return fetchJSON<{ success: boolean }>(`/api/admin/universities/${id}`, {
      method: 'DELETE',
    });
  },

  async revokeAdmin(id: string): Promise<{ message: string; user: User }> {
    return fetchJSON<{ message: string; user: User }>(`/api/admin/remove-admin/${id}`, {
      method: 'DELETE',
    });
  },

  async getAdminOrders(): Promise<Order[]> {
    return fetchJSON<Order[]>('/api/admin/orders');
  },

  async updateOrderStatusAdmin(id: string, status: string): Promise<Order> {
    return fetchJSON<Order>(`/api/admin/orders/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
  },

  async getAuditLogs(): Promise<
    Array<{
      id: string;
      timestamp: string;
      adminName: string;
      action: string;
      details: string;
      type: 'info' | 'warning' | 'security' | 'approval';
    }>
  > {
    return fetchJSON('/api/admin/audit-logs');
  },

  // Community Posts
  async getPosts(params?: { category?: string; type?: string; communityId?: string; search?: string }): Promise<CommunityPost[]> {
    const query = new URLSearchParams();
    if (params?.category) query.append('category', params.category);
    if (params?.type) query.append('type', params.type);
    if (params?.communityId) query.append('communityId', params.communityId);
    if (params?.search) query.append('search', params.search);
    const url = `/api/posts${query.toString() ? '?' + query.toString() : ''}`;
    return fetchJSON<CommunityPost[]>(url);
  },

  async getPostById(id: string): Promise<CommunityPost> {
    return fetchJSON<CommunityPost>(`/api/posts/${id}`);
  },

  async createPost(postData: Partial<CommunityPost>): Promise<CommunityPost> {
    return fetchJSON<CommunityPost>('/api/posts', {
      method: 'POST',
      body: JSON.stringify(postData),
    });
  },

  async likePost(postId: string): Promise<{ likesCount: number; likedByMe: boolean }> {
    return fetchJSON<{ likesCount: number; likedByMe: boolean }>(`/api/posts/${postId}/like`, {
      method: 'POST',
    });
  },

  async savePost(postId: string): Promise<{ savesCount: number; savedByMe: boolean }> {
    return fetchJSON<{ savesCount: number; savedByMe: boolean }>(`/api/posts/${postId}/save`, {
      method: 'POST',
    });
  },

  async addComment(postId: string, text: string): Promise<PostComment> {
    return fetchJSON<PostComment>(`/api/posts/${postId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
  },

  async votePoll(postId: string, optionId: string): Promise<PollOption[]> {
    return fetchJSON<PollOption[]>(`/api/posts/${postId}/poll/vote`, {
      method: 'POST',
      body: JSON.stringify({ optionId }),
    });
  },

  async rsvpEvent(postId: string): Promise<EventDetails> {
    return fetchJSON<EventDetails>(`/api/posts/${postId}/rsvp`, {
      method: 'POST',
    });
  },

  async deletePost(postId: string): Promise<{ success: boolean }> {
    return fetchJSON<{ success: boolean }>(`/api/posts/${postId}`, {
      method: 'DELETE',
    });
  },

  // Communities & Groups Production API
  async getCommunities(params?: { category?: string; search?: string; privacy?: string; tag?: string }): Promise<CommunityGroup[]> {
    const query = new URLSearchParams();
    if (params?.category) query.append('category', params.category);
    if (params?.search) query.append('search', params.search);
    if (params?.privacy) query.append('privacy', params.privacy);
    if (params?.tag) query.append('tag', params.tag);
    return fetchJSON<CommunityGroup[]>(`/api/groups?${query.toString()}`);
  },

  async getCommunityById(id: string): Promise<CommunityGroup> {
    return fetchJSON<CommunityGroup>(`/api/groups/${id}`);
  },

  async createCommunity(data: Partial<CommunityGroup>): Promise<CommunityGroup> {
    return fetchJSON<CommunityGroup>('/api/groups', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateGroup(id: string, updates: Partial<CommunityGroup>): Promise<CommunityGroup> {
    return fetchJSON<CommunityGroup>(`/api/groups/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  },

  async joinCommunity(communityId: string, message?: string): Promise<{ success: boolean; isJoined?: boolean; isPending?: boolean; message?: string }> {
    return fetchJSON(`/api/groups/${communityId}/join`, {
      method: 'POST',
      body: JSON.stringify({ message }),
    });
  },

  async leaveCommunity(communityId: string): Promise<{ success: boolean; isJoined: boolean }> {
    return fetchJSON<{ success: boolean; isJoined: boolean }>(`/api/groups/${communityId}/leave`, {
      method: 'POST',
    });
  },

  async processJoinRequest(groupId: string, reqId: string, action: 'approve' | 'decline'): Promise<{ success: boolean; status: string }> {
    return fetchJSON(`/api/groups/${groupId}/requests/${reqId}`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
  },

  // Group Real-time Chat
  async getGroupChat(groupId: string): Promise<GroupChatMessage[]> {
    return fetchJSON<GroupChatMessage[]>(`/api/groups/${groupId}/chat`);
  },

  async sendGroupChatMessage(
    groupId: string,
    data: { text: string; mediaUrl?: string; mediaType?: 'image' | 'video' | 'file'; fileName?: string; fileSize?: string; replyToId?: string }
  ): Promise<GroupChatMessage> {
    return fetchJSON<GroupChatMessage>(`/api/groups/${groupId}/chat`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async reactToGroupChatMessage(groupId: string, msgId: string, emoji: string): Promise<Record<string, string[]>> {
    return fetchJSON(`/api/groups/${groupId}/chat/${msgId}/reaction`, {
      method: 'POST',
      body: JSON.stringify({ emoji }),
    });
  },

  async pinGroupChatMessage(groupId: string, msgId: string): Promise<{ isPinned: boolean }> {
    return fetchJSON(`/api/groups/${groupId}/chat/${msgId}/pin`, {
      method: 'POST',
    });
  },

  async deleteGroupChatMessage(groupId: string, msgId: string): Promise<{ success: boolean }> {
    return fetchJSON(`/api/groups/${groupId}/chat/${msgId}`, {
      method: 'DELETE',
    });
  },

  // Group Resources / File Repository
  async getGroupFiles(groupId: string): Promise<GroupResourceFile[]> {
    return fetchJSON<GroupResourceFile[]>(`/api/groups/${groupId}/files`);
  },

  async uploadGroupFile(groupId: string, data: Partial<GroupResourceFile>): Promise<GroupResourceFile> {
    return fetchJSON<GroupResourceFile>(`/api/groups/${groupId}/files`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async trackFileDownload(groupId: string, fileId: string): Promise<{ downloadsCount: number }> {
    return fetchJSON(`/api/groups/${groupId}/files/${fileId}/download`, {
      method: 'POST',
    });
  },

  // Group Events
  async getGroupEvents(groupId: string): Promise<GroupEvent[]> {
    return fetchJSON<GroupEvent[]>(`/api/groups/${groupId}/events`);
  },

  async createGroupEvent(groupId: string, data: Partial<GroupEvent>): Promise<GroupEvent> {
    return fetchJSON<GroupEvent>(`/api/groups/${groupId}/events`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async rsvpGroupEvent(groupId: string, eventId: string): Promise<{ rsvpCount: number; isRsvped: boolean }> {
    return fetchJSON(`/api/groups/${groupId}/events/${eventId}/rsvp`, {
      method: 'POST',
    });
  },

  // Group Members & RBAC
  async getGroupMembers(groupId: string): Promise<GroupMember[]> {
    return fetchJSON<GroupMember[]>(`/api/groups/${groupId}/members`);
  },

  async addGroupMember(groupId: string, targetUserId: string): Promise<{ success: boolean; message: string }> {
    return fetchJSON(`/api/groups/${groupId}/members`, {
      method: 'POST',
      body: JSON.stringify({ targetUserId }),
    });
  },

  async updateMemberRole(groupId: string, targetUserId: string, newRole: GroupRole): Promise<{ success: boolean; member: GroupMember }> {
    return fetchJSON(`/api/groups/${groupId}/members/${targetUserId}/role`, {
      method: 'PUT',
      body: JSON.stringify({ newRole }),
    });
  },

  async takeMemberAction(
    groupId: string,
    targetUserId: string,
    action: 'mute' | 'kick' | 'ban' | 'warn',
    reason?: string,
    durationHours?: number
  ): Promise<{ success: boolean; action: string; member: GroupMember }> {
    return fetchJSON(`/api/groups/${groupId}/members/${targetUserId}/action`, {
      method: 'POST',
      body: JSON.stringify({ action, reason, durationHours }),
    });
  },

  async getGroupMarketplace(groupId: string): Promise<Product[]> {
    return fetchJSON<Product[]>(`/api/groups/${groupId}/marketplace`);
  },

  // Extended Profile & Reputation
  async getUserProfile(userId: string): Promise<{ user: User; posts: CommunityPost[]; products: Product[]; reviews: Review[] }> {
    return fetchJSON<{ user: User; posts: CommunityPost[]; products: Product[]; reviews: Review[] }>(`/api/users/${userId}/profile`);
  },

  async followUser(userId: string): Promise<{ isFollowing: boolean; followersCount: number }> {
    return fetchJSON<{ isFollowing: boolean; followersCount: number }>(`/api/users/${userId}/follow`, {
      method: 'POST',
    });
  },

  async repost(postId: string): Promise<CommunityPost> {
    return fetchJSON<CommunityPost>(`/api/posts/${postId}/repost`, {
      method: 'POST',
    });
  },

  async getStories(): Promise<Story[]> {
    return fetchJSON<Story[]>('/api/stories');
  },

  async createStory(data: Partial<Story>): Promise<Story> {
    return fetchJSON<Story>('/api/stories', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async viewStory(id: string): Promise<{ success: boolean }> {
    return fetchJSON<{ success: boolean }>(`/api/stories/${id}/view`, {
      method: 'POST',
    });
  },

  async getClips(params?: { q?: string; category?: string; userId?: string; status?: string; feedType?: string; cursor?: string; limit?: number }): Promise<Clip[]> {
    const query = new URLSearchParams();
    if (params?.q) query.set('q', params.q);
    if (params?.category) query.set('category', params.category);
    if (params?.userId) query.set('userId', params.userId);
    if (params?.status) query.set('status', params.status);
    if (params?.feedType) query.set('feedType', params.feedType);
    if (params?.cursor) query.set('cursor', params.cursor);
    if (params?.limit) query.set('limit', String(params.limit));
    const queryString = query.toString();
    const res = await fetchJSON<any>(`/api/clips${queryString ? `?${queryString}` : ''}`);
    if (res && Array.isArray(res.clips)) {
      return res.clips;
    }
    return Array.isArray(res) ? res : [];
  },

  async getClipsPaginated(params?: { q?: string; category?: string; userId?: string; status?: string; feedType?: string; cursor?: string; limit?: number }): Promise<{ clips: Clip[]; nextCursor: string | null; total: number; hasMore: boolean }> {
    const query = new URLSearchParams();
    if (params?.q) query.set('q', params.q);
    if (params?.category) query.set('category', params.category);
    if (params?.userId) query.set('userId', params.userId);
    if (params?.status) query.set('status', params.status);
    if (params?.feedType) query.set('feedType', params.feedType);
    if (params?.cursor) query.set('cursor', params.cursor);
    if (params?.limit) query.set('limit', String(params.limit));
    const queryString = query.toString();
    const res = await fetchJSON<any>(`/api/clips${queryString ? `?${queryString}` : ''}`);
    if (res && Array.isArray(res.clips)) {
      return res;
    }
    return { clips: Array.isArray(res) ? res : [], nextCursor: null, total: Array.isArray(res) ? res.length : 0, hasMore: false };
  },

  async getReels(params?: { q?: string; category?: string; userId?: string; status?: string; feedType?: string; cursor?: string; limit?: number }): Promise<Clip[]> {
    return this.getClips(params);
  },

  async getClipById(id: string): Promise<Clip> {
    return fetchJSON<Clip>(`/api/clips/${id}`);
  },
  async getReelById(id: string): Promise<Clip> {
    return this.getClipById(id);
  },

  async uploadMedia(fileOrBlob: File | Blob | string, onProgress?: (percent: number) => void): Promise<{ url: string; filename: string }> {
    if (typeof fileOrBlob === 'string' && (fileOrBlob.startsWith('http://') || fileOrBlob.startsWith('https://') || fileOrBlob.startsWith('/uploads/'))) {
      return { url: fileOrBlob, filename: 'existing' };
    }

    if (typeof fileOrBlob === 'string' && fileOrBlob.startsWith('data:')) {
      return fetchJSON<{ success: boolean; url: string; filename: string }>('/api/upload/media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUri: fileOrBlob, fileName: 'thumb.jpg' }),
      });
    }

    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const token = getAuthToken();

      xhr.open('POST', '/api/upload/media', true);
      if (token) {
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      }

      const file = fileOrBlob as File;
      if (file.name) {
        xhr.setRequestHeader('x-file-name', file.name);
      }
      xhr.setRequestHeader('Content-Type', file.type || 'video/mp4');

      if (xhr.upload && onProgress) {
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            const percent = Math.round((e.loaded / e.total) * 100);
            onProgress(percent);
          }
        };
      }

      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const res = JSON.parse(xhr.responseText);
            resolve(res);
          } catch (e) {
            reject(new Error('Invalid upload response from server'));
          }
        } else {
          try {
            const parsed = JSON.parse(xhr.responseText);
            reject(new Error(parsed.error || `Upload failed with status ${xhr.status}`));
          } catch {
            reject(new Error(`Upload failed with status ${xhr.status}`));
          }
        }
      };

      xhr.onerror = () => reject(new Error('Network error during file upload. Check your connection.'));
      xhr.send(fileOrBlob as Blob);
    });
  },

  async createClip(data: Partial<Clip>): Promise<Clip> {
    return fetchJSON<Clip>('/api/clips', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async createReel(data: Partial<Clip>): Promise<Clip> {
    return this.createClip(data);
  },

  async likeClip(id: string): Promise<{ success: boolean; liked: boolean; likesCount: number }> {
    return fetchJSON(`/api/clips/${id}/like`, { method: 'POST' });
  },
  async likeReel(id: string): Promise<{ success: boolean; liked: boolean; likesCount: number }> {
    return this.likeClip(id);
  },

  async saveClip(id: string): Promise<{ success: boolean; saved: boolean; savesCount: number }> {
    return fetchJSON(`/api/clips/${id}/save`, { method: 'POST' });
  },
  async saveReel(id: string): Promise<{ success: boolean; saved: boolean; savesCount: number }> {
    return this.saveClip(id);
  },

  async shareClip(id: string): Promise<{ success: boolean; sharesCount: number }> {
    return fetchJSON(`/api/clips/${id}/share`, { method: 'POST' });
  },
  async shareReel(id: string): Promise<{ success: boolean; sharesCount: number }> {
    return this.shareClip(id);
  },

  async repostClip(id: string): Promise<{ success: boolean; reposted: boolean; repostsCount: number }> {
    return fetchJSON(`/api/clips/${id}/repost`, { method: 'POST' });
  },

  async markClipNotInterested(id: string): Promise<{ success: boolean }> {
    return fetchJSON(`/api/clips/${id}/not-interested`, { method: 'POST' });
  },

  async muteUser(userId: string): Promise<{ success: boolean; muted: boolean }> {
    return fetchJSON(`/api/users/${userId}/mute`, { method: 'POST' });
  },

  async blockUser(userId: string): Promise<{ success: boolean; blocked: boolean }> {
    return fetchJSON(`/api/users/${userId}/block`, { method: 'POST' });
  },

  async getClipInteractions(clipId: string, type: string = 'likes', q: string = ''): Promise<any[]> {
    return fetchJSON<any[]>(`/api/clips/${clipId}/interactions?type=${type}&q=${encodeURIComponent(q)}`);
  },

  async getClipDetailedAnalytics(clipId: string): Promise<any> {
    return fetchJSON(`/api/clips/${clipId}/analytics/detailed`);
  },

  async getUserClipHistory(): Promise<any> {
    return fetchJSON('/api/users/me/clip-history');
  },

  async clearClipHistoryItem(type: string, clipId: string): Promise<{ success: boolean }> {
    return fetchJSON(`/api/users/me/clip-history/${type}/${clipId}`, { method: 'DELETE' });
  },

  async getClipsBySound(soundTitle: string): Promise<Clip[]> {
    return fetchJSON<Clip[]>(`/api/clips/sound/${encodeURIComponent(soundTitle)}`);
  },

  async shareItemToRecipients(data: {
    recipientUserIds: string[];
    groupIds?: string[];
    item: ShareableItem;
    note?: string;
  }): Promise<{ success: boolean; count: number; sentMessages?: any[] }> {
    return fetchJSON('/api/share/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  },

  async reportClip(id: string, reason?: string): Promise<{ success: boolean; message: string }> {
    return fetchJSON(`/api/clips/${id}/report`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },
  async reportReel(id: string, reason?: string): Promise<{ success: boolean; message: string }> {
    return this.reportClip(id, reason);
  },

  async viewClip(id: string, watchTimeSeconds?: number): Promise<{ success: boolean; viewsCount: number }> {
    return fetchJSON(`/api/clips/${id}/view`, {
      method: 'POST',
      body: JSON.stringify({ watchTimeSeconds }),
    });
  },
  async viewReel(id: string, watchTimeSeconds?: number): Promise<{ success: boolean; viewsCount: number }> {
    return this.viewClip(id, watchTimeSeconds);
  },

  async getClipComments(clipId: string): Promise<ClipComment[]> {
    return fetchJSON<ClipComment[]>(`/api/clips/${clipId}/comments`);
  },
  async getReelComments(clipId: string): Promise<ClipComment[]> {
    return this.getClipComments(clipId);
  },

  async addClipComment(clipId: string, text: string, parentCommentId?: string): Promise<ClipComment> {
    return fetchJSON<ClipComment>(`/api/clips/${clipId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ text, parentCommentId }),
    });
  },
  async addReelComment(clipId: string, text: string, parentCommentId?: string): Promise<ClipComment> {
    return this.addClipComment(clipId, text, parentCommentId);
  },

  async likeClipComment(clipId: string, commentId: string): Promise<{ success: boolean; comment: ClipComment }> {
    return fetchJSON(`/api/clips/${clipId}/comments/${commentId}/like`, { method: 'POST' });
  },
  async likeReelComment(clipId: string, commentId: string): Promise<{ success: boolean; comment: ClipComment }> {
    return this.likeClipComment(clipId, commentId);
  },

  async pinClipComment(clipId: string, commentId: string): Promise<{ success: boolean; isPinned: boolean }> {
    return fetchJSON(`/api/clips/${clipId}/comments/${commentId}/pin`, { method: 'POST' });
  },

  async deleteClipComment(clipId: string, commentId: string): Promise<{ success: boolean }> {
    return fetchJSON(`/api/clips/${clipId}/comments/${commentId}`, { method: 'DELETE' });
  },

  async toggleFollow(userId: string): Promise<{ success: boolean; following: boolean }> {
    return fetchJSON(`/api/users/${userId}/follow`, { method: 'POST' });
  },

  async deleteClip(id: string): Promise<{ success: boolean }> {
    return fetchJSON(`/api/clips/${id}`, { method: 'DELETE' });
  },
  async deleteReel(id: string): Promise<{ success: boolean }> {
    return this.deleteClip(id);
  },

  async getCreatorClipAnalytics(): Promise<any> {
    return fetchJSON('/api/clips/analytics/creator');
  },
  async getCreatorReelAnalytics(): Promise<any> {
    return this.getCreatorClipAnalytics();
  },

  async getAdminClips(): Promise<Clip[]> {
    return fetchJSON<Clip[]>('/api/admin/clips');
  },
  async getAdminReels(): Promise<Clip[]> {
    return this.getAdminClips();
  },

  async moderateClip(id: string, action: 'approve' | 'reject' | 'feature' | 'pin' | 'delete'): Promise<any> {
    return fetchJSON(`/api/admin/clips/${id}/moderate`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
  },
  async moderateReel(id: string, action: 'approve' | 'reject' | 'feature' | 'pin' | 'delete'): Promise<any> {
    return this.moderateClip(id, action);
  },

  async getSocialProfile(userId: string): Promise<{
    user: User;
    stats: {
      postsCount: number;
      clipsCount?: number;
      reelsCount?: number;
      productsCount: number;
      followersCount: number;
      followingCount: number;
      totalLikes: number;
    };
    posts: CommunityPost[];
    clips?: Clip[];
    reels?: Clip[];
    products: Product[];
    bookmarks: any[];
  }> {
    return fetchJSON<any>(`/api/users/${userId}/social-profile`);
  },

  async addSocialComment(data: { targetType: 'post' | 'clip' | 'reel'; targetId: string; text: string }): Promise<any> {
    return fetchJSON<any>('/api/interactions/comment', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async requestCommunityVerification(groupId: string): Promise<{ success: boolean; message: string }> {
    return fetchJSON(`/api/groups/${groupId}/verify-request`, {
      method: 'POST',
    });
  },

  async adminVerifyCommunity(groupId: string, verified: boolean): Promise<{ success: boolean; verified: boolean }> {
    return fetchJSON(`/api/admin/groups/${groupId}/verify`, {
      method: 'POST',
      body: JSON.stringify({ verified }),
    });
  },

  // Content Moderation & Reports
  async submitReport(data: { type: 'post' | 'product' | 'user'; targetId: string; reason: string }): Promise<{ success: boolean }> {
    return fetchJSON<{ success: boolean }>('/api/reports', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async reportContent(type: 'post' | 'product' | 'user', targetId: string, reason: string): Promise<{ success: boolean }> {
    return this.submitReport({ type, targetId, reason });
  },

  async getAdminReports(): Promise<Array<{ id: string; reporterName: string; type: string; targetId: string; reason: string; status: 'pending' | 'resolved'; createdAt: string }>> {
    return fetchJSON('/api/admin/reports');
  },



  async resolveAdminReport(id: string): Promise<{ success: boolean }> {
    return fetchJSON<{ success: boolean }>(`/api/admin/reports/${id}/resolve`, {
      method: 'PUT',
    });
  },

  // ==========================================
  // FIND FRIENDS API INFRASTRUCTURE
  // ==========================================
  async getFindFriendsProfile(): Promise<FindFriendsProfile> {
    return fetchJSON<FindFriendsProfile>('/api/find-friends/profile');
  },

  async updateFindFriendsProfile(data: Partial<FindFriendsProfile>): Promise<FindFriendsProfile> {
    return fetchJSON<FindFriendsProfile>('/api/find-friends/profile', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async getFindFriendsFeed(params?: Record<string, string>): Promise<Array<{
    profile: FindFriendsProfile;
    compatibilityScore: number;
    matchReasons: string[];
    requestStatus: 'pending' | 'accepted' | 'declined' | null;
    isOutgoingRequest: boolean;
    isIncomingRequest: boolean;
    requestId: string | null;
    isFriend: boolean;
  }>> {
    const searchParams = new URLSearchParams(params || {}).toString();
    return fetchJSON(`/api/find-friends/feed${searchParams ? `?${searchParams}` : ''}`);
  },

  async getFindFriendsProfileById(userId: string): Promise<{
    profile: FindFriendsProfile;
    compatibilityScore: number;
    matchReasons: string[];
    isFriend: boolean;
    requestStatus: 'pending' | 'accepted' | 'declined' | null;
    isOutgoingRequest: boolean;
    requestId: string | null;
  }> {
    return fetchJSON(`/api/find-friends/profile/${userId}`);
  },

  async getFindFriendsRequests(): Promise<Array<{
    id: string;
    senderId: string;
    receiverId: string;
    status: 'pending' | 'accepted' | 'declined';
    message?: string;
    createdAt: string;
    isIncoming: boolean;
    targetProfile?: FindFriendsProfile;
  }>> {
    return fetchJSON('/api/find-friends/requests');
  },

  async sendFindFriendRequest(targetUserId: string, message?: string): Promise<{ success: boolean; request: FindFriendRequest }> {
    return fetchJSON('/api/find-friends/requests', {
      method: 'POST',
      body: JSON.stringify({ targetUserId, message }),
    });
  },

  async acceptFindFriendRequest(requestId: string): Promise<{ success: boolean }> {
    return fetchJSON(`/api/find-friends/requests/${requestId}/accept`, {
      method: 'POST',
    });
  },

  async declineFindFriendRequest(requestId: string): Promise<{ success: boolean }> {
    return fetchJSON(`/api/find-friends/requests/${requestId}/decline`, {
      method: 'POST',
    });
  },

  async getMyFindFriendsList(): Promise<Array<{
    relationId: string;
    friendId: string;
    isFavorite: boolean;
    isPinned: boolean;
    displayName: string;
    avatar: string;
    university: string;
    department: string;
    isOnline: boolean;
    lastActive: string;
    lookingFor: FindFriendsGoal[];
    interests: string[];
    profile?: FindFriendsProfile;
  }>> {
    return fetchJSON('/api/find-friends/my-friends');
  },

  async toggleFavoriteFriend(friendId: string): Promise<{ success: boolean; isFavorite: boolean }> {
    return fetchJSON('/api/find-friends/favorite', {
      method: 'POST',
      body: JSON.stringify({ friendId }),
    });
  },

  async blockFindFriendsUser(targetUserId: string): Promise<{ success: boolean }> {
    return fetchJSON('/api/find-friends/block', {
      method: 'POST',
      body: JSON.stringify({ targetUserId }),
    });
  },

  async getFindFriendsSpaces(): Promise<FindFriendsCommunitySpace[]> {
    return fetchJSON<FindFriendsCommunitySpace[]>('/api/find-friends/spaces');
  },


  async sendAdminNotification(title: string, message: string, userId: string = 'ALL'): Promise<{ message: string; count: number }> {
    return fetchJSON('/api/admin/notifications', {
      method: 'POST',
      body: JSON.stringify({ title, message, userId }),
    });
  },

  async sendCampusBroadcast(title: string, message: string, options?: any): Promise<{ success: boolean; message: string }> {
    return fetchJSON('/api/admin/broadcast', {
      method: 'POST',
      body: JSON.stringify({ title, message, ...options }),
    });
  },

  // Platform Admin Moderation
  async suspendCommunityAdmin(groupId: string, reason?: string): Promise<{ success: boolean; isSuspended: boolean; suspendedReason?: string }> {
    return fetchJSON(`/api/admin/groups/${groupId}/suspend`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  async deleteCommunityAdmin(groupId: string): Promise<{ success: boolean; message: string }> {
    return fetchJSON(`/api/admin/groups/${groupId}`, {
      method: 'DELETE',
    });
  },

  async deleteUserAdmin(userId: string): Promise<{ success: boolean; message: string }> {
    return fetchJSON(`/api/admin/users/${userId}`, {
      method: 'DELETE',
    });
  },

  // Services & Providers
  async getServiceProviders(): Promise<ServiceProvider[]> { return fetchJSON<ServiceProvider[]>('/api/providers'); },
  async getServiceRequests(params?: { category?: string; customerId?: string; status?: string }): Promise<ServiceRequest[]> {
    const query = new URLSearchParams();
    if (params?.category) query.append('category', params.category);
    if (params?.customerId) query.append('customerId', params.customerId);
    if (params?.status) query.append('status', params.status);
    return fetchJSON<ServiceRequest[]>(`/api/requests?${query.toString()}`);
  },
  async getServiceRequestById(id: string): Promise<ServiceRequest> {
    return fetchJSON<ServiceRequest>(`/api/requests/${id}`);
  },
  async applyForService(data: any): Promise<ServiceProvider> { return fetchJSON<ServiceProvider>('/api/providers/apply', { method: 'POST', body: JSON.stringify(data) }); },
  async createServiceRequest(data: any): Promise<ServiceRequest> { return fetchJSON<ServiceRequest>('/api/requests', { method: 'POST', body: JSON.stringify(data) }); },
  async updateServiceRequestStatus(id: string, status: string, notes?: string): Promise<ServiceRequest> { return fetchJSON<ServiceRequest>(`/api/requests/${id}/status`, { method: 'PUT', body: JSON.stringify({ status, notes }) }); },
  async submitServiceProposal(requestId: string, proposalData: { quotedPrice: number; estimatedTime: string; message: string; portfolioUrls?: string[] }): Promise<ServiceRequest> {
    return fetchJSON<ServiceRequest>(`/api/requests/${requestId}/proposals`, { method: 'POST', body: JSON.stringify(proposalData) });
  },
  async acceptServiceProposal(requestId: string, proposalId: string): Promise<ServiceRequest> {
    return fetchJSON<ServiceRequest>(`/api/requests/${requestId}/proposals/${proposalId}/accept`, { method: 'POST' });
  },
  async updateServiceMilestones(requestId: string, milestones: any[]): Promise<ServiceRequest> {
    return fetchJSON<ServiceRequest>(`/api/requests/${requestId}/milestones`, { method: 'PUT', body: JSON.stringify({ milestones }) });
  },
  async raiseServiceDispute(requestId: string, reason: string): Promise<ServiceRequest> {
    return fetchJSON<ServiceRequest>(`/api/requests/${requestId}/dispute`, { method: 'POST', body: JSON.stringify({ reason }) });
  },
  async rateServiceRequest(id: string, rating: any): Promise<ServiceRequest> { return fetchJSON<ServiceRequest>(`/api/requests/${id}/rate`, { method: 'POST', body: JSON.stringify(rating) }); },
  async manualCompleteService(id: string, paymentMethodId: string, transactionReference: string): Promise<any> {
    return fetchJSON(`/api/requests/${id}/manual-complete`, {
      method: 'POST',
      body: JSON.stringify({ paymentMethodId, transactionReference })
    });
  },
  async submitCompletionPayment(id: string, data: { paymentMethodId: string; transactionReference: string }): Promise<any> {
    return fetchJSON(`/api/requests/${id}/submit-completion-payment`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },
  async getAdminServicePayments(): Promise<any[]> {
    return fetchJSON<any[]>('/api/admin/service-payments');
  },
  async verifyAdminServicePayment(id: string): Promise<any> {
    return fetchJSON(`/api/admin/service-payments/${id}/verify`, { method: 'POST' });
  },
  async rejectAdminServicePayment(id: string, reason: string): Promise<any> {
    return fetchJSON(`/api/admin/service-payments/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason })
    });
  },
  async updateAdminServicePayout(id: string, data: { payoutStatus: string; payoutTxRef?: string; payoutAdminNote?: string }): Promise<any> {
    return fetchJSON(`/api/admin/service-payments/${id}/update-payout`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },
  async lodgeServiceComplaint(id: string, data: { reason: string; description: string; priority?: string }): Promise<any> {
    return fetchJSON(`/api/requests/${id}/lodge-complaint`, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },
  async replyServiceComplaint(id: string, complaintId: string, replyText: string): Promise<any> {
    return fetchJSON(`/api/requests/${id}/complaints/${complaintId}/reply`, {
      method: 'POST',
      body: JSON.stringify({ text: replyText })
    });
  },
  async resolveServiceComplaint(id: string, complaintId: string): Promise<any> {
    return fetchJSON(`/api/requests/${id}/complaints/${complaintId}/resolve`, { method: 'POST' });
  },
  async getAdminNotificationCounts(): Promise<any> {
    return fetchJSON<any>('/api/admin/notification-counts');
  },
  async updateServiceProviderStatus(id: string, status: string): Promise<ServiceProvider> { return fetchJSON<ServiceProvider>(`/api/providers/${id}/status`, { method: 'PUT', body: JSON.stringify({ status }) }); },
  async toggleServiceProviderFeatured(id: string, isFeatured: boolean): Promise<ServiceProvider> { return fetchJSON<ServiceProvider>(`/api/providers/${id}/featured`, { method: 'PUT', body: JSON.stringify({ isFeatured }) }); },
  async updateServiceProviderTier(id: string, tier: string): Promise<ServiceProvider> { return fetchJSON<ServiceProvider>(`/api/providers/${id}/tier`, { method: 'PUT', body: JSON.stringify({ tier }) }); },
  async sendServiceAnnouncement(data: { category?: string; title: string; message: string; targetProviderId?: string }): Promise<{ success: boolean; count: number }> {
    return fetchJSON<{ success: boolean; count: number }>('/api/admin/services/announcement', { method: 'POST', body: JSON.stringify(data) });
  },

  // Chat SSE and advanced messaging
  startMessageStream(onEvent: (event: string, data: any) => void): () => void {
    const token = getAuthToken();
    if (!token) return () => {};
    
    const es = new EventSource(`/api/stream?token=${token}`);
    
    es.addEventListener('new_message', (e) => onEvent('new_message', JSON.parse((e as any).data)));
    es.addEventListener('messages_read', (e) => onEvent('messages_read', JSON.parse((e as any).data)));
    es.addEventListener('typing', (e) => onEvent('typing', JSON.parse((e as any).data)));
    es.addEventListener('new_chat', (e) => onEvent('new_chat', JSON.parse((e as any).data)));
    
    return () => {
      es.close();
    };
  },
  async sendTypingStatus(chatId: string): Promise<void> {
    await fetchJSON(`/api/chats/${chatId}/typing`, { method: 'POST' });
  },
  async startChat(data: any): Promise<any> {
    const res = await fetchJSON<any>('/api/chats/start', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return res.chat || res;
  },

  // Monetization & Financial API Methods
  async getOwnerAccounts(activeOnly = false): Promise<any[]> {
    return fetchJSON(`/api/finance/owner-accounts${activeOnly ? '?activeOnly=true' : ''}`);
  },
  async createOwnerAccount(data: any): Promise<any> {
    return fetchJSON('/api/finance/owner-accounts', { method: 'POST', body: JSON.stringify(data) });
  },
  async updateOwnerAccount(id: string, data: any): Promise<any> {
    return fetchJSON(`/api/finance/owner-accounts/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  },
  async deleteOwnerAccount(id: string): Promise<any> {
    return fetchJSON(`/api/finance/owner-accounts/${id}`, { method: 'DELETE' });
  },
  async getCommissionConfig(): Promise<any> {
    return fetchJSON('/api/finance/commission-config');
  },
  async updateCommissionConfig(data: any): Promise<any> {
    return fetchJSON('/api/finance/commission-config', { method: 'PUT', body: JSON.stringify(data) });
  },
  async savePaymentProfile(data: any): Promise<any> {
    return fetchJSON('/api/finance/payment-profile', { method: 'POST', body: JSON.stringify(data) });
  },
  async addPaymentMethod(data: any): Promise<any> {
    return fetchJSON('/api/auth/payment-methods', { method: 'POST', body: JSON.stringify(data) });
  },
  async updatePaymentMethod(id: string, data: any): Promise<any> {
    return fetchJSON(`/api/auth/payment-methods/${id}`, { method: 'PUT', body: JSON.stringify(data) });
  },
  async deletePaymentMethod(id: string): Promise<any> {
    return fetchJSON(`/api/auth/payment-methods/${id}`, { method: 'DELETE' });
  },
  async getUserWallet(): Promise<any> {
    return fetchJSON('/api/finance/wallet');
  },
  async topupWallet(data: { amount: number; method?: string; referenceNumber?: string }): Promise<any> {
    return fetchJSON('/api/finance/topup', { method: 'POST', body: JSON.stringify(data) });
  },
  async transferWallet(data: { recipientQuery: string; amount: number; note?: string }): Promise<any> {
    return fetchJSON('/api/finance/transfer', { method: 'POST', body: JSON.stringify(data) });
  },
  async requestPayout(data: { amount: number; role?: string; paymentMethod?: any }): Promise<any> {
    return fetchJSON('/api/finance/payout-request', { method: 'POST', body: JSON.stringify(data) });
  },
  async getAdminWallet(): Promise<any> {
    return fetchJSON('/api/finance/admin-wallet');
  },
  async getAdminFinanceDashboard(): Promise<any> {
    return fetchJSON('/api/admin/finance/dashboard');
  },
  async getServiceFeeConfig(): Promise<any> {
    return fetchJSON('/api/admin/finance/config');
  },
  async updateServiceFeeConfig(config: any): Promise<any> {
    return fetchJSON('/api/admin/finance/config', {
      method: 'POST',
      body: JSON.stringify(config),
    });
  },
  async getFinancialAuditLogs(): Promise<any> {
    return fetchJSON('/api/admin/finance/audit-logs');
  },
  async payForServiceRequest(requestId: string): Promise<any> {
    return fetchJSON(`/api/requests/${requestId}/pay`, { method: 'POST' });
  },
  async approveServiceCompletion(requestId: string, ratingData: any): Promise<any> {
    return fetchJSON(`/api/requests/${requestId}/approve-completion`, {
      method: 'POST',
      body: JSON.stringify(ratingData)
    });
  },
  async processPayoutRequest(id: string, status: string, adminNote?: string, transactionReference?: string): Promise<any> {
    return fetchJSON(`/api/finance/payout-requests/${id}/status`, {
      method: 'POST',
      body: JSON.stringify({ status, adminNote, transactionReference })
    });
  },
  async createDispute(data: any): Promise<any> {
    return fetchJSON('/api/finance/disputes', { method: 'POST', body: JSON.stringify(data) });
  },
  async resolveDispute(id: string, resolution: string, adminNotes?: string): Promise<any> {
    return fetchJSON(`/api/finance/disputes/${id}/resolve`, {
      method: 'POST',
      body: JSON.stringify({ resolution, adminNotes })
    });
  },
  async getMonetizationPlans(): Promise<any[]> {
    return fetchJSON('/api/finance/monetization-plans');
  },
  async promoteMonetization(planId: string, targetId?: string): Promise<any> {
    return fetchJSON('/api/finance/monetize/promote', { method: 'POST', body: JSON.stringify({ planId, targetId }) });
  },
  async getAds(activeOnly = false): Promise<any[]> {
    return fetchJSON(`/api/finance/ads${activeOnly ? '?activeOnly=true' : ''}`);
  },
  async createAdCampaign(data: any): Promise<any> {
    return fetchJSON('/api/finance/ads', { method: 'POST', body: JSON.stringify(data) });
  },
  async queryAiAssistant(message: string, userContext?: any): Promise<any> {
    return fetchJSON('/api/ai/assistant', { method: 'POST', body: JSON.stringify({ message, userContext }) });
  },
  async aiSearchGrounding(query: string): Promise<any> {
    return fetchJSON('/api/ai/search-grounding', { method: 'POST', body: JSON.stringify({ query }) });
  },
  async aiEnhanceListing(data: { title?: string; category?: string; description?: string; price?: number }): Promise<any> {
    return fetchJSON('/api/ai/enhance-listing', { method: 'POST', body: JSON.stringify(data) });
  },
  async aiEnhanceProfile(data: { name?: string; role?: string; bio?: string; skills?: string[]; department?: string }): Promise<any> {
    return fetchJSON('/api/ai/enhance-profile', { method: 'POST', body: JSON.stringify(data) });
  },
  async aiCommunityIntelligence(data: { action: 'summarize' | 'moderate'; text?: string; postId?: string }): Promise<any> {
    return fetchJSON('/api/ai/community-intelligence', { method: 'POST', body: JSON.stringify(data) });
  },
  async aiAdminAnalyst(query: string): Promise<any> {
    return fetchJSON('/api/ai/admin-analyst', { method: 'POST', body: JSON.stringify({ query }) });
  },
  async aiAdminAssistant(query: string, options: { sandboxMode: boolean }): Promise<any> {
    return fetchJSON('/api/ai/admin-assistant', { method: 'POST', body: JSON.stringify({ query, ...options }) });
  },
  async queryAcademicWorkspace(data: {
    mode: string;
    prompt: string;
    courseContext?: any;
    documentText?: string;
    targetFormat?: string;
    studentInfo?: any;
  }): Promise<any> {
    return fetchJSON('/api/ai/academic-workspace', { method: 'POST', body: JSON.stringify(data) });
  },

  // ==========================================
  // BIRTHDAY ECOSYSTEM API
  // ==========================================
  async getTodayBirthdays(): Promise<any[]> {
    return fetchJSON('/api/birthdays/today');
  },
  async getUpcomingBirthdays(): Promise<any[]> {
    return fetchJSON('/api/birthdays/upcoming');
  },
  async getBirthdayWall(userId: string): Promise<any> {
    return fetchJSON(`/api/birthdays/${userId}/wall`);
  },
  async sendBirthdayWish(userId: string, data: {
    text?: string;
    emojiReaction?: string;
    stickerUrl?: string;
    voiceNoteUrl?: string;
    voiceDuration?: number;
    photoUrl?: string;
    giftType?: string;
    giftMessage?: string;
  }): Promise<any> {
    return fetchJSON(`/api/birthdays/${userId}/wish`, { method: 'POST', body: JSON.stringify(data) });
  },
  async likeBirthdayWish(wishId: string): Promise<any> {
    return fetchJSON(`/api/birthdays/wishes/${wishId}/like`, { method: 'POST' });
  },
  async updateBirthdaySettings(settings: {
    dob?: string;
    showBirthYear?: boolean;
    birthdayVisibility?: 'public' | 'friends' | 'private';
    birthdayPrivacySettings?: any;
  }): Promise<any> {
    return fetchJSON('/api/users/me/birthday-settings', { method: 'PUT', body: JSON.stringify(settings) });
  },
  async getBirthdayMemories(): Promise<any> {
    return fetchJSON('/api/birthdays/me/memories');
  },
  async postBirthdayAnnouncement(): Promise<any> {
    return fetchJSON('/api/birthdays/me/auto-post', { method: 'POST' });
  }
};
