import React, { useState, useEffect, useMemo } from 'react';
import { User, ThemeId, Product, Order, CommunityPost, Reel, Story, ReputationBadge } from '../types';
import { useModalScrollLock } from '../hooks/useModalScrollLock';
import { useScrollRestoration } from '../hooks/useScrollRestoration';
import { saveViewState, getViewState } from '../services/navigationState';
import { VerifiedBadge } from '../components/VerifiedBadge';
import { THEME_OPTIONS } from '../components/ThemeModal';
import { api } from '../services/api';
import { CreatorProfile } from '../components/social/CreatorProfile';
import { BirthdayWall } from '../components/BirthdayWall';
import { ClipsCreatorDashboard } from '../components/social/ClipsCreatorDashboard';

interface ProfileViewProps {
  currentUser: User | null;
  currentTheme: ThemeId;
  onSelectTheme: (themeId: ThemeId) => void;
  onOpenThemeModal: () => void;
  onNavigate: (view: string) => void;
  onOpenAuth: () => void;
  onUserUpdated?: (user: User) => void;
  viewingUserId?: string | null;
  onClearViewingUser?: () => void;
  onSelectProduct?: (product: Product) => void;
  onStartChatWithUser?: (user: User) => void;
  onViewUserProfile?: (userId: string) => void;
  showToast?: (msg: string) => void;
  anonymousAdmin?: boolean;
  accentColor?: string;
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

const PRESET_BANNERS = [
  { id: 'emerald-mesh', name: 'Emerald Mesh', css: 'bg-gradient-to-r from-emerald-900 via-zinc-900 to-teal-950' },
  { id: 'cyber-dark', name: 'Cyber Horizon', css: 'bg-gradient-to-r from-blue-950 via-purple-950 to-zinc-950' },
  { id: 'amber-sunset', name: 'Amber Glow', css: 'bg-gradient-to-r from-amber-950 via-orange-950 to-zinc-950' },
  { id: 'violet-nebula', name: 'Violet Nebula', css: 'bg-gradient-to-r from-purple-900 via-indigo-950 to-zinc-950' },
  { id: 'campus-library', name: 'Campus Library', url: 'https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=1200&q=80' },
  { id: 'tech-workspace', name: 'Tech Workspace', url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=1200&q=80' },
];

const AVATAR_FRAMES = [
  { id: 'default', name: 'Standard Ring', ringClass: 'ring-2 ring-emerald-500/40' },
  { id: 'gold', name: 'Gold VIP Crown', ringClass: 'ring-4 ring-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.5)]' },
  { id: 'emerald', name: 'Emerald Scholar', ringClass: 'ring-4 ring-emerald-400 shadow-[0_0_15px_rgba(52,211,153,0.5)]' },
  { id: 'cyber', name: 'Cyber Neon', ringClass: 'ring-4 ring-cyan-400 shadow-[0_0_15px_rgba(34,211,238,0.5)]' },
  { id: 'founder', name: 'EUS Founder', ringClass: 'ring-4 ring-purple-500 shadow-[0_0_15px_rgba(168,85,247,0.5)]' },
];

export const ProfileView: React.FC<ProfileViewProps> = ({
  currentUser,
  currentTheme,
  onSelectTheme,
  onOpenThemeModal,
  onNavigate,
  onOpenAuth,
  onUserUpdated,
  viewingUserId,
  onClearViewingUser,
  onSelectProduct,
  onStartChatWithUser,
  onViewUserProfile,
  showToast,
  anonymousAdmin = false,
  accentColor = '#10b981',
}) => {
  const notify = (msg: string) => {
    if (showToast) showToast(msg);
    else alert(msg);
  };

  // Scroll restoration
  useScrollRestoration('profile');

  const savedProfileState = useMemo(() => getViewState('profile_view_state', {}), []);

  const [activeTab, setActiveTab] = useState<'my-profile' | 'directory'>(savedProfileState.activeTab || 'my-profile');
  const [profileMainTab, setProfileMainTab] = useState<
    'overview' | 'activity' | 'workspace' | 'achievements' | 'portfolio' | 'marketplace' | 'orders' | 'social' | 'wallet' | 'studio' | 'birthday' | 'settings'
  >(savedProfileState.profileMainTab || 'overview');

  useEffect(() => {
    saveViewState('profile_view_state', { activeTab, profileMainTab });
  }, [activeTab, profileMainTab]);

  // Social & Activity states
  const [myProducts, setMyProducts] = useState<Product[]>([]);
  const [myPosts, setMyPosts] = useState<CommunityPost[]>([]);
  const [myReels, setMyReels] = useState<Reel[]>([]);
  const [myStats, setMyStats] = useState({
    postsCount: 0,
    reelsCount: 0,
    productsCount: 0,
    followersCount: 0,
    followingCount: 0,
    totalLikes: 0,
  });

  const loadMySocialData = async () => {
    if (!currentUser) return;
    try {
      const socialProfile = await api.getSocialProfile(currentUser.id);
      setMyPosts(socialProfile.posts || []);
      setMyReels(socialProfile.reels || []);
      setMyStats({
        postsCount: socialProfile?.posts?.length || 0,
        reelsCount: socialProfile?.reels?.length || 0,
        productsCount: myProducts.length,
        followersCount: socialProfile?.stats?.followersCount || 128,
        followingCount: socialProfile?.stats?.followingCount || 84,
        totalLikes: socialProfile?.stats?.totalLikes || 492,
      });
    } catch (err) {
      console.error('Failed to load my social data:', err);
    }
  };

  useEffect(() => {
    if (currentUser) {
      loadMySocialData();
    }
  }, [currentUser?.id, myProducts.length]);

  const [purchasedOrders, setPurchasedOrders] = useState<Order[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editName, setEditName] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Public User Profile & Directory States
  const [viewedUser, setViewedUser] = useState<User | null>(null);
  const [viewedUserProducts, setViewedUserProducts] = useState<Product[]>([]);
  const [viewedUserPosts, setViewedUserPosts] = useState<CommunityPost[]>([]);
  const [viewedUserReels, setViewedUserReels] = useState<Reel[]>([]);
  const [viewedUserStats, setViewedUserStats] = useState({
    postsCount: 0,
    reelsCount: 0,
    productsCount: 0,
    followersCount: 0,
    followingCount: 0,
    totalLikes: 0,
  });
  const [loadingViewedUser, setLoadingViewedUser] = useState(false);
  const [allCampusUsers, setAllCampusUsers] = useState<User[]>([]);
  const [directorySearch, setDirectorySearch] = useState('');

  // Relationship states for viewing target profile
  const [isFollowing, setIsFollowing] = useState(false);
  const [isFriend, setIsFriend] = useState(false);
  const [savedProfiles, setSavedProfiles] = useState<string[]>([]);

  // Wallet System States
  const [walletData, setWalletData] = useState<any>(null);
  const [loadingWallet, setLoadingWallet] = useState(false);
  const [isTopupModalOpen, setIsTopupModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isDigitalPassModalOpen, setIsDigitalPassModalOpen] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [isLookModalOpen, setIsLookModalOpen] = useState(false);

  // Look / Customization states
  const [bannerStyle, setBannerStyle] = useState<string>('emerald-mesh');
  const [customBannerUrl, setCustomBannerUrl] = useState<string>('');
  const [selectedFrame, setSelectedFrame] = useState<string>('emerald');
  const [tagline, setTagline] = useState<string>('Building Future Systems & Campus Innovation');
  const [pronouns, setPronouns] = useState<string>('he/him');
  const [gpa, setGpa] = useState<string>('3.82');

  // Privacy toggles state
  const [privacyGpa, setPrivacyGpa] = useState<boolean>(true);
  const [privacyLastActive, setPrivacyLastActive] = useState<boolean>(true);
  const [privacyOnlineStatus, setPrivacyOnlineStatus] = useState<boolean>(true);
  const [privacyContactInfo, setPrivacyContactInfo] = useState<boolean>(true);
  const [privacyFriendsList, setPrivacyFriendsList] = useState<boolean>(true);

  // Pinned Highlight State
  const [pinnedItem, setPinnedItem] = useState<{
    type: 'project' | 'listing' | 'achievement';
    title: string;
    description: string;
    link?: string;
  }>({
    type: 'project',
    title: 'EUS Smart Campus Navigation Engine v2',
    description: 'Developed an offline-first interactive pathfinder for university dorms, libraries, and lecture halls.',
    link: 'https://github.com/eus-nexus/campus-nav',
  });

  const [topupAmount, setTopupAmount] = useState('500');
  const [topupMethod, setTopupMethod] = useState<'Telebirr' | 'CBE Birr' | 'CBE Bank' | 'Chapa'>('Telebirr');
  const [topupRef, setTopupRef] = useState('');
  const [submittingTopup, setSubmittingTopup] = useState(false);

  const [transferRecipient, setTransferRecipient] = useState('');
  const [transferAmount, setTransferAmount] = useState('100');
  const [transferNote, setTransferNote] = useState('');
  const [submittingTransfer, setSubmittingTransfer] = useState(false);
  const [walletTxnFilter, setWalletTxnFilter] = useState<'all' | 'orders'>('all');

  const [changeCurrentPassword, setChangeCurrentPassword] = useState('');
  const [changeNewPassword, setChangeNewPassword] = useState('');
  const [changeConfirmPassword, setChangeConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  // Load wallet data
  const loadWalletData = async (silent = false) => {
    if (!currentUser) return;
    try {
      if (!walletData && !silent) setLoadingWallet(true);
      const data = await api.getUserWallet();
      setWalletData(data);
      if (onUserUpdated && data.walletBalance !== undefined && currentUser.walletBalance !== data.walletBalance) {
        onUserUpdated({ ...currentUser, walletBalance: data.walletBalance });
      }
    } catch (err: any) {
      if (err?.message !== 'Failed to fetch' && err?.name !== 'TypeError') {
        console.error('Failed to load wallet data:', err);
      }
    } fontFinally: {
      if (!silent) setLoadingWallet(false);
    }
  };

  useEffect(() => {
    if (currentUser) {
      loadWalletData();
      const interval = setInterval(() => loadWalletData(true), 12000);
      return () => clearInterval(interval);
    }
  }, [currentUser?.id]);

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (changeNewPassword.length < 6) {
      notify('New password must be at least 6 characters long.');
      return;
    }
    if (changeNewPassword !== changeConfirmPassword) {
      notify('New passwords do not match.');
      return;
    }
    setChangingPassword(true);
    try {
      const res = await api.changePassword({
        currentPassword: changeCurrentPassword,
        newPassword: changeNewPassword,
      });
      notify(`🎉 ${res.message || 'Password changed successfully!'}`);
      setChangeCurrentPassword('');
      setChangeNewPassword('');
      setChangeConfirmPassword('');
    } catch (err: any) {
      notify(err.message || 'Failed to change password.');
    } finally {
      setChangingPassword(false);
    }
  };

  const handleTopupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(topupAmount);
    if (!num || num <= 0) {
      notify('Please enter a valid top-up amount.');
      return;
    }
    setSubmittingTopup(true);
    try {
      const res = await api.topupWallet({
        amount: num,
        method: topupMethod,
        referenceNumber: topupRef || `REF-${Math.floor(100000 + Math.random() * 900000)}`,
      });
      notify(`🎉 ${res.message || 'Top-up successful!'}`);
      setIsTopupModalOpen(false);
      setTopupRef('');
      await loadWalletData();
    } catch (err: any) {
      notify(err.message || 'Failed to complete wallet top-up.');
    } finally {
      setSubmittingTopup(false);
    }
  };

  const handleTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(transferAmount);
    if (!num || num <= 0) {
      notify('Please enter a valid transfer amount.');
      return;
    }
    if (!transferRecipient.trim()) {
      notify('Please enter a recipient student name, email, or phone.');
      return;
    }
    setSubmittingTransfer(true);
    try {
      const res = await api.transferWallet({
        recipientQuery: transferRecipient,
        amount: num,
        note: transferNote,
      });
      notify(`🎉 ${res.message || 'Transfer successful!'}`);
      setIsTransferModalOpen(false);
      setTransferRecipient('');
      setTransferNote('');
      await loadWalletData();
    } catch (err: any) {
      notify(err.message || 'Failed to transfer funds.');
    } finally {
      setSubmittingTransfer(false);
    }
  };

