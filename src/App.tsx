/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { User, Product, NotificationItem, ChatThread, UserRole, ThemeId } from './types';
import { api } from './services/api';

import { Header } from './components/Header';
import { BottomNav } from './components/BottomNav';
import { NotificationModal } from './components/NotificationModal';
import { CartModal, CartItem } from './components/CartModal';

import { AuthModal } from './components/AuthModal';
import { ThemeModal, THEME_OPTIONS } from './components/ThemeModal';
import { Logo } from './components/Logo';

import { HomeView } from './views/HomeView';
import { ExploreView } from './views/ExploreView';
import { ProductDetailView } from './views/ProductDetailView';
import { SellView } from './views/SellView';
import { AdminView } from './views/AdminView';
import { ChatView } from './views/ChatView';
import { OrdersView } from './views/OrdersView';
import { ProfileView } from './views/ProfileView';

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [chats, setChats] = useState<ChatThread[]>([]);

  const [activeView, setActiveView] = useState<string>('home');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [viewingUserId, setViewingUserId] = useState<string | null>(null);

  const handleViewUserProfile = (userId: string) => {
    setViewingUserId(userId);
    setActiveView('profile');
  };

  const handleStartChatWithUser = async (targetUser: User) => {
    try {
      if (!currentUser) {
        const u = await api.loginRole('student');
        setCurrentUser(u);
      }
      const userProducts = products.filter((p) => p.sellerId === targetUser.id);
      const prodId = userProducts[0]?.id || products[0]?.id;
      if (prodId) {
        await api.startChat(prodId, `Hi ${targetUser.name}, I am viewing your EPSUS portfolio!`);
        showToast(`Started conversation with ${targetUser.name}`);
        loadData();
        setActiveView('chats');
      }
    } catch (err) {
      console.error('Failed to start chat with user:', err);
      setActiveView('chats');
    }
  };

    const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isNotifOpen, setIsNotifOpen] = useState<boolean>(false);
  const [isThemeModalOpen, setIsThemeModalOpen] = useState<boolean>(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [isCartModalOpen, setIsCartModalOpen] = useState<boolean>(false);

  const [currentTheme, setCurrentTheme] = useState<ThemeId>(() => {
    const saved = localStorage.getItem('epsu_theme_id');
    return (saved as ThemeId) || 'dark-emerald';
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', currentTheme);
    localStorage.setItem('epsu_theme_id', currentTheme);
  }, [currentTheme]);

  const handleSelectTheme = (themeId: ThemeId) => {
    setCurrentTheme(themeId);
    const matched = THEME_OPTIONS.find((t) => t.id === themeId);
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

  const loadData = async () => {
    try {
      let u = await api.getCurrentUser();
      if (!u) {
        // Auto-authenticate as student if no token exists
        u = await api.loginRole('student');
      }
      setCurrentUser(u);
      const [pList, nList, cList] = await Promise.all([
        api.getProducts({ adminMode: false }),
        api.getNotifications(),
        api.getChats(),
      ]);
      setProducts(pList);
      setNotifications(nList);
      setChats(cList);
    } catch (err) {
      console.error('Error loading app state:', err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleLogin = async (email: string, pass: string) => {
    const res = await api.login({ email, password: pass });
    setCurrentUser(res.user);
    showToast(`Welcome back, ${res.user.name}!`);
    if (res.user.role === 'admin') {
      setActiveView('admin');
    }
    loadData();
  };

  const handleRegister = async (data: any) => {
    const res = await api.registerUser(data);
    setCurrentUser(res.user);
    showToast(`🎉 Account created! Welcome to EPSUS MARKETPLACE, ${res.user.name}.`);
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
    showToast('Signed out of EPSUS MARKETPLACE.');
    loadData();
  };

  const handleSwitchRole = async (role: 'student' | 'seller' | 'admin') => {
    try {
      const updated = await api.loginRole(role);
      setCurrentUser(updated);
      showToast(`Switched active role to ${role.toUpperCase()}`);
      if (role === 'admin') {
        setActiveView('admin');
      }
    } catch (err) {
      console.error('Role switch failed:', err);
    }
  };

  const handleSelectProduct = (product: Product) => {
    setSelectedProduct(product);
    setActiveView('detail');
  };

  const handleStartChat = async (product: Product) => {
    try {
      if (!currentUser) {
        const u = await api.loginRole('student');
        setCurrentUser(u);
      }
      await api.startChat(product.id, `Hi ${product.sellerName}, I am interested in ${product.name}!`);
      showToast(`Started conversation with ${product.sellerName}`);
      loadData();
      setActiveView('chats');
    } catch (err: any) {
      if (err.message?.includes('Authentication required')) {
        try {
          const u = await api.loginRole('student');
          setCurrentUser(u);
          await api.startChat(product.id, `Hi ${product.sellerName}, I am interested in ${product.name}!`);
          showToast(`Started conversation with ${product.sellerName}`);
          loadData();
          setActiveView('chats');
          return;
        } catch {
          setIsAuthModalOpen(true);
          return;
        }
      }
      console.error('Failed to start chat:', err);
    }
  };

  const handleAddToCart = async (product: Product) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    setCartItems(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        return prev.map(item =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    showToast('🛒 Added to Student Cart');
  };

  const handleUpdateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      handleRemoveFromCart(productId);
      return;
    }
    setCartItems(prev =>
      prev.map(item => item.product.id === productId ? { ...item, quantity } : item)
    );
  };

  const handleRemoveFromCart = (productId: string) => {
    setCartItems(prev => prev.filter(item => item.product.id !== productId));
    showToast('Removed item from cart');
  };

  const handleOpenCart = () => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    setIsCartModalOpen(true);
  };

  const handleCreateOrder = async (orderData: {
    productId: string;
    deliveryType: 'Dorm-to-door' | 'Campus Pickup';
    deliveryLocation: { block: string; building: string; room: string };
    notes?: string;
  }) => {
    try {
      if (!currentUser) {
        const u = await api.loginRole('student');
        setCurrentUser(u);
      }
      await api.createOrder(orderData);
      showToast('🎉 Campus Dorm Delivery Order Placed Successfully!');
      loadData();
      setActiveView('orders');
    } catch (err: any) {
      console.error('Order creation failed:', err);
      if (err.message?.includes('Authentication required')) {
        try {
          const u = await api.loginRole('student');
          setCurrentUser(u);
          await api.createOrder(orderData);
          showToast('🎉 Campus Dorm Delivery Order Placed Successfully!');
          loadData();
          setActiveView('orders');
          return;
        } catch (retryErr) {
          setIsAuthModalOpen(true);
          showToast('Please sign in to complete your campus order.');
          return;
        }
      }
      showToast(err.message || 'Error placing order. Please try again.');
    }
  };

  const handleCheckoutCart = async (checkoutData: {
    deliveryType: 'Dorm-to-door' | 'Campus Pickup';
    deliveryLocation: { block: string; building: string; room: string };
    notes?: string;
    totalAmount: number;
  }) => {
    try {
      if (!currentUser) {
        setIsAuthModalOpen(true);
        return;
      }
      for (const cartItem of cartItems) {
        for (let i = 0; i < cartItem.quantity; i++) {
          await api.createOrder({
            productId: cartItem.product.id,
            deliveryType: checkoutData.deliveryType,
            deliveryLocation: checkoutData.deliveryLocation,
            notes: checkoutData.notes ? `${checkoutData.notes} (Bundle Item)` : undefined,
          });
        }
      }
      showToast('🎉 Campus Student Orders Placed Successfully!');
      loadData();
      setCartItems([]);
      setIsCartModalOpen(false);
      setActiveView('orders');
    } catch (err: any) {
      console.error('Checkout failed:', err);
      showToast(err.message || 'Error processing student cart checkout.');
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
        showToast('🚀 Listing Published & Verified Live on EPSU Market!');
      } else {
        showToast('Listing submitted! Pending moderation review by EPSU Admin.');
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
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch (err) {
      console.error('Failed to mark notifications read:', err);
    }
  };

  const unreadNotifsCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-screen transition-colors duration-300 flex flex-col font-sans antialiased">
      {/* Toast Notification Banner */}
      {toastMessage && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-emerald-600 text-white px-5 py-3 rounded-full font-bold text-[14px] shadow-2xl flex items-center gap-2 border border-emerald-400/40 animate-bounce">
          <span className="material-symbols-outlined text-white text-[20px]">
            notifications_active
          </span>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Header */}
      <Header
        currentUser={currentUser}
        unreadNotifsCount={unreadNotifsCount}
        activeView={activeView}
        currentTheme={currentTheme}
        onNavigate={(view) => setActiveView(view)}
        onToggleNotifs={() => setIsNotifOpen(true)}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onSignOut={handleSignOut}
        onOpenThemeModal={() => setIsThemeModalOpen(true)}
        onToggleDayNight={handleToggleDayNight}
      />

      {/* Main Container */}
      <div className="flex-1 max-w-container-max w-full mx-auto px-4 md:px-10 pt-20 pb-20">
        {activeView === 'home' ? (
          <HomeView
            products={products}
            onSelectProduct={handleSelectProduct}
            onNavigate={(view) => setActiveView(view)}
            onQuickOrder={handleAddToCart}
            onViewSellerProfile={handleViewUserProfile}
          />
        ) : activeView === 'search' ? (
          <ExploreView
            products={products}
            onSelectProduct={handleSelectProduct}
            onNavigate={(view) => setActiveView(view)}
            onQuickOrder={handleAddToCart}
            onViewSellerProfile={handleViewUserProfile}
          />
        ) : activeView === 'detail' && selectedProduct ? (
          <ProductDetailView
            product={selectedProduct}
            allProducts={products}
            onBack={() => setActiveView('home')}
            onSelectProduct={handleSelectProduct}
            onStartChat={handleStartChat}
            onOrderNow={handleAddToCart}
            onViewUserProfile={handleViewUserProfile}
          />
        ) : activeView === 'sell' ? (
          <SellView
            currentUser={currentUser}
            onClose={() => setActiveView('home')}
            onSubmitListing={handleCreateListing}
          />
        ) : activeView === 'admin' ? (
          <AdminView onProductUpdated={loadData} />
        ) : activeView === 'chats' ? (
          currentUser ? (
            <ChatView
              currentUser={currentUser}
              onViewOrder={() => setActiveView('orders')}
            />
          ) : (
            <div className="py-20 text-center space-y-4">
              <span className="material-symbols-outlined text-[64px] text-zinc-600">
                lock
              </span>
              <h3 className="text-[20px] font-bold text-zinc-200">
                Sign In to View Messages
              </h3>
              <p className="text-[14px] text-zinc-400 max-w-sm mx-auto">
                Connect with buyers and verified campus sellers on EPSUS Market.
              </p>
              <button
                onClick={() => setIsAuthModalOpen(true)}
                className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 font-bold rounded-xl text-[14px] text-white shadow-lg"
              >
                Sign In / Create Account
              </button>
            </div>
          )
        ) : activeView === 'orders' ? (
          <OrdersView
            currentUser={currentUser}
            onOpenAuth={() => setIsAuthModalOpen(true)}
          />

        ) : activeView === 'profile' ? (
          <ProfileView
            currentUser={currentUser}
            currentTheme={currentTheme}
            onSelectTheme={handleSelectTheme}
            onOpenThemeModal={() => setIsThemeModalOpen(true)}
            onSwitchRole={handleSwitchRole}
            onNavigate={(view) => setActiveView(view)}
            onOpenAuth={() => setIsAuthModalOpen(true)}
            onUserUpdated={(updated) => {
              setCurrentUser(updated);
              showToast('🎉 Profile picture updated successfully!');
            }}
            viewingUserId={viewingUserId}
            onClearViewingUser={() => setViewingUserId(null)}
            onSelectProduct={handleSelectProduct}
            onStartChatWithUser={handleStartChatWithUser}
            onViewUserProfile={handleViewUserProfile}
          />
        ) : (
          <HomeView
            products={products}
            onSelectProduct={handleSelectProduct}
            onNavigate={(view) => setActiveView(view)}
            onQuickOrder={handleAddToCart}
            onViewSellerProfile={handleViewUserProfile}
          />
        )}

        {/* Global Footer */}
        <footer className="mt-16 pt-10 pb-16 border-t border-zinc-800/80 bg-[#08080A]/60">
          <div className="max-w-container-max mx-auto px-4 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex flex-col items-center md:items-start gap-2">
              <Logo size="md" showSlogan={true} />
            </div>

            <div className="flex flex-wrap justify-center gap-6 text-[13px] text-zinc-400 font-medium">
              <button onClick={() => setActiveView('home')} className="hover:text-emerald-400 transition-colors">Home</button>
              <button onClick={() => setActiveView('search')} className="hover:text-emerald-400 transition-colors">Explore</button>
              <button onClick={() => setActiveView('sell')} className="hover:text-emerald-400 transition-colors">Sell Item</button>
              <button onClick={() => setActiveView('orders')} className="hover:text-emerald-400 transition-colors">Dorm Orders</button>
              <button onClick={() => setIsThemeModalOpen(true)} className="hover:text-emerald-400 transition-colors">Themes</button>
            </div>

            <div className="text-[12px] text-zinc-500 text-center md:text-right">
              <p>© {new Date().getFullYear()} EPSUS MARKETPLACE. All rights reserved.</p>
              <p className="text-[11px] text-zinc-600 mt-0.5">Where smart students trade.</p>
            </div>
          </div>
        </footer>
      </div>

      {/* Mobile Bottom Navigation */}
      {currentUser && (
        <BottomNav
          currentUser={currentUser}
          activeView={activeView}
          onNavigate={(view) => setActiveView(view)}
        />
      )}

      {/* Theme Selection Modal */}
      <NotificationModal
        notifications={notifications}
        isOpen={isNotifOpen}
        onClose={() => setIsNotifOpen(false)}
        onMarkRead={handleMarkNotifsRead}
      />

      <ThemeModal
        isOpen={isThemeModalOpen}
        onClose={() => setIsThemeModalOpen(false)}
        currentTheme={currentTheme}
        onSelectTheme={handleSelectTheme}
      />



      {/* Sign In / Sign Up Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onLogin={handleLogin}
        onRegister={handleRegister}
        onQuickLogin={handleQuickLogin}
      />

      {/* Order & Dorm Delivery Modal */}
      {isCartModalOpen && currentUser && (
        <CartModal
          cart={cartItems}
          currentUser={currentUser}
          isOpen={isCartModalOpen}
          onClose={() => setIsCartModalOpen(false)}
          onUpdateQuantity={handleUpdateQuantity}
          onRemoveFromCart={handleRemoveFromCart}
          onCheckout={handleCheckoutCart}
        />
      )}
    </div>
  );
}


