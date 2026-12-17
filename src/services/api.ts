import {
  AdAnalyticsSummary,
  AdCampaignItem,
  AdReportItem,
  AdminGrowthAnalytics,
  AdminOverviewData,
  Announcement,
  AppNotification,
  BackboneBackupInfo,
  BackboneStatusData,
  CampaignSegment,
  DigitalTicket,
  EventAudienceItem,
  EventCategoryItem,
  EventItem,
  EventMemory,
  MarketingCampaign,
  MemoryComment,
  PasswordRecoveryRequest,
  PasswordRecoveryStatus,
  PaymentMethod,
  PlatformSettings,
  SponsorItem,
  TicketOrder,
  TicketValidityStatus,
  User,
} from '../types';

export interface UploadProgressInfo {
  loaded: number;
  total: number;
  percent: number;
}

let inMemoryToken: string | null = null;

export function setSessionToken(token: string | null) {
  inMemoryToken = token;
}

export function getSessionToken(): string | null {
  return inMemoryToken;
}

export function createIdempotencyKey(prefix = 'req'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

// In-flight GET deduplication so rapid concurrent callers share one request
const inflightGets = new Map<string, Promise<any>>();

interface RequestOptions extends RequestInit {
  timeoutMs?: number;
  retries?: number;
  idempotencyKey?: string;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const method = String(options.method || 'GET').toUpperCase();
  const isGet = method === 'GET';
  const dedupeKey = isGet ? `${path}:${inMemoryToken ? 'auth' : 'anon'}` : null;

  if (dedupeKey && inflightGets.has(dedupeKey)) {
    return inflightGets.get(dedupeKey) as Promise<T>;
  }

  const execute = async (): Promise<T> => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new Error('You appear to be offline. Waiting for internet connection...');
    }

    const maxAttempts = isGet ? Math.max(1, (options.retries ?? 1) + 1) : 1;
    const timeoutMs = options.timeoutMs ?? 15_000;
    let lastErr: Error = new Error('Network error');

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(options.headers as Record<string, string> | undefined),
      };
      if (inMemoryToken) {
        headers['Authorization'] = `Bearer ${inMemoryToken}`;
      }
      if (options.idempotencyKey) {
        headers['Idempotency-Key'] = options.idempotencyKey;
      }

      try {
        const res = await fetch(path, {
          ...options,
          credentials: 'include',
          headers,
          signal: options.signal || controller.signal,
        });
        clearTimeout(timer);

        const text = await res.text();
        let data: any = {};
        try {
          data = text ? JSON.parse(text) : {};
        } catch {
          data = { error: text || 'Unexpected server response' };
        }

        if (!res.ok) {
          if (res.status >= 502 && res.status <= 504 && attempt < maxAttempts - 1) {
            await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
            continue;
          }
          throw new Error(data?.error || `Request failed (${res.status})`);
        }

        return data as T;
      } catch (err: any) {
        clearTimeout(timer);
        if (err?.name === 'AbortError') {
          lastErr = new Error('Request timed out on slow connection. Please retry.');
        } else {
          lastErr = err instanceof Error ? err : new Error('Network error');
        }
        if (attempt < maxAttempts - 1 && isGet) {
          await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
          continue;
        }
        throw lastErr;
      }
    }

    throw lastErr;
  };

  const promise = execute();
  if (dedupeKey) {
    inflightGets.set(dedupeKey, promise);
    promise.finally(() => {
      if (inflightGets.get(dedupeKey) === promise) {
        inflightGets.delete(dedupeKey);
      }
    });
  }
  return promise;
}

export interface BootstrapResponse {
  upToDate?: boolean;
  stateVersion: number;
  user: User | null;
  events: EventItem[];
  categories?: EventCategoryItem[];
  audiences?: EventAudienceItem[];
  paymentMethods: PaymentMethod[];
  memories: EventMemory[];
  ads?: AdCampaignItem[];
  sponsors?: SponsorItem[];
  hasMoreMemories?: boolean;
  orders: TicketOrder[];
  tickets: DigitalTicket[];
  notifications: AppNotification[];
  announcements: Announcement[];
  settings: PlatformSettings;
}