  const loadViewedUserData = async (targetId: string, silent = false) => {
    try {
      if (!silent && (!viewedUser || viewedUser.id !== targetId)) setLoadingViewedUser(true);
      const [usr, prods, socialProfile] = await Promise.all([
        api.getUserById(targetId),
        api.getProducts({ sellerId: targetId, adminMode: true }),
        api.getSocialProfile(targetId),
      ]);
      setViewedUser(usr);
      setViewedUserProducts(prods);
      setViewedUserPosts(socialProfile?.posts || []);
      setViewedUserReels(socialProfile?.reels || []);
      setViewedUserStats({
        postsCount: socialProfile?.posts?.length || 0,
        reelsCount: socialProfile?.reels?.length || 0,
        productsCount: prods?.length || 0,
        followersCount: socialProfile?.stats?.followersCount || 142,
        followingCount: socialProfile?.stats?.followingCount || 96,
        totalLikes: socialProfile?.stats?.totalLikes || 530,
      });
    } catch (err: any) {
      if (err?.message !== 'Failed to fetch') {
        console.error('Failed to load target user profile:', err);
      }
    } finally {
      if (!silent) setLoadingViewedUser(false);
    }
  };

  const loadDirectory = async (silent = false) => {
    try {
      const list = await api.getAllUsers();
      setAllCampusUsers(list);
    } catch (err: any) {
      if (err?.message !== 'Failed to fetch') {
        console.error('Failed to load campus users:', err);
      }
    }
  };

