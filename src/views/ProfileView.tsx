import React, { useState, useEffect } from 'react';
import { User, ThemeId, Product } from '../types';
import { VerifiedBadge } from '../components/VerifiedBadge';
import { THEME_OPTIONS } from '../components/ThemeModal';
import { api } from '../services/api';

interface ProfileViewProps {
  currentUser: User | null;
  currentTheme: ThemeId;
  onSelectTheme: (themeId: ThemeId) => void;
  onOpenThemeModal: () => void;
  onSwitchRole: (role: 'student' | 'seller' | 'admin') => void;
  onNavigate: (view: string) => void;
  onOpenAuth: () => void;
  onUserUpdated?: (user: User) => void;
  viewingUserId?: string | null;
  onClearViewingUser?: () => void;
  onSelectProduct?: (product: Product) => void;
  onStartChatWithUser?: (user: User) => void;
  onViewUserProfile?: (userId: string) => void;
}

const PRESET_AVATARS = [
  { label: 'Male Student', url: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=300&q=80' },
  { label: 'Female Student', url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=300&q=80' },
  { label: 'Campus Leader', url: 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=300&q=80' },
  { label: 'Tech Student', url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80' },
  { label: 'Dorm Scholar', url: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80' },
  { label: 'Student Entrepreneur', url: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=300&q=80' },
  { label: 'Creative Designer', url: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=300&q=80' },
  { label: 'Campus Ambassador', url: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=300&q=80' },
];

export const ProfileView: React.FC<ProfileViewProps> = ({
  currentUser,
  currentTheme,
  onSelectTheme,
  onOpenThemeModal,
  onSwitchRole,
  onNavigate,
  onOpenAuth,
  onUserUpdated,
  viewingUserId,
  onClearViewingUser,
  onSelectProduct,
  onStartChatWithUser,
  onViewUserProfile,
}) => {
  const activeThemeOption = THEME_OPTIONS.find((t) => t.id === currentTheme) || THEME_OPTIONS[0];

  const [myProducts, setMyProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Public User Profile & Directory States
  const [viewedUser, setViewedUser] = useState<User | null>(null);
  const [viewedUserProducts, setViewedUserProducts] = useState<Product[]>([]);
  const [loadingViewedUser, setLoadingViewedUser] = useState(false);
  const [allCampusUsers, setAllCampusUsers] = useState<User[]>([]);
  const [directorySearch, setDirectorySearch] = useState('');
  const [activeTab, setActiveTab] = useState<'my-profile' | 'directory'>('my-profile');
  const [portfolioTab, setPortfolioTab] = useState<'listings' | 'reviews' | 'about'>('listings');

  const loadViewedUserData = async (targetId: string) => {
    try {
      setLoadingViewedUser(true);
      const [usr, prods] = await Promise.all([
        api.getUserById(targetId),
        api.getProducts({ sellerId: targetId, adminMode: true }),
      ]);
      setViewedUser(usr);
      setViewedUserProducts(prods);
    } catch (err) {
      console.error('Failed to load target user profile:', err);
    } finally {
      setLoadingViewedUser(false);
    }
  };

  const loadDirectory = async () => {
    try {
      const list = await api.getAllUsers();
      setAllCampusUsers(list);
    } catch (err) {
      console.error('Failed to load campus users:', err);
    }
  };

  useEffect(() => {
    loadDirectory();
  }, []);

  useEffect(() => {
    if (viewingUserId && viewingUserId !== currentUser?.id) {
      loadViewedUserData(viewingUserId);
    } else {
      setViewedUser(null);
    }
  }, [viewingUserId, currentUser]);

  // Profile Edit States
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editProfileName, setEditProfileName] = useState('');
  const [editProfileEmail, setEditProfileEmail] = useState('');
  const [editProfilePhone, setEditProfilePhone] = useState('');
  const [editProfileBlock, setEditProfileBlock] = useState('');
  const [editProfileBuilding, setEditProfileBuilding] = useState('');
  const [editProfileRoom, setEditProfileRoom] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const handleStartEditProfile = () => {
    if (!currentUser) return;
    setEditProfileName(currentUser.name);
    setEditProfileEmail(currentUser.email);
    setEditProfilePhone(currentUser.phone);
    if (typeof currentUser.dormLocation === 'string') {
      setEditProfileBlock('');
      setEditProfileBuilding('');
      setEditProfileRoom('');
    } else {
      setEditProfileBlock(currentUser.dormLocation?.block || '');
      setEditProfileBuilding(currentUser.dormLocation?.building || '');
      setEditProfileRoom(currentUser.dormLocation?.room || '');
    }
    setIsEditingProfile(true);
  };

  const handleSaveProfile = async () => {
    if (!currentUser) return;
    setSavingProfile(true);
    try {
      const updated = await api.updateProfile({
        name: editProfileName,
        email: editProfileEmail,
        phone: editProfilePhone,
        dormLocation: {
          block: editProfileBlock,
          building: editProfileBuilding,
          room: editProfileRoom,
        },
      });
      if (onUserUpdated) onUserUpdated(updated);
      setIsEditingProfile(false);
      alert('Profile updated successfully!');
    } catch (err: any) {
      alert(err.message || 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  // Avatar Edit States
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const [avatarTab, setAvatarTab] = useState<'preset' | 'file' | 'camera' | 'url'>('preset');
  const [selectedAvatar, setSelectedAvatar] = useState('');
  const [customAvatarUrl, setCustomAvatarUrl] = useState('');
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [webcamStream, setWebcamStream] = useState<MediaStream | null>(null);
  const videoRef = React.useRef<HTMLVideoElement | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  // Avatar Edit Handlers
  const handleOpenAvatarModal = () => {
    if (!currentUser) return;
    setSelectedAvatar(currentUser.avatar);
    setCustomAvatarUrl(currentUser.avatar);
    setIsAvatarModalOpen(true);
  };

  const handleSaveAvatar = async (urlToSave?: string) => {
    const avatarUrl = urlToSave || selectedAvatar || customAvatarUrl || currentUser?.avatar;
    if (!avatarUrl || !currentUser) return;
    setSavingAvatar(true);
    try {
      const updatedUser = await api.updateProfile({ avatar: avatarUrl });
      if (onUserUpdated) {
        onUserUpdated(updatedUser);
      }
      stopWebcam();
      setIsAvatarModalOpen(false);
      alert('🎉 Profile picture updated successfully!');
    } catch (err) {
      console.error('Failed to update profile picture:', err);
      alert('Failed to save profile picture.');
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        alert('File size exceeds 5MB limit. Please choose a smaller image.');
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = event.target?.result as string;
        if (base64) {
          setSelectedAvatar(base64);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const startWebcam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      setWebcamStream(stream);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch (err) {
      console.error('Failed to access camera:', err);
      alert('Camera access denied or webcam unavailable.');
    }
  };

  const stopWebcam = () => {
    if (webcamStream) {
      webcamStream.getTracks().forEach((track) => track.stop());
      setWebcamStream(null);
    }
  };

  const captureWebcamShot = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 640;
    canvas.height = videoRef.current.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      setSelectedAvatar(dataUrl);
      stopWebcam();
      setAvatarTab('preset');
    }
  };

  const loadMyProducts = async () => {
    if (!currentUser) return;
    try {
      setLoadingProducts(true);
      const items = await api.getProducts({ sellerId: currentUser.id, adminMode: true });
      setMyProducts(items);
    } catch (err) {
      console.error('Failed to load my products:', err);
    } finally {
      setLoadingProducts(false);
    }
  };

  useEffect(() => {
    loadMyProducts();
  }, [currentUser]);

  const handleStartEdit = (prod: Product) => {
    setEditingProduct(prod);
    setEditName(prod.name);
    setEditPrice(String(prod.price));
    setEditDesc(prod.description);
    setEditCategory(prod.category);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setSavingEdit(true);
    try {
      await api.updateProduct(editingProduct.id, {
        name: editName,
        price: Number(editPrice),
        description: editDesc,
        category: editCategory as any,
      });
      alert('Listing updated! It has been submitted for Admin Approval.');
      setEditingProduct(null);
      await loadMyProducts();
    } catch (err) {
      console.error('Failed to update product:', err);
      alert('Failed to update product. Please try again.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!confirm('Are you sure you want to delete this listing?')) return;
    try {
      await api.deleteProduct(id);
      await loadMyProducts();
    } catch (err) {
      console.error('Failed to delete product:', err);
    }
  };

  // Loading state when opening a public user's profile
  if (loadingViewedUser) {
    return (
      <div className="py-20 text-center space-y-4 max-w-2xl mx-auto">
        <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-zinc-400 font-medium text-[15px]">Loading user portfolio & public listings...</p>
      </div>
    );
  }

  // PUBLIC PORTFOLIO VIEW (When viewing another campus seller/student profile)
  if (viewedUser) {
    const dormString = typeof viewedUser.dormLocation === 'string'
      ? viewedUser.dormLocation
      : `${viewedUser.dormLocation?.block}, ${viewedUser.dormLocation?.building}, ${viewedUser.dormLocation?.room}`;

    return (
      <div className="space-y-6 pb-20 md:pb-8 animate-fade-in max-w-3xl mx-auto text-zinc-100">
        {/* Navigation Top Header */}
        <div className="flex items-center justify-between bg-zinc-950 p-4 rounded-2xl border border-zinc-800 shadow-level-1">
          <button
            onClick={() => {
              setViewedUser(null);
              if (onClearViewingUser) onClearViewingUser();
            }}
            className="px-3.5 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold rounded-xl text-[13px] flex items-center gap-1.5 transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            <span>Back to Market</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                navigator.clipboard.writeText(window.location.href);
                alert(`Portfolio link copied for ${viewedUser.name}!`);
              }}
              className="px-3.5 py-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-xl text-[12px] font-bold flex items-center gap-1.5 transition-colors"
            >
              <span className="material-symbols-outlined text-[16px]">share</span>
              <span>Share Portfolio</span>
            </button>
          </div>
        </div>

        {/* Public Profile Hero Banner Card */}
        <div className="bg-zinc-950 rounded-2xl p-6 shadow-level-1 border border-zinc-800 relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-24 bg-gradient-to-r from-emerald-900/40 via-zinc-900 to-amber-900/20 border-b border-zinc-800/80" />

          <div className="relative pt-6 flex flex-col md:flex-row items-center md:items-start gap-6">
            <div className="relative shrink-0">
              <img
                src={viewedUser.avatar}
                alt={viewedUser.name}
                className="w-28 h-28 rounded-full object-cover ring-4 ring-emerald-500/40 shadow-xl border-2 border-zinc-900"
              />
              {viewedUser.verified && (
                <div className="absolute bottom-1 right-1 bg-emerald-500 text-zinc-950 p-1.5 rounded-full shadow-lg" title="Verified Campus Seller">
                  <span className="material-symbols-outlined text-[16px] font-black">verified</span>
                </div>
              )}
            </div>

            <div className="flex-1 text-center md:text-left space-y-2">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                <div>
                  <h1 className="font-extrabold text-[24px] text-zinc-100 flex items-center justify-center md:justify-start gap-2">
                    <span>{viewedUser.name}</span>
                    {viewedUser.role === 'admin' && (
                      <span className="px-2.5 py-0.5 bg-amber-500 text-zinc-950 text-[10px] font-black rounded-md uppercase tracking-wider shadow-sm">
                        👑 OFFICIAL ADMIN
                      </span>
                    )}
                  </h1>
                  <p className="text-[13px] text-zinc-400 capitalize flex items-center justify-center md:justify-start gap-1">
                    <span>Campus {viewedUser.role}</span>
                    <span>•</span>
                    <span>EPSUS Verified Portfolio</span>
                  </p>
                </div>

                <VerifiedBadge
                  rank={viewedUser.sellerRank || 'Bronze'}
                  verified={Boolean(viewedUser.verified)}
                />
              </div>

              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 pt-2 text-[12px] text-zinc-300">
                <span className="flex items-center gap-1 bg-zinc-900 px-3 py-1 rounded-lg border border-zinc-800">
                  <span className="material-symbols-outlined text-[15px] text-emerald-400">location_on</span>
                  <span>{dormString}</span>
                </span>
                <span className="flex items-center gap-1 bg-zinc-900 px-3 py-1 rounded-lg border border-zinc-800">
                  <span className="material-symbols-outlined text-[15px] text-emerald-400">call</span>
                  <span>{viewedUser.phone || 'Phone Verified'}</span>
                </span>
                <span className="flex items-center gap-1 bg-zinc-900 px-3 py-1 rounded-lg border border-zinc-800">
                  <span className="material-symbols-outlined text-[15px] text-emerald-400">mail</span>
                  <span>{viewedUser.email}</span>
                </span>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 pt-4">
                <button
                  onClick={() => {
                    if (onStartChatWithUser) {
                      onStartChatWithUser(viewedUser);
                    } else {
                      onNavigate('chats');
                    }
                  }}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-[13px] shadow-lg flex items-center gap-2 emerald-glow transition-all"
                >
                  <span className="material-symbols-outlined text-[18px]">chat</span>
                  <span>Message Seller Directly</span>
                </button>

                {viewedUser.phone && (
                  <a
                    href={`tel:${viewedUser.phone}`}
                    className="px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold rounded-xl text-[13px] border border-zinc-700 flex items-center gap-2 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[18px] text-emerald-400">call</span>
                    <span>Call Phone</span>
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Seller Trust Counter Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-zinc-800">
            <div className="bg-zinc-900/80 p-3.5 rounded-xl border border-zinc-800 text-center">
              <div className="font-extrabold text-[22px] text-emerald-400">{viewedUserProducts.length}</div>
              <div className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">Active Listings</div>
            </div>
            <div className="bg-zinc-900/80 p-3.5 rounded-xl border border-zinc-800 text-center">
              <div className="font-extrabold text-[22px] text-amber-400 flex items-center justify-center gap-1">
                <span>{viewedUser.rating || 5.0}</span>
                <span className="material-symbols-outlined text-[18px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
              </div>
              <div className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">{viewedUser.reviewsCount || 48} Reviews</div>
            </div>
            <div className="bg-zinc-900/80 p-3.5 rounded-xl border border-zinc-800 text-center">
              <div className="font-extrabold text-[22px] text-emerald-400">{viewedUser.completedOrders || 24}</div>
              <div className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">Orders Fulfilled</div>
            </div>
            <div className="bg-zinc-900/80 p-3.5 rounded-xl border border-zinc-800 text-center">
              <div className="font-extrabold text-[22px] text-emerald-400">100%</div>
              <div className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">Campus Guarantee</div>
            </div>
          </div>
        </div>

        {/* Portfolio Tabs */}
        <div className="flex border-b border-zinc-800 gap-6 pt-2">
          <button
            onClick={() => setPortfolioTab('listings')}
            className={`pb-3 font-bold text-[14px] flex items-center gap-2 relative transition-all ${
              portfolioTab === 'listings'
                ? 'text-emerald-400 border-b-2 border-emerald-400'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">grid_view</span>
            <span>Public Portfolio ({viewedUserProducts.length})</span>
          </button>

          <button
            onClick={() => setPortfolioTab('reviews')}
            className={`pb-3 font-bold text-[14px] flex items-center gap-2 relative transition-all ${
              portfolioTab === 'reviews'
                ? 'text-emerald-400 border-b-2 border-emerald-400'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">rate_review</span>
            <span>Ratings & Reviews</span>
          </button>
        </div>

        {/* Portfolio Grid */}
        {portfolioTab === 'listings' && (
          <div>
            {viewedUserProducts.length === 0 ? (
              <div className="p-10 text-center bg-zinc-950 rounded-2xl border border-zinc-800 text-zinc-400 space-y-2">
                <span className="material-symbols-outlined text-[48px] text-zinc-600">inventory_2</span>
                <p className="font-semibold text-[15px]">No active products or services posted yet.</p>
                <p className="text-[13px] text-zinc-500">Send a direct message to inquire about custom orders!</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {viewedUserProducts.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => {
                      if (onSelectProduct) onSelectProduct(p);
                    }}
                    className="bg-zinc-950 rounded-xl p-3 border border-zinc-800 hover:border-emerald-500/40 cursor-pointer transition-all group"
                  >
                    <div className="aspect-square bg-zinc-800 rounded-lg overflow-hidden mb-2 relative">
                      <img
                        src={p.photos[0]}
                        alt={p.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                      <span className="absolute top-2 right-2 px-2 py-0.5 bg-zinc-950/80 text-emerald-400 font-bold text-[10px] rounded-full backdrop-blur-sm border border-emerald-500/30">
                        {p.category}
                      </span>
                    </div>
                    <h3 className="font-bold text-[14px] text-zinc-100 truncate group-hover:text-emerald-400 transition-colors">
                      {p.name}
                    </h3>
                    <div className="flex items-center justify-between mt-1 pt-1 border-t border-zinc-800/80">
                      <span className="font-extrabold text-[15px] text-emerald-400">
                        {p.price.toLocaleString()} ETB
                      </span>
                      <span className="text-[11px] text-zinc-400">View →</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Customer Reviews Tab */}
        {portfolioTab === 'reviews' && (
          <div className="space-y-4">
            <div className="bg-zinc-950 p-5 rounded-2xl border border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="font-black text-[32px] text-emerald-400">{viewedUser.rating || 5.0}</div>
                <div>
                  <div className="flex items-center text-amber-400 text-[18px]">
                    {'★'.repeat(5)}
                  </div>
                  <div className="text-[12px] text-zinc-400">Verified EPSUS Student Reviews</div>
                </div>
              </div>
              <div className="px-3 py-1.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-400 text-[12px] font-bold">
                100% Satisfaction
              </div>
            </div>

            <div className="space-y-3">
              {[
                { author: 'Abebe B. (Block B)', rating: 5, comment: 'Punctual dorm delivery! Item was clean and exactly as advertised.', date: '2 days ago' },
                { author: 'Tigist H. (CS Major)', rating: 5, comment: 'Very polite seller with quick response time on chat.', date: '1 week ago' },
                { author: 'Elias T. (Block A)', rating: 5, comment: 'Great prices and trusted EPSUS member.', date: '2 weeks ago' },
              ].map((rev, idx) => (
                <div key={idx} className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[13px] text-zinc-200">{rev.author}</span>
                    <span className="text-[11px] text-zinc-500">{rev.date}</span>
                  </div>
                  <div className="text-amber-400 text-[13px]">
                    {'★'.repeat(rev.rating)}
                  </div>
                  <p className="text-[13px] text-zinc-300">{rev.comment}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="space-y-6 pb-20 md:pb-8 animate-fade-in max-w-2xl mx-auto text-zinc-100">
        <div className="bg-zinc-950 rounded-3xl p-8 text-center space-y-4 border border-zinc-800 shadow-xl">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto">
            <span className="material-symbols-outlined text-[36px]">account_circle</span>
          </div>
          <h2 className="font-bold text-[22px] text-zinc-100">My EPSUS Account</h2>
          <p className="text-[14px] text-zinc-400 max-w-md mx-auto">
            Sign in or create an account to post listings, track sales, manage products, and customize your app settings.
          </p>
          <button
            onClick={onOpenAuth}
            className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-[14px] shadow-lg emerald-glow transition-all"
          >
            Sign In / Register Now →
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20 md:pb-8 animate-fade-in max-w-2xl mx-auto text-zinc-100">
      <div className="bg-zinc-950 rounded-2xl p-6 shadow-level-1 border border-zinc-800 flex flex-col md:flex-row gap-6 items-center md:items-start relative overflow-hidden">
        
        {/* Cover Photo Backdrop */}
        <div className="absolute top-0 left-0 right-0 h-24 bg-gradient-to-r from-emerald-950 via-zinc-900 to-emerald-950 opacity-40 z-0" />

        <div className="relative z-10">
          <button
            onClick={() => {
              setAvatarTab('preset');
              setIsAvatarModalOpen(true);
            }}
            className="relative w-24 h-24 rounded-full border-4 border-zinc-950 overflow-hidden group shadow-lg"
          >
            <img src={currentUser.avatar} alt={currentUser.name} className="w-full h-full object-cover transition-transform group-hover:scale-105" />
            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <span className="material-symbols-outlined text-white text-[24px]">photo_camera</span>
            </div>
          </button>
        </div>

        <div className="flex-1 text-center md:text-left space-y-2 relative z-10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
            <div className="flex flex-col md:flex-row md:items-center gap-2">
              <h1 className="font-bold text-[22px] text-emerald-400">{currentUser.name}</h1>
              <VerifiedBadge
                rank={currentUser.sellerRank}
                verified={currentUser.verified}
              />
            </div>
            <button
              onClick={handleStartEditProfile}
              className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 rounded-lg text-[12px] font-bold transition-colors flex items-center gap-1 w-fit mx-auto md:mx-0"
            >
              <span className="material-symbols-outlined text-[16px]">edit</span>
              <span>Edit Profile</span>
            </button>
          </div>

          <p className="text-[14px] text-zinc-400">{currentUser.email}</p>
          <p className="text-[13px] text-zinc-400 flex items-center justify-center md:justify-start gap-1">
            <span className="material-symbols-outlined text-[16px] text-emerald-400">call</span>
            {currentUser.phone}
          </p>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-zinc-800 text-emerald-400 rounded-full text-[12px] font-semibold border border-zinc-700/50">
            <span className="material-symbols-outlined text-[15px]">location_on</span>
            <span>
              EPSU Dorm: {currentUser.dormLocation.block}, {currentUser.dormLocation.building},{' '}
              {currentUser.dormLocation.room}
            </span>
          </div>
        </div>
      </div>

      {/* SECTION: Manage My Listed Items */}
      <div className="bg-zinc-950 rounded-2xl p-6 shadow-level-1 border border-zinc-800 space-y-4">
        <div className="flex justify-between items-center pb-2 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-emerald-400 text-[20px]">storefront</span>
            <h2 className="font-bold text-[18px] text-zinc-100">Manage My Selling Items</h2>
          </div>
          <button
            onClick={() => onNavigate('sell')}
            className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[12px] rounded-lg transition-colors flex items-center gap-1"
          >
            <span className="material-symbols-outlined text-[16px]">add</span>
            <span>New Listing</span>
          </button>
        </div>

        <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-[12px] text-amber-200 flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px] text-amber-400">verified_user</span>
          <span>
            <strong>Admin Approval Protocol:</strong> All newly created or updated listings require Admin Approval before appearing in the public feed.
          </span>
        </div>

        {myProducts.length === 0 ? (
          <div className="p-6 text-center text-zinc-400 bg-zinc-900/50 rounded-xl border border-zinc-800 space-y-2">
            <p className="font-semibold text-[14px]">You have no active or pending product listings.</p>
            <button
              onClick={() => onNavigate('sell')}
              className="text-emerald-400 font-bold text-[13px] hover:underline"
            >
              Post an item for sale on EPSUS Market →
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {myProducts.map((p) => (
              <div
                key={p.id}
                className="p-3.5 bg-zinc-900 rounded-xl border border-zinc-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={p.photos[0]}
                    alt={p.name}
                    className="w-14 h-14 rounded-lg object-cover border border-zinc-800"
                  />
                  <div>
                    <h3 className="font-bold text-[14px] text-zinc-100">{p.name}</h3>
                    <p className="text-[12px] text-zinc-400">{p.category} • {p.price.toLocaleString()} ETB</p>
                    <div className="mt-1">
                      {p.isApproved ? (
                        <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 rounded-full text-[11px] font-bold border border-emerald-500/30 flex items-center gap-1 inline-flex">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                          <span>Approved & Live</span>
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 bg-amber-500/10 text-amber-400 rounded-full text-[11px] font-bold border border-amber-500/30 flex items-center gap-1 inline-flex">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                          <span>Pending Admin Approval</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  <button
                    onClick={() => handleStartEdit(p)}
                    className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 rounded-lg text-[12px] font-bold transition-colors flex items-center gap-1"
                  >
                    <span className="material-symbols-outlined text-[16px]">edit</span>
                    <span>Edit</span>
                  </button>
                  <button
                    onClick={() => handleDeleteProduct(p.id)}
                    className="px-3 py-1.5 bg-rose-950 hover:bg-rose-900 text-rose-300 border border-rose-800 rounded-lg text-[12px] font-bold transition-colors flex items-center gap-1"
                  >
                    <span className="material-symbols-outlined text-[16px]">delete</span>
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit Product Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl w-full max-w-md p-6 space-y-4 text-zinc-100 shadow-2xl">
            <div className="flex justify-between items-center pb-2 border-b border-zinc-800">
              <h3 className="font-bold text-[18px] text-emerald-400">Edit Product Listing</h3>
              <button
                onClick={() => setEditingProduct(null)}
                className="text-zinc-400 hover:text-white"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <p className="text-[12px] text-amber-400 bg-amber-500/10 p-2.5 rounded-xl border border-amber-500/30">
              ⚠️ Note: Any saved edits will require re-approval from the EPSUS Admin team.
            </p>

            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">
                  Product Name
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-zinc-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">
                  Price (ETB)
                </label>
                <input
                  type="number"
                  required
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-zinc-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[13px] text-zinc-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-4 py-2 bg-zinc-800 text-zinc-300 rounded-xl font-bold text-[13px] hover:bg-zinc-700 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-[13px] transition-all shadow-md emerald-glow"
                >
                  {savingEdit ? 'Saving...' : 'Save & Submit for Approval'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}



      {/* Seller Rank & Reputation System Card */}
      <div className="bg-zinc-950 rounded-2xl p-6 shadow-level-1 border border-zinc-800 space-y-4">
        <div className="flex justify-between items-center pb-2 border-b border-zinc-800">
          <h2 className="font-bold text-[18px] text-zinc-100">EPSUS VERIFIED SELLER™ Score</h2>
          <span className="px-3 py-1 bg-amber-500/10 text-amber-400 font-bold text-[12px] rounded-full border border-amber-500/30">
            {currentUser.sellerRank} Tier
          </span>
        </div>

        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="p-3 bg-zinc-900 rounded-xl border border-zinc-800">
            <div className="font-bold text-[20px] text-emerald-400">
              {currentUser.completedOrders}
            </div>
            <div className="text-[11px] text-zinc-400 font-semibold">Completed Sales</div>
          </div>

          <div className="p-3 bg-zinc-900 rounded-xl border border-zinc-800">
            <div className="font-bold text-[20px] text-emerald-400">{currentUser.rating} ★</div>
            <div className="text-[11px] text-zinc-400 font-semibold">
              ({currentUser.reviewsCount} reviews)
            </div>
          </div>

          <div className="p-3 bg-zinc-900 rounded-xl border border-zinc-800">
            <div className="font-bold text-[20px] text-emerald-400">
              {currentUser.responseSpeed}
            </div>
            <div className="text-[11px] text-zinc-400 font-semibold">Response Speed</div>
          </div>
        </div>

        {/* Rank Requirements Breakdown */}
        <div className="p-4 bg-emerald-500/10 rounded-xl border border-emerald-500/20 space-y-3 text-[13px] text-zinc-300">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-emerald-400 flex items-center gap-1.5 text-[14px]">
              <span className="material-symbols-outlined text-[18px]">workspace_premium</span>
              Seller Tier Requirements & Progression:
            </h3>
            <span className="text-[11px] font-extrabold text-zinc-400 uppercase tracking-wider">
              Auto-Calculated
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[12px]">
            <div className={`p-2.5 rounded-lg border ${currentUser.sellerRank === 'Bronze' ? 'bg-amber-950/40 border-amber-600/50' : 'bg-zinc-900/60 border-zinc-800'}`}>
              <div className="font-bold text-amber-500 flex items-center gap-1">
                <span>🥉 Bronze</span>
                {currentUser.sellerRank === 'Bronze' && <span className="text-[10px] bg-amber-500/20 px-1.5 py-0.5 rounded text-amber-300 ml-auto">Current</span>}
              </div>
              <p className="text-zinc-400 text-[11px] mt-0.5">Initial default rank for new student sellers.</p>
            </div>

            <div className={`p-2.5 rounded-lg border ${currentUser.sellerRank === 'Silver' ? 'bg-slate-900/80 border-slate-400/50' : 'bg-zinc-900/60 border-zinc-800'}`}>
              <div className="font-bold text-slate-300 flex items-center gap-1">
                <span>🥈 Silver</span>
                {currentUser.sellerRank === 'Silver' && <span className="text-[10px] bg-slate-400/20 px-1.5 py-0.5 rounded text-slate-200 ml-auto">Current</span>}
              </div>
              <p className="text-zinc-400 text-[11px] mt-0.5">15+ completed orders & 4.0+ rating.</p>
            </div>

            <div className={`p-2.5 rounded-lg border ${currentUser.sellerRank === 'Gold' ? 'bg-amber-950/40 border-amber-500/50' : 'bg-zinc-900/60 border-zinc-800'}`}>
              <div className="font-bold text-amber-400 flex items-center gap-1">
                <span>🥇 Gold</span>
                {currentUser.sellerRank === 'Gold' && <span className="text-[10px] bg-amber-500/20 px-1.5 py-0.5 rounded text-amber-300 ml-auto">Current</span>}
              </div>
              <p className="text-zinc-400 text-[11px] mt-0.5">50+ completed orders & 4.5+ rating.</p>
            </div>

            <div className={`p-2.5 rounded-lg border ${currentUser.sellerRank === 'Diamond' ? 'bg-cyan-950/40 border-cyan-400/50' : 'bg-zinc-900/60 border-zinc-800'}`}>
              <div className="font-bold text-cyan-300 flex items-center gap-1">
                <span>💎 Diamond</span>
                {currentUser.sellerRank === 'Diamond' && <span className="text-[10px] bg-cyan-400/20 px-1.5 py-0.5 rounded text-cyan-200 ml-auto">Current</span>}
              </div>
              <p className="text-zinc-400 text-[11px] mt-0.5">100+ completed orders, 4.8+ rating & zero complaints.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Role Switching & Quick Tools */}
      <div className="bg-zinc-950 rounded-2xl p-6 shadow-level-1 border border-zinc-800 space-y-4">
        <h2 className="font-bold text-[18px] text-zinc-100">Role Persona & Admin Tools</h2>

        <div className="grid grid-cols-3 gap-3">
          <button
            onClick={() => onSwitchRole('student')}
            className={`p-3 rounded-xl border font-bold text-[13px] transition-all ${
              currentUser.role === 'student'
                ? 'bg-emerald-600 text-white border-emerald-500 emerald-glow shadow-sm'
                : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:bg-zinc-800 hover:text-zinc-100'
            }`}
          >
            Student User
          </button>
          <button
            onClick={() => onSwitchRole('seller')}
            className={`p-3 rounded-xl border font-bold text-[13px] transition-all ${
              currentUser.role === 'seller'
                ? 'bg-emerald-600 text-white border-emerald-500 emerald-glow shadow-sm'
                : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:bg-zinc-800 hover:text-zinc-100'
            }`}
          >
            Seller User
          </button>
          <button
            onClick={() => onSwitchRole('admin')}
            className={`p-3 rounded-xl border font-bold text-[13px] transition-all ${
              currentUser.role === 'admin'
                ? 'bg-emerald-600 text-white border-emerald-500 emerald-glow shadow-sm'
                : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:bg-zinc-800 hover:text-zinc-100'
            }`}
          >
            Admin Panel
          </button>
        </div>

        {currentUser.role === 'admin' && (
          <button
            onClick={() => onNavigate('admin')}
            className="w-full py-3 bg-amber-600 text-white font-bold rounded-xl text-[14px] hover:bg-amber-500 transition-colors shadow-md flex items-center justify-center gap-2"
          >
            <span className="material-symbols-outlined text-[20px]">admin_panel_settings</span>
            <span>Open Full Admin Dashboard & Moderation Console →</span>
          </button>
        )}
      </div>

      {/* Change Profile Picture Modal */}
      {isAvatarModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl text-zinc-100 flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="p-5 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/60">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
                  <span className="material-symbols-outlined text-[22px]">account_circle</span>
                </div>
                <div>
                  <h3 className="font-bold text-[17px] text-zinc-100">Change Profile Picture</h3>
                  <p className="text-[12px] text-zinc-400">Personalize your student entrepreneur avatar</p>
                </div>
              </div>
              <button
                onClick={() => {
                  stopWebcam();
                  setIsAvatarModalOpen(false);
                }}
                className="w-8 h-8 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white flex items-center justify-center transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-5 overflow-y-auto custom-scrollbar">
              {/* Current / Selected Preview */}
              <div className="flex flex-col items-center justify-center gap-2 bg-zinc-900/50 p-4 rounded-2xl border border-zinc-800">
                <div className="relative">
                  <img
                    src={selectedAvatar || currentUser.avatar}
                    alt="Preview"
                    className="w-28 h-28 rounded-full object-cover ring-4 ring-emerald-500 shadow-xl"
                  />
                  <span className="absolute bottom-0 right-0 bg-emerald-500 text-zinc-950 text-[10px] font-black uppercase px-2 py-0.5 rounded-full border-2 border-[#0F0F12]">
                    Preview
                  </span>
                </div>
                <p className="text-[12px] text-zinc-400 font-medium mt-1">Active Profile Preview</p>
              </div>

              {/* Source Tabs */}
              <div className="grid grid-cols-4 gap-1.5 p-1 bg-zinc-900 rounded-xl border border-zinc-800 text-[12px] font-bold">
                <button
                  type="button"
                  onClick={() => {
                    stopWebcam();
                    setAvatarTab('preset');
                  }}
                  className={`py-2 rounded-lg transition-all flex items-center justify-center gap-1 ${
                    avatarTab === 'preset'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">grid_view</span>
                  <span className="hidden sm:inline">Presets</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopWebcam();
                    setAvatarTab('file');
                  }}
                  className={`py-2 rounded-lg transition-all flex items-center justify-center gap-1 ${
                    avatarTab === 'file'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">upload_file</span>
                  <span className="hidden sm:inline">Upload</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAvatarTab('camera');
                    startWebcam();
                  }}
                  className={`py-2 rounded-lg transition-all flex items-center justify-center gap-1 ${
                    avatarTab === 'camera'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">photo_camera</span>
                  <span className="hidden sm:inline">Camera</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopWebcam();
                    setAvatarTab('url');
                  }}
                  className={`py-2 rounded-lg transition-all flex items-center justify-center gap-1 ${
                    avatarTab === 'url'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span className="material-symbols-outlined text-[16px]">link</span>
                  <span className="hidden sm:inline">URL</span>
                </button>
              </div>

              {/* Tab 1: Presets */}
              {avatarTab === 'preset' && (
                <div className="space-y-3">
                  <p className="text-[12px] font-bold text-zinc-300">Choose a Student Avatar:</p>
                  <div className="grid grid-cols-4 gap-3">
                    {PRESET_AVATARS.map((item, idx) => {
                      const isSelected = selectedAvatar === item.url;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedAvatar(item.url)}
                          className={`relative group rounded-xl overflow-hidden border-2 transition-all p-0.5 ${
                            isSelected
                              ? 'border-emerald-500 ring-2 ring-emerald-500/50 scale-105 shadow-md'
                              : 'border-zinc-800 hover:border-zinc-600'
                          }`}
                          title={item.label}
                        >
                          <img
                            src={item.url}
                            alt={item.label}
                            className="w-full aspect-square object-cover rounded-lg"
                          />
                          {isSelected && (
                            <div className="absolute inset-0 bg-emerald-500/20 flex items-center justify-center">
                              <span className="material-symbols-outlined text-white text-[20px] drop-shadow">
                                check_circle
                              </span>
                            </div>
                          )}
                          <div className="absolute bottom-0 inset-x-0 bg-black/70 py-0.5 text-[9px] font-bold text-center text-zinc-200 truncate px-1">
                            {item.label}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Tab 2: File Upload */}
              {avatarTab === 'file' && (
                <div className="space-y-3 text-center">
                  <p className="text-[12px] font-bold text-zinc-300">Upload Image File from Device:</p>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                    accept="image/*"
                    className="hidden"
                  />
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="p-8 border-2 border-dashed border-zinc-700 hover:border-emerald-500 rounded-2xl bg-zinc-900/40 cursor-pointer transition-all flex flex-col items-center justify-center gap-2 group"
                  >
                    <div className="w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center group-hover:scale-110 transition-transform">
                      <span className="material-symbols-outlined text-[28px]">cloud_upload</span>
                    </div>
                    <div>
                      <p className="font-bold text-[14px] text-zinc-200">Click to Browse File</p>
                      <p className="text-[12px] text-zinc-400 mt-0.5">Supports PNG, JPG, WEBP up to 5MB</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 3: Camera */}
              {avatarTab === 'camera' && (
                <div className="space-y-3 text-center">
                  <p className="text-[12px] font-bold text-zinc-300">Take a Photo with Camera:</p>
                  <div className="relative rounded-2xl overflow-hidden bg-black border border-zinc-800 aspect-video flex items-center justify-center">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                    {!webcamStream && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-4 text-zinc-400">
                        <span className="material-symbols-outlined text-[36px]">videocam_off</span>
                        <p className="text-[13px]">Camera stream not started</p>
                        <button
                          type="button"
                          onClick={startWebcam}
                          className="px-4 py-1.5 bg-emerald-600 text-white font-bold text-[12px] rounded-lg"
                        >
                          Start Camera
                        </button>
                      </div>
                    )}
                  </div>

                  {webcamStream && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={captureWebcamShot}
                        className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[13px] rounded-xl flex items-center justify-center gap-1.5 shadow"
                      >
                        <span className="material-symbols-outlined text-[18px]">photo_camera</span>
                        <span>Take Snapshot</span>
                      </button>
                      <button
                        type="button"
                        onClick={stopWebcam}
                        className="px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold text-[13px] rounded-xl"
                      >
                        Stop
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 4: Custom URL */}
              {avatarTab === 'url' && (
                <div className="space-y-3">
                  <label className="text-[12px] font-bold text-zinc-300 block">
                    Paste Direct Image Link:
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={customAvatarUrl}
                      onChange={(e) => {
                        setCustomAvatarUrl(e.target.value);
                        setSelectedAvatar(e.target.value);
                      }}
                      placeholder="https://example.com/my-photo.jpg"
                      className="flex-1 bg-zinc-900 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-[13px] text-zinc-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <p className="text-[11px] text-zinc-400">
                    Paste any accessible image URL from LinkedIn, Unsplash, or social media.
                  </p>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-5 border-t border-zinc-800 bg-zinc-900/60 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  stopWebcam();
                  setIsAvatarModalOpen(false);
                }}
                className="px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold text-[13px] rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleSaveAvatar()}
                disabled={savingAvatar}
                className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-[13px] rounded-xl transition-all shadow-lg emerald-glow flex items-center gap-1.5"
              >
                {savingAvatar ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-[18px]">check</span>
                    <span>Save Profile Picture</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Profile Modal */}
      {isEditingProfile && currentUser && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            onClick={() => setIsEditingProfile(false)}
          />
          <div className="relative bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
            <div className="p-5 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/50">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-emerald-400">edit_square</span>
                <h3 className="font-bold text-[18px] text-zinc-100">Edit Profile</h3>
              </div>
              <button
                onClick={() => setIsEditingProfile(false)}
                className="w-8 h-8 flex items-center justify-center rounded-full bg-zinc-800 text-zinc-400 hover:text-white"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              <div className="space-y-1.5">
                <label className="text-[12px] font-bold text-zinc-300">Full Name</label>
                <input
                  type="text"
                  value={editProfileName}
                  onChange={(e) => setEditProfileName(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-[13px] text-zinc-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[12px] font-bold text-zinc-300">Email Address</label>
                <input
                  type="email"
                  value={editProfileEmail}
                  onChange={(e) => setEditProfileEmail(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-[13px] text-zinc-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[12px] font-bold text-zinc-300">Phone Number</label>
                <input
                  type="text"
                  value={editProfilePhone}
                  onChange={(e) => setEditProfilePhone(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-[13px] text-zinc-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="pt-2">
                <p className="text-[13px] font-bold text-emerald-400 mb-3">Dorm Location</p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">Block</label>
                    <input
                      type="text"
                      value={editProfileBlock}
                      onChange={(e) => setEditProfileBlock(e.target.value)}
                      placeholder="e.g. Block B"
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-[13px] text-zinc-100 focus:border-emerald-500 outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">Building</label>
                    <input
                      type="text"
                      value={editProfileBuilding}
                      onChange={(e) => setEditProfileBuilding(e.target.value)}
                      placeholder="e.g. Building 1"
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-[13px] text-zinc-100 focus:border-emerald-500 outline-none"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider">Room</label>
                    <input
                      type="text"
                      value={editProfileRoom}
                      onChange={(e) => setEditProfileRoom(e.target.value)}
                      placeholder="e.g. Room 101"
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-[13px] text-zinc-100 focus:border-emerald-500 outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="p-5 border-t border-zinc-800 bg-zinc-900/60 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsEditingProfile(false)}
                className="px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold text-[13px] rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveProfile}
                disabled={savingProfile}
                className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold text-[13px] rounded-xl transition-all shadow-lg emerald-glow flex items-center gap-1.5"
              >
                {savingProfile ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