export interface AdminBootstrapResponse {
  stateVersion: number;
  overview: AdminOverviewData;
  events: EventItem[];
  categories: EventCategoryItem[];
  audiences: EventAudienceItem[];
  orders: TicketOrder[];
  tickets: DigitalTicket[];
  paymentMethods: PaymentMethod[];
  users: Array<User & { ordersCount: number; ticketsCount: number; totalSpent: number }>;
  passwordRecoveryRequests: PasswordRecoveryRequest[];
  memories: EventMemory[];
  announcements: Announcement[];
  sponsors?: SponsorItem[];
  ads?: AdCampaignItem[];
  adReports?: AdReportItem[];
}

export const api = {
  bootstrap: (sinceVersion?: number) =>
    request<BootstrapResponse>(
      sinceVersion && sinceVersion > 0 ? `/api/bootstrap?sinceVersion=${sinceVersion}` : '/api/bootstrap'
    ),

  register: (payload: {
    fullName: string;
    username: string;
    email: string;
    phone: string;
    password: string;
    confirmPassword: string;
    referralCode?: string;
  }) =>
    request<{
      user: User;
      token: string;
      verificationNotice?: { message: string };
    }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { identifier: string; password: string }) =>
    request<{ user: User; token: string }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  loginWithGoogle: (idToken: string) =>
    request<{ user: User; token: string }>('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    }),

  logout: () => request<{ success: boolean }>('/api/auth/logout', { method: 'POST' }),

  sendVerificationCode: () =>
    request<{ success: boolean; message: string }>('/api/auth/verify/send', {
      method: 'POST',
    }),

  confirmVerificationCode: (code: string, channel: 'email' | 'phone' = 'email') =>
    request<{ user: User }>('/api/auth/verify/confirm', {
      method: 'POST',
      body: JSON.stringify({ code, channel }),
    }),

  forgotPassword: (identifier: string) =>
    request<{
      success: boolean;
      message: string;
      requestId: string;
      requesterKey: string;
      status: PasswordRecoveryStatus;
    }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ identifier }),
    }),

  getForgotPasswordStatus: (requestId: string, requesterKey: string) =>
    request<{
      status: PasswordRecoveryStatus;
      reviewNote?: string;
      expiresAt?: string;
    }>(
      `/api/auth/forgot-password/status?requestId=${encodeURIComponent(requestId)}&key=${encodeURIComponent(requesterKey)}`
    ),

  resetPassword: (payload: {
    requestId?: string;
    requesterKey?: string;
    identifier?: string;
    code?: string;
    newPassword: string;
    confirmPassword: string;
  }) =>
    request<{ success: boolean; message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateProfile: (payload: Partial<User>) =>
    request<{ user: User }>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  changePassword: (payload: { currentPassword: string; newPassword: string; confirmPassword: string }) =>
    request<{ success: boolean }>('/api/auth/password', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  uploadMedia: (
    dataBase64: string,
    folder: 'posters' | 'proofs' | 'payment-qr' | 'memories' | 'avatars' | 'videos' | 'ads' | 'sponsors',
    fileName?: string,
    options?: { onProgress?: (info: UploadProgressInfo) => void; signal?: AbortSignal }
  ): Promise<{ url: string; mimeType: string; size: number }> => {
    return new Promise((resolve, reject) => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        reject(new Error('You appear to be offline. Waiting for internet connection...'));
        return;
      }
      const payload = JSON.stringify({ dataBase64, folder, fileName });
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/uploads', true);
      xhr.withCredentials = true;
      xhr.timeout = 120_000;
      xhr.setRequestHeader('Content-Type', 'application/json');
      if (inMemoryToken) {
        xhr.setRequestHeader('Authorization', `Bearer ${inMemoryToken}`);
      }

      const onAbort = () => {
        xhr.abort();
      };
      if (options?.signal) {
        if (options.signal.aborted) {
          reject(new Error('Upload cancelled.'));
          return;
        }
        options.signal.addEventListener('abort', onAbort, { once: true });
      }

      xhr.upload.onprogress = (ev) => {
        const total = ev.lengthComputable && ev.total > 0 ? ev.total : payload.length;
        const loaded = Math.min(total, ev.loaded);
        const percent = total > 0 ? Math.min(99, Math.round((loaded / total) * 100)) : 0;
        options?.onProgress?.({ loaded, total, percent });
      };

      xhr.onload = () => {
        if (options?.signal) options.signal.removeEventListener('abort', onAbort);
        let data: any = {};
        try {
          data = xhr.responseText ? JSON.parse(xhr.responseText) : {};
        } catch {
          data = { error: xhr.responseText || 'Upload failed' };
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          options?.onProgress?.({ loaded: data.size || payload.length, total: data.size || payload.length, percent: 100 });
          resolve(data);
        } else {
          reject(new Error(data?.error || `Upload failed (${xhr.status})`));
        }
      };

      xhr.onerror = () => {
        if (options?.signal) options.signal.removeEventListener('abort', onAbort);
        reject(new Error('Network error while uploading media.'));
      };
      xhr.ontimeout = () => {
        if (options?.signal) options.signal.removeEventListener('abort', onAbort);
        reject(new Error('Upload timed out. Please retry.'));
      };
      xhr.onabort = () => {
        if (options?.signal) options.signal.removeEventListener('abort', onAbort);
        reject(new Error('Upload cancelled.'));
      };

      xhr.send(payload);
    });
  },

  uploadBinaryMedia: (
    file: File,
    folder: 'videos' | 'posters' | 'proofs' | 'payment-qr' | 'memories' | 'avatars' | 'ads' | 'sponsors',
    options?: { onProgress?: (info: UploadProgressInfo) => void; signal?: AbortSignal }
  ): Promise<{ url: string; mimeType: string; size: number }> => {
    return new Promise((resolve, reject) => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        reject(new Error('You appear to be offline. Waiting for internet connection...'));
        return;
      }
      const xhr = new XMLHttpRequest();
      const url = `/api/uploads/binary?folder=${encodeURIComponent(folder)}&filename=${encodeURIComponent(file.name)}`;
      xhr.open('POST', url, true);
      xhr.withCredentials = true;
      xhr.timeout = 30 * 60 * 1000;
      xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
      xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name));
      if (inMemoryToken) {
        xhr.setRequestHeader('Authorization', `Bearer ${inMemoryToken}`);
      }

      const onAbort = () => {
        xhr.abort();
      };
      if (options?.signal) {
        if (options.signal.aborted) {
          reject(new Error('Upload cancelled.'));
          return;
        }
        options.signal.addEventListener('abort', onAbort, { once: true });
      }

      xhr.upload.onprogress = (ev) => {
        const total = ev.lengthComputable && ev.total > 0 ? ev.total : file.size;
        const loaded = Math.min(total, ev.loaded);
        const percent = total > 0 ? Math.min(99, Math.round((loaded / total) * 100)) : 0;
        options?.onProgress?.({ loaded, total, percent });
      };

      xhr.onload = () => {
        if (options?.signal) options.signal.removeEventListener('abort', onAbort);
        let data: any = {};
        try {
          data = xhr.responseText ? JSON.parse(xhr.responseText) : {};
        } catch {
          data = { error: xhr.responseText || 'Upload failed' };
        }
        if (xhr.status >= 200 && xhr.status < 300) {
          options?.onProgress?.({ loaded: file.size, total: file.size, percent: 100 });
          resolve(data);
        } else {
          reject(new Error(data?.error || `Upload failed (${xhr.status})`));
        }
      };

      xhr.onerror = () => {
        if (options?.signal) options.signal.removeEventListener('abort', onAbort);
        reject(new Error('Network error while uploading file.'));
      };
      xhr.ontimeout = () => {
        if (options?.signal) options.signal.removeEventListener('abort', onAbort);
        reject(new Error('Upload timed out. Please check your connection and try again.'));
      };
      xhr.onabort = () => {
        if (options?.signal) options.signal.removeEventListener('abort', onAbort);
        reject(new Error('Upload cancelled.'));
      };

      xhr.send(file);
    });
  },

  createOrder: (
    payload: {
      eventId: string;
      quantity: number;
      paymentMethodId: string;
      transactionReference: string;
      payerName: string;
      payerPhone: string;
      proofUrl: string;
      proofFileName: string;
    },
    idempotencyKey?: string
  ) =>
    request<{ order: TicketOrder }>('/api/orders', {
      method: 'POST',
      idempotencyKey: idempotencyKey || createIdempotencyKey('order'),
      body: JSON.stringify(payload),
    }),

  getMemories: (params?: { eventId?: string; limit?: number; offset?: number }) => {
    const qs = new URLSearchParams();
    if (params?.eventId) qs.set('eventId', params.eventId);
    if (params?.limit) qs.set('limit', String(params.limit));
    if (params?.offset) qs.set('offset', String(params.offset));
    const q = qs.toString();
    return request<{ memories: EventMemory[]; total: number; hasMore: boolean }>(
      `/api/memories${q ? `?${q}` : ''}`
    );
  },

  createMemory: (
    payload: {
      eventId: string;
      caption: string;
      mediaUrl: string;
      mediaType: 'image' | 'video';
    },
    idempotencyKey?: string
  ) =>
    request<{ memory: EventMemory }>('/api/memories', {
      method: 'POST',
      idempotencyKey: idempotencyKey || createIdempotencyKey('mem'),
      body: JSON.stringify(payload),
    }),

  toggleLikeMemory: (id: string) =>
    request<{ likes: string[] }>(`/api/memories/${id}/like`, { method: 'POST' }),

  commentMemory: (id: string, text: string, idempotencyKey?: string) =>
    request<{ comment: MemoryComment; commentsCount: number }>(`/api/memories/${id}/comments`, {
      method: 'POST',
      idempotencyKey: idempotencyKey || createIdempotencyKey('cmt'),
      body: JSON.stringify({ text }),
    }),

  reportMemory: (id: string, reason: string) =>
    request<{ success: boolean }>(`/api/memories/${id}/report`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  deleteMemory: (id: string) =>
    request<{ success: boolean }>(`/api/memories/${id}`, { method: 'DELETE' }),

  markNotificationRead: (id: string) =>
    request<{ success: boolean }>(`/api/notifications/${id}/read`, { method: 'POST' }),

  markAllNotificationsRead: () =>
    request<{ success: boolean }>('/api/notifications/read-all', { method: 'POST' }),

  getPublicMemberProfile: (userId: string) =>
    request<{
      member: {
        id: string;
        fullName: string;
        username: string;
        avatar: string;
        bio: string;
        city: string;
        role: 'user' | 'admin';
        verified: boolean;
        createdAt: string;
        memoriesCount: number;
      };
    }>(`/api/members/${encodeURIComponent(userId)}/public`),

  // Admin APIs (Single-roundtrip bootstrap + idempotent actions)
  getAdminBootstrap: () => request<AdminBootstrapResponse>('/api/admin/bootstrap'),

  getAdminOverview: () => request<AdminOverviewData>('/api/admin/overview'),

  getAdminEvents: () => request<{ events: EventItem[] }>('/api/admin/events'),

  createEvent: (payload: Partial<EventItem>) =>
    request<{ event: EventItem }>('/api/admin/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateEvent: (id: string, payload: Partial<EventItem>) =>
    request<{ event: EventItem }>(`/api/admin/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteEvent: (id: string) =>
    request<{ success: boolean }>(`/api/admin/events/${id}`, { method: 'DELETE' }),

  getAdminOrders: (status?: string) =>
    request<{ orders: TicketOrder[] }>(`/api/admin/orders${status ? `?status=${encodeURIComponent(status)}` : ''}`),

  approveOrder: (id: string, adminNotes?: string, idempotencyKey?: string) =>
    request<{ order: TicketOrder; tickets: DigitalTicket[] }>(`/api/admin/orders/${id}/approve`, {
      method: 'POST',
      idempotencyKey: idempotencyKey || createIdempotencyKey('approve'),
      body: JSON.stringify({ adminNotes }),
    }),

  rejectOrder: (id: string, adminNotes: string) =>
    request<{ order: TicketOrder }>(`/api/admin/orders/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ adminNotes }),
    }),

  getAdminTickets: () => request<{ tickets: DigitalTicket[] }>('/api/admin/tickets'),

  verifyTicketCode: (code: string, markUsed = false, checkInCount: number | 'all' = 1) =>
    request<{
      ticket: DigitalTicket;
      validityStatus: TicketValidityStatus;
      order?: TicketOrder | null;
    }>('/api/admin/tickets/verify', {
      method: 'POST',
      body: JSON.stringify({ code, markUsed, checkInCount }),
    }),

  checkinTicket: (id: string, count: number | 'all' = 1) =>
    request<{
      ticket: DigitalTicket;
      validityStatus: TicketValidityStatus;
      order?: TicketOrder | null;
    }>(`/api/admin/tickets/${id}/checkin`, {
      method: 'POST',
      body: JSON.stringify({ count }),
    }),

  cancelTicket: (id: string, reason?: string) =>
    request<{
      ticket: DigitalTicket;
      validityStatus: TicketValidityStatus;
      order?: TicketOrder | null;
    }>(`/api/admin/tickets/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  getAdminCategories: () => request<{ categories: EventCategoryItem[] }>('/api/admin/categories'),

  createCategory: (payload: { name: string; isActive?: boolean }) =>
    request<{ category: EventCategoryItem; categories: EventCategoryItem[] }>(
      '/api/admin/categories',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  updateCategory: (id: string, payload: Partial<EventCategoryItem>) =>
    request<{ category: EventCategoryItem; categories: EventCategoryItem[] }>(
      `/api/admin/categories/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),

  deleteCategory: (id: string) =>
    request<{ success: boolean; categories: EventCategoryItem[] }>(`/api/admin/categories/${id}`, {
      method: 'DELETE',
    }),

  getAdminAudiences: () => request<{ audiences: EventAudienceItem[] }>('/api/admin/audiences'),

  createAudience: (payload: { name: string; description?: string; isActive?: boolean }) =>
    request<{ audience: EventAudienceItem; audiences: EventAudienceItem[] }>(
      '/api/admin/audiences',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  updateAudience: (id: string, payload: Partial<EventAudienceItem>) =>
    request<{ audience: EventAudienceItem; audiences: EventAudienceItem[] }>(
      `/api/admin/audiences/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),

  deleteAudience: (id: string) =>
    request<{ success: boolean; audiences: EventAudienceItem[] }>(`/api/admin/audiences/${id}`, {
      method: 'DELETE',
    }),

  getPasswordRecoveries: () =>
    request<{ requests: PasswordRecoveryRequest[] }>('/api/admin/password-recoveries'),

  approvePasswordRecovery: (id: string, note?: string) =>
    request<{ request: PasswordRecoveryRequest; approvalCode: string }>(
      `/api/admin/password-recoveries/${id}/approve`,
      {
        method: 'POST',
        body: JSON.stringify({ note }),
      }
    ),

  rejectPasswordRecovery: (id: string, note?: string) =>
    request<{ request: PasswordRecoveryRequest }>(
      `/api/admin/password-recoveries/${id}/reject`,
      {
        method: 'POST',
        body: JSON.stringify({ note }),
      }
    ),

  getAdminPaymentMethods: () => request<{ paymentMethods: PaymentMethod[] }>('/api/admin/payment-methods'),

  createPaymentMethod: (payload: Partial<PaymentMethod>) =>
    request<{ paymentMethod: PaymentMethod }>('/api/admin/payment-methods', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updatePaymentMethod: (id: string, payload: Partial<PaymentMethod>) =>
    request<{ paymentMethod: PaymentMethod }>(`/api/admin/payment-methods/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  reorderPaymentMethods: (orderedIds: string[]) =>
    request<{ paymentMethods: PaymentMethod[] }>('/api/admin/payment-methods/reorder', {
      method: 'POST',
      body: JSON.stringify({ orderedIds }),
    }),

  deletePaymentMethod: (id: string) =>
    request<{ success: boolean }>(`/api/admin/payment-methods/${id}`, { method: 'DELETE' }),

  getAdminUsers: () =>
    request<{ users: Array<User & { ordersCount: number; ticketsCount: number; totalSpent: number }> }>(
      '/api/admin/users'
    ),

  getAdminUserHistory: (id: string) =>
    request<{ user: User; orders: TicketOrder[]; tickets: DigitalTicket[]; memories: EventMemory[] }>(
      `/api/admin/users/${id}/history`
    ),

  setUserStatus: (id: string, status: 'active' | 'suspended') =>
    request<{ user: User }>(`/api/admin/users/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    }),

  setUserRole: (id: string, role: 'user' | 'admin') =>
    request<{ user: User }>(`/api/admin/users/${id}/role`, {
      method: 'PUT',
      body: JSON.stringify({ role }),
    }),

  createAdminAccount: (payload: {
    fullName: string;
    username: string;
    email: string;
    phone: string;
    password: string;
    confirmPassword: string;
  }) =>
    request<{ user: User }>('/api/admin/admins', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAdminUser: (
    id: string,
    payload: {
      fullName?: string;
      username?: string;
      email?: string;
      phone?: string;
      city?: string;
      role?: 'user' | 'admin';
      status?: 'active' | 'suspended';
      newPassword?: string;
      confirmPassword?: string;
    }
  ) =>
    request<{ user: User }>(`/api/admin/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteAdminUser: (id: string) =>
    request<{ success: boolean }>(`/api/admin/users/${id}`, { method: 'DELETE' }),

  getAdminMemories: () => request<{ memories: EventMemory[] }>('/api/admin/memories'),

  moderateMemory: (id: string, payload: { isHidden?: boolean; clearReports?: boolean }) =>
    request<{ memory: EventMemory }>(`/api/admin/memories/${id}/moderate`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getAdminAnnouncements: () => request<{ announcements: Announcement[] }>('/api/admin/announcements'),

  publishAnnouncement: (payload: {
    title: string;
    message: string;
    priority: 'normal' | 'important' | 'urgent';
    targetAudience: 'all' | 'specific';
    targetUserIds: string[];
  }) =>
    request<{ announcement: Announcement; recipientCount: number }>('/api/admin/announcements', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteAnnouncement: (id: string) =>
    request<{ success: boolean }>(`/api/admin/announcements/${id}`, { method: 'DELETE' }),

  updateSettings: (payload: Partial<PlatformSettings>) =>
    request<{ settings: PlatformSettings }>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteDashboardVideo: (id: string) =>
    request<{ settings: PlatformSettings }>(`/api/admin/dashboard-videos/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  // Growth, Discovery, Social & Marketing Engine
  trackEventView: (eventId: string) =>
    request<{ viewsCount: number }>(`/api/events/${encodeURIComponent(eventId)}/view`, { method: 'POST' }),

  trackEventShare: (eventId: string) =>
    request<{ sharesCount: number }>(`/api/events/${encodeURIComponent(eventId)}/share`, { method: 'POST' }),

  toggleSaveEvent: (eventId: string) =>
    request<{ saved: boolean; savedEventIds: string[]; savesCount: number; user: User }>(
      `/api/user/wishlist/${encodeURIComponent(eventId)}`,
      { method: 'POST' }
    ),

  toggleFollowOrganizer: (organizerName: string) =>
    request<{ following: boolean; followedOrganizers: string[]; user: User }>('/api/user/follow-organizer', {
      method: 'POST',
      body: JSON.stringify({ organizerName }),
    }),

  updateUserInterests: (interests: string[]) =>
    request<{ interests: string[]; user: User }>('/api/user/interests', {
      method: 'PUT',
      body: JSON.stringify({ interests }),
    }),

  getPublicSponsors: () => request<{ sponsors: SponsorItem[] }>('/api/sponsors'),

  getPublicAds: (placement?: string) =>
    request<{ ads: AdCampaignItem[] }>(
      `/api/ads${placement ? `?placement=${encodeURIComponent(placement)}` : ''}`
    ),

  trackAdEvent: (
    adId: string,
    payload: {
      eventType: 'impression' | 'click' | 'video_view' | 'video_complete';
      placement: string;
      sessionKey?: string;
    }
  ) =>
    request<{
      tracked: boolean;
      impressions?: number;
      uniqueReach?: number;
      clicks?: number;
      videoViews?: number;
      videoCompletions?: number;
      status?: string;
    }>(`/api/ads/${encodeURIComponent(adId)}/track`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  reportAd: (adId: string, payload: { reason: string; placement?: string }) =>
    request<{ report: AdReportItem }>(`/api/ads/${encodeURIComponent(adId)}/report`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAdminSponsors: () => request<{ sponsors: SponsorItem[] }>('/api/admin/sponsors'),

  createSponsor: (payload: Partial<SponsorItem>) =>
    request<{ sponsor: SponsorItem }>('/api/admin/sponsors', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateSponsor: (id: string, payload: Partial<SponsorItem>) =>
    request<{ sponsor: SponsorItem }>(`/api/admin/sponsors/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteSponsor: (id: string) =>
    request<{ success: boolean }>(`/api/admin/sponsors/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getAdminAds: () => request<{ ads: AdCampaignItem[] }>('/api/admin/ads'),

  createAdCampaign: (payload: Partial<AdCampaignItem>) =>
    request<{ ad: AdCampaignItem }>('/api/admin/ads', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAdCampaign: (id: string, payload: Partial<AdCampaignItem>) =>
    request<{ ad: AdCampaignItem }>(`/api/admin/ads/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  setAdCampaignStatus: (id: string, status: 'active' | 'paused' | 'ended') =>
    request<{ ad: AdCampaignItem }>(`/api/admin/ads/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  deleteAdCampaign: (id: string) =>
    request<{ success: boolean }>(`/api/admin/ads/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getAdminAdAnalytics: () => request<AdAnalyticsSummary>('/api/admin/ads/analytics'),

  getAdminAdReports: () => request<{ reports: AdReportItem[] }>('/api/admin/ad-reports'),

  resolveAdReport: (id: string, action: 'dismiss' | 'pause_ad' | 'review') =>
    request<{ report: AdReportItem }>(`/api/admin/ad-reports/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify({ action }),
    }),

  getAdminGrowthAnalytics: () => request<AdminGrowthAnalytics>('/api/admin/growth-analytics'),

  getAdminCampaigns: () => request<{ campaigns: MarketingCampaign[] }>('/api/admin/campaigns'),

  launchMarketingCampaign: (payload: {
    title: string;
    type: 'launch' | 'early-bird' | 'reminder' | 'referral' | 'loyalty' | 're-engagement';
    targetSegment: CampaignSegment;
    targetInterests?: string[];
    subject: string;
    message: string;
    promoEventId?: string;
  }) =>
    request<{ campaign: MarketingCampaign; recipientCount: number }>('/api/admin/campaigns', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getBackboneStatus: () => request<BackboneStatusData>('/api/admin/backbone/status'),

  runBackboneVerification: () =>
    request<BackboneStatusData>('/api/admin/backbone/verify', { method: 'POST' }),

  createBackboneBackup: () =>
    request<{ snapshot: BackboneBackupInfo; status: BackboneStatusData }>(
      '/api/admin/backbone/backup',
      { method: 'POST' }
    ),

  verifyBackboneBackup: (filename: string) =>
    request<{ valid: boolean; info?: BackboneBackupInfo; error?: string }>(
      `/api/admin/backbone/backups/${encodeURIComponent(filename)}/verify`,
      { method: 'POST' }
    ),

  downloadBackboneBackup: async (filename: string) => {
    const headers: Record<string, string> = {};
    if (inMemoryToken) {
      headers['Authorization'] = `Bearer ${inMemoryToken}`;
    }
    const res = await fetch(
      `/api/admin/backbone/backups/${encodeURIComponent(filename)}/download`,
      { headers, credentials: 'include' }
    );
    if (!res.ok) {
      throw new Error('Could not download backup snapshot.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  restoreBackboneBackup: (payload: {
    filename: string;
    adminPassword: string;
    confirmPhrase: string;
  }) =>
    request<{
      success: boolean;
      restoredFrom: string;
      preRestoreBackup: string;
      status: BackboneStatusData;
    }>('/api/admin/backbone/restore', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
