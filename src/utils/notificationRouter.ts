import { NotificationItem } from '../types';

export interface NotificationDestination {
  view: string;
  data?: Record<string, any>;
  label: string;
  icon: string;
}

/**
 * Resolves the target destination for ANY notification item in the system.
 * Guarantees every notification leads directly to its corresponding view/modal/content.
 */
export function resolveNotificationDestination(notification: NotificationItem): NotificationDestination {
  const { type, category, actionUrl, targetId, senderId, title, message } = notification;

  // 1. Explicit Action URL Handling
  if (actionUrl && actionUrl.trim() !== '') {
    const cleanUrl = actionUrl.trim();
    if (cleanUrl.startsWith('orders')) {
      const match = cleanUrl.match(/id=([^&]+)/);
      return {
        view: 'orders',
        data: { selectedOrderId: match ? match[1] : targetId },
        label: 'View Order',
        icon: 'package_2',
      };
    }
    if (cleanUrl.startsWith('chats')) {
      const match = cleanUrl.match(/userId=([^&]+)/);
      return {
        view: 'chats',
        data: { targetUserId: match ? match[1] : senderId || targetId },
        label: 'Open Chat',
        icon: 'chat',
      };
    }
    if (cleanUrl.startsWith('profile')) {
      const matchUser = cleanUrl.match(/userId=([^&]+)/);
      const matchTab = cleanUrl.match(/tab=([^&]+)/);
      return {
        view: 'profile',
        data: { userId: matchUser ? matchUser[1] : senderId, tab: matchTab ? matchTab[1] : 'wallet' },
        label: 'View Profile',
        icon: 'person',
      };
    }
    if (cleanUrl.startsWith('community')) {
      const matchTab = cleanUrl.match(/tab=([^&]+)/);
      return {
        view: 'community',
        data: { tab: matchTab ? matchTab[1] : 'feed', targetId },
        label: 'Community Post',
        icon: 'groups',
      };
    }
    if (cleanUrl.startsWith('detail')) {
      const matchProd = cleanUrl.match(/productId=([^&]+)/);
      return {
        view: 'detail',
        data: { productId: matchProd ? matchProd[1] : targetId },
        label: 'View Item',
        icon: 'shopping_bag',
      };
    }
    if (cleanUrl.startsWith('admin')) {
      const matchTab = cleanUrl.match(/tab=([^&]+)/);
      return {
        view: 'admin',
        data: { tab: matchTab ? matchTab[1] : 'overview' },
        label: 'Admin Panel',
        icon: 'admin_panel_settings',
      };
    }
    if (cleanUrl.startsWith('services')) {
      return {
        view: 'services',
        data: { targetId },
        label: 'Services Hub',
        icon: 'design_services',
      };
    }
    if (cleanUrl.startsWith('announcements')) {
      return {
        view: 'announcements',
        data: {},
        label: 'Announcements',
        icon: 'campaign',
      };
    }
    if (cleanUrl.startsWith('workspace')) {
      return {
        view: 'workspace',
        data: {},
        label: 'Workspace',
        icon: 'work',
      };
    }
    if (cleanUrl.startsWith('settings')) {
      return {
        view: 'settings',
        data: {},
        label: 'Settings',
        icon: 'settings',
      };
    }
  }

  // 2. Fallback routing based on Type & Category
  switch (type) {
    case 'order':
      return {
        view: 'orders',
        data: { selectedOrderId: targetId },
        label: 'View Order Details',
        icon: 'local_shipping',
      };

    case 'chat':
    case 'message':
      return {
        view: 'chats',
        data: { targetUserId: senderId || targetId },
        label: 'Open Conversation',
        icon: 'forum',
      };

    case 'like':
    case 'comment':
    case 'community':
    case 'mention':
    case 'share':
    case 'repost':
    case 'story_reply':
      if (message?.toLowerCase().includes('birthday') || title?.toLowerCase().includes('birthday')) {
        return {
          view: 'community',
          data: { tab: 'birthdays' },
          label: 'Birthday Wall',
          icon: 'cake',
        };
      }
      return {
        view: 'community',
        data: { postId: targetId },
        label: 'View Community Feed',
        icon: 'dynamic_feed',
      };

    case 'follow':
      return {
        view: 'profile',
        data: { userId: senderId },
        label: 'View User Profile',
        icon: 'account_circle',
      };

    case 'wallet':
    case 'transfer':
    case 'escrow':
      return {
        view: 'profile',
        data: { tab: 'wallet' },
        label: 'Open EUS Wallet',
        icon: 'account_balance_wallet',
      };

    case 'rank':
    case 'approval':
    case 'achievement':
      return {
        view: 'profile',
        data: { tab: 'my-profile' },
        label: 'View Rank & Achievements',
        icon: 'workspace_premium',
      };

    case 'clip_like':
    case 'reel_like':
    case 'creator':
      return {
        view: 'profile',
        data: { tab: 'studio' },
        label: 'Open Creator Studio',
        icon: 'video_library',
      };

    case 'service':
      return {
        view: 'services',
        data: { requestId: targetId },
        label: 'View Service Request',
        icon: 'handyman',
      };

    case 'security':
      return {
        view: 'settings',
        data: { tab: 'security' },
        label: 'Security Settings',
        icon: 'shield_locked',
      };

    case 'admin':
      return {
        view: 'admin',
        data: { tab: 'overview' },
        label: 'Command Center',
        icon: 'shield',
      };

    case 'announcement':
    case 'system':
    default:
      if (category === 'admin' || title?.toLowerCase().includes('admin') || message?.toLowerCase().includes('admin')) {
        return {
          view: 'admin',
          data: {},
          label: 'Admin Center',
          icon: 'shield',
        };
      }
      return {
        view: 'announcements',
        data: {},
        label: 'Campus Announcements',
        icon: 'campaign',
      };
  }
}

/**
 * Executes navigation to destination when notification is clicked.
 */
export function navigateToNotificationDestination(
  notification: NotificationItem,
  onNavigate: (view: string, data?: any) => void
) {
  const dest = resolveNotificationDestination(notification);
  onNavigate(dest.view, dest.data);
}
