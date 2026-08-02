/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { User, Product, NotificationItem, ChatThread, UserRole, ThemeId, ShareableItem } from './types';
import { api, getCachedUser, setAuthToken, cacheUserSession } from './services/api';
import { playNotificationSound } from './lib/sound';
import { ShareProvider } from './context/ShareContext';
import { NavigationStateProvider } from './context/NavigationStateContext';
import { saveViewState, getViewState, parseUrlParams, syncUrlParams } from './services/navigationState';

import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { BottomNav } from './components/BottomNav';
import { PWAInstallBanner } from './components/PWAInstallBanner';
import { ThemeModal, THEME_OPTIONS } from './components/ThemeModal';
import { NotificationModal } from './components/NotificationModal';
import { OrderModal } from './components/OrderModal';
import { AuthModal } from './components/AuthModal';
import { BirthdaySurpriseModal } from './components/BirthdaySurpriseModal';
import { Logo } from './components/Logo';
import { EusAiCoreAssistant } from './components/EusAiCoreAssistant';
import { PullToRefresh } from './components/PullToRefresh';

import { HomeView } from './views/HomeView';
import { ExploreView } from './views/ExploreView';
import { ProductDetailView } from './views/ProductDetailView';
import { SellView } from './views/SellView';
import { AdminView } from './views/AdminView';
import { ServicesView } from './views/ServicesView';
import { ChatView } from './views/ChatView';
import { OrdersView } from './views/OrdersView';
import { ProfileView } from './views/ProfileView';
import { SettingsView } from './views/SettingsView';
import { CommunityView } from './views/CommunityView';
import { WorkspaceView } from './views/WorkspaceView';
import { AnnouncementChannelView } from './views/AnnouncementChannelView';
import { NotificationsView } from './views/NotificationsView';
import { ClipUploadModal } from './components/social/ClipUploadModal';
import { NotificationProvider } from './context/NotificationContext';
import { NotificationToastBanner } from './components/notifications/NotificationToastBanner';
import { FirebaseProvider } from './context/FirebaseContext';

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(() => getCachedUser());
  const [anonymousAdmin, setAnonymousAdmin] = useState<boolean>(() => {
    return localStorage.getItem('eus_anonymous_admin') === 'true';
  });

  useEffect(() => {
    localStorage.setItem('eus_anonymous_admin', anonymousAdmin ? 'true' : 'false');
  }, [anonymousAdmin]);

  const [products, setProducts] = useState<Product[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [chats, setChats] = useState<ChatThread[]>([]);
  const [isClipUploadOpen, setIsClipUploadOpen] = useState(false);

  const [activeView, setActiveView] = useState<string>(() => {
    const params = parseUrlParams();
    const path = window.location.pathname.substring(1);
    const validViews = ['home', 'search', 'community', 'explore', 'services', 'sell', 'chats', 'profile', 'orders', 'admin', 'notifications', 'settings', 'workspace', 'announcements', 'detail'];
    if (params.view && validViews.includes(params.view)) return params.view;
    if (params.productId) return 'detail';
    if (validViews.includes(path)) return path;
    return 'home';
  });
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [viewingUserId, setViewingUserId] = useState<string | null>(() => {
    const params = parseUrlParams();
    return params.userId || null;
  });

  // Array shallow equality helper to prevent expensive JSON.stringify overhead during polling
  const areItemsEqual = (prev: any[], next: any[]): boolean => {
    if (prev === next) return true;
    if (!prev || !next) return false;
    if (prev.length !== next.length) return false;
    for (let i = 0; i < prev.length; i++) {
      if (!prev[i] || !next[i]) return false;
      if (prev[i] && next[i] && prev[i].id !== next[i].id) return false;
      const pTime = prev[i].updatedAt || prev[i].createdAt;
      const nTime = next[i].updatedAt || next[i].createdAt;
      if (pTime !== nTime) return false;
    }
    return true;
  };

  // Sync state with history for back button support
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      const state = event.state;
      const urlParams = parseUrlParams();

      if (state) {
        if (state.view) setActiveView(state.view);
        setSelectedProduct(state.selectedProduct !== undefined ? state.selectedProduct : null);
        setViewingUserId(state.viewingUserId !== undefined ? state.viewingUserId : null);
        if (state.marketplaceCategory !== undefined) setMarketplaceCategory(state.marketplaceCategory);
        
        // Modal states
        setIsAuthModalOpen(!!state.isAuthModalOpen);
        setIsOrderModalOpen(!!state.isOrderModalOpen);
        setIsNotifOpen(!!state.isNotifOpen);
        setIsThemeModalOpen(!!state.isThemeModalOpen);
      } else {
        const pathView = window.location.pathname.substring(1);
        const queryView = urlParams.view;
        const validViews = ['home', 'search', 'community', 'explore', 'services', 'sell', 'chats', 'profile', 'orders', 'admin', 'notifications', 'settings', 'workspace', 'announcements', 'detail'];
        const view = (queryView && validViews.includes(queryView)) ? queryView : (validViews.includes(pathView) ? pathView : 'home');
        setActiveView(view as any);
        
        // Recover other state from query if needed
        if (urlParams.userId) setViewingUserId(urlParams.userId);
        if (urlParams.modal === 'auth') setIsAuthModalOpen(true);
      }
    };

    window.addEventListener('popstate', handlePopState);
    
    // Initialize first state
    if (!window.history.state) {
      const urlParams = parseUrlParams();
      const pathView = window.location.pathname.substring(1);
      const queryView = urlParams.view;
      const validViews = ['home', 'search', 'community', 'explore', 'services', 'sell', 'chats', 'profile', 'orders', 'admin', 'notifications', 'settings', 'workspace', 'announcements', 'detail'];
      const view = (queryView && validViews.includes(queryView)) ? queryView : (validViews.includes(pathView) ? pathView : 'home');
      window.history.replaceState({ view, viewingUserId: urlParams.userId || null }, '');
      setActiveView(view as any);
    }

    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleViewUserProfile = (userId: string) => {
    setViewingUserId(userId);
    setActiveView('profile');
    window.history.pushState({ view: 'profile', viewingUserId: userId }, '', '/profile');
    window.scrollTo(0, 0);
  };

  const handleOpenSharedItem = (item: ShareableItem) => {
    if (!item) return;
    if (item.type === 'product') {
      const found = products.find(p => p && p.id === item.id);
      if (found) {
        setSelectedProduct(found);
        setActiveView('home');
        window.history.pushState({ view: 'home', selectedProduct: found }, '', '/home');
      } else {
        api.getProducts().then(list => {
          const p = list.find(prod => prod && prod.id === item.id);
          if (p) {
            setSelectedProduct(p);
            setActiveView('home');
            window.history.pushState({ view: 'home', selectedProduct: p }, '', '/home');
          } else {
            showToast('Product listing no longer available');
          }
        }).catch(() => showToast('Could not load product details'));
      }
    } else if (item.type === 'profile') {
      handleViewUserProfile(item.id);
    } else if (item.type === 'post' || item.type === 'clip' || item.type === 'reel' || item.type === 'group') {
      setActiveView('community');
      window.history.pushState({ view: 'community' }, '', '/community');
    } else if (item.type === 'service') {
      setActiveView('services');
      window.history.pushState({ view: 'services' }, '', '/services');
    } else if (item.type === 'announcement') {
      setActiveView('announcements');
      window.history.pushState({ view: 'announcements' }, '', '/announcements');
    } else {
      showToast(`Opened "${item.title}"`);
    }
    window.scrollTo(0, 0);
  };

  const [selectedChatThread, setSelectedChatThread] = useState<ChatThread | null>(null);

  const handleStartChatWithUser = async (targetUser: any) => {
    if (!currentUser) {
      setAuthMode('login');
      setIsAuthModalOpen(true);
      window.history.pushState({ ...window.history.state, isAuthModalOpen: true }, '');
      showToast('Please sign in to message users or providers.');
      return;
    }
    let targetUserId = targetUser?.userId || targetUser?.providerUserId;
    if (!targetUserId && targetUser?.id && typeof targetUser.id === 'string' && !targetUser.id.startsWith('prov-') && !targetUser.id.startsWith('prod-')) {
      targetUserId = targetUser.id;
    }
    
    const targetName = targetUser?.name || targetUser?.user?.name || targetUser?.providerName || 'User';
    
    if (!targetUserId) {
      console.warn('Attempted to start chat with invalid user ID:', targetUserId);
      setActiveView('chats');
      window.history.pushState({ view: 'chats' }, '', '/chats');
      return;
    }

    try {
      // Include service context if available
      let initialMessage = `Hi ${targetName}!`;
      if (targetUser?.requestId || targetUser?.serviceTitle) {
        initialMessage = `Hi ${targetName}, I'm messaging you regarding the service: "${targetUser?.serviceTitle || 'Request'}" (Ref: ${targetUser?.requestId || 'Direct'})`;
      }

      const thread = await api.startDirectChat(targetUserId, initialMessage, { 
        requestId: targetUser.requestId, 
        serviceTitle: targetUser.serviceTitle 
      });
      setSelectedChatThread(thread);
      showToast(`Started conversation with ${targetName}`);
      setActiveView('chats');
      window.history.pushState({ view: 'chats' }, '', '?view=chats');
      await loadData();
    } catch (err: any) {
      console.error('Failed to start chat with user:', err);
      setActiveView('chats');
      window.history.pushState({ view: 'chats' }, '', '/chats');
    }
  };

  const [isOrderModalOpen, setIsOrderModalOpen] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isNotifOpen, setIsNotifOpen] = useState<boolean>(false);
  const [isThemeModalOpen, setIsThemeModalOpen] = useState<boolean>(false);
  const [isAiAssistantOpen, setIsAiAssistantOpen] = useState<boolean>(false);
  const [isMobileChatThreadOpen, setIsMobileChatThreadOpen] = useState<boolean>(false);
  const [orderModalProduct, setOrderModalProduct] = useState<Product | null>(null);

  // Pull to refresh state
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const mainDivRef = useRef<HTMLDivElement>(null);

  const [currentTheme, setCurrentTheme] = useState<ThemeId>(() => {
    const saved = localStorage.getItem('eus_theme_id');
    return (saved as ThemeId) || 'dark-emerald';
  });

  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Shared Search & Category States for efficient Home <-> Explore navigation
  const [marketplaceSearchQuery, setMarketplaceSearchQuery] = useState<string>('');
  const [marketplaceCategory, setMarketplaceCategory] = useState<string>('All');

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', currentTheme);
    localStorage.setItem('eus_theme_id', currentTheme);
  }, [currentTheme]);

  const [isBirthdaySurpriseOpen, setIsBirthdaySurpriseOpen] = useState(false);

  useEffect(() => {
    if (currentUser?.dob) {
      const today = new Date();
      const dobDate = new Date(currentUser.dob);
      if (
        today.getMonth() === dobDate.getMonth() &&
        today.getDate() === dobDate.getDate()
      ) {
        const dismissedKey = `birthday_dismissed_${currentUser.id}_${today.getFullYear()}_${today.getMonth()}_${today.getDate()}`;
        if (!localStorage.getItem(dismissedKey)) {
          setIsBirthdaySurpriseOpen(true);
        }
      }
    }
  }, [currentUser?.id, currentUser?.dob]);

  useEffect(() => {
    const lastNotifiedVersion = localStorage.getItem('eus_last_version');
    const CURRENT_VERSION = 'v1.4.0-bulletproof';
    if (lastNotifiedVersion !== CURRENT_VERSION) {
      localStorage.setItem('eus_last_version', CURRENT_VERSION);
      setTimeout(() => {
        showToast('✨ System Updated: All accounts, tweets, images & data are saved and protected.');
      }, 1200);
    }
  }, []);

  // Global Mobile Keyboard & Focus Auto-Scroll Handling
  useEffect(() => {
    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        // Wait for mobile soft keyboard animation
        setTimeout(() => {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 280);
      }
    };

    const handleViewportResize = () => {
      if (window.visualViewport) {
        document.documentElement.style.setProperty(
          '--vv-height',
          `${window.visualViewport.height}px`
        );
      }
    };

    document.addEventListener('focusin', handleFocusIn);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', handleViewportResize);
      window.visualViewport.addEventListener('scroll', handleViewportResize);
      handleViewportResize();
    }

    return () => {
      document.removeEventListener('focusin', handleFocusIn);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener('resize', handleViewportResize);
        window.visualViewport.removeEventListener('scroll', handleViewportResize);
      }
    };
  }, []);

  const handleSelectTheme = (themeId: ThemeId) => {
    setCurrentTheme(themeId);
    const matched = THEME_OPTIONS.find((t) => t && t.id === themeId);
    if (matched) {
      showToast(`🎨 Theme set to ${matched.name} (${matched.mode.toUpperCase()} MODE)`);
    }
  };

  const handleToggleDayNight = () => {
    if (currentTheme.startsWith('light-')) {
      handleSelectTheme('dark-emerald');
    } else {
      handleSelectTheme('light-day');
    }
  };

  const currentThemeOption = THEME_OPTIONS.find((t) => t.id === currentTheme) || THEME_OPTIONS[0];
  const accentColor = currentThemeOption.accentColor;

  const processNotifications = (nList: NotificationItem[]): NotificationItem[] => {
    const now = Date.now();
    let readAnnouncements: string[] = [];
    try {
      readAnnouncements = JSON.parse(localStorage.getItem('eus_read_announcements') || '[]');
    } catch {
      // ignore
    }
    return nList
      .filter(n => n && new Date(n.createdAt).getTime() <= now)
      .map(n => {
        if (n.userId === 'all' && n && readAnnouncements.includes(n.id)) {
          return { ...n, read: true };
        }
        return n;
      });
  };

  const loadData = async () => {
    // 1. Load User (if authenticated) - if this fails, we just don't load the user
    try {
      if (api.isAuthenticated()) {
        const u = await api.getCurrentUser();
        if (u) {
          setCurrentUser((prev) => (JSON.stringify(prev) === JSON.stringify(u) ? prev : u));
        } else {
          // Token invalid, clear it
          setAuthToken(null);
          cacheUserSession(null);
        }
      }
    } catch (err) {
      console.warn('Could not load current user, clearing session:', err);
      // Clear token on auth failure
      setAuthToken(null);
      cacheUserSession(null);
    }

    // 2. Load General App Data
    try {
      const isAuth = api.isAuthenticated();
      const [pList, nList, cList, aList] = await Promise.all([
        api.getProducts({ adminMode: false }),
        isAuth ? api.getNotifications() : Promise.resolve([] as NotificationItem[]),
        isAuth ? api.getChats() : Promise.resolve([] as ChatThread[]),
        api.getAnnouncements().catch(() => [] as NotificationItem[]),
      ]);

      const mergedNotifications = [...nList];
      aList.forEach(ann => {
        if (!mergedNotifications.some(n => n && ann && n.id === ann.id)) {
          mergedNotifications.push(ann);
        }
      });

      setNotifications((prev) => {
        const validNList = processNotifications(mergedNotifications);
        if (validNList.length > prev.length) {
          const isMuted = localStorage.getItem('eus_notif_muted') === 'true';
          if (!isMuted) {
            playNotificationSound();
          }
        }
        return areItemsEqual(prev, validNList) ? prev : validNList;
      });
      setProducts((prev) => (areItemsEqual(prev, pList) ? prev : pList));
      setChats((prev) => (areItemsEqual(prev, cList) ? prev : cList));

      // Resolve deep linked product details
      const params = parseUrlParams();
      if (params.productId && !selectedProduct) {
        const found = pList.find((p) => p && p.id === params.productId);
        if (found) {
          setSelectedProduct(found);
          if (activeView === 'detail' || params.view === 'detail') {
            setActiveView('detail');
          }
        }
      }
    } catch (err: any) {
      if (err?.message !== 'Failed to fetch' && !err?.message?.includes('Rate exceeded')) {
        console.error('Error loading app data:', err);
      }
    }
  };

  const fastPoll = async () => {
    if (document.hidden || !api.isAuthenticated()) return;
    try {
      const [nList, cList] = await Promise.all([
        api.getNotifications(),
        api.getChats(),
      ]);
      setNotifications((prev) => {
        const validNList = processNotifications(nList);
        if (validNList.length > prev.length) {
          const isMuted = localStorage.getItem('eus_notif_muted') === 'true';
          if (!isMuted) {
            playNotificationSound();
          }
        }
        return areItemsEqual(prev, validNList) ? prev : validNList;
      });
      setChats((prev) => (areItemsEqual(prev, cList) ? prev : cList));
    } catch (err) {
      // ignore silently for background fast poll
    }
  };

  useEffect(() => {
    loadData();
    // Real-time synchronization only when window is active
    const pollInterval = setInterval(() => {
      if (!document.hidden) loadData();
    }, 25000);
    const fastPollInterval = setInterval(() => {
      if (!document.hidden) fastPoll();
    }, 8000);

    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fastPoll();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(pollInterval);
      clearInterval(fastPollInterval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  // Heartbeat presence tracker
  useEffect(() => {
    if (!currentUser) return;
    
    const interval = setInterval(() => {
      api.heartbeat().catch((err: any) => {
        // Silently ignore auth errors (like 401) and rate limits, only log real network errors
        if (err?.message && (err.message.includes('401') || err.message.includes('Rate exceeded'))) return;
        if (err?.message !== 'Failed to fetch') {
          console.error('Heartbeat failed:', err);
        }
      });
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, [currentUser]);

  // Auto-mark announcements as read locally when viewing Announcements Tab
  useEffect(() => {
    if (activeView === 'announcements' && notifications.length > 0) {
      const announcementsToMark = notifications.filter(n => n.userId === 'all' && !n.read);
      if (announcementsToMark.length > 0) {
        let readAnnouncements: string[] = [];
        try {
          readAnnouncements = JSON.parse(localStorage.getItem('eus_read_announcements') || '[]');
        } catch {
          // ignore
        }
        const updatedRead = Array.from(new Set([
          ...readAnnouncements,
          ...announcementsToMark.map(n => n.id)
        ]));
        localStorage.setItem('eus_read_announcements', JSON.stringify(updatedRead));
        setNotifications((prev) => prev.map(n => {
          if (n.userId === 'all' && updatedRead.includes(n.id)) {
            return { ...n, read: true };
          }
          return n;
        }));
      }
    }
  }, [activeView, notifications]);

  const handleLogin = async (email: string, pass: string, isAnonymous: boolean = false) => {
    const res = await api.login({ email, password: pass });
    setCurrentUser(res.user);
    setAnonymousAdmin(isAnonymous);
    showToast(`Welcome back, ${res.user.name}!`);
    if ((res.user.role === 'admin' || res.user.role === 'owner') && !isAnonymous) {
      setActiveView('admin');
    } else {
      setActiveView('home');
    }
    loadData();
  };

  const handleGoogleLogin = (user: User) => {
    setCurrentUser(user);
    showToast(`Welcome via Google, ${user.name}!`);
    if (user.role === 'admin' || user.role === 'owner') {
      setActiveView('admin');
    } else {
      setActiveView('home');
    }
    loadData();
  };

  const handleRegister = async (data: any) => {
    const res = await api.registerUser(data);
    setCurrentUser(res.user);
    showToast(`🎉 Account created! Welcome to EUS NEXUS, ${res.user.name}.`);
    loadData();
  };

  const handleQuickLogin = async (role: UserRole) => {
    const user = await api.loginRole(role);
    setCurrentUser(user);
    showToast(`Logged in as ${user.name} (${user.role.toUpperCase()})`);
    loadData();
  };

  const handleSignOut = async () => {
    await api.logout();
    setCurrentUser(null);
    setAnonymousAdmin(false);
    showToast('Signed out of EUS NEXUS.');
    setActiveView('home');
    loadData();
  };

  const handleNavigate = (view: string, data?: any) => {
    const protectedViews = ['sell', 'chats', 'profile', 'orders', 'admin', 'notifications', 'settings'];
    if (protectedViews.includes(view) && !currentUser) {
      setAuthMode('login');
      setIsAuthModalOpen(true);
      showToast('Account required. Please sign in or register to access this feature.');
      return;
    }

    let catToSet = marketplaceCategory;
    if (view === 'search' && data?.category) {
      catToSet = data.category;
      setMarketplaceCategory(data.category);
    }

    let prodToSet = selectedProduct;
    if (view !== 'detail') {
      prodToSet = null;
      setSelectedProduct(null);
    } else if (data?.product) {
      prodToSet = data.product;
      setSelectedProduct(data.product);
    }

    let userToSet = viewingUserId;
    if (view !== 'profile' || data?.userId) {
      userToSet = data?.userId || null;
      setViewingUserId(userToSet);
    }

    if (activeView !== view || data) {
      setActiveView(view);
      const url = `?view=${view}${data?.userId ? `&userId=${data.userId}` : ''}${data?.product ? `&productId=${data.product.id}` : ''}`;
      window.history.pushState(
        { 
          view, 
          selectedProduct: prodToSet, 
          viewingUserId: userToSet, 
          marketplaceCategory: catToSet 
        }, 
        '', 
        url
      );
      window.scrollTo(0, 0);
    }
  };

  const handleSelectProduct = (product: Product) => {
    setSelectedProduct(product);
    setActiveView('detail');
    window.history.pushState({ view: 'detail', selectedProduct: product }, '', '/detail');
    window.scrollTo(0, 0);
  };

  const handleStartChat = async (product: Product) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      window.history.pushState({ ...window.history.state, isAuthModalOpen: true }, '');
      return;
    }
    try {
      await api.startChat({ type: 'direct', targetUserId: product.sellerId, initialMessage: `Hi ${product.sellerName}, I am interested in ${product.name}!` });
      showToast(`Started conversation with ${product.sellerName}`);
      loadData();
      setActiveView('chats');
      window.history.pushState({ view: 'chats' }, '', '/chats');
    } catch (err: any) {
      console.error('Failed to start chat:', err);
    }
  };

  const handleOpenOrderModal = async (product: Product) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      window.history.pushState({ ...window.history.state, isAuthModalOpen: true }, '');
      return;
    }
    setOrderModalProduct(product);
    setIsOrderModalOpen(true);
    window.history.pushState({ ...window.history.state, isOrderModalOpen: true, orderModalProduct: product }, '');
  };

  const handleCreateOrder = async (orderData: {
    productId: string;
    deliveryType: 'Dorm-to-door' | 'Campus Pickup';
    deliveryLocation: { block: string; building: string; room: string };
    notes?: string;
  }) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    try {
      await api.createOrder(orderData);
      showToast('🎉 Campus Dorm Delivery Order Placed Successfully!');
      loadData();
      setActiveView('orders');
    } catch (err: any) {
      console.error('Order creation failed:', err);
      showToast(err.message || 'Error placing order. Please try again.');
    }
  };

  const handleCreateListing = async (listingData: Partial<Product>) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    try {
      const newProd = await api.createProduct(listingData);
      if (newProd.isApproved) {
        showToast('🚀 Listing Published & Verified Live on EUS Market!');
      } else {
        showToast('Listing submitted! Pending moderation review by EUS Admin.');
      }
      loadData();
      setActiveView('home');
    } catch (err) {
      console.error('Listing creation failed:', err);
    }
  };

  const handleMarkNotifsRead = async () => {
    try {
      await api.markNotificationsRead();
      // Also mark all 'all' (announcements) as read locally
      const allAnnouncementIds = notifications.filter(n => n && n.userId === 'all').map(n => n.id);
      let readAnnouncements: string[] = [];
      try {
        readAnnouncements = JSON.parse(localStorage.getItem('eus_read_announcements') || '[]');
      } catch {
        // ignore
      }
      const updatedRead = Array.from(new Set([
        ...readAnnouncements,
        ...allAnnouncementIds
      ]));
      localStorage.setItem('eus_read_announcements', JSON.stringify(updatedRead));

      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch (err) {
      console.error('Failed to mark notifications read:', err);
    }
  };

  const handleOpenClipUpload = () => {
    console.log('handleOpenClipUpload triggered in App.tsx, currentUser:', !!currentUser);
    if (!currentUser) {
      setAuthMode('login');
      setIsAuthModalOpen(true);
      window.history.pushState({ ...window.history.state, isAuthModalOpen: true }, '');
      showToast('Account required. Please sign in to post clips and reels.');
      return;
    }
    setIsClipUploadOpen(true);
  };

  const handleCloseAuthModal = () => {
    setIsAuthModalOpen(false);
    if (window.history.state?.isAuthModalOpen) {
      const state = { ...window.history.state };
      delete state.isAuthModalOpen;
      window.history.replaceState(state, '');
    }
  };

  const handleCloseOrderModal = () => {
    setIsOrderModalOpen(false);
    setOrderModalProduct(null);
    if (window.history.state?.isOrderModalOpen) {
      const state = { ...window.history.state };
      delete state.isOrderModalOpen;
      delete state.orderModalProduct;
      window.history.replaceState(state, '');
    }
  };

  const handleCloseNotifModal = () => {
    setIsNotifOpen(false);
    if (window.history.state?.isNotifOpen) {
      const state = { ...window.history.state };
      delete state.isNotifOpen;
      window.history.replaceState(state, '');
    }
  };

  const handleCloseThemeModal = () => {
    setIsThemeModalOpen(false);
    if (window.history.state?.isThemeModalOpen) {
      const state = { ...window.history.state };
      delete state.isThemeModalOpen;
      window.history.replaceState(state, '');
    }
  };

  const handleBack = () => {
    if (isAuthModalOpen) {
      handleCloseAuthModal();
      return;
    }
    if (isOrderModalOpen) {
      handleCloseOrderModal();
      return;
    }
    if (isNotifOpen) {
      handleCloseNotifModal();
      return;
    }
    if (isThemeModalOpen) {
      handleCloseThemeModal();
      return;
    }

    if (window.history.length > 1) {
      window.history.back();
    } else {
      handleNavigate('home');
    }
  };

  const unreadNotifsCount = notifications.filter((n) => !n.read).length;

  return (
    <NotificationProvider currentUser={currentUser}>
      <ShareProvider currentUser={currentUser} showToast={showToast}>
        <FirebaseProvider setCurrentUser={setCurrentUser}>
          <NotificationToastBanner onNavigate={handleNavigate} />
          <div
            ref={mainDivRef}
            className="min-h-screen flex font-sans antialiased bg-zinc-950 text-white selection:bg-emerald-500/30 font-sans"
          >

      {/* Toast Notification Banner */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div 
            initial={{ opacity: 0, y: -30, scale: 0.95, x: '-50%' }}
            animate={{ opacity: 1, y: 0, scale: 1, x: '-50%' }}
            exit={{ opacity: 0, y: -20, scale: 0.95, x: '-50%' }}
            className="fixed top-20 left-1/2 z-[100] bg-zinc-900/95 backdrop-blur-xl text-white px-5 py-3.5 rounded-2xl font-medium text-[14px] shadow-[0_20px_50px_rgba(0,0,0,0.5)] flex items-center gap-3.5 border border-emerald-500/40 max-w-[92vw] sm:max-w-md text-left"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500/30 to-teal-500/20 flex items-center justify-center shrink-0 border border-emerald-500/30">
              <span className="material-symbols-outlined text-emerald-400 text-[20px]">
                auto_awesome
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[12px] uppercase tracking-wider text-emerald-400 font-bold mb-0.5">EUS NEXUS Notice</p>
              <p className="leading-snug text-zinc-200 text-[13px] font-medium truncate">{toastMessage}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sidebar for Desktop */}
      <Sidebar
        currentUser={currentUser}
        activeView={activeView}
        onNavigate={handleNavigate}
        onOpenAuth={() => {
          setAuthMode('login');
          setIsAuthModalOpen(true);
          window.history.pushState({ ...window.history.state, isAuthModalOpen: true }, '');
        }}
        onSignOut={handleSignOut}
        accentColor={accentColor}
      />

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-h-screen min-w-0 md:pl-[260px] pb-20 md:pb-0">
        {/* Top Header */}
        <Header
          currentUser={currentUser}
          unreadNotifsCount={unreadNotifsCount}
          activeView={activeView}
          currentTheme={currentTheme}
          onNavigate={handleNavigate}
          onToggleNotifs={() => {
            setIsNotifOpen(true);
            window.history.pushState({ ...window.history.state, isNotifOpen: true }, '');
          }}
          onOpenAuth={() => {
            setAuthMode('login');
            setIsAuthModalOpen(true);
            window.history.pushState({ ...window.history.state, isAuthModalOpen: true }, '');
          }}
          onSignOut={handleSignOut}
          onOpenThemeModal={() => {
            setIsThemeModalOpen(true);
            window.history.pushState({ ...window.history.state, isThemeModalOpen: true }, '');
          }}
          onToggleDayNight={handleToggleDayNight}
          onOpenAiAssistant={() => setIsAiAssistantOpen(true)}
          anonymousAdmin={anonymousAdmin}
          accentColor={accentColor}
        />

        {/* Content Area */}
        <main 
          className={`flex-1 w-full mx-auto relative pt-[55px] pb-24 md:pb-12 ${
            activeView === 'admin' 
              ? 'max-w-[1600px] px-4 sm:px-4 lg:px-6' 
              : 'max-w-7xl px-4 sm:px-6 lg:px-8'
          }`}
        >
          <PullToRefresh 
            className="h-full w-full" 
            disabled={activeView === 'chats' || activeView === 'community'} 
            onRefresh={async () => { await loadData(); showToast('🔄 Feed Refreshed'); }}
          >
          {activeView === 'home' ? (
          <HomeView
            currentUser={currentUser}
            products={products}
            onSelectProduct={handleSelectProduct}
            onNavigate={handleNavigate}
            onQuickOrder={handleOpenOrderModal}
            onViewSellerProfile={handleViewUserProfile}
            onOpenAuth={() => {
              setAuthMode('login');
              setIsAuthModalOpen(true);
              window.history.pushState({ ...window.history.state, isAuthModalOpen: true }, '');
            }}
            searchQuery={marketplaceSearchQuery}
            setSearchQuery={setMarketplaceSearchQuery}
            selectedCategory={marketplaceCategory}
            setSelectedCategory={setMarketplaceCategory}
            accentColor={accentColor}
          />
        ) : activeView === 'search' ? (
          <ExploreView
            currentUser={currentUser}
            products={products}
            onSelectProduct={handleSelectProduct}
            onNavigate={handleNavigate}
            onQuickOrder={handleOpenOrderModal}
            onViewSellerProfile={handleViewUserProfile}
            onOpenAuth={() => {
              setAuthMode('login');
              setIsAuthModalOpen(true);
              window.history.pushState({ ...window.history.state, isAuthModalOpen: true }, '');
            }}
            searchQuery={marketplaceSearchQuery}
            setSearchQuery={setMarketplaceSearchQuery}
            selectedCategory={marketplaceCategory}
            setSelectedCategory={setMarketplaceCategory}
          />
        ) : activeView === 'community' ? (
          <CommunityView
            currentUser={currentUser}
            onNavigate={handleNavigate}
            onOpenAuth={() => {
              setAuthMode('login');
              setIsAuthModalOpen(true);
              window.history.pushState({ ...window.history.state, isAuthModalOpen: true }, '');
            }}
            onOpenSharedItem={handleOpenSharedItem}
          />
        ) : activeView === 'detail' && selectedProduct ? (
          <ProductDetailView
            product={selectedProduct}
            allProducts={products}
            onBack={handleBack}
            onSelectProduct={handleSelectProduct}
            onStartChat={handleStartChat}
            onOrderNow={handleOpenOrderModal}
            onViewUserProfile={handleViewUserProfile}
          />
        ) : activeView === 'sell' ? (
          <SellView
            currentUser={currentUser}
            onClose={handleBack}
            onSubmitListing={handleCreateListing}
            anonymousAdmin={anonymousAdmin}
          />
        ) : activeView === 'services' ? (
          <ServicesView
            currentUser={currentUser}
            onNavigate={handleNavigate}
            onViewUserProfile={handleViewUserProfile}
            onStartChatWithUser={handleStartChatWithUser}
          />
        ) : activeView === 'admin' ? (
          <AdminView 
            currentUser={currentUser} 
            onProductUpdated={loadData} 
            onViewUserProfile={handleViewUserProfile}
          />
        ) : activeView === 'chats' ? (
          currentUser ? (
            <ChatView
              currentUser={currentUser}
              initialThread={selectedChatThread}
              onViewOrder={() => handleNavigate('orders')}
              onViewUserProfile={handleViewUserProfile}
              onMobileThreadChange={setIsMobileChatThreadOpen}
              onOpenSharedItem={handleOpenSharedItem}
            />
          ) : (
            <div className="py-20 text-center space-y-4">
              <span className="material-symbols-outlined text-[64px] text-zinc-600">
                lock
              </span>
              <h3 className="text-[20px] font-bold text-zinc-200">
                Sign In
              </h3>
              <p className="text-[14px] text-zinc-400 max-w-sm mx-auto">
                Connect with buyers and verified sellers on EUS Market.
              </p>
              <button
                onClick={() => {
                  setAuthMode('login');
                  setIsAuthModalOpen(true);
                }}
                className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 font-bold rounded-xl text-[14px] text-white shadow-lg"
              >
                Sign In
              </button>
            </div>
          )
        ) : activeView === 'orders' ? (
          <OrdersView
            currentUser={currentUser}
            onOpenAuth={() => {
              setAuthMode('login');
              setIsAuthModalOpen(true);
              window.history.pushState({ ...window.history.state, isAuthModalOpen: true }, '');
            }}
          />
        ) : activeView === 'settings' ? (
          <SettingsView
            currentUser={currentUser}
            currentTheme={currentTheme}
            onSelectTheme={setCurrentTheme}
            onOpenThemeModal={() => {
              setIsThemeModalOpen(true);
              window.history.pushState({ ...window.history.state, isThemeModalOpen: true }, '');
            }}
            anonymousAdmin={anonymousAdmin}
            onToggleAnonymousAdmin={setAnonymousAdmin}
          />
        ) : activeView === 'workspace' ? (
          <WorkspaceView
            currentUser={currentUser}
            onOpenAuth={() => {
              setAuthMode('login');
              setIsAuthModalOpen(true);
              window.history.pushState({ ...window.history.state, isAuthModalOpen: true }, '');
            }}
          />
        ) : activeView === 'notifications' ? (
          <NotificationsView onNavigate={handleNavigate} />
        ) : activeView === 'announcements' ? (
          <AnnouncementChannelView
            announcements={notifications.filter(n => n.type === 'announcement' || (n.type === 'system' && n.title.includes('📢')))}
            onNavigate={handleNavigate}
            currentUser={currentUser}
          />
        ) : activeView === 'profile' ? (
          <ProfileView
            currentUser={currentUser}
            currentTheme={currentTheme}
            onSelectTheme={handleSelectTheme}
            onOpenThemeModal={() => {
              setIsThemeModalOpen(true);
              window.history.pushState({ ...window.history.state, isThemeModalOpen: true }, '');
            }}
            onNavigate={handleNavigate}
            onOpenAuth={() => {
              setAuthMode('login');
              setIsAuthModalOpen(true);
              window.history.pushState({ ...window.history.state, isAuthModalOpen: true }, '');
            }}
            onUserUpdated={(updated) => {
              setCurrentUser(updated);
            }}
            viewingUserId={viewingUserId}
            onClearViewingUser={() => setViewingUserId(null)}
            onSelectProduct={handleSelectProduct}
            onStartChatWithUser={handleStartChatWithUser}
            onViewUserProfile={handleViewUserProfile}
            showToast={showToast}
            anonymousAdmin={anonymousAdmin}
            accentColor={accentColor}
          />
        ) : (
          <HomeView
            products={products}
            onSelectProduct={handleSelectProduct}
            onNavigate={handleNavigate}
            onQuickOrder={handleOpenOrderModal}
            onViewSellerProfile={handleViewUserProfile}
          />
        )}

        {/* Global Footer (Only visible on Home View) */}
        {activeView === 'home' && (
          <footer className="mt-16 pt-10 pb-16 border-t border-zinc-800/80 bg-zinc-950/80">
            <div className="max-w-container-max mx-auto px-4 grid grid-cols-1 md:grid-cols-3 gap-10">
              <div className="flex flex-col items-center md:items-start gap-4">
                <Logo size="md" showSlogan={true} accentColor={accentColor} />
                <div className="space-y-2 text-[13px] text-zinc-400">
                  <div className="flex items-center gap-2 hover:text-emerald-400 transition-colors cursor-pointer">
                    <span className="material-symbols-outlined text-[18px]">send</span>
                    <span>Telegram: @EUSNexus</span>
                  </div>
                  <div className="flex items-center gap-2 hover:text-emerald-400 transition-colors cursor-pointer">
                    <span className="material-symbols-outlined text-[18px]">mail</span>
                    <span>Eusnexus@eusnexus.com</span>
                  </div>
                  <div className="flex items-center gap-2 hover:text-emerald-400 transition-colors cursor-pointer">
                    <span className="material-symbols-outlined text-[18px]">video_library</span>
                    <span>TikTok: @eus.nexus</span>
                  </div>
                  <div className="flex items-center gap-2 hover:text-emerald-400 transition-colors cursor-pointer">
                    <span className="material-symbols-outlined text-[18px]">photo_camera</span>
                    <span>Instagram: @eusnexus</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col items-center gap-4">
                <h4 className="font-bold text-[14px] text-zinc-100 uppercase tracking-widest">Platform Links</h4>
                <div className="flex flex-col items-center gap-3 text-[13px] text-zinc-400 font-medium">
                  <button onClick={() => handleNavigate('home')} className="hover:text-emerald-400 transition-colors">Marketplace Home</button>
                  <button onClick={() => handleNavigate('search')} className="hover:text-emerald-400 transition-colors">Explore Listings</button>
                  <button onClick={() => handleNavigate('sell')} className="hover:text-emerald-400 transition-colors">Start Selling</button>
                  <button onClick={() => handleNavigate('orders')} className="hover:text-emerald-400 transition-colors">Track Dorm Orders</button>
                </div>
              </div>

              <div className="flex flex-col items-center md:items-end gap-4 text-center md:text-right">
                <h4 className="font-bold text-[14px] text-zinc-100 uppercase tracking-widest">About EUS</h4>
                <p className="text-[12px] text-zinc-500 leading-relaxed max-w-[280px]">
                  The trusted student-to-student marketplace for campus trading, dorm delivery, and student services.
                </p>
                <div className="text-[12px] text-zinc-600 mt-2">
                  <p>© {new Date().getFullYear()} EPSU<span className="text-emerald-400">S</span> NEXUS.</p>
                  <p className="text-[11px] mt-0.5">Where <span style={{ color: accentColor }} className="font-bold">Smart Students</span> Connect & Thrive.</p>
                </div>
              </div>
            </div>
          </footer>
        )}
          </PullToRefresh>
        </main>
      </div>

      {/* PWA App Install Prompt */}
      <PWAInstallBanner />

      {/* Mobile Bottom Navigation */}
      <BottomNav
        currentUser={currentUser}
        activeView={activeView}
        onNavigate={handleNavigate}
        unreadChatsCount={chats.filter(c => c.unreadCount && c.unreadCount > 0).length}
        onOpenClipUpload={handleOpenClipUpload}
        anonymousAdmin={anonymousAdmin}
      />

      {/* Global Dedicated Clip Posting Modal */}
      <ClipUploadModal
        isOpen={isClipUploadOpen}
        onClose={() => setIsClipUploadOpen(false)}
        onClipCreated={() => {
          loadData();
          setIsClipUploadOpen(false);
          showToast('🎬 Clip published successfully!');
        }}
        onReelCreated={() => {
          loadData();
          setIsClipUploadOpen(false);
          showToast('🎬 Reel published successfully!');
        }}
        onSuccess={() => {
          loadData();
          setIsClipUploadOpen(false);
          showToast('🎬 Clip published successfully!');
        }}
      />

      {/* Theme Selection Modal */}
      <ThemeModal
        isOpen={isThemeModalOpen}
        onClose={handleCloseThemeModal}
        currentTheme={currentTheme}
        onSelectTheme={handleSelectTheme}
      />

      {/* Notifications Modal */}
      <NotificationModal
        notifications={notifications}
        isOpen={isNotifOpen}
        onClose={handleCloseNotifModal}
        onMarkRead={handleMarkNotifsRead}
        onNavigate={handleNavigate}
      />

      {/* Sign In / Sign Up Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={handleCloseAuthModal}
        initialTab={authMode === 'login' ? 'signin' : 'signup'}
        onLogin={handleLogin}
        onRegister={handleRegister}
        onQuickLogin={handleQuickLogin}
        onGoogleLogin={handleGoogleLogin}
        accentColor={accentColor}
      />

      {/* Order & Dorm Delivery Modal */}
      {orderModalProduct && currentUser && (
        <OrderModal
          product={orderModalProduct}
          currentUser={currentUser}
          isOpen={isOrderModalOpen}
          onClose={handleCloseOrderModal}
          onSubmitOrder={handleCreateOrder}
        />
      )}

      {/* Birthday Surprise Celebratory Modal */}
      {currentUser && (
        <BirthdaySurpriseModal
          user={currentUser}
          isOpen={isBirthdaySurpriseOpen}
          onClose={() => {
            const today = new Date();
            const dismissedKey = `birthday_dismissed_${currentUser.id}_${today.getFullYear()}_${today.getMonth()}_${today.getDate()}`;
            localStorage.setItem(dismissedKey, 'true');
            setIsBirthdaySurpriseOpen(false);
          }}
          onNavigateToBirthdayWall={() => {
            handleNavigate('profile');
          }}
          onPostAnnouncementSuccess={() => {
            showToast('🎉 Birthday Announcement Posted to Campus Feed!');
          }}
        />
      )}

      {/* EUS AI Central Intelligence Floating Assistant & Drawer */}
      <EusAiCoreAssistant
        onNavigate={handleNavigate}
        isOpenExternal={isAiAssistantOpen}
        onCloseExternal={() => setIsAiAssistantOpen(false)}
      />
      </div>
      </FirebaseProvider>
    </ShareProvider>
  </NotificationProvider>
  );
}