  useEffect(() => {
    loadDirectory();
    const interval = setInterval(() => loadDirectory(true), 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (viewingUserId && viewingUserId !== currentUser?.id) {
      loadViewedUserData(viewingUserId);
      const interval = setInterval(() => loadViewedUserData(viewingUserId, true), 15000);
      return () => clearInterval(interval);
    } else {
      setViewedUser(null);
    }
  }, [viewingUserId, currentUser?.id]);

  // Profile Edit States
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editProfileName, setEditProfileName] = useState('');
  const [editProfileEmail, setEditProfileEmail] = useState('');
  const [editProfilePhone, setEditProfilePhone] = useState('');
  const [editProfileBlock, setEditProfileBlock] = useState('');
  const [editProfileBuilding, setEditProfileBuilding] = useState('');
  const [editProfileRoom, setEditProfileRoom] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editDepartment, setEditDepartment] = useState('');
  const [editCustomStatus, setEditCustomStatus] = useState('');
  const [editAcademicYear, setEditAcademicYear] = useState<any>('Junior');
  const [editInterests, setEditInterests] = useState('');
  const [editSkills, setEditSkills] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [aiProfileEnhancing, setAiProfileEnhancing] = useState(false);
  const [editDob, setEditDob] = useState('');
  const [editShowBirthYear, setEditShowBirthYear] = useState(false);
  const [editBirthdayVisibility, setEditBirthdayVisibility] = useState<'public' | 'friends' | 'private'>('public');

  const handleAiEnhanceProfile = async () => {
    setAiProfileEnhancing(true);
    try {
      const res = await api.aiEnhanceProfile({
        name: editProfileName || currentUser?.name || 'Student',
        role: currentUser?.role || 'student',
        bio: editBio,
        department: editDepartment,
      });
      if (res.enhancedBio) setEditBio(res.enhancedBio);
      if (res.suggestedSkills && res.suggestedSkills.length > 0) {
        const existing = editInterests ? editInterests.split(',').map((s) => s?.trim()) : [];
        const merged = Array.from(new Set([...existing, ...res.suggestedSkills]));
        setEditInterests(merged.join(', '));
      }
      notify('✨ AI polished your profile bio and suggested top skills!');
    } catch (e) {
      console.error('AI Profile Enhance Error:', e);
      notify('AI Bio enhancement temporarily busy. Try again soon.');
    } finally {
      setAiProfileEnhancing(false);
    }
  };

  const handleStartEditProfile = () => {
    if (!currentUser) return;
    setEditProfileName(currentUser.name);
    setEditProfileEmail(currentUser.email);
    setEditProfilePhone(currentUser.phone);
    setEditBio(currentUser.bio || '');
    setEditDepartment(currentUser.department || 'Computer Science & Software');
    setEditCustomStatus(currentUser.customStatus || '📚 Studying at Library');
    setEditAcademicYear(currentUser.academicYear || 'Junior');
    setEditInterests(currentUser.interests ? currentUser.interests.join(', ') : 'Coding, Robotics, Football, AI');
    setEditSkills(currentUser.skills ? currentUser.skills.join(', ') : 'TypeScript, React, Python, UI/UX, Node.js');
    setEditDob(currentUser.dob || '2002-07-30');
    setEditShowBirthYear(currentUser.showBirthYear || false);
    setEditBirthdayVisibility(currentUser.birthdayVisibility || 'public');
    if (typeof currentUser.dormLocation === 'string') {
      setEditProfileBlock('A');
      setEditProfileBuilding('Main');
      setEditProfileRoom('304');
    } else {
      setEditProfileBlock(currentUser.dormLocation?.block || 'A');
      setEditProfileBuilding(currentUser.dormLocation?.building || 'Main');
      setEditProfileRoom(currentUser.dormLocation?.room || '304');
    }
    setIsEditingProfile(true);
  };

  const handleSaveProfile = async () => {
    if (!currentUser) return;

    if (!editProfileEmail.toLowerCase().endsWith('@eusnexus.com')) {
      notify('Only @eusnexus.com emails are allowed.');
      return;
    }

    const phoneDigitsOnly = editProfilePhone.replace(/\D/g, '');
    if (/[a-zA-Z]/.test(editProfilePhone) || phoneDigitsOnly.length !== 12 || !editProfilePhone.startsWith('+251')) {
      notify('Invalid phone number. Use +251 followed by 9 digits (e.g., +251 911234567).');
      return;
    }

    setSavingProfile(true);
    try {
      const updated = await api.updateProfile({
        name: editProfileName,
        email: editProfileEmail,
        phone: editProfilePhone,
        bio: editBio,
        department: editDepartment,
        customStatus: editCustomStatus,
        academicYear: editAcademicYear,
        interests: editInterests ? editInterests.split(',').map((s) => s?.trim()) : [],
        skills: editSkills ? editSkills.split(',').map((s) => s?.trim()) : [],
        dob: editDob,
        showBirthYear: editShowBirthYear,
        birthdayVisibility: editBirthdayVisibility,
        dormLocation: {
          block: editProfileBlock,
          building: editProfileBuilding,
          room: editProfileRoom,
        },
      });
      if (onUserUpdated) onUserUpdated(updated);
      setIsEditingProfile(false);
      notify('🎉 Personal profile updated successfully!');
    } catch (err: any) {
      notify(err.message || 'Failed to update profile');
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

  useModalScrollLock(
    Boolean(
      editingProduct ||
        isAvatarModalOpen ||
        isEditingProfile ||
        isTopupModalOpen ||
        isTransferModalOpen ||
        isDigitalPassModalOpen ||
        isQrModalOpen ||
        isLookModalOpen
    )
  );

  const handleSaveAvatar = async (urlToSave?: string) => {
    const avatarUrl = urlToSave || selectedAvatar || customAvatarUrl || currentUser?.avatar;
    if (!avatarUrl || !currentUser) return;
    setSavingAvatar(true);
    try {
      const updatedUser = await api.updateProfile({ avatar: avatarUrl });
      if (onUserUpdated) onUserUpdated(updatedUser);
      stopWebcam();
      setIsAvatarModalOpen(false);
      notify('🎉 Profile picture updated successfully!');
    } catch (err) {
      console.error('Failed to update profile picture:', err);
      notify('Failed to save profile picture.');
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        notify('File size exceeds 5MB limit. Please choose a smaller image.');
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = event.target?.result as string;
        if (base64) setSelectedAvatar(base64);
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
      notify('Camera access denied or webcam unavailable.');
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
      if (myProducts.length === 0) setLoadingProducts(true);
      const items = await api.getProducts({ sellerId: currentUser.id, adminMode: true });
      setMyProducts(items.filter((i) => i));
    } catch (err) {
      console.error('Failed to load my products:', err);
    } finally {
      setLoadingProducts(false);
    }
  };

  const loadPurchasedOrders = async () => {
    if (!currentUser) return;
    try {
      if (purchasedOrders.length === 0) setLoadingOrders(true);
      const orders = await api.getOrders();
      setPurchasedOrders(orders.filter((o) => o && o.buyerId === currentUser.id));
    } catch (err) {
      console.error('Failed to load purchased orders:', err);
    } finally {
      setLoadingOrders(false);
    }
  };

  useEffect(() => {
    loadMyProducts();
    loadPurchasedOrders();
  }, [currentUser?.id]);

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
      notify('Listing updated! It has been submitted for Admin Approval.');
      setEditingProduct(null);
      await loadMyProducts();
    } catch (err) {
      console.error('Failed to update product:', err);
      notify('Failed to update product. Please try again.');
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

  // Calculate completion percentage
  const completionPercentage = useMemo(() => {
    if (!currentUser) return 0;
    let score = 40; // Base creation score
    if (currentUser.avatar) score += 10;
    if (currentUser.bio && currentUser.bio.length > 10) score += 15;
    if (currentUser.department) score += 10;
    if (currentUser.interests && currentUser.interests.length > 0) score += 15;
    if (currentUser.phone) score += 10;
    return Math.min(100, score);
  }, [currentUser]);

  // Loading state when viewing another user's profile
  if (loadingViewedUser && !viewedUser) {
    return (
      <div className="py-24 text-center space-y-4 max-w-2xl mx-auto">
        <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-zinc-400 font-medium text-[15px]">Loading student profile & portfolio...</p>
      </div>
    );
  }

  // PUBLIC PORTFOLIO VIEW (When viewing another campus user)
  if (viewedUser) {
    const isTargetFollowing = isFollowing;
    return (
      <div className="max-w-4xl mx-auto space-y-6 pb-24 md:pb-8 text-zinc-100 animate-fade-in">
        {/* Sticky Back & Actions Bar */}
        <div className="p-4 flex items-center justify-between bg-zinc-950/90 backdrop-blur-md border border-zinc-800 rounded-2xl sticky top-2 z-30 shadow-level-1">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setViewedUser(null);
                if (onClearViewingUser) onClearViewingUser();
                onNavigate('home');
              }}
              className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-xl transition-colors flex items-center gap-1.5 text-[14px] font-bold"
            >
              <span className="material-symbols-outlined text-[20px]">arrow_back</span>
              <span>Back</span>
            </button>
            <div>
              <h2 className="font-extrabold text-white text-[16px] flex items-center gap-1.5">
                <span>{viewedUser.name}</span>
                {viewedUser.verified && <span className="material-symbols-outlined text-emerald-400 text-[16px]">verified</span>}
              </h2>
              <p className="text-[11px] text-zinc-400 font-medium">{viewedUser.department || 'Computer Science'} • {viewedUser.academicYear || 'Year 3'}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setIsFollowing(!isFollowing);
                api.followUser(viewedUser.id).then(() => loadViewedUserData(viewedUser.id, true));
              }}
              className={`px-4 py-2 rounded-xl text-[13px] font-bold transition-all flex items-center gap-1.5 active-press ${
                isTargetFollowing
                  ? 'bg-zinc-800 text-zinc-300 border border-zinc-700'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white emerald-glow'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">{isTargetFollowing ? 'check' : 'person_add'}</span>
              <span>{isTargetFollowing ? 'Following' : 'Follow'}</span>
            </button>

            {onStartChatWithUser && (
              <button
                onClick={() => onStartChatWithUser(viewedUser)}
                className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-emerald-400 border border-zinc-700 rounded-xl text-[13px] font-bold transition-all flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">chat</span>
                <span className="hidden sm:inline">Message</span>
              </button>
            )}

            <button
              onClick={() => setIsQrModalOpen(true)}
              className="p-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-xl border border-zinc-800 transition-colors"
              title="Share Profile"
            >
              <span className="material-symbols-outlined text-[18px]">qr_code_2</span>
            </button>
          </div>
        </div>

        <CreatorProfile
          user={viewedUser}
          stats={viewedUserStats}
          posts={viewedUserPosts}
          reels={viewedUserReels}
          products={viewedUserProducts}
          bookmarks={[]}
          currentUser={currentUser}
          onFollow={() => {
            api.followUser(viewedUser.id).then(() => loadViewedUserData(viewedUser.id, true));
          }}
          onMessage={() => onStartChatWithUser?.(viewedUser)}
          onEdit={handleStartEditProfile}
          onSelectPost={() => onNavigate('community')}
          onSelectReel={() => onNavigate('community')}
          onSelectProduct={(p) => onSelectProduct?.(p)}
          onDeletePost={async (postId) => {
            await api.deletePost(postId);
            if (viewedUser) loadViewedUserData(viewedUser.id, true);
            notify('Post deleted successfully');
          }}
          onDeleteReel={async (reelId) => {
            await api.deleteClip(reelId);
            if (viewedUser) loadViewedUserData(viewedUser.id, true);
            notify('Clip deleted successfully');
          }}
        />
      </div>
    );
  }

  // LOGGED OUT PROMPT
  if (!currentUser) {
    return (
      <div className="space-y-6 pb-20 md:pb-8 max-w-2xl mx-auto text-zinc-100 animate-fade-in">
        <div className="bg-zinc-950 rounded-3xl p-8 sm:p-12 text-center space-y-6 border border-zinc-800 shadow-2xl relative overflow-hidden">
          <div className="w-20 h-20 rounded-3xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto shadow-inner">
            <span className="material-symbols-outlined text-[44px]">account_circle</span>
          </div>
          <div className="space-y-2 max-w-md mx-auto">
            <h2 className="font-extrabold text-2xl sm:text-3xl text-zinc-100 tracking-tight">Your EUS Digital Identity</h2>
            <p className="text-[14px] text-zinc-400 leading-relaxed font-medium">
              Sign in to customize your university profile, display academic accomplishments, manage marketplace listings, and connect with peers.
            </p>
          </div>
          <button
            onClick={onOpenAuth}
            className="px-8 py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-2xl text-[15px] shadow-lg emerald-glow transition-all active-press"
          >
            Sign In to EUS NEXUS →
          </button>
        </div>
      </div>
    );
  }

  // Active frame ring style
  const activeFrameObj = AVATAR_FRAMES.find((f) => f.id === selectedFrame) || AVATAR_FRAMES[0];
  const activeBannerPreset = PRESET_BANNERS.find((b) => b.id === bannerStyle);

  return (
    <div className="space-y-6 pb-24 md:pb-8 max-w-5xl mx-auto text-zinc-100 animate-fade-in">
      {/* FLAGSHIP HERO BANNER & HEADER */}
      <div className="glass-panel rounded-3xl border border-zinc-800/80 shadow-level-2 relative overflow-hidden group">
        {/* Dynamic Cover Banner */}
        <div className="relative h-44 sm:h-56 md:h-64 w-full overflow-hidden">
          {customBannerUrl ? (
            <img src={customBannerUrl} alt="Cover Banner" className="w-full h-full object-cover" />
          ) : activeBannerPreset?.url ? (
            <img src={activeBannerPreset.url} alt="Cover Banner" className="w-full h-full object-cover" />
          ) : (
            <div className={`w-full h-full ${activeBannerPreset?.css || 'bg-gradient-to-r from-emerald-900 via-zinc-900 to-teal-950'}`} />
          )}

          <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/40 to-transparent" />

          {/* Banner Customize Trigger Button (Top Right) */}
          <div className="absolute top-4 right-4 flex items-center gap-2 z-10">
            <button
              onClick={() => setIsLookModalOpen(true)}
              className="px-3.5 py-2 bg-zinc-950/80 hover:bg-zinc-900 backdrop-blur-md text-zinc-200 text-[12px] font-extrabold rounded-xl border border-zinc-700/80 flex items-center gap-1.5 shadow-md active-press transition-all"
            >
              <span className="material-symbols-outlined text-[16px] text-emerald-400">palette</span>
              <span>Customize Look</span>
            </button>

            <button
              onClick={() => setIsQrModalOpen(true)}
              className="p-2 bg-zinc-950/80 hover:bg-zinc-900 backdrop-blur-md text-zinc-200 rounded-xl border border-zinc-700/80 shadow-md active-press transition-all"
              title="Profile Share QR"
            >
              <span className="material-symbols-outlined text-[18px]">qr_code_2</span>
            </button>
          </div>

          {/* EUS ID & University Tag (Top Left) */}
          <div className="absolute top-4 left-4 flex items-center gap-2 z-10">
            <span className="px-3 py-1 bg-zinc-950/80 backdrop-blur-md text-emerald-400 text-[11px] font-black rounded-xl border border-emerald-500/30 font-mono tracking-wider shadow-md">
              ID: EUS-{(currentUser.id || '9842').substring(0, 6).toUpperCase()}
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 px-3 py-1 bg-zinc-950/80 backdrop-blur-md text-zinc-300 text-[11px] font-bold rounded-xl border border-zinc-800">
              <span className="material-symbols-outlined text-[14px] text-emerald-400">school</span>
              <span>{currentUser.university || 'Addis Ababa University'}</span>
            </span>
          </div>
        </div>

        {/* Hero Profile Details Section */}
        <div className="p-6 sm:p-8 pt-0 relative z-10 -mt-16 sm:-mt-20">
          <div className="flex flex-col md:flex-row items-center md:items-end justify-between gap-6">
            <div className="flex flex-col sm:flex-row items-center sm:items-end gap-5 text-center sm:text-left">
              {/* Avatar Container with Frame */}
              <div className="relative group/avatar shrink-0">
                <div className={`w-28 h-28 sm:w-36 sm:h-36 rounded-3xl overflow-hidden bg-zinc-900 border-4 border-zinc-950 shadow-2xl ${activeFrameObj.ringClass} transition-all duration-300`}>
                  <img src={currentUser.avatar} alt={currentUser.name} className="w-full h-full object-cover" />
                  <button
                    onClick={() => {
                      setAvatarTab('preset');
                      setIsAvatarModalOpen(true);
                    }}
                    className="absolute inset-0 bg-zinc-950/70 opacity-0 group-hover/avatar:opacity-100 transition-opacity duration-300 flex items-center justify-center backdrop-blur-sm rounded-3xl"
                  >
                    <span className="material-symbols-outlined text-zinc-100 text-[32px]">photo_camera</span>
                  </button>
                </div>

                {/* Presence Online Indicator */}
                <div className="absolute bottom-2 right-2 w-5 h-5 bg-emerald-500 border-3 border-zinc-950 rounded-full shadow-lg ring-2 ring-emerald-500/30" title="Online on EUS Campus Network" />
              </div>

              {/* Title & Badges */}
              <div className="space-y-1.5 pt-2">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <h1 className="font-black text-2xl sm:text-3xl text-zinc-100 tracking-tight">{currentUser.name}</h1>
                  <VerifiedBadge rank={currentUser.sellerRank} verified={currentUser.verified} />
                  {(currentUser.role === 'admin' || currentUser.role === 'owner') && (
                    <span className="px-2.5 py-0.5 bg-emerald-500/10 text-emerald-400 rounded-lg text-[10px] font-black border border-emerald-500/30 uppercase tracking-widest">
                      ADMIN HQ
                    </span>
                  )}
                </div>

                <p className="text-[14px] text-zinc-300 font-medium max-w-xl">{tagline}</p>

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 text-[12px] text-zinc-400 font-medium">
                  <span className="text-emerald-400 font-bold">@{currentUser.username || currentUser.name.toLowerCase().replace(/\s+/g, '')}</span>
                  <span>•</span>
                  <span>{pronouns}</span>
                  <span>•</span>
                  <span className="text-zinc-300">{currentUser.department || 'Computer Science & Software'}</span>
                  <span>•</span>
                  <span className="text-amber-300 font-bold">{currentUser.academicYear || 'Year 3 / Junior'}</span>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 shrink-0 w-full md:w-auto">
              <button
                onClick={handleStartEditProfile}
                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-[13px] font-extrabold transition-all active-press flex items-center gap-2 shadow-md emerald-glow"
              >
                <span className="material-symbols-outlined text-[18px]">edit</span>
                <span>Edit Profile</span>
              </button>

              <button
                onClick={() => setIsDigitalPassModalOpen(true)}
                className="px-4 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 rounded-xl text-[13px] font-bold transition-all active-press flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px] text-emerald-400">badge</span>
                <span>Digital Pass</span>
              </button>
            </div>
          </div>

          {/* Bio & Location info bar */}
          <div className="mt-6 pt-5 border-t border-zinc-800/80 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            <div className="md:col-span-8 space-y-1">
              <p className="text-[13px] text-zinc-300 leading-relaxed font-normal">
                {currentUser.bio || '🎓 Student passionate about software engineering, campus initiatives, and collaborative learning. Welcome to my EUS digital profile!'}
              </p>
            </div>

            <div className="md:col-span-4 flex flex-wrap md:flex-col items-start md:items-end gap-1.5 text-[12px] text-zinc-400">
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px] text-emerald-400">location_on</span>
                <span>Dorm Block {currentUser.dormLocation?.block || 'A'}, Room {currentUser.dormLocation?.room || '304'}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px] text-emerald-400">calendar_month</span>
                <span>Joined Sept 2024</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* FLAGSHIP REPUTATION & METRICS DASHBOARD */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-zinc-950 p-4 rounded-2xl border border-zinc-800/80 space-y-1 shadow-sm hover:border-emerald-500/30 transition-colors">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-500">Profile Views</p>
          <p className="text-xl font-black text-white">1,420</p>
          <p className="text-[10px] text-emerald-400 font-bold">+18% this month</p>
        </div>

        <div className="bg-zinc-950 p-4 rounded-2xl border border-zinc-800/80 space-y-1 shadow-sm hover:border-emerald-500/30 transition-colors">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-500">Followers</p>
          <p className="text-xl font-black text-white">{myStats.followersCount}</p>
          <p className="text-[10px] text-zinc-400">Campus Peers</p>
        </div>

        <div className="bg-zinc-950 p-4 rounded-2xl border border-zinc-800/80 space-y-1 shadow-sm hover:border-emerald-500/30 transition-colors">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-500">Marketplace Sales</p>
          <p className="text-xl font-black text-emerald-400">{(walletData?.sellerWallet?.totalEarnings || 0).toLocaleString()} <span className="text-[10px] text-zinc-400">ETB</span></p>
          <p className="text-[10px] text-zinc-400">{currentUser.completedOrders || 5} Items Sold</p>
        </div>

        <div className="bg-zinc-950 p-4 rounded-2xl border border-zinc-800/80 space-y-1 shadow-sm hover:border-emerald-500/30 transition-colors">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-500">Study Streak</p>
          <p className="text-xl font-black text-amber-400">14 Days 🔥</p>
          <p className="text-[10px] text-zinc-400">Active Learning</p>
        </div>

        <div className="bg-zinc-950 p-4 rounded-2xl border border-zinc-800/80 space-y-1 shadow-sm hover:border-emerald-500/30 transition-colors">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-500">Reputation Score</p>
          <p className="text-xl font-black text-cyan-400">{currentUser.trustScore || 96} / 100</p>
          <p className="text-[10px] text-emerald-400 font-bold">Trusted Peer</p>
        </div>

        <div className="bg-zinc-950 p-4 rounded-2xl border border-zinc-800/80 space-y-1 shadow-sm hover:border-emerald-500/30 transition-colors">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-zinc-500">Badges Unlocked</p>
          <p className="text-xl font-black text-purple-400">8 Badges 🏆</p>
          <p className="text-[10px] text-zinc-400">Verified Credentials</p>
        </div>
      </div>

      {/* PROFILE COMPLETION WIDGET */}
      {completionPercentage < 100 && (
        <div className="bg-gradient-to-r from-emerald-950/40 via-zinc-950 to-zinc-950 border border-emerald-500/30 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-md">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-black text-[16px] shrink-0">
              {completionPercentage}%
            </div>
            <div>
              <h3 className="font-extrabold text-[15px] text-white">Complete Your Flagship Identity</h3>
              <p className="text-[12px] text-zinc-400">Profiles with high completion get 3x more campus networking & marketplace inquiries.</p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={handleAiEnhanceProfile}
              disabled={aiProfileEnhancing}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[12px] rounded-xl transition-all shadow-sm flex items-center gap-1.5 shrink-0"
            >
              <span className="material-symbols-outlined text-[16px]">{aiProfileEnhancing ? 'sync' : 'auto_awesome'}</span>
              <span>{aiProfileEnhancing ? 'AI Polishing...' : 'AI Enhance Profile'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 2026-2027 RESPONSIVE CONTENT TAB NAVIGATION */}
      <div className="flex border-b border-zinc-800 gap-2 sm:gap-4 overflow-x-auto no-scrollbar pt-2">
        {[
          { id: 'overview', label: 'Overview', icon: 'grid_view' },
          { id: 'activity', label: 'Activity Timeline', icon: 'timeline' },
          { id: 'workspace', label: 'Academic Identity', icon: 'school' },
          { id: 'achievements', label: 'Achievements', icon: 'workspace_premium' },
          { id: 'portfolio', label: 'Portfolio & Skills', icon: 'folder_special' },
          { id: 'marketplace', label: `My Storefront (${myProducts.length})`, icon: 'storefront' },
          { id: 'orders', label: `Orders (${purchasedOrders.length})`, icon: 'shopping_bag' },
          { id: 'social', label: 'Social & Directory', icon: 'group' },
          { id: 'wallet', label: 'Sales Wallet', icon: 'monitoring' },
          { id: 'birthday', label: 'Birthday Wall 🎂', icon: 'cake' },
          { id: 'settings', label: 'Preferences & Privacy', icon: 'settings' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setProfileMainTab(tab.id as any)}
            className={`pb-3 font-extrabold text-[13px] sm:text-[14px] flex items-center gap-2 relative transition-all whitespace-nowrap px-1 ${
              profileMainTab === tab.id ? 'text-emerald-400 border-b-2 border-emerald-400' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">{tab.icon}</span>
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* TAB CONTENT SECTIONS */}

      {/* OVERVIEW TAB */}
      {profileMainTab === 'overview' && (
        <div className="space-y-6">
          {/* Pinned Highlight Section */}
          <div className="bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950 rounded-2xl p-5 border border-emerald-500/30 shadow-md space-y-3 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-amber-400 text-[20px]">push_pin</span>
                <span className="text-[11px] font-black uppercase tracking-widest text-amber-400">Featured Highlight</span>
              </div>
              <span className="text-[11px] font-bold text-zinc-500">Pinned by Student</span>
            </div>

            <h3 className="font-extrabold text-[17px] text-white">{pinnedItem.title}</h3>
            <p className="text-[13px] text-zinc-300 leading-relaxed font-medium">{pinnedItem.description}</p>

            {pinnedItem.link && (
              <a
                href={pinnedItem.link}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-[12px] font-bold text-emerald-400 hover:underline pt-1"
              >
                <span>Explore Project Repository</span>
                <span className="material-symbols-outlined text-[14px]">open_in_new</span>
              </a>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Identity Cards: Academic & Workspace Identity */}
            <div className="bg-zinc-950 rounded-2xl p-6 border border-zinc-800 space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-zinc-800">
                <span className="material-symbols-outlined text-emerald-400 text-[22px]">school</span>
                <h3 className="font-extrabold text-[16px] text-white">Academic Identity</h3>
              </div>

              <div className="space-y-3 text-[13px]">
                <div className="flex justify-between items-center py-1.5 border-b border-zinc-900">
                  <span className="text-zinc-400 font-medium">University</span>
                  <span className="font-bold text-zinc-200">{currentUser.university || 'Addis Ababa University'}</span>
                </div>
                <div className="flex justify-between items-center py-1.5 border-b border-zinc-900">
                  <span className="text-zinc-400 font-medium">Department</span>
                  <span className="font-bold text-zinc-200">{currentUser.department || 'Computer Science & Software'}</span>
                </div>
                <div className="flex justify-between items-center py-1.5 border-b border-zinc-900">
                  <span className="text-zinc-400 font-medium">Academic Year</span>
                  <span className="font-bold text-amber-400">{currentUser.academicYear || 'Year 3 / Junior'}</span>
                </div>
                <div className="flex justify-between items-center py-1.5 border-b border-zinc-900">
                  <span className="text-zinc-400 font-medium">Current Semester</span>
                  <span className="font-bold text-emerald-400">Semester II (2026)</span>
                </div>

                {privacyGpa && (
                  <div className="flex justify-between items-center py-1.5">
                    <span className="text-zinc-400 font-medium">Cumulative GPA</span>
                    <span className="font-black text-white bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/30">
                      {gpa} / 4.00
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Identity Cards: Skills & Interests */}
            <div className="bg-zinc-950 rounded-2xl p-6 border border-zinc-800 space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-zinc-800">
                <span className="material-symbols-outlined text-emerald-400 text-[22px]">psychology</span>
                <h3 className="font-extrabold text-[16px] text-white">Skills & Interests</h3>
              </div>

              <div className="space-y-4">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400 mb-2">Technical Skills</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(currentUser.skills && currentUser.skills.length > 0
                      ? currentUser.skills
                      : ['TypeScript', 'React.js', 'Python', 'Machine Learning', 'Node.js', 'Tailwind CSS']
                    ).map((skill) => (
                      <span
                        key={skill}
                        className="px-2.5 py-1 bg-zinc-900 border border-zinc-800 rounded-lg text-[12px] font-semibold text-emerald-300"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-400 mb-2">Campus Interests</p>
                  <div className="flex flex-wrap gap-1.5">
                    {(currentUser.interests && currentUser.interests.length > 0
                      ? currentUser.interests
                      : ['Robotics Club', 'Open Source', 'Hackathons', 'Football', 'AI Research']
                    ).map((interest) => (
                      <span
                        key={interest}
                        className="px-2.5 py-1 bg-emerald-950/40 border border-emerald-500/20 rounded-lg text-[12px] font-semibold text-emerald-400"
                      >
                        #{interest}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ACTIVITY TIMELINE TAB */}
      {profileMainTab === 'activity' && (
        <div className="bg-zinc-950 rounded-2xl p-6 border border-zinc-800 space-y-4">
          <div className="flex justify-between items-center pb-3 border-b border-zinc-800">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-emerald-400 text-[22px]">timeline</span>
              <h3 className="font-extrabold text-[18px] text-white">Personal Activity Timeline</h3>
            </div>
            <span className="text-[12px] text-zinc-400 font-medium">Recent platform actions</span>
          </div>

          <div className="space-y-4 pt-2">
            {[
              {
                icon: 'campaign',
                title: 'Published a Community Discussion',
                desc: 'Shared insights on Machine Learning project setup for CS Year 3 students.',
                time: '2 hours ago',
                color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
              },
              {
                icon: 'storefront',
                title: 'Listed new item on EUS Marketplace',
                desc: 'Engineering Math Textbook 4th Edition • 450 ETB',
                time: 'Yesterday',
                color: 'text-amber-400 bg-amber-500/10 border-amber-500/30',
              },
              {
                icon: 'workspace_premium',
                title: 'Earned Verified Scholar Badge',
                desc: 'Achieved high participation score in Workspace HQ digital notebook.',
                time: '3 days ago',
                color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30',
              },
            ].map((act, i) => (
              <div key={i} className="flex items-start gap-3.5 p-3.5 bg-zinc-900/60 rounded-xl border border-zinc-800">
                <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${act.color}`}>
                  <span className="material-symbols-outlined text-[18px]">{act.icon}</span>
                </div>
                <div className="flex-1">
                  <div className="flex justify-between items-center">
                    <h4 className="font-bold text-[14px] text-zinc-100">{act.title}</h4>
                    <span className="text-[11px] text-zinc-500">{act.time}</span>
                  </div>
                  <p className="text-[12px] text-zinc-400 mt-0.5">{act.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* WORKSPACE & ACADEMIC IDENTITY TAB */}
      {profileMainTab === 'workspace' && (
        <div className="bg-zinc-950 rounded-2xl p-6 border border-zinc-800 space-y-6">
          <div className="flex justify-between items-center pb-3 border-b border-zinc-800">
            <div>
              <h3 className="font-extrabold text-[18px] text-white">Workspace HQ Academic Profile</h3>
              <p className="text-[12px] text-zinc-400">Integrated academic credentials & research participation</p>
            </div>
            <button
              onClick={() => onNavigate('workspace')}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[12px] font-bold rounded-xl transition-all"
            >
              Go to Workspace HQ →
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-zinc-900 p-4 rounded-xl border border-zinc-800 space-y-1">
              <p className="text-[11px] font-extrabold text-zinc-400 uppercase">Enrolled Courses</p>
              <p className="text-xl font-black text-white">6 Active Courses</p>
              <p className="text-[11px] text-emerald-400">CS 301, CS 304, SE 310, MATH 202</p>
            </div>

            <div className="bg-zinc-900 p-4 rounded-xl border border-zinc-800 space-y-1">
              <p className="text-[11px] font-extrabold text-zinc-400 uppercase">Research Papers</p>
              <p className="text-xl font-black text-amber-400">2 Co-Authored</p>
              <p className="text-[11px] text-zinc-400">Distributed Systems & AI</p>
            </div>

            <div className="bg-zinc-900 p-4 rounded-xl border border-zinc-800 space-y-1">
              <p className="text-[11px] font-extrabold text-zinc-400 uppercase">Project Hub</p>
              <p className="text-xl font-black text-cyan-400">8 Completed</p>
              <p className="text-[11px] text-zinc-400">Software Engineering Lab</p>
            </div>
          </div>
        </div>
      )}

      {/* ACHIEVEMENTS TAB */}
      {profileMainTab === 'achievements' && (
        <div className="bg-zinc-950 rounded-2xl p-6 border border-zinc-800 space-y-4">
          <div className="flex justify-between items-center pb-3 border-b border-zinc-800">
            <h3 className="font-extrabold text-[18px] text-white">Achievement Gallery & Medals</h3>
            <span className="text-[12px] font-bold text-emerald-400">8 Unlocked</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2">
            {[
              { name: 'Top Campus Seller', icon: 'workspace_premium', color: 'text-amber-400 bg-amber-500/10 border-amber-500/30', tier: 'Gold' },
              { name: 'Academic Scholar', icon: 'school', color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30', tier: 'Platinum' },
              { name: 'Community Leader', icon: 'groups', color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30', tier: 'Silver' },
              { name: 'Verified Member', icon: 'verified', color: 'text-purple-400 bg-purple-500/10 border-purple-500/30', tier: 'Official' },
            ].map((ach, i) => (
              <div key={i} className="p-4 bg-zinc-900 rounded-2xl border border-zinc-800 text-center space-y-2">
                <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center mx-auto ${ach.color}`}>
                  <span className="material-symbols-outlined text-[24px]">{ach.icon}</span>
                </div>
                <p className="font-bold text-[13px] text-zinc-100">{ach.name}</p>
                <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 inline-block">
                  {ach.tier}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PORTFOLIO TAB */}
      {profileMainTab === 'portfolio' && (
        <div className="bg-zinc-950 rounded-2xl p-6 border border-zinc-800 space-y-4">
          <div className="flex justify-between items-center pb-3 border-b border-zinc-800">
            <h3 className="font-extrabold text-[18px] text-white">Portfolio & Showcase Projects</h3>
            <button className="px-3.5 py-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-zinc-200 text-[12px] font-bold rounded-xl transition-all">
              + Add Project
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 bg-zinc-900 rounded-xl border border-zinc-800 space-y-2">
              <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[10px] font-extrabold uppercase rounded">Full-Stack App</span>
              <h4 className="font-extrabold text-[15px] text-white">EUS Campus Delivery Pathfinder</h4>
              <p className="text-[12px] text-zinc-400">Real-time dorm delivery optimization tool built with React, TypeScript, and Express.</p>
            </div>

            <div className="p-4 bg-zinc-900 rounded-xl border border-zinc-800 space-y-2">
              <span className="px-2 py-0.5 bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 text-[10px] font-extrabold uppercase rounded">AI Model</span>
              <h4 className="font-extrabold text-[15px] text-white">Academic Paper Summarizer</h4>
              <p className="text-[12px] text-zinc-400">AI-powered engine parsing engineering lecture notes into quick revision flashcards.</p>
            </div>
          </div>
        </div>
      )}

      {/* MY STOREFRONT TAB */}
      {profileMainTab === 'marketplace' && (
        <div className="bg-zinc-950 rounded-2xl p-6 shadow-level-1 border border-zinc-800 space-y-4">
          <div className="flex justify-between items-center pb-2 border-b border-zinc-800">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-emerald-400 text-[20px]">storefront</span>
              <h2 className="font-bold text-[18px] text-zinc-100">Manage My Selling Items</h2>
            </div>
            <button
              onClick={() => onNavigate('sell')}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[12px] rounded-xl transition-colors flex items-center gap-1 shadow-sm"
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
            <div className="p-8 text-center text-zinc-400 bg-zinc-900/50 rounded-xl border border-zinc-800 space-y-2">
              <p className="font-semibold text-[14px]">You have no active or pending product listings.</p>
              <button onClick={() => onNavigate('sell')} className="text-emerald-400 font-bold text-[13px] hover:underline">
                Post an item for sale on EUS Market →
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
                    <img src={p.photos[0]} alt={p.name} className="w-14 h-14 rounded-lg object-cover border border-zinc-800" />
                    <div>
                      <h3 className="font-bold text-[14px] text-zinc-100">{p.name}</h3>
                      <p className="text-[12px] text-zinc-400">
                        {p.category} • {p.price.toLocaleString()} ETB
                      </p>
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
      )}

      {/* ORDERS TAB */}
      {profileMainTab === 'orders' && (
        <div className="bg-zinc-950 rounded-2xl p-6 shadow-level-1 border border-zinc-800 space-y-4">
          <div className="flex justify-between items-center pb-2 border-b border-zinc-800">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-emerald-400 text-[20px]">shopping_bag</span>
              <h2 className="font-bold text-[18px] text-zinc-100">My Purchased History</h2>
            </div>
          </div>

          {loadingOrders ? (
            <div className="py-10 text-center">
              <div className="w-8 h-8 border-3 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              <p className="text-zinc-400 text-[13px]">Loading purchase history...</p>
            </div>
          ) : purchasedOrders.length === 0 ? (
            <div className="p-8 text-center text-zinc-400 bg-zinc-900/50 rounded-xl border border-zinc-800 space-y-2">
              <p className="font-semibold text-[14px]">You haven't purchased anything yet.</p>
              <button onClick={() => onNavigate('search')} className="text-emerald-400 font-bold text-[13px] hover:underline">
                Browse items on campus marketplace →
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {purchasedOrders.map((order) => (
                <div key={order.id} className="p-3.5 bg-zinc-900 rounded-xl border border-zinc-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img src={order.productPhoto} alt={order.productName} className="w-14 h-14 rounded-lg object-cover border border-zinc-800" />
                    <div>
                      <h3 className="font-bold text-[14px] text-zinc-100">{order.productName}</h3>
                      <p className="text-[12px] text-zinc-400">
                        Seller: {order.sellerName} • {order.price.toLocaleString()} ETB
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 bg-emerald-500/10 text-emerald-400 text-[11px] font-bold rounded-lg border border-emerald-500/30">
                    {order.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SOCIAL TAB */}
      {profileMainTab === 'social' && currentUser && (
        <CreatorProfile
          user={currentUser}
          stats={myStats}
          posts={myPosts}
          reels={myReels}
          products={myProducts}
          bookmarks={[]}
          currentUser={currentUser}
          onFollow={() => {}}
          onMessage={() => {}}
          onEdit={handleStartEditProfile}
          onSelectPost={() => onNavigate('community')}
          onSelectReel={() => onNavigate('community')}
          onSelectProduct={(p) => onSelectProduct?.(p)}
          onDeletePost={async (postId) => {
            await api.deletePost(postId);
            loadMySocialData();
            notify('Post deleted successfully');
          }}
          onDeleteReel={async (reelId) => {
            await api.deleteClip(reelId);
            loadMySocialData();
            notify('Clip deleted successfully');
          }}
        />
      )}

      {/* WALLET TAB */}
      {profileMainTab === 'wallet' && (
        <div className="space-y-6">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-zinc-900 via-emerald-950 to-zinc-950 p-6 sm:p-7 border border-emerald-500/30 shadow-2xl space-y-6 group">
            <div className="flex items-center justify-between relative z-10">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 bg-emerald-500/10 rounded-xl border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
                  <span className="material-symbols-outlined text-[20px]">monitoring</span>
                </div>
                <div>
                  <h3 className="font-extrabold text-[15px] text-zinc-100">Sales & Services Earnings Ledger</h3>
                  <p className="text-[11px] text-zinc-400">Calculated automatically from your successful sales & completed campus jobs</p>
                </div>
              </div>
            </div>

            <div className="relative z-10 space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <span>Net Earnings from Successful Sales</span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              </p>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl sm:text-4xl font-black text-white tracking-tight">
                  {(walletData?.walletBalance ?? currentUser.walletBalance ?? 0).toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
                <span className="text-lg font-black text-emerald-400">ETB</span>
              </div>
            </div>

            <div className="flex gap-2 pt-2 relative z-10">
              <button
                onClick={() => setIsTopupModalOpen(true)}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[12px] rounded-xl transition-all shadow-md active-press flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">add_card</span>
                <span>Top Up Wallet</span>
              </button>

              <button
                onClick={() => setIsTransferModalOpen(true)}
                className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 border border-zinc-700 font-bold text-[12px] rounded-xl transition-all active-press flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px] text-emerald-400">send_money</span>
                <span>Student Transfer</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BIRTHDAY WALL TAB */}
      {profileMainTab === 'birthday' && currentUser && (
        <BirthdayWall userId={currentUser.id} currentUser={currentUser} onRefreshUser={() => loadMySocialData()} />
      )}

      {/* SETTINGS & PRIVACY TAB */}
      {profileMainTab === 'settings' && (
        <div className="space-y-6">
          <div className="bg-zinc-950 rounded-2xl p-6 shadow-level-1 border border-zinc-800 space-y-4">
            <h2 className="font-bold text-[18px] text-zinc-100 pb-2 border-b border-zinc-800">Privacy & Visibility Controls</h2>

            <div className="space-y-3">
              {[
                { label: 'Display GPA on Public Profile', state: privacyGpa, setter: setPrivacyGpa },
                { label: 'Show Online Status Dot', state: privacyOnlineStatus, setter: setPrivacyOnlineStatus },
                { label: 'Show Last Active Indicator', state: privacyLastActive, setter: setPrivacyLastActive },
                { label: 'Allow Peers to View Friends List', state: privacyFriendsList, setter: setPrivacyFriendsList },
              ].map((setting, idx) => (
                <div key={idx} className="flex justify-between items-center py-2.5 border-b border-zinc-900">
                  <span className="text-[13px] font-semibold text-zinc-300">{setting.label}</span>
                  <button
                    onClick={() => setting.setter(!setting.state)}
                    className={`w-12 h-6 rounded-full p-1 transition-colors flex items-center ${
                      setting.state ? 'bg-emerald-600 justify-end' : 'bg-zinc-800 justify-start'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-zinc-950 rounded-2xl p-6 shadow-level-1 border border-zinc-800 space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-zinc-800">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                <span className="material-symbols-outlined">lock_reset</span>
              </div>
              <div>
                <h2 className="font-bold text-[18px] text-zinc-100">Change Account Password</h2>
                <p className="text-[12px] text-zinc-400">Update your secure login password anytime from your profile</p>
              </div>
            </div>

            <form onSubmit={handleChangePasswordSubmit} className="space-y-4 max-w-lg">
              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">New Password (at least 6 characters)</label>
                <input
                  type="password"
                  value={changeNewPassword}
                  onChange={(e) => setChangeNewPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-4 py-2.5 text-[14px] text-zinc-100 outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">Confirm New Password</label>
                <input
                  type="password"
                  value={changeConfirmPassword}
                  onChange={(e) => setChangeConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-4 py-2.5 text-[14px] text-zinc-100 outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              <button
                type="submit"
                disabled={changingPassword}
                className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-[14px] transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {changingPassword ? 'Updating Password...' : 'Save New Password'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* QR CODE SHARE MODAL */}
      {isQrModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6 sm:p-8 max-w-md w-full space-y-6 text-center relative shadow-2xl">
            <button
              onClick={() => setIsQrModalOpen(false)}
              className="absolute top-4 right-4 p-2 text-zinc-400 hover:text-white rounded-full bg-zinc-900"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>

            <div className="space-y-1">
              <h3 className="font-black text-xl text-white">Share EUS Profile</h3>
              <p className="text-[13px] text-zinc-400">Scan QR Code or copy share link for quick networking</p>
            </div>

            {/* Generated QR Card */}
            <div className="bg-white p-6 rounded-2xl w-56 h-56 mx-auto flex flex-col items-center justify-center shadow-lg border border-zinc-200">
              <svg className="w-full h-full text-zinc-950" viewBox="0 0 100 100">
                <rect x="10" y="10" width="25" height="25" fill="black" />
                <rect x="15" y="15" width="15" height="15" fill="white" />
                <rect x="18" y="18" width="9" height="9" fill="black" />
                <rect x="65" y="10" width="25" height="25" fill="black" />
                <rect x="70" y="15" width="15" height="15" fill="white" />
                <rect x="73" y="18" width="9" height="9" fill="black" />
                <rect x="10" y="65" width="25" height="25" fill="black" />
                <rect x="15" y="70" width="15" height="15" fill="white" />
                <rect x="18" y="73" width="9" height="9" fill="black" />
                <rect x="45" y="45" width="10" height="10" fill="black" />
                <rect x="40" y="20" width="15" height="5" fill="black" />
                <rect x="60" y="65" width="15" height="15" fill="black" />
              </svg>
            </div>

            <p className="font-mono text-[12px] text-emerald-400 bg-zinc-900 py-2 rounded-xl border border-zinc-800">
              https://eusnexus.com/user/{currentUser.id}
            </p>

            <button
              onClick={() => {
                navigator.clipboard.writeText(`https://eusnexus.com/user/${currentUser.id}`);
                notify('Copied profile link to clipboard!');
              }}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-[14px] rounded-2xl transition-all shadow-md active-press"
            >
              Copy Profile Link
            </button>
          </div>
        </div>
      )}

      {/* LOOK CUSTOMIZATION MODAL */}
      {isLookModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6 max-w-lg w-full space-y-5 relative shadow-2xl">
            <div className="flex justify-between items-center pb-3 border-b border-zinc-800">
              <h3 className="font-extrabold text-lg text-white">Customize Profile Visuals</h3>
              <button onClick={() => setIsLookModalOpen(false)} className="p-1.5 text-zinc-400 hover:text-white rounded-full">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {/* Banner Selector */}
            <div className="space-y-2">
              <label className="block text-[12px] font-extrabold uppercase text-zinc-400">Cover Banner Theme</label>
              <div className="grid grid-cols-3 gap-2">
                {PRESET_BANNERS.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => {
                      setBannerStyle(b.id);
                      setCustomBannerUrl('');
                    }}
                    className={`h-16 rounded-xl border p-2 flex items-end font-bold text-[10px] text-white overflow-hidden transition-all ${
                      bannerStyle === b.id && !customBannerUrl ? 'border-emerald-400 ring-2 ring-emerald-400/30' : 'border-zinc-800'
                    } ${b.css || 'bg-zinc-900'}`}
                  >
                    <span>{b.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Avatar Frame Selector */}
            <div className="space-y-2">
              <label className="block text-[12px] font-extrabold uppercase text-zinc-400">Avatar Frame Effect</label>
              <div className="grid grid-cols-2 gap-2">
                {AVATAR_FRAMES.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setSelectedFrame(f.id)}
                    className={`p-3 rounded-xl border text-left text-[12px] font-bold transition-all ${
                      selectedFrame === f.id ? 'bg-zinc-900 border-emerald-400 text-emerald-400' : 'bg-zinc-900/50 border-zinc-800 text-zinc-300'
                    }`}
                  >
                    {f.name}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={() => {
                setIsLookModalOpen(false);
                notify('Saved custom profile visual theme!');
              }}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-[14px] rounded-xl shadow-md"
            >
              Done Customizing
            </button>
          </div>
        </div>
      )}

      {/* EDIT PROFILE MODAL */}
      {isEditingProfile && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6 sm:p-8 max-w-xl w-full space-y-5 my-auto shadow-2xl relative">
            <div className="flex justify-between items-center pb-3 border-b border-zinc-800">
              <h3 className="font-extrabold text-xl text-white">Edit Student Profile</h3>
              <button onClick={() => setIsEditingProfile(false)} className="p-1.5 text-zinc-400 hover:text-white rounded-full">
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="space-y-4 text-[13px]">
              <div>
                <label className="block text-zinc-400 font-bold mb-1">Full Name</label>
                <input
                  type="text"
                  value={editProfileName}
                  onChange={(e) => setEditProfileName(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-4 py-2.5 text-white outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-zinc-400 font-bold mb-1">Short Bio</label>
                <textarea
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  rows={3}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-xl p-3 text-white outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={handleAiEnhanceProfile}
                  disabled={aiProfileEnhancing}
                  className="mt-1 text-emerald-400 text-[12px] font-bold hover:underline flex items-center gap-1"
                >
                  <span className="material-symbols-outlined text-[14px]">auto_awesome</span>
                  <span>{aiProfileEnhancing ? 'Enhancing with AI...' : 'AI Bio Polish & Skill Recommender'}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 font-bold mb-1">Department</label>
                  <input
                    type="text"
                    value={editDepartment}
                    onChange={(e) => setEditDepartment(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-4 py-2 text-white outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-zinc-400 font-bold mb-1">Academic Year</label>
                  <select
                    value={editAcademicYear}
                    onChange={(e) => setEditAcademicYear(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-4 py-2 text-white outline-none focus:border-emerald-500"
                  >
                    <option value="Freshman">Freshman</option>
                    <option value="Sophomore">Sophomore</option>
                    <option value="Junior">Junior</option>
                    <option value="Senior">Senior</option>
                    <option value="Postgraduate">Postgraduate</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-zinc-400 font-bold mb-1">Skills (comma separated)</label>
                <input
                  type="text"
                  value={editSkills}
                  onChange={(e) => setEditSkills(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-4 py-2 text-white outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex gap-3 pt-3">
              <button onClick={() => setIsEditingProfile(false)} className="flex-1 py-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 font-bold rounded-xl">
                Cancel
              </button>
              <button
                onClick={handleSaveProfile}
                disabled={savingProfile}
                className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-xl shadow-md"
              >
                {savingProfile ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOPUP & TRANSFER MODALS */}
      {isTopupModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6 max-w-md w-full space-y-4">
            <h3 className="font-extrabold text-lg text-white">Top Up EUS Wallet</h3>
            <form onSubmit={handleTopupSubmit} className="space-y-3">
              <input
                type="number"
                value={topupAmount}
                onChange={(e) => setTopupAmount(e.target.value)}
                placeholder="Amount in ETB"
                className="w-full bg-zinc-900 border border-zinc-700 rounded-xl p-3 text-white"
              />
              <button type="submit" disabled={submittingTopup} className="w-full py-3 bg-emerald-600 text-white font-bold rounded-xl">
                {submittingTopup ? 'Processing...' : 'Confirm Top Up'}
              </button>
            </form>
          </div>
        </div>
      )}

      {isTransferModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6 max-w-md w-full space-y-4">
            <h3 className="font-extrabold text-lg text-white">Transfer to Campus Peer</h3>
            <form onSubmit={handleTransferSubmit} className="space-y-3">
              <input
                type="text"
                value={transferRecipient}
                onChange={(e) => setTransferRecipient(e.target.value)}
                placeholder="Student Email or ID"
                className="w-full bg-zinc-900 border border-zinc-700 rounded-xl p-3 text-white"
              />
              <input
                type="number"
                value={transferAmount}
                onChange={(e) => setTransferAmount(e.target.value)}
                placeholder="Amount in ETB"
                className="w-full bg-zinc-900 border border-zinc-700 rounded-xl p-3 text-white"
              />
              <button type="submit" disabled={submittingTransfer} className="w-full py-3 bg-emerald-600 text-white font-bold rounded-xl">
                {submittingTransfer ? 'Sending...' : 'Send Transfer'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* DIGITAL PASS MODAL */}
      {isDigitalPassModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-gradient-to-br from-zinc-950 via-zinc-900 to-emerald-950 border-2 border-emerald-500/50 rounded-3xl p-6 max-w-sm w-full space-y-5 text-center shadow-2xl relative">
            <button onClick={() => setIsDigitalPassModalOpen(false)} className="absolute top-3 right-3 text-zinc-400 hover:text-white">
              <span className="material-symbols-outlined">close</span>
            </button>
            <div className="w-20 h-20 rounded-2xl overflow-hidden mx-auto border-2 border-emerald-400 shadow-md">
              <img src={currentUser.avatar} alt={currentUser.name} className="w-full h-full object-cover" />
            </div>
            <div>
              <h3 className="font-black text-xl text-white">{currentUser.name}</h3>
              <p className="text-[12px] text-emerald-400 font-bold">{currentUser.department || 'Computer Science'}</p>
              <p className="text-[11px] text-zinc-400">EUS ID: EUS-{(currentUser.id || '9842').substring(0, 8).toUpperCase()}</p>
            </div>
            <div className="bg-white p-3 rounded-xl mx-auto w-48">
              <div className="h-12 bg-zinc-950 flex items-center justify-center font-mono text-[10px] text-zinc-400">
                |||| | ||||| || |||||| | |||||
              </div>
            </div>
            <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest">VERIFIED EUS DIGITAL CAMPUS PASS</p>
          </div>
        </div>
      )}
    </div>
  );
};
