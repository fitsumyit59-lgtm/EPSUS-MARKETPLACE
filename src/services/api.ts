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
} from '../types';

const TOKEN_KEY = 'epsu_auth_token';

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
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
  });

  if (!res.ok) {
    let errorText = await res.text();
    try {
      const parsed = JSON.parse(errorText);
      if (parsed.error) errorText = parsed.error;
    } catch {
      // Keep raw string if not JSON
    }
    throw new Error(errorText || `API Error (${res.status})`);
  }

  return res.json();
}

export const api = {
  // Auth
  async getCurrentUser(): Promise<User | null> {
    try {
      return await fetchJSON<User>('/api/auth/me');
    } catch {
      return null;
    }
  },

  async login(credentials: { email: string; password?: string }): Promise<{ user: User; token: string }> {
    const res = await fetchJSON<{ user: User; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
    if (res.token) {
      setAuthToken(res.token);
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
    return res.user;
  },

  async logout(): Promise<void> {
    try {
      await fetchJSON('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore
    } finally {
      setAuthToken(null);
    }
  },

  async updateProfile(updates: Partial<User>): Promise<User> {
    return fetchJSON<User>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(updates),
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

  async getChatMessages(chatId: string): Promise<ChatMessage[]> {
    return fetchJSON<ChatMessage[]>(`/api/chats/${chatId}/messages`);
  },

  async startChat(productId: string, initialMessage?: string): Promise<ChatThread> {
    return fetchJSON<ChatThread>('/api/chats/start', {
      method: 'POST',
      body: JSON.stringify({ productId, initialMessage }),
    });
  },

  async sendMessage(
    chatId: string,
    data: { text: string; imageUrl?: string; orderId?: string }
  ): Promise<ChatMessage> {
    return fetchJSON<ChatMessage>(`/api/chats/${chatId}/messages`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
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

  async sendAdminNotification(title: string, message: string, userId: string = 'ALL'): Promise<{ message: string; count: number }> {
    return fetchJSON('/api/admin/notifications', {
      method: 'POST',
      body: JSON.stringify({ title, message, userId }),
    });
  },

  async sendCampusBroadcast(title: string, message: string): Promise<{ success: boolean; message: string }> {
    return fetchJSON('/api/admin/broadcast', {
      method: 'POST',
      body: JSON.stringify({ title, message }),
    });
  },
};
