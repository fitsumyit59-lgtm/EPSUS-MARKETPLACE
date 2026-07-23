import React, { useState, useEffect } from 'react';
import { Product, User, AdminAnalytics, Order } from '../types';
import { api } from '../services/api';

interface AdminViewProps {
  onProductUpdated?: () => void;
}

type AdminTab = 'dashboard' | 'official-listings' | 'users' | 'approvals' | 'sellers' | 'orders' | 'admin-team' | 'audit-broadcast';

const OFFICIAL_PRESET_PHOTOS = [
  { label: 'Printing & Binding', url: 'https://images.unsplash.com/photo-1562654501-a0ccc0fc3fb1?auto=format&fit=crop&w=800&q=80', icon: 'print' },
  { label: 'Laptop & Tech Repair', url: 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=800&q=80', icon: 'laptop_mac' },
  { label: 'Course Materials', url: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=800&q=80', icon: 'menu_book' },
  { label: 'Campus Admin Hub', url: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=800&q=80', icon: 'apartment' },
  { label: 'Dorm Delivery', url: 'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=800&q=80', icon: 'local_shipping' },
  { label: 'Official Merchandise', url: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?auto=format&fit=crop&w=800&q=80', icon: 'checkroom' },
  { label: 'Equipment Rental', url: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80', icon: 'construction' },
  { label: 'ID & Verification', url: 'https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&w=800&q=80', icon: 'badge' },
];

export const AdminView: React.FC<AdminViewProps> = ({ onProductUpdated }) => {
  const [stats, setStats] = useState<AdminAnalytics | null>(null);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [pendingProducts, setPendingProducts] = useState<Product[]>([]);
  const [adminUsers, setAdminUsers] = useState<User[]>([]);
  const [adminTeam, setAdminTeam] = useState<User[]>([]);
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [auditLogs, setAuditLogs] = useState<
    Array<{
      id: string;
      timestamp: string;
      adminName: string;
      action: string;
      details: string;
      type: 'info' | 'warning' | 'security' | 'approval';
    }>
  >([]);

  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [loading, setLoading] = useState(true);

  // Official Post Form State
  const [offTitle, setOffTitle] = useState('');
  const [offCategory, setOffCategory] = useState<any>('Services');
  const [offPrice, setOffPrice] = useState('');
  const [offDesc, setOffDesc] = useState('');
  const [offPhotos, setOffPhotos] = useState<string[]>([
    'https://images.unsplash.com/photo-1562654501-a0ccc0fc3fb1?auto=format&fit=crop&w=800&q=80',
  ]);
  const [offBadge, setOffBadge] = useState('👑 EPSUS OFFICIAL ADMIN SELLER');
  const [offLocation, setOffLocation] = useState('Block C, Admin HQ Hub');
  const [offSubmitting, setOffSubmitting] = useState(false);
  const [offSuccessMsg, setOffSuccessMsg] = useState<string | null>(null);

  // Official Post Photo Upload & Webcam States
  const [offCustomUrl, setOffCustomUrl] = useState('');
  const [offWebcamActive, setOffWebcamActive] = useState(false);
  const [offWebcamStream, setOffWebcamStream] = useState<MediaStream | null>(null);
  const offFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const offVideoRef = React.useRef<HTMLVideoElement | null>(null);

  const handleOffFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.size > 8 * 1024 * 1024) {
        alert(`File "${file.name}" exceeds 8MB limit.`);
        continue;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = event.target?.result as string;
        if (base64) {
          setOffPhotos((prev) => [...prev, base64]);
        }
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };

  const startOffWebcam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      setOffWebcamStream(stream);
      setOffWebcamActive(true);
      if (offVideoRef.current) {
        offVideoRef.current.srcObject = stream;
        offVideoRef.current.play();
      }
    } catch (err) {
      console.error('Camera access failed:', err);
      alert('Camera access denied or webcam unavailable.');
    }
  };

  const stopOffWebcam = () => {
    if (offWebcamStream) {
      offWebcamStream.getTracks().forEach((track) => track.stop());
      setOffWebcamStream(null);
    }
    setOffWebcamActive(false);
  };

  const captureOffWebcamShot = () => {
    if (!offVideoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = offVideoRef.current.videoWidth || 800;
    canvas.height = offVideoRef.current.videoHeight || 600;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(offVideoRef.current, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      setOffPhotos((prev) => [...prev, dataUrl]);
      stopOffWebcam();
    }
  };

  // New Admin Form State
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [newAdminPhone, setNewAdminPhone] = useState('+251 9');
  const [adminActionMsg, setAdminActionMsg] = useState<string | null>(null);

  // Password Change State
  const [selectedAdminId, setSelectedAdminId] = useState<string>('');
  const [changePasswordVal, setChangePasswordVal] = useState('');

  // Broadcast Form State
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [broadcastSuccessMsg, setBroadcastSuccessMsg] = useState<string | null>(null);

  // User Filter State
  const [userSearchQuery, setUserSearchQuery] = useState('');

  const loadAdminData = async () => {
    try {
      setLoading(true);
      const [s, pList, uList, aList, oList, logs] = await Promise.all([
        api.getAdminStats(),
        api.getProducts({ adminMode: true }),
        api.getAdminUsers(),
        api.getAdminAccounts(),
        api.getAdminOrders(),
        api.getAuditLogs(),
      ]);
      setStats(s);
      setAllProducts(pList);
      setPendingProducts(pList.filter((p) => !p.isApproved));
      setAdminUsers(uList);
      setAdminTeam(aList);
      setAdminOrders(oList);
      setAuditLogs(logs);
      if (aList.length > 0 && !selectedAdminId) {
        setSelectedAdminId(aList[0].id);
      }
    } catch (err) {
      console.error('Error loading admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateOfficialProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!offTitle || !offPrice) {
      alert('Please fill in title and price.');
      return;
    }
    setOffSubmitting(true);
    setOffSuccessMsg(null);
    try {
      await api.createProduct({
        name: offTitle,
        category: offCategory,
        price: Number(offPrice),
        description: offDesc || 'Official service/product directly operated by EPSUS Campus Admins.',
        photos: offPhotos.length > 0 ? offPhotos : ['https://images.unsplash.com/photo-1562654501-a0ccc0fc3fb1?auto=format&fit=crop&w=800&q=80'],
        dormLocation: offLocation,
        isAdminOfficial: true,
        officialBadgeText: offBadge || '👑 EPSUS OFFICIAL ADMIN PROVIDER',
      });
      setOffSuccessMsg('🎉 Official Admin Post created & pinned to the top of the marketplace!');
      setOffTitle('');
      setOffPrice('');
      setOffDesc('');
      setOffPhotos(['https://images.unsplash.com/photo-1562654501-a0ccc0fc3fb1?auto=format&fit=crop&w=800&q=80']);
      loadAdminData();
      if (onProductUpdated) onProductUpdated();
    } catch (err: any) {
      alert(err.message || 'Failed to create official listing.');
    } finally {
      setOffSubmitting(false);
    }
  };

  const handleToggleOfficial = async (product: Product) => {
    try {
      const nextStatus = !product.isAdminOfficial;
      await api.updateProduct(product.id, {
        isAdminOfficial: nextStatus,
        officialBadgeText: nextStatus ? (product.officialBadgeText || '👑 EPSUS OFFICIAL ADMIN SELLER') : undefined,
      });
      loadAdminData();
      if (onProductUpdated) onProductUpdated();
    } catch (err) {
      console.error('Failed to toggle official status:', err);
      alert('Failed to update product status.');
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminActionMsg(null);
    if (!newAdminName || !newAdminEmail || !newAdminPassword) {
      setAdminActionMsg('Please fill out Name, Email, and Password.');
      return;
    }
    try {
      const res = await api.createAdminAccount({
        name: newAdminName,
        email: newAdminEmail,
        password: newAdminPassword,
        phone: newAdminPhone,
      });
      setAdminActionMsg(res.message || 'New admin account created!');
      setNewAdminName('');
      setNewAdminEmail('');
      setNewAdminPassword('');
      loadAdminData();
    } catch (err: any) {
      setAdminActionMsg(err.message || 'Failed to create admin.');
    }
  };

  const handleUpdateAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminActionMsg(null);
    if (!selectedAdminId || !changePasswordVal) {
      setAdminActionMsg('Select an admin and enter a new password.');
      return;
    }
    try {
      const res = await api.updateAdminPassword(selectedAdminId, changePasswordVal);
      setAdminActionMsg(res.message || 'Password updated successfully!');
      setChangePasswordVal('');
    } catch (err: any) {
      setAdminActionMsg(err.message || 'Failed to update password.');
    }
  };

  const handleRevokeAdmin = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to revoke admin rights for ${name}?`)) return;
    try {
      const res = await api.revokeAdmin(id);
      setAdminActionMsg(res.message);
      loadAdminData();
    } catch (err: any) {
      setAdminActionMsg(err.message || 'Failed to revoke admin.');
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, newStatus: string) => {
    try {
      await api.updateOrderStatusAdmin(orderId, newStatus);
      loadAdminData();
    } catch (err) {
      console.error('Failed to update order status:', err);
    }
  };

  const handleApproveFeedback = async (orderId: string) => {
    try {
      await api.approveOrderFeedback(orderId);
      alert('Feedback Approved! Seller rating & rank recognition updated automatically.');
      loadAdminData();
    } catch (err) {
      console.error('Failed to approve feedback:', err);
      alert('Failed to approve feedback.');
    }
  };

  const [broadcastTargetId, setBroadcastTargetId] = useState('ALL');

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setBroadcastSuccessMsg(null);
    if (!broadcastTitle || !broadcastMsg) return;
    try {
      const res = await api.sendAdminNotification(broadcastTitle, broadcastMsg, broadcastTargetId);
      setBroadcastSuccessMsg(res.message);
      setBroadcastTitle('');
      setBroadcastMsg('');
      loadAdminData();
    } catch (err: any) {
      setBroadcastSuccessMsg(err.message || 'Failed to send broadcast.');
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleApproveProduct = async (id: string) => {
    try {
      await api.updateProduct(id, { isApproved: true });
      loadAdminData();
      if (onProductUpdated) onProductUpdated();
    } catch (err) {
      console.error('Error approving product:', err);
    }
  };

  const handleRejectProduct = async (id: string) => {
    try {
      await api.deleteProduct(id);
      loadAdminData();
      if (onProductUpdated) onProductUpdated();
    } catch (err) {
      console.error('Error rejecting product:', err);
    }
  };

  const handleToggleVerifyUser = async (user: User) => {
    try {
      await api.updateUserAdmin(user.id, { verified: !user.verified });
      loadAdminData();
    } catch (err) {
      console.error('Error updating user verification:', err);
    }
  };

  const handleToggleSuspendUser = async (user: User) => {
    try {
      await api.updateUserAdmin(user.id, { isSuspended: !user.isSuspended });
      loadAdminData();
    } catch (err) {
      console.error('Error suspending user:', err);
    }
  };

  const filteredUsers = adminUsers.filter(
    (u) =>
      u.name.toLowerCase().includes(userSearchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearchQuery.toLowerCase()) ||
      (typeof u.dormLocation === 'string'
        ? u.dormLocation.toLowerCase().includes(userSearchQuery.toLowerCase())
        : u.dormLocation.block.toLowerCase().includes(userSearchQuery.toLowerCase()))
  );

  return (
    <div className="bg-[#0A0A0C] min-h-screen -mx-4 -mt-4 p-4 md:p-6 pb-20 md:pb-8 flex flex-col md:flex-row gap-6 animate-fade-in text-zinc-100">
      {/* Side Navigation Drawer matching Stitch Design */}
      <aside className="w-full md:w-72 bg-zinc-950 rounded-2xl p-5 shadow-level-1 flex flex-col gap-4 shrink-0 border border-zinc-800">
        <div className="flex items-center gap-3 pb-3 border-b border-zinc-800">
          <img
            src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=250&q=80"
            alt="Admin Profile"
            className="w-12 h-12 rounded-full object-cover ring-2 ring-emerald-500/30"
          />
          <div>
            <h2 className="font-bold text-[18px] text-emerald-400">Admin Console</h2>
            <p className="text-[12px] text-zinc-400">EPSU Campus HQ</p>
          </div>
        </div>

        <nav className="flex flex-col gap-1.5 text-[14px]">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-bold transition-all ${
              activeTab === 'dashboard'
                ? 'bg-emerald-600 text-white shadow-sm emerald-glow'
                : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
            }`}
          >
            <span
              className="material-symbols-outlined text-[20px]"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              dashboard
            </span>
            <span>Dashboard Overview</span>
          </button>

          <button
            onClick={() => setActiveTab('official-listings')}
            className={`flex items-center justify-between px-4 py-3 rounded-xl font-semibold transition-all border ${
              activeTab === 'official-listings'
                ? 'bg-amber-600 text-white font-bold border-amber-500 shadow-lg shadow-amber-500/20'
                : 'text-amber-300/90 border-amber-500/30 bg-amber-500/5 hover:bg-amber-500/10 hover:text-amber-200'
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-[20px] text-amber-400">verified</span>
              <span>Official Admin Posts</span>
            </div>
            <span className="bg-amber-500 text-zinc-950 font-black text-[10px] px-1.5 py-0.5 rounded uppercase">
              TOP
            </span>
          </button>

          <button
            onClick={() => setActiveTab('users')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-semibold transition-all ${
              activeTab === 'users'
                ? 'bg-emerald-600 text-white font-bold shadow-sm emerald-glow'
                : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
            }`}
          >
            <span className="material-symbols-outlined text-[20px]">group</span>
            <span>User & Seller Directory</span>
          </button>

          <button
            onClick={() => setActiveTab('approvals')}
            className={`flex items-center justify-between px-4 py-3 rounded-xl font-semibold transition-all ${
              activeTab === 'approvals'
                ? 'bg-emerald-600 text-white font-bold shadow-sm emerald-glow'
                : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-[20px]">inventory_2</span>
              <span>Product Approvals</span>
            </div>
            {pendingProducts.length > 0 && (
              <span className="bg-rose-600 text-white text-[11px] font-bold px-2 py-0.5 rounded-full animate-pulse">
                {pendingProducts.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('orders')}
            className={`flex items-center justify-between px-4 py-3 rounded-xl font-semibold transition-all ${
              activeTab === 'orders'
                ? 'bg-emerald-600 text-white font-bold shadow-sm emerald-glow'
                : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
            }`}
          >
            <div className="flex items-center gap-3">
              <span className="material-symbols-outlined text-[20px]">local_shipping</span>
              <span>Campus Orders</span>
            </div>
            <span className="bg-zinc-800 text-zinc-300 text-[11px] font-bold px-2 py-0.5 rounded-full border border-zinc-700">
              {adminOrders.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('admin-team')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-semibold transition-all border ${
              activeTab === 'admin-team'
                ? 'bg-amber-600 text-white font-bold border-amber-500 shadow-sm'
                : 'text-amber-400/80 border-amber-500/20 hover:bg-amber-500/10 hover:text-amber-300'
            }`}
          >
            <span className="material-symbols-outlined text-[20px]">admin_panel_settings</span>
            <span>Admin Team & Access</span>
          </button>

          <button
            onClick={() => setActiveTab('audit-broadcast')}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl font-semibold transition-all ${
              activeTab === 'audit-broadcast'
                ? 'bg-emerald-600 text-white font-bold shadow-sm emerald-glow'
                : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
            }`}
          >
            <span className="material-symbols-outlined text-[20px]">campaign</span>
            <span>Audit Trail & Broadcast</span>
          </button>
        </nav>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col gap-6">
        {/* Top Header Bar */}
        <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-zinc-950 p-4 rounded-2xl shadow-level-1 border border-zinc-800">
          <div>
            <h1 className="font-bold text-[22px] text-zinc-100 flex items-center gap-2">
              <span className="material-symbols-outlined text-emerald-400">shield_person</span>
              <span>EPSUS MARKETPLACE™ Administrative Control Center</span>
            </h1>
            <p className="text-[12px] text-zinc-400">
              Real-time monitoring, product verification, dorm delivery dispatches, and multi-admin credential controls.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={loadAdminData}
              className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-[12px] font-bold transition-all border border-zinc-700 flex items-center gap-1.5"
            >
              <span className={`material-symbols-outlined text-[16px] ${loading ? 'animate-spin' : ''}`}>
                refresh
              </span>
              <span>Sync Data</span>
            </button>
            <span className="text-[12px] bg-emerald-500/10 text-emerald-400 font-bold px-3 py-1.5 rounded-xl border border-emerald-500/20 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              <span>Live System</span>
            </span>
          </div>
        </header>

        {/* Bento Grid Metrics Cards */}
        {stats && (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Metric 1 */}
            <div className="bg-zinc-950 rounded-2xl p-5 shadow-level-1 border border-zinc-800 space-y-3">
              <div className="flex justify-between items-start">
                <div className="w-10 h-10 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                  <span className="material-symbols-outlined">group</span>
                </div>
                <span className="bg-zinc-800 text-emerald-400 border border-zinc-700/50 px-2 py-0.5 rounded text-[11px] font-bold">
                  {stats.growthStats.usersGrowth}
                </span>
              </div>
              <div>
                <p className="text-[12px] text-zinc-400 font-semibold">Total Users</p>
                <h3 className="text-[28px] font-bold text-zinc-100">
                  {stats.totalUsers.toLocaleString()}
                </h3>
              </div>
            </div>

            {/* Metric 2 */}
            <div className="bg-zinc-950 rounded-2xl p-5 shadow-level-1 border border-zinc-800 space-y-3">
              <div className="flex justify-between items-start">
                <div className="w-10 h-10 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                  <span className="material-symbols-outlined">inventory_2</span>
                </div>
                <span className="bg-zinc-800 text-emerald-400 border border-zinc-700/50 px-2 py-0.5 rounded text-[11px] font-bold">
                  {stats.growthStats.listingsGrowth}
                </span>
              </div>
              <div>
                <p className="text-[12px] text-zinc-400 font-semibold">Active Listings</p>
                <h3 className="text-[28px] font-bold text-zinc-100">
                  {stats.activeListings.toLocaleString()}
                </h3>
              </div>
            </div>

            {/* Metric 3 */}
            <div className="bg-zinc-950 rounded-2xl p-5 shadow-level-1 border border-zinc-800 space-y-3">
              <div className="flex justify-between items-start">
                <div className="w-10 h-10 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                  <span className="material-symbols-outlined">shopping_cart</span>
                </div>
                <span className="bg-zinc-800 text-emerald-400 border border-zinc-700/50 px-2 py-0.5 rounded text-[11px] font-bold">
                  {stats.growthStats.ordersGrowth}
                </span>
              </div>
              <div>
                <p className="text-[12px] text-zinc-400 font-semibold">Orders Executed</p>
                <h3 className="text-[28px] font-bold text-zinc-100">
                  {adminOrders.length}
                </h3>
              </div>
            </div>

            {/* Metric 4 (Highlight Solar Emerald) */}
            <div className="bg-gradient-to-br from-emerald-950 via-zinc-900 to-zinc-950 rounded-2xl p-5 shadow-level-2 text-white border border-emerald-500/40 space-y-3 relative overflow-hidden emerald-glow">
              <div className="flex justify-between items-start">
                <div className="w-10 h-10 rounded-full bg-emerald-500 text-zinc-950 flex items-center justify-center font-bold">
                  <span className="material-symbols-outlined">account_balance_wallet</span>
                </div>
                <span className="bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded text-[11px] font-bold border border-emerald-500/30">
                  {stats.growthStats.revenueGrowth}
                </span>
              </div>
              <div>
                <p className="text-[12px] text-zinc-300 font-semibold">Monthly Revenue</p>
                <h3 className="text-[28px] font-bold text-emerald-400">
                  {stats.monthlyRevenueEtb.toLocaleString()} ETB
                </h3>
              </div>
            </div>
          </section>
        )}

        {/* Tab Content 0: Official Admin Posts & Services Management */}
        {activeTab === 'official-listings' && (
          <div className="space-y-6">
            {/* Create Official Post Form */}
            <section className="bg-gradient-to-br from-amber-950/30 via-[#0F0F12] to-[#0F0F12] rounded-2xl p-6 border-2 border-amber-500/50 shadow-[0_0_25px_rgba(245,158,11,0.1)] space-y-4">
              <div className="flex items-center gap-3 border-b border-amber-500/20 pb-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500 text-zinc-950 font-black flex items-center justify-center shadow">
                  <span className="material-symbols-outlined text-[24px]">verified</span>
                </div>
                <div>
                  <h2 className="font-bold text-[18px] text-amber-200">
                    Post Official Admin Seller Item or Service
                  </h2>
                  <p className="text-[12px] text-zinc-400">
                    Official admin listings are automatically approved, featured, and <strong className="text-amber-300">PINNED AT THE TOP</strong> of all customer market feeds.
                  </p>
                </div>
              </div>

              {offSuccessMsg && (
                <div className="p-3.5 bg-emerald-950/80 border border-emerald-500/50 text-emerald-200 text-[13px] font-bold rounded-xl flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px]">check_circle</span>
                  <span>{offSuccessMsg}</span>
                </div>
              )}

              <form onSubmit={handleCreateOfficialProduct} className="space-y-4 text-zinc-100">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[12px] font-bold text-amber-300 mb-1">
                      Service or Product Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={offTitle}
                      onChange={(e) => setOffTitle(e.target.value)}
                      placeholder="e.g. EPSUS Express Printing & Binding Service"
                      className="w-full bg-zinc-900 border border-zinc-700 focus:border-amber-400 px-3.5 py-2.5 rounded-xl text-[14px]"
                    />
                  </div>

                  <div>
                    <label className="block text-[12px] font-bold text-amber-300 mb-1">
                      Category *
                    </label>
                    <select
                      value={offCategory}
                      onChange={(e) => setOffCategory(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-700 focus:border-amber-400 px-3.5 py-2.5 rounded-xl text-[14px]"
                    >
                      {['Services', 'Education', 'Stationery', 'Electronics', 'Food & Drinks', 'Books', 'Fashion', 'Other'].map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[12px] font-bold text-amber-300 mb-1">
                      Price (ETB) *
                    </label>
                    <input
                      type="number"
                      required
                      value={offPrice}
                      onChange={(e) => setOffPrice(e.target.value)}
                      placeholder="e.g. 150"
                      className="w-full bg-zinc-900 border border-zinc-700 focus:border-amber-400 px-3.5 py-2.5 rounded-xl text-[14px]"
                    />
                  </div>

                  <div>
                    <label className="block text-[12px] font-bold text-amber-300 mb-1">
                      Campus Location / Hub
                    </label>
                    <input
                      type="text"
                      value={offLocation}
                      onChange={(e) => setOffLocation(e.target.value)}
                      placeholder="e.g. Block C, Admin HQ Hub"
                      className="w-full bg-zinc-900 border border-zinc-700 focus:border-amber-400 px-3.5 py-2.5 rounded-xl text-[14px]"
                    />
                  </div>

                  <div>
                    <label className="block text-[12px] font-bold text-amber-300 mb-1">
                      Official Badge Text
                    </label>
                    <input
                      type="text"
                      value={offBadge}
                      onChange={(e) => setOffBadge(e.target.value)}
                      placeholder="e.g. 👑 EPSUS OFFICIAL PRINTING PROVIDER"
                      className="w-full bg-zinc-900 border border-zinc-700 focus:border-amber-400 px-3.5 py-2.5 rounded-xl text-[14px]"
                    />
                  </div>
                </div>

                {/* Photo Upload & Photo Gallery Manager for Admin Posts */}
                <div className="space-y-3 bg-zinc-950/60 p-4 rounded-xl border border-amber-500/30">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-800 pb-2">
                    <div>
                      <label className="text-[13px] font-bold text-amber-300 flex items-center gap-2">
                        <span className="material-symbols-outlined text-[18px]">collections</span>
                        <span>Official Post Photos ({offPhotos.length})</span>
                      </label>
                      <p className="text-[11px] text-zinc-400">
                        Upload image files from your computer/phone, take live camera photos, or select official campus presets.
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        ref={offFileInputRef}
                        type="file"
                        multiple
                        accept="image/*"
                        className="hidden"
                        onChange={handleOffFileUpload}
                      />
                      <button
                        type="button"
                        onClick={() => offFileInputRef.current?.click()}
                        className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-lg text-[12px] font-bold flex items-center gap-1.5 transition-all"
                      >
                        <span className="material-symbols-outlined text-[16px]">upload_file</span>
                        <span>Upload Photo Files</span>
                      </button>

                      <button
                        type="button"
                        onClick={offWebcamActive ? stopOffWebcam : startOffWebcam}
                        className={`px-3 py-1.5 rounded-lg text-[12px] font-bold flex items-center gap-1.5 transition-all ${
                          offWebcamActive
                            ? 'bg-rose-600 text-white'
                            : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          {offWebcamActive ? 'close' : 'photo_camera'}
                        </span>
                        <span>{offWebcamActive ? 'Close Camera' : 'Live Camera'}</span>
                      </button>
                    </div>
                  </div>

                  {/* Live Webcam Preview Box */}
                  {offWebcamActive && (
                    <div className="bg-zinc-900 p-3 rounded-xl border border-amber-500/50 flex flex-col items-center space-y-2">
                      <video
                        ref={offVideoRef}
                        autoPlay
                        playsInline
                        muted
                        className="w-full max-w-sm aspect-video object-cover rounded-lg border border-zinc-700 bg-black"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={captureOffWebcamShot}
                          className="px-4 py-1.5 bg-amber-500 text-zinc-950 font-black rounded-lg text-[12px] flex items-center gap-1.5 shadow"
                        >
                          <span className="material-symbols-outlined text-[16px]">camera</span>
                          <span>Capture Snapshot</span>
                        </button>
                        <button
                          type="button"
                          onClick={stopOffWebcam}
                          className="px-3 py-1.5 bg-zinc-800 text-zinc-300 rounded-lg text-[12px] font-bold"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Campus Official Photo Presets */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px] text-amber-400">auto_awesome</span>
                      Quick Official Campus Presets (Click to Add):
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {OFFICIAL_PRESET_PHOTOS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setOffPhotos((prev) => [...prev, preset.url])}
                          className="px-2.5 py-1 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-amber-300 border border-zinc-800 hover:border-amber-500/40 rounded-lg text-[11px] font-medium flex items-center gap-1.5 transition-all"
                        >
                          <span className="material-symbols-outlined text-[14px] text-amber-400">{preset.icon}</span>
                          <span>{preset.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Optional Custom Image URL Bar */}
                  <div className="pt-1 flex items-center gap-2">
                    <input
                      type="url"
                      value={offCustomUrl}
                      onChange={(e) => setOffCustomUrl(e.target.value)}
                      placeholder="Paste image URL directly (e.g. https://example.com/photo.jpg)..."
                      className="flex-1 bg-zinc-900 border border-zinc-800 focus:border-amber-400 px-3 py-1.5 rounded-lg text-[12px] text-zinc-200"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (offCustomUrl.trim()) {
                          setOffPhotos((prev) => [...prev, offCustomUrl.trim()]);
                          setOffCustomUrl('');
                        }
                      }}
                      className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[12px] font-bold rounded-lg border border-zinc-700"
                    >
                      Add URL
                    </button>
                  </div>

                  {/* Attached Photos Gallery Thumbnails */}
                  <div className="pt-2">
                    <span className="text-[11px] font-bold text-amber-300 mb-1.5 block">
                      Attached Listing Photos (First photo is Main Cover):
                    </span>
                    {offPhotos.length === 0 ? (
                      <div className="p-4 border border-dashed border-zinc-800 rounded-xl text-center text-zinc-500 text-[12px]">
                        No photos attached yet. Upload a photo file, snap with camera, or select a campus preset above.
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                        {offPhotos.map((photo, idx) => (
                          <div key={idx} className="relative group aspect-square rounded-lg overflow-hidden border border-zinc-700 bg-zinc-900">
                            <img
                              src={photo}
                              alt={`Admin listing photo ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                            {idx === 0 && (
                              <span className="absolute top-1 left-1 bg-amber-500 text-zinc-950 font-black text-[9px] px-1 py-0.2 rounded uppercase shadow">
                                Cover
                              </span>
                            )}
                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
                              {idx !== 0 && (
                                <button
                                  type="button"
                                  title="Set as Main Cover Photo"
                                  onClick={() => {
                                    const updated = [...offPhotos];
                                    const [moved] = updated.splice(idx, 1);
                                    updated.unshift(moved);
                                    setOffPhotos(updated);
                                  }}
                                  className="p-1 bg-amber-500 text-zinc-950 rounded hover:scale-110 transition-transform"
                                >
                                  <span className="material-symbols-outlined text-[14px]">star</span>
                                </button>
                              )}
                              <button
                                type="button"
                                title="Remove Photo"
                                onClick={() => setOffPhotos(offPhotos.filter((_, i) => i !== idx))}
                                className="p-1 bg-rose-600 text-white rounded hover:scale-110 transition-transform"
                              >
                                <span className="material-symbols-outlined text-[14px]">delete</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] font-bold text-amber-300 mb-1">
                    Detailed Description
                  </label>
                  <textarea
                    rows={2}
                    value={offDesc}
                    onChange={(e) => setOffDesc(e.target.value)}
                    placeholder="Describe official service specifications, operational hours, delivery guarantees..."
                    className="w-full bg-zinc-900 border border-zinc-700 focus:border-amber-400 px-3.5 py-2.5 rounded-xl text-[14px]"
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={offSubmitting}
                    className="px-6 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-zinc-950 font-black rounded-xl text-[14px] shadow-lg flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined text-[20px]">send</span>
                    <span>{offSubmitting ? 'Publishing Post...' : 'Publish Official Admin Listing'}</span>
                  </button>
                </div>
              </form>
            </section>

            {/* List of All Products with Official Pin Toggle */}
            <section className="bg-zinc-950 rounded-2xl shadow-level-1 border border-zinc-800 p-5 space-y-4">
              <div className="flex justify-between items-center pb-2 border-b border-zinc-800">
                <div>
                  <h2 className="font-bold text-[18px] text-zinc-100 flex items-center gap-2">
                    <span className="material-symbols-outlined text-amber-400">push_pin</span>
                    <span>All Marketplace Listings ({allProducts.length})</span>
                  </h2>
                  <p className="text-[12px] text-zinc-400">
                    Click "Pin as Official" on any product or service to feature and pin it to the top of the customer market feed.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[14px]">
                  <thead>
                    <tr className="border-b border-zinc-800 text-zinc-400 font-semibold text-[12px] uppercase">
                      <th className="py-3 px-2">Listing</th>
                      <th className="py-3 px-2">Seller</th>
                      <th className="py-3 px-2">Price</th>
                      <th className="py-3 px-2">Official Status</th>
                      <th className="py-3 px-2 text-right">Toggle Pin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {allProducts.map((p) => (
                      <tr key={p.id} className={`hover:bg-zinc-800/40 ${p.isAdminOfficial ? 'bg-amber-500/5' : ''}`}>
                        <td className="py-3 px-2 flex items-center gap-3">
                          <img
                            src={p.photos[0]}
                            alt={p.name}
                            className="w-10 h-10 object-cover rounded-lg border border-zinc-700"
                          />
                          <div>
                            <span className="font-bold text-zinc-100 line-clamp-1">{p.name}</span>
                            <span className="text-[11px] text-zinc-400">{p.category}</span>
                          </div>
                        </td>
                        <td className="py-3 px-2 text-zinc-300 font-medium">
                          {p.sellerName}
                        </td>
                        <td className="py-3 px-2 font-bold text-emerald-400">{p.price} ETB</td>
                        <td className="py-3 px-2">
                          {p.isAdminOfficial ? (
                            <span className="px-2.5 py-1 bg-amber-500/20 text-amber-300 border border-amber-500/40 rounded-full text-[11px] font-black uppercase flex items-center gap-1 w-fit">
                              <span className="material-symbols-outlined text-[14px]">verified</span>
                              <span>Official Pinned</span>
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 bg-zinc-800 text-zinc-400 rounded-full text-[11px] font-medium">
                              Standard Listing
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-2 text-right">
                          <button
                            onClick={() => handleToggleOfficial(p)}
                            className={`px-3 py-1.5 rounded-lg text-[12px] font-bold transition-all shadow-sm ${
                              p.isAdminOfficial
                                ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                                : 'bg-zinc-800 text-amber-300 hover:bg-zinc-700 border border-amber-500/30'
                            }`}
                          >
                            {p.isAdminOfficial ? '👑 Unpin Official' : '⭐ Pin as Official'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* Tab Content 1: Pending Product Approvals */}
        {(activeTab === 'dashboard' || activeTab === 'approvals') && (
          <section className="bg-zinc-950 rounded-2xl shadow-level-1 border border-zinc-800 p-5 space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-zinc-800">
              <h2 className="font-bold text-[18px] text-zinc-100 flex items-center gap-2">
                <span className="material-symbols-outlined text-amber-400">verified</span>
                <span>Pending Product Approvals ({pendingProducts.length})</span>
              </h2>
            </div>

            {pendingProducts.length === 0 ? (
              <p className="text-[14px] text-zinc-400 py-4 text-center">
                All uploaded listings have been processed and approved!
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[14px]">
                  <thead>
                    <tr className="border-b border-zinc-800 text-zinc-400 font-semibold text-[12px] uppercase">
                      <th className="py-3 px-2">Product</th>
                      <th className="py-3 px-2">Seller</th>
                      <th className="py-3 px-2">Category</th>
                      <th className="py-3 px-2">Price</th>
                      <th className="py-3 px-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {pendingProducts.map((p) => (
                      <tr key={p.id} className="hover:bg-zinc-800/40">
                        <td className="py-3 px-2 flex items-center gap-3">
                          <img
                            src={p.photos[0]}
                            alt={p.name}
                            className="w-10 h-10 object-cover rounded-lg"
                          />
                          <span className="font-bold text-zinc-100 line-clamp-1">{p.name}</span>
                        </td>
                        <td className="py-3 px-2 text-zinc-300 font-medium">{p.sellerName}</td>
                        <td className="py-3 px-2">
                          <span className="px-2.5 py-1 bg-zinc-800 text-emerald-400 border border-zinc-700/50 rounded-full text-[11px] font-semibold">
                            {p.category}
                          </span>
                        </td>
                        <td className="py-3 px-2 font-bold text-emerald-400">{p.price} ETB</td>
                        <td className="py-3 px-2 text-right">
                          <div className="flex justify-end gap-2">
                            <button
                              onClick={() => handleRejectProduct(p.id)}
                              className="px-3 py-1 bg-rose-950 text-rose-300 border border-rose-800/60 font-bold rounded-lg text-[12px] hover:bg-rose-900 transition-colors"
                            >
                              Reject
                            </button>
                            <button
                              onClick={() => handleApproveProduct(p.id)}
                              className="px-3 py-1 bg-emerald-600 text-white font-bold rounded-lg text-[12px] hover:bg-emerald-500 transition-colors shadow-sm emerald-glow"
                            >
                              Approve
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Tab Content 2: User & Seller Directory */}
        {(activeTab === 'dashboard' || activeTab === 'users' || activeTab === 'sellers') && (
          <section className="bg-zinc-950 rounded-2xl shadow-level-1 border border-zinc-800 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-2 border-b border-zinc-800">
              <div>
                <h2 className="font-bold text-[18px] text-zinc-100 flex items-center gap-2">
                  <span className="material-symbols-outlined text-emerald-400">badge</span>
                  <span>Registered EPSU Campus Users & Verified Sellers</span>
                </h2>
                <p className="text-[12px] text-zinc-400">
                  Verify seller status, manage ranks, or suspend violating user accounts.
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <span className="material-symbols-outlined absolute left-3 top-2.5 text-[18px] text-zinc-500">
                  search
                </span>
                <input
                  type="text"
                  value={userSearchQuery}
                  onChange={(e) => setUserSearchQuery(e.target.value)}
                  placeholder="Search user name or dorm..."
                  className="w-full pl-9 pr-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[12px] text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-[14px]">
                <thead>
                  <tr className="border-b border-zinc-800 text-zinc-400 font-semibold text-[12px] uppercase">
                    <th className="py-3 px-2">User</th>
                    <th className="py-3 px-2">Role & Dorm</th>
                    <th className="py-3 px-2">Seller Rank</th>
                    <th className="py-3 px-2">Sales</th>
                    <th className="py-3 px-2 text-right">Verification & Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {filteredUsers.map((u) => (
                    <tr key={u.id} className="hover:bg-zinc-800/40">
                      <td className="py-3 px-2 flex items-center gap-3">
                        <img
                          src={u.avatar}
                          alt={u.name}
                          className="w-9 h-9 rounded-full object-cover ring-1 ring-zinc-700"
                        />
                        <div>
                          <p className="font-bold text-zinc-100 flex items-center gap-1">
                            <span>{u.name}</span>
                            {u.role === 'admin' && (
                              <span className="bg-amber-500/20 text-amber-400 text-[10px] font-bold px-1.5 py-0.5 rounded">
                                ADMIN
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-zinc-400">{u.email}</p>
                        </div>
                      </td>
                      <td className="py-3 px-2 text-[12px]">
                        <p className="capitalize font-semibold text-emerald-400">{u.role}</p>
                        <p className="text-zinc-400 text-[11px]">
                          {typeof u.dormLocation === 'string'
                            ? u.dormLocation
                            : `${u.dormLocation.block}, ${u.dormLocation.room}`}
                        </p>
                      </td>
                      <td className="py-3 px-2">
                        <span className="font-bold text-[12px] px-2 py-0.5 bg-amber-500/10 text-amber-400 rounded-full border border-amber-500/30">
                          {u.sellerRank}
                        </span>
                      </td>
                      <td className="py-3 px-2 font-bold text-zinc-200">{u.completedOrders} orders</td>
                      <td className="py-3 px-2 text-right">
                        <div className="flex justify-end items-center gap-2">
                          <button
                            onClick={() => {
                              setBroadcastTargetId(u.id);
                              setActiveTab('audit-broadcast');
                            }}
                            className="px-2 py-1 rounded-lg text-[12px] font-bold bg-zinc-800 text-blue-400 border border-zinc-700 hover:bg-zinc-700 transition-colors"
                            title="Message User"
                          >
                            Message
                          </button>
                          <button
                            onClick={() => handleToggleVerifyUser(u)}
                            className={`px-3 py-1 rounded-lg text-[12px] font-bold transition-colors ${
                              u.verified
                                ? 'bg-emerald-600 text-white'
                                : 'bg-zinc-800 text-emerald-400 border border-zinc-700 hover:bg-emerald-600 hover:text-white'
                            }`}
                          >
                            {u.verified ? 'Verified ✓' : 'Verify Seller'}
                          </button>
                          <button
                            onClick={() => handleToggleSuspendUser(u)}
                            className={`px-3 py-1 rounded-lg text-[12px] font-bold transition-colors ${
                              u.isSuspended
                                ? 'bg-rose-600 text-white'
                                : 'bg-rose-950 text-rose-300 border border-rose-800 hover:bg-rose-900'
                            }`}
                          >
                            {u.isSuspended ? 'Suspended' : 'Suspend'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Tab Content 3: Campus Orders Control */}
        {(activeTab === 'dashboard' || activeTab === 'orders') && (
          <section className="bg-zinc-950 rounded-2xl shadow-level-1 border border-zinc-800 p-5 space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-zinc-800">
              <div>
                <h2 className="font-bold text-[18px] text-zinc-100 flex items-center gap-2">
                  <span className="material-symbols-outlined text-amber-400 text-[20px]">local_shipping</span>
                  <span>Campus Orders & Seller Service Contact</span>
                </h2>
                <p className="text-[12px] text-zinc-400">
                  When a seller receives a sale, Admins must contact the seller first to arrange service/dorm fulfillment.
                </p>
              </div>
              <span className="text-[12px] text-emerald-400 font-bold bg-emerald-950/60 px-3 py-1 rounded-full border border-emerald-800">
                Total: {adminOrders.length} Orders
              </span>
            </div>

            {adminOrders.length === 0 ? (
              <p className="text-[14px] text-zinc-400 py-4 text-center">No orders logged yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-zinc-800 text-zinc-400 font-semibold text-[11px] uppercase">
                      <th className="py-3 px-2">Order #</th>
                      <th className="py-3 px-2">Product & Price</th>
                      <th className="py-3 px-2">Seller Contact (Admin Action)</th>
                      <th className="py-3 px-2">Buyer (Dorm)</th>
                      <th className="py-3 px-2">Status</th>
                      <th className="py-3 px-2 text-right">Admin Contact Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {adminOrders.map((ord) => {
                      const isPendingContact = ord.status === 'Pending' || ord.status === 'Accepted';
                      return (
                        <tr
                          key={ord.id}
                          className={`hover:bg-zinc-800/40 transition-colors ${
                            isPendingContact ? 'bg-amber-950/20' : ''
                          }`}
                        >
                          <td className="py-3 px-2 font-mono text-[12px] text-zinc-400 font-bold">
                            #{ord.id}
                          </td>
                          <td className="py-3 px-2">
                            <p className="font-bold text-zinc-100">{ord.productName}</p>
                            <p className="text-[12px] text-emerald-400 font-semibold">
                              {ord.price || (ord as any).totalPrice} ETB
                            </p>
                          </td>
                          <td className="py-3 px-2">
                            <p className="font-bold text-amber-300">{ord.sellerName}</p>
                            <p className="text-[11px] text-zinc-300 flex items-center gap-1">
                              <span className="material-symbols-outlined text-[13px] text-amber-400">call</span>
                              <span>{ord.sellerPhone || 'Phone on file'}</span>
                            </p>
                            {ord.sellerDorm && (
                              <p className="text-[10px] text-zinc-400">{ord.sellerDorm}</p>
                            )}
                          </td>
                          <td className="py-3 px-2">
                            <p className="font-bold text-zinc-200">{ord.buyerName}</p>
                            <p className="text-[11px] text-zinc-400">
                              {ord.buyerPhone && <span className="mr-1">📞 {ord.buyerPhone} •</span>}
                              {typeof ord.deliveryLocation === 'string'
                                ? ord.deliveryLocation
                                : `${ord.deliveryLocation?.block || ''} ${ord.deliveryLocation?.room || ''}`}
                            </p>
                          </td>
                          <td className="py-3 px-2">
                            <div className="space-y-1">
                              <span
                                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border inline-block ${
                                  ord.status === 'Completed' || ord.status === 'Delivered'
                                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                                    : ord.status === 'In Transit' || ord.status === 'Out for delivery'
                                    ? 'bg-amber-500/10 text-amber-400 border-amber-500/30'
                                    : 'bg-blue-500/10 text-blue-400 border-blue-500/30'
                                }`}
                              >
                                {ord.status}
                              </span>

                              {/* Customer Feedback Review & Approval */}
                              {ord.rating && (
                                <div className="mt-1.5">
                                  {ord.feedbackApproved ? (
                                    <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 font-bold text-[10px] rounded border border-emerald-500/40 flex items-center gap-1 w-fit">
                                      <span className="material-symbols-outlined text-[12px]">verified</span>
                                      <span>Feedback Approved ({ord.rating}★)</span>
                                    </span>
                                  ) : (
                                    <div className="p-2 bg-amber-950/70 border border-amber-500/50 rounded-lg space-y-1 text-left max-w-xs">
                                      <div className="text-[11px] font-bold text-amber-300 flex items-center justify-between">
                                        <span>⭐ Feedback: {ord.rating} / 5</span>
                                        <span className="text-[9px] bg-amber-500/30 text-amber-200 px-1 rounded">Pending Approval</span>
                                      </div>
                                      {ord.reviewComment && (
                                        <p className="text-[11px] italic text-zinc-300 line-clamp-2">
                                          "{ord.reviewComment}"
                                        </p>
                                      )}
                                      <button
                                        onClick={() => handleApproveFeedback(ord.id)}
                                        className="mt-1 w-full px-2 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] rounded transition-all shadow flex items-center justify-center gap-1"
                                      >
                                        <span className="material-symbols-outlined text-[13px]">verified</span>
                                        <span>Approve Rating & Recognize Seller</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-2 text-right">
                            <div className="flex flex-col items-end gap-1.5">
                              {isPendingContact && (
                                <button
                                  onClick={() => handleUpdateOrderStatus(ord.id, 'In Transit')}
                                  className="px-2.5 py-1 bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] rounded-lg shadow transition-all flex items-center gap-1"
                                >
                                  <span className="material-symbols-outlined text-[14px]">phone_in_talk</span>
                                  <span>Contacted Seller & Dispatched</span>
                                </button>
                              )}
                              <select
                                value={ord.status}
                                onChange={(e) => handleUpdateOrderStatus(ord.id, e.target.value)}
                                className="bg-zinc-900 border border-zinc-700 text-zinc-200 text-[11px] font-semibold px-2 py-1 rounded-lg focus:outline-none focus:border-emerald-500"
                              >
                                <option value="Pending">Pending Admin Contact</option>
                                <option value="In Transit">In Transit / Dispatched</option>
                                <option value="Delivered">Delivered / Completed</option>
                                <option value="Cancelled">Cancelled</option>
                              </select>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* Tab Content 4: Multiple Admins & Password Management */}
        {(activeTab === 'dashboard' || activeTab === 'admin-team') && (
          <section className="bg-zinc-950 rounded-2xl shadow-level-1 border border-zinc-800 p-5 space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pb-3 border-b border-zinc-800">
              <div>
                <h2 className="font-bold text-[20px] text-amber-400 flex items-center gap-2">
                  <span className="material-symbols-outlined text-[24px]">shield</span>
                  <span>EPSU Admin Accounts & Security Control</span>
                </h2>
                <p className="text-[13px] text-zinc-400">
                  Provision new campus admins, update passwords, and control security privileges.
                </p>
              </div>
              <span className="bg-amber-500/10 text-amber-300 font-bold px-3 py-1 rounded-full text-[12px] border border-amber-500/30">
                {adminTeam.length} Active Admins
              </span>
            </div>

            {adminActionMsg && (
              <div className="p-3.5 bg-amber-950/80 border border-amber-700 text-amber-200 rounded-xl text-[13px] font-semibold flex items-center gap-2 animate-fade-in">
                <span className="material-symbols-outlined text-[20px]">info</span>
                <span>{adminActionMsg}</span>
              </div>
            )}

            {/* List of Active Admins */}
            <div className="space-y-3">
              <h3 className="font-bold text-[15px] text-zinc-200">Campus Administrator Roster</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {adminTeam.map((adm) => (
                  <div
                    key={adm.id}
                    className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-4 flex flex-col justify-between gap-3 shadow-md"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={adm.avatar}
                        alt={adm.name}
                        className="w-12 h-12 rounded-full object-cover ring-2 ring-amber-500/40"
                      />
                      <div className="min-w-0">
                        <h4 className="font-bold text-[15px] text-zinc-100 truncate">{adm.name}</h4>
                        <p className="text-[12px] text-zinc-400 truncate">{adm.email}</p>
                        <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5 bg-amber-500/20 text-amber-300 rounded-full border border-amber-500/30">
                          Campus Administrator
                        </span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-zinc-800 flex justify-between items-center text-[11px] text-zinc-400">
                      <button
                        onClick={() => {
                          setSelectedAdminId(adm.id);
                          setActiveTab('admin-team');
                        }}
                        className="text-amber-400 hover:underline font-bold flex items-center gap-1"
                      >
                        <span className="material-symbols-outlined text-[14px]">key</span>
                        <span>Edit Password</span>
                      </button>

                      <button
                        onClick={() => handleRevokeAdmin(adm.id, adm.name)}
                        className="text-rose-400 hover:text-rose-300 font-bold hover:underline text-[11px]"
                      >
                        Revoke Rights
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Forms Grid: Add Admin & Change Password */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-4 border-t border-zinc-800">
              {/* Form 1: Add New Admin */}
              <form onSubmit={handleCreateAdmin} className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-5 space-y-4">
                <h3 className="font-bold text-[16px] text-amber-400 flex items-center gap-2">
                  <span className="material-symbols-outlined text-[20px]">person_add</span>
                  <span>Add / Provision New Admin Account</span>
                </h3>

                <div className="space-y-3 text-[13px]">
                  <div>
                    <label className="block text-zinc-300 font-semibold mb-1">Full Admin Name</label>
                    <input
                      type="text"
                      value={newAdminName}
                      onChange={(e) => setNewAdminName(e.target.value)}
                      placeholder="e.g. Samuel B. - Vice Admin"
                      required
                      className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-zinc-300 font-semibold mb-1">Admin Email</label>
                    <input
                      type="email"
                      value={newAdminEmail}
                      onChange={(e) => setNewAdminEmail(e.target.value)}
                      placeholder="samuel.b@gmail.com"
                      required
                      className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-zinc-300 font-semibold mb-1">Initial Password</label>
                    <input
                      type="password"
                      value={newAdminPassword}
                      onChange={(e) => setNewAdminPassword(e.target.value)}
                      placeholder="e.g. adminpassword123"
                      required
                      className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <label className="block text-zinc-300 font-semibold mb-1">Phone Number</label>
                    <input
                      type="text"
                      value={newAdminPhone}
                      onChange={(e) => setNewAdminPhone(e.target.value)}
                      placeholder="+251 91 000 0000"
                      className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-xl transition-all shadow-md mt-2 flex items-center justify-center gap-2"
                  >
                    <span className="material-symbols-outlined text-[18px]">add_moderator</span>
                    <span>Create & Register Admin Account</span>
                  </button>
                </div>
              </form>

              {/* Form 2: Password Reset / Edit */}
              <form onSubmit={handleUpdateAdminPassword} className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-5 space-y-4">
                <h3 className="font-bold text-[16px] text-amber-400 flex items-center gap-2">
                  <span className="material-symbols-outlined text-[20px]">lock_reset</span>
                  <span>Update Admin Password</span>
                </h3>

                <div className="space-y-3 text-[13px]">
                  <div>
                    <label className="block text-zinc-300 font-semibold mb-1">Select Target Admin</label>
                    <select
                      value={selectedAdminId}
                      onChange={(e) => setSelectedAdminId(e.target.value)}
                      className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 font-semibold focus:outline-none focus:border-amber-500"
                    >
                      {adminTeam.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.email})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-zinc-300 font-semibold mb-1">New Master Password</label>
                    <input
                      type="password"
                      value={changePasswordVal}
                      onChange={(e) => setChangePasswordVal(e.target.value)}
                      placeholder="Enter new password"
                      required
                      className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-zinc-800 hover:bg-amber-600 text-amber-300 hover:text-white border border-amber-500/40 font-bold rounded-xl transition-all shadow-md mt-2 flex items-center justify-center gap-2"
                  >
                    <span className="material-symbols-outlined text-[18px]">key</span>
                    <span>Save New Password</span>
                  </button>
                </div>
              </form>
            </div>
          </section>
        )}

        {/* Tab Content 5: Audit Trail & Campus Broadcast */}
        {(activeTab === 'dashboard' || activeTab === 'audit-broadcast') && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Campus Broadcast Panel */}
            <section className="bg-zinc-950 rounded-2xl shadow-level-1 border border-zinc-800 p-5 space-y-4">
              <h2 className="font-bold text-[18px] text-zinc-100 flex items-center gap-2">
                <span className="material-symbols-outlined text-amber-400">campaign</span>
                <span>Send Campus System Broadcast</span>
              </h2>
              <p className="text-[12px] text-zinc-400">
                Post an official announcement notification to all registered campus students and buyers.
              </p>

              {broadcastSuccessMsg && (
                <div className="p-3 bg-emerald-950/80 border border-emerald-700 text-emerald-200 rounded-xl text-[12px] font-semibold">
                  {broadcastSuccessMsg}
                </div>
              )}

              <form onSubmit={handleSendBroadcast} className="space-y-3 text-[13px]">
                <div>
                  <label className="block text-zinc-300 font-semibold mb-1">Target</label>
                  <select
                    value={broadcastTargetId}
                    onChange={(e) => setBroadcastTargetId(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="ALL">All Users (Broadcast)</option>
                    {adminUsers.map((u) => (
                      <option key={u.id} value={u.id}>{u.name} ({u.email})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-300 font-semibold mb-1">Message Title</label>
                  <input
                    type="text"
                    value={broadcastTitle}
                    onChange={(e) => setBroadcastTitle(e.target.value)}
                    placeholder="e.g. Action Required"
                    required
                    className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-zinc-300 font-semibold mb-1">Message Details</label>
                  <textarea
                    rows={3}
                    value={broadcastMsg}
                    onChange={(e) => setBroadcastMsg(e.target.value)}
                    placeholder="Provide details about campus maintenance or marketplace features..."
                    required
                    className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-all shadow-md flex items-center justify-center gap-2 emerald-glow"
                >
                  <span className="material-symbols-outlined text-[18px]">send</span>
                  <span>{broadcastTargetId === 'ALL' ? 'Broadcast to All Campus Users' : 'Send Message to User'}</span>
                </button>
              </form>
            </section>

            {/* System Audit Logs Panel */}
            <section className="bg-zinc-950 rounded-2xl shadow-level-1 border border-zinc-800 p-5 space-y-4">
              <h2 className="font-bold text-[18px] text-zinc-100 flex items-center gap-2">
                <span className="material-symbols-outlined text-emerald-400">history</span>
                <span>Security Audit Trail</span>
              </h2>

              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 bg-zinc-900/70 border border-zinc-800 rounded-xl text-[12px] space-y-1"
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-zinc-200">{log.action}</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          log.type === 'security'
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                            : log.type === 'approval'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        }`}
                      >
                        {log.type.toUpperCase()}
                      </span>
                    </div>
                    <p className="text-zinc-400">{log.details}</p>
                    <p className="text-[10px] text-zinc-500 text-right">
                      By {log.adminName} • {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
};

