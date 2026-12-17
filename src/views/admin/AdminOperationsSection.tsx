import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  BarChart3,
  Check,
  Download,
  Eye,
  EyeOff,
  Film,
  KeyRound,
  Megaphone,
  Palette,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Shield,
  ShieldAlert,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
  UserCheck,
  UserX,
  Users,
  X,
} from 'lucide-react';
import {
  AdminGrowthAnalytics,
  AdminOverviewData,
  Announcement,
  CampaignSegment,
  DashboardCopyConfig,
  DashboardVideoDisplayConfig,
  DashboardVideoLibraryItem,
  DigitalTicket,
  EventItem,
  EventMemory,
  MarketingCampaign,
  PasswordRecoveryRequest,
  PlatformSettings,
  ThemePresetId,
  TicketOrder,
  User,
} from '../../types';
import { api } from '../../services/api';
import {
  formatMoney,
  formatRelativeTime,
  prepareMediaForUpload,
  resolveMediaUrl,
} from '../../lib/media';
import {
  ACCENT_SWATCHES,
  ALL_THEME_IDS,
  THEMES,
  isValidHexColor,
} from '../../lib/themes';
import { useOverlayDismiss } from '../../lib/navigation';
import { PageStage } from '../../components/MotionPrimitives';
import {
  DashboardVideoEditor,
  VideoEditorConfirmPayload,
} from '../../components/DashboardVideoEditor';
import {
  UploadProgressBar,
  UploadProgressState,
  formatUploadBytes,
} from '../../components/UploadProgressBar';

interface AdminOperationsSectionProps {
  section: 'users' | 'memories' | 'announcements' | 'analytics' | 'settings';
  currentAdminId: string;
  users: Array<User & { ordersCount: number; ticketsCount: number; totalSpent: number }>;
  events?: EventItem[];
  passwordRecoveryRequests?: PasswordRecoveryRequest[];
  onPasswordRecoveriesChange?: (next: PasswordRecoveryRequest[]) => void;
  memories: EventMemory[];
  announcements: Announcement[];
  overview: AdminOverviewData | null;
  settings: PlatformSettings;
  activePreset?: ThemePresetId;
  colorMode?: 'dark' | 'light';
  activeAccent?: string | null;
  onPreviewTheme?: (
    preset: ThemePresetId,
    mode: 'dark' | 'light',
    accent: string | null
  ) => void;
  onClearPreview?: () => void;
  onSaveThemePreferences?: (
    preset: ThemePresetId | null,
    mode: 'dark' | 'light',
    accent: string | null,
    opts?: { followPlatformDefault?: boolean }
  ) => Promise<void>;
  initialInspectUserId?: string | null;
  onClearInspectUser?: () => void;
  onRefresh: () => void;
  onSettingsUpdated: (settings: PlatformSettings) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

const DEFAULT_VIDEO_CONFIG: DashboardVideoDisplayConfig = {
  heightPreset: 'standard',
  customHeightPx: 300,
  fitMode: 'cover',
  scale: 1,
  focusX: 50,
  focusY: 50,
  opacity: 0.72,
  clipStartSec: 0,
  clipEndSec: 0,
};

export const AdminOperationsSection: React.FC<AdminOperationsSectionProps> = ({
  section,
  currentAdminId,
  users,
  events = [],
  passwordRecoveryRequests = [],
  onPasswordRecoveriesChange,
  memories,
  announcements,
  overview,
  settings,
  activePreset = 'dynamic-original',
  colorMode = 'dark',
  activeAccent = null,
  onPreviewTheme,
  onClearPreview,
  onSaveThemePreferences,
  initialInspectUserId,
  onClearInspectUser,
  onRefresh,
  onSettingsUpdated,
  onToast,
}) => {
  const [search, setSearch] = useState('');
  const [selectedUserHistory, setSelectedUserHistory] = useState<{
    user: User;
    orders: TicketOrder[];
    tickets: DigitalTicket[];
    memories: EventMemory[];
  } | null>(null);

  const [onlyReportedMemories, setOnlyReportedMemories] = useState(false);

  // Announcements & Marketing Campaigns form
  const [annTitle, setAnnTitle] = useState('');
  const [annMessage, setAnnMessage] = useState('');
  const [annPriority, setAnnPriority] = useState<'normal' | 'important' | 'urgent'>('normal');
  const [annAudience, setAnnAudience] = useState<'all' | 'specific'>('all');
  const [annSelectedUsers, setAnnSelectedUsers] = useState<string[]>([]);
  const [publishingAnn, setPublishingAnn] = useState(false);

  const [campaigns, setCampaigns] = useState<MarketingCampaign[]>([]);
  const [campTitle, setCampTitle] = useState('');
  const [campType, setCampType] = useState<MarketingCampaign['type']>('launch');
  const [campSegment, setCampSegment] = useState<CampaignSegment>('all');
  const [campInterests, setCampInterests] = useState('');
  const [campSubject, setCampSubject] = useState('');
  const [campMessage, setCampMessage] = useState('');
  const [campPromoEventId, setCampPromoEventId] = useState('');
  const [launchingCamp, setLaunchingCamp] = useState(false);

  // Growth Analytics state
  const [growthAnalytics, setGrowthAnalytics] = useState<AdminGrowthAnalytics | null>(null);
  const [loadingGrowth, setLoadingGrowth] = useState(false);

  // Settings form
  const [platformName, setPlatformName] = useState(settings.platformName);
  const [tagline, setTagline] = useState(settings.tagline);
  const [currency, setCurrency] = useState(settings.currency);
  const [supportEmail, setSupportEmail] = useState(settings.supportEmail);
  const [supportPhone, setSupportPhone] = useState(settings.supportPhone);
  const [maxTicketsPerOrder, setMaxTicketsPerOrder] = useState(String(settings.maxTicketsPerOrder));
  const [allowMemoriesUploads, setAllowMemoriesUploads] = useState(settings.allowMemoriesUploads);
  const [maintenanceMode, setMaintenanceMode] = useState(settings.maintenanceMode);
  const [defaultThemePreset, setDefaultThemePreset] = useState<ThemePresetId>(
    settings.defaultThemePreset || 'dynamic-original'
  );
  const [defaultColorMode, setDefaultColorMode] = useState<'dark' | 'light'>(
    settings.defaultColorMode || 'dark'
  );
  const [enabledThemes, setEnabledThemes] = useState<ThemePresetId[]>(
    settings.enabledThemes?.length ? settings.enabledThemes : [...ALL_THEME_IDS]
  );
  const [brandAccentColor, setBrandAccentColor] = useState(settings.brandAccentColor || '');
  const [brandLogoUrl, setBrandLogoUrl] = useState(settings.brandLogoUrl || '');
  const [heroBannerMessage, setHeroBannerMessage] = useState(settings.heroBannerMessage || '');
  const [dashboardCopy, setDashboardCopy] = useState<DashboardCopyConfig>(
    settings.dashboardCopy || {}
  );
  const [dashboardVideoEnabled, setDashboardVideoEnabled] = useState(
    settings.dashboardVideoEnabled ?? false
  );
  const [dashboardVideoUrl, setDashboardVideoUrl] = useState(settings.dashboardVideoUrl || '');
  const [dashboardVideoPosterUrl, setDashboardVideoPosterUrl] = useState(
    settings.dashboardVideoPosterUrl || ''
  );
  const [dashboardVideoConfig, setDashboardVideoConfig] = useState<DashboardVideoDisplayConfig>(
    settings.dashboardVideoConfig || DEFAULT_VIDEO_CONFIG
  );
  const [dashboardVideoLibrary, setDashboardVideoLibrary] = useState<DashboardVideoLibraryItem[]>(
    settings.dashboardVideoLibrary || []
  );
  const [pendingVideoFile, setPendingVideoFile] = useState<File | null>(null);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [videoProgress, setVideoProgress] = useState<UploadProgressState | null>(null);
  const [uploadingPoster, setUploadingPoster] = useState(false);
  const [posterProgress, setPosterProgress] = useState<UploadProgressState | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [logoProgress, setLogoProgress] = useState<UploadProgressState | null>(null);
  const [deletingVideoId, setDeletingVideoId] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [applyDefaultToSelf, setApplyDefaultToSelf] = useState(true);
  const lastSettingsUpdatedRef = useRef<string>(settings.updatedAt);
  const videoAbortRef = useRef<AbortController | null>(null);
  const posterAbortRef = useRef<AbortController | null>(null);
  const logoAbortRef = useRef<AbortController | null>(null);
  const [confirmDeleteMemoryId, setConfirmDeleteMemoryId] = useState<string | null>(null);
  const [confirmDeleteAnnId, setConfirmDeleteAnnId] = useState<string | null>(null);

  // Admin & User Update / Create / Remove Modals
  const [editingAccount, setEditingAccount] = useState<User | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editRole, setEditRole] = useState<'user' | 'admin'>('user');
  const [editStatus, setEditStatus] = useState<'active' | 'suspended'>('active');
  const [editNewPassword, setEditNewPassword] = useState('');
  const [editConfirmPassword, setEditConfirmPassword] = useState('');
  const [savingAccountEdit, setSavingAccountEdit] = useState(false);

  const [isAddAdminOpen, setIsAddAdminOpen] = useState(false);
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminUsername, setNewAdminUsername] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPhone, setNewAdminPhone] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [newAdminConfirm, setNewAdminConfirm] = useState('');
  const [creatingAdmin, setCreatingAdmin] = useState(false);

  const [removingTarget, setRemovingTarget] = useState<User | null>(null);
  const [deletingTarget, setDeletingTarget] = useState(false);

  // Self Admin Password Update in Settings
  const [selfCurrentPw, setSelfCurrentPw] = useState('');
  const [selfNewPw, setSelfNewPw] = useState('');
  const [selfConfirmPw, setSelfConfirmPw] = useState('');
  const [updatingSelfPw, setUpdatingSelfPw] = useState(false);

  // Admin Password Recovery Approvals state
  const [processingRecoveryId, setProcessingRecoveryId] = useState<string | null>(null);

  useEffect(() => {
    if (lastSettingsUpdatedRef.current === settings.updatedAt) return;
    lastSettingsUpdatedRef.current = settings.updatedAt;
    setPlatformName(settings.platformName);
    setTagline(settings.tagline);
    setCurrency(settings.currency);
    setSupportEmail(settings.supportEmail);
    setSupportPhone(settings.supportPhone);
    setMaxTicketsPerOrder(String(settings.maxTicketsPerOrder));
    setAllowMemoriesUploads(settings.allowMemoriesUploads);
    setMaintenanceMode(settings.maintenanceMode);
    setDefaultThemePreset(settings.defaultThemePreset || 'dynamic-original');
    setDefaultColorMode(settings.defaultColorMode || 'dark');
    setEnabledThemes(
      settings.enabledThemes?.length ? settings.enabledThemes : [...ALL_THEME_IDS]
    );
    setBrandAccentColor(settings.brandAccentColor || '');
    setBrandLogoUrl(settings.brandLogoUrl || '');
    setHeroBannerMessage(settings.heroBannerMessage || '');
    setDashboardCopy(settings.dashboardCopy || {});
    setDashboardVideoEnabled(settings.dashboardVideoEnabled ?? false);
    setDashboardVideoUrl(settings.dashboardVideoUrl || '');
    setDashboardVideoPosterUrl(settings.dashboardVideoPosterUrl || '');
    setDashboardVideoConfig(settings.dashboardVideoConfig || DEFAULT_VIDEO_CONFIG);
    setDashboardVideoLibrary(settings.dashboardVideoLibrary || []);
  }, [settings]);

  useEffect(() => {
    if (section === 'analytics') {
      setLoadingGrowth(true);
      api
        .getAdminGrowthAnalytics()
        .then((res) => setGrowthAnalytics(res))
        .catch(() => {})
        .finally(() => setLoadingGrowth(false));
    } else if (section === 'announcements') {
      api
        .getAdminCampaigns()
        .then((res) => setCampaigns(res.campaigns || []))
        .catch(() => {});
    }
  }, [section]);

  useOverlayDismiss(Boolean(selectedUserHistory), () => setSelectedUserHistory(null));
  useOverlayDismiss(Boolean(editingAccount), () => setEditingAccount(null));
  useOverlayDismiss(isAddAdminOpen, () => setIsAddAdminOpen(false));
  useOverlayDismiss(Boolean(removingTarget), () => setRemovingTarget(null));

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q)
    );
  }, [users, search]);

  const inspectUser = async (uid: string) => {
    try {
      const res = await api.getAdminUserHistory(uid);
      setSelectedUserHistory(res);
    } catch (err: any) {
      onToast('error', err.message || 'Could not load user history.');
    }
  };

  useEffect(() => {
    if (section === 'users' && initialInspectUserId) {
      inspectUser(initialInspectUserId);
      onClearInspectUser?.();
    }
  }, [section, initialInspectUserId, onClearInspectUser]);

  const toggleUserStatus = async (u: User) => {
    try {
      const next = u.status === 'active' ? 'suspended' : 'active';
      await api.setUserStatus(u.id, next);
      onToast('info', `${u.fullName} set to ${next}.`);
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Could not update user status.');
    }
  };

  const toggleUserRole = async (u: User) => {
    try {
      const next = u.role === 'admin' ? 'user' : 'admin';
      await api.setUserRole(u.id, next);
      onToast('info', `${u.fullName} role updated to ${next}.`);
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Could not update role.');
    }
  };

  const handleApproveRecovery = async (reqItem: PasswordRecoveryRequest) => {
    if (processingRecoveryId) return;
    setProcessingRecoveryId(reqItem.id);
    try {
      const res = await api.approvePasswordRecovery(reqItem.id);
      onPasswordRecoveriesChange?.(
        passwordRecoveryRequests.map((r) =>
          r.id === reqItem.id ? { ...res.request, approvalCode: res.approvalCode } : r
        )
      );
      onToast(
        'success',
        `Approved password reset for ${reqItem.userName}. Approval Code: ${res.approvalCode}`
      );
    } catch (err: any) {
      onToast('error', err.message || 'Could not approve password recovery.');
    } finally {
      setProcessingRecoveryId(null);
    }
  };

  const handleRejectRecovery = async (reqItem: PasswordRecoveryRequest) => {
    if (processingRecoveryId) return;
    setProcessingRecoveryId(reqItem.id);
    try {
      const res = await api.rejectPasswordRecovery(reqItem.id, 'Rejected by administrator');
      onPasswordRecoveriesChange?.(
        passwordRecoveryRequests.map((r) => (r.id === reqItem.id ? res.request : r))
      );
      onToast('info', `Rejected password recovery request for ${reqItem.userName}.`);
    } catch (err: any) {
      onToast('error', err.message || 'Could not reject password recovery.');
    } finally {
      setProcessingRecoveryId(null);
    }
  };

  const openEditAccount = (u: User) => {
    setEditingAccount(u);
    setEditFullName(u.fullName);
    setEditUsername(u.username);
    setEditEmail(u.email);
    setEditPhone(u.phone);
    setEditCity(u.city || '');
    setEditRole(u.role);
    setEditStatus(u.status);
    setEditNewPassword('');
    setEditConfirmPassword('');
  };

  const handleSaveAccountEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount) return;
    if (editNewPassword && editNewPassword !== editConfirmPassword) {
      onToast('error', 'New password and confirmation do not match.');
      return;
    }
    setSavingAccountEdit(true);
    try {
      await api.updateAdminUser(editingAccount.id, {
        fullName: editFullName,
        username: editUsername,
        email: editEmail,
        phone: editPhone,
        city: editCity,
        role: editRole,
        status: editStatus,
        ...(editNewPassword
          ? { newPassword: editNewPassword, confirmPassword: editConfirmPassword }
          : {}),
      });
      onToast('success', `Updated account for ${editFullName}.`);
      setEditingAccount(null);
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Could not update account.');
    } finally {
      setSavingAccountEdit(false);
    }
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newAdminPassword !== newAdminConfirm) {
      onToast('error', 'Admin password and confirmation do not match.');
      return;
    }
    setCreatingAdmin(true);
    try {
      await api.createAdminAccount({
        fullName: newAdminName,
        username: newAdminUsername,
        email: newAdminEmail,
        phone: newAdminPhone,
        password: newAdminPassword,
        confirmPassword: newAdminConfirm,
      });
      onToast('success', `Administrator ${newAdminName} added.`);
      setIsAddAdminOpen(false);
      setNewAdminName('');
      setNewAdminUsername('');
      setNewAdminEmail('');
      setNewAdminPhone('');
      setNewAdminPassword('');
      setNewAdminConfirm('');
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Could not create administrator.');
    } finally {
      setCreatingAdmin(false);
    }
  };

  const handleConfirmRemoveAccount = async () => {
    if (!removingTarget) return;
    setDeletingTarget(true);
    try {
      await api.deleteAdminUser(removingTarget.id);
      onToast('info', `Removed ${removingTarget.role} account (${removingTarget.fullName}).`);
      setRemovingTarget(null);
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Could not remove account.');
    } finally {
      setDeletingTarget(false);
    }
  };

  const handleUpdateSelfPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selfNewPw !== selfConfirmPw) {
      onToast('error', 'New password and confirmation do not match.');
      return;
    }
    setUpdatingSelfPw(true);
    try {
      await api.changePassword({
        currentPassword: selfCurrentPw,
        newPassword: selfNewPw,
        confirmPassword: selfConfirmPw,
      });
      setSelfCurrentPw('');
      setSelfNewPw('');
      setSelfConfirmPw('');
      onToast('success', 'Your administrator password has been updated.');
    } catch (err: any) {
      onToast('error', err.message || 'Failed to update administrator password.');
    } finally {
      setUpdatingSelfPw(false);
    }
  };

  // Memories moderation handlers
  const handleModerateMemory = async (id: string, payload: { isHidden?: boolean; clearReports?: boolean }) => {
    try {
      await api.moderateMemory(id, payload);
      onToast('success', 'Moderation action applied.');
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Moderation failed.');
    }
  };

  const handleDeleteMemory = async (id: string) => {
    try {
      await api.deleteMemory(id);
      onToast('info', 'Memory permanently deleted.');
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Could not delete memory.');
    }
  };

  // Announcements
  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublishingAnn(true);
    try {
      const res = await api.publishAnnouncement({
        title: annTitle,
        message: annMessage,
        priority: annPriority,
        targetAudience: annAudience,
        targetUserIds: annAudience === 'specific' ? annSelectedUsers : [],
      });
      setAnnTitle('');
      setAnnMessage('');
      setAnnSelectedUsers([]);
      onToast('success', `Announcement sent to ${res.recipientCount} member(s).`);
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Could not publish announcement.');
    } finally {
      setPublishingAnn(false);
    }
  };

  const handleLaunchCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (launchingCamp) return;
    setLaunchingCamp(true);
    try {
      const targetInterests =
        campSegment === 'interests'
          ? campInterests
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined;
      const res = await api.launchMarketingCampaign({
        title: campTitle.trim(),
        type: campType,
        targetSegment: campSegment,
        targetInterests,
        subject: campSubject.trim(),
        message: campMessage.trim(),
        promoEventId: campPromoEventId || undefined,
      });
      setCampaigns((prev) => [res.campaign, ...prev]);
      setCampTitle('');
      setCampSubject('');
      setCampMessage('');
      setCampPromoEventId('');
      onToast('success', `Campaign delivered to ${res.recipientCount} targeted member(s).`);
    } catch (err: any) {
      onToast('error', err.message || 'Could not launch campaign.');
    } finally {
      setLaunchingCamp(false);
    }
  };

  // Export CSV
  const exportEventReportCsv = () => {
    if (!overview) return;
    const rows = [
      ['Event', 'Sold Tickets', 'Capacity', 'Revenue'].join(','),
      ...overview.revenueByEvent.map((r) =>
        [`"${r.title.replace(/"/g, '""')}"`, r.sold, r.total, r.revenue].join(',')
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dynamic-events-report-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleToggleEnabledTheme = (id: ThemePresetId) => {
    if (enabledThemes.includes(id)) {
      if (id === defaultThemePreset) {
        onToast('info', 'The active default theme must stay enabled for users.');
        return;
      }
      if (enabledThemes.length <= 1) {
        onToast('info', 'At least one theme must remain enabled.');
        return;
      }
      setEnabledThemes((prev) => prev.filter((item) => item !== id));
      return;
    }
    setEnabledThemes((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleSelectDefaultTheme = (id: ThemePresetId) => {
    setDefaultThemePreset(id);
    setEnabledThemes((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleBrandLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    logoAbortRef.current?.abort();
    const controller = new AbortController();
    logoAbortRef.current = controller;
    setUploadingLogo(true);
    setLogoProgress({
      percent: 0,
      loaded: 0,
      total: file.size,
      fileName: file.name,
      label: `Uploading logo (${file.name})`,
    });
    try {
      const prepared = await prepareMediaForUpload(file, 'avatars');
      const uploaded = await api.uploadMedia(prepared, 'avatars', file.name, {
        signal: controller.signal,
        onProgress: (info) =>
          setLogoProgress({
            percent: info.percent,
            loaded: info.loaded,
            total: info.total,
            fileName: file.name,
            label: `Uploading logo (${file.name})`,
          }),
      });
      setBrandLogoUrl(uploaded.url);
      onToast('success', 'Brand logo uploaded. Click Save Platform Settings to publish it.');
    } catch (err: any) {
      if (!String(err?.message || '').toLowerCase().includes('cancel')) {
        onToast('error', err.message || 'Could not upload brand logo.');
      } else {
        onToast('info', 'Logo upload cancelled.');
      }
    } finally {
      setUploadingLogo(false);
      setLogoProgress(null);
      logoAbortRef.current = null;
    }
  };

  const handleSelectDashboardVideoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      onToast('error', 'Please choose an MP4, WebM, MOV, or OGG video file.');
      return;
    }
    if (file.size > 500 * 1024 * 1024) {
      onToast('error', 'Dashboard video must be under 500 MB.');
      return;
    }
    setPendingVideoFile(file);
  };

  const handleConfirmDashboardVideoUpload = async (payload: VideoEditorConfirmPayload) => {
    videoAbortRef.current?.abort();
    const controller = new AbortController();
    videoAbortRef.current = controller;
    setUploadingVideo(true);
    setVideoProgress({
      percent: 0,
      loaded: 0,
      total: payload.fileToUpload.size,
      fileName: payload.fileToUpload.name,
      label: `Uploading ${payload.title}`,
    });
    try {
      const uploaded = await api.uploadBinaryMedia(payload.fileToUpload, 'videos', {
        signal: controller.signal,
        onProgress: (info) =>
          setVideoProgress({
            percent: info.percent,
            loaded: info.loaded,
            total: info.total,
            fileName: payload.fileToUpload.name,
            label: `Uploading ${payload.title}`,
          }),
      });

      const libItem: DashboardVideoLibraryItem = {
        id: `vid-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        url: uploaded.url,
        posterUrl: dashboardVideoPosterUrl.trim() || undefined,
        title: payload.title,
        sizeBytes: uploaded.size || payload.fileToUpload.size,
        durationSec: payload.durationSec,
        clipStartSec: payload.config.clipStartSec,
        clipEndSec: payload.config.clipEndSec,
        focusX: payload.config.focusX,
        focusY: payload.config.focusY,
        scale: payload.config.scale,
        fitMode: payload.config.fitMode,
        createdAt: new Date().toISOString(),
        isActive: true,
      };

      const nextLibrary = [
        libItem,
        ...dashboardVideoLibrary
          .filter((item) => item.url !== uploaded.url)
          .map((item) => ({ ...item, isActive: false })),
      ].slice(0, 20);

      setDashboardVideoUrl(uploaded.url);
      setDashboardVideoEnabled(true);
      setDashboardVideoConfig(payload.config);
      setDashboardVideoLibrary(nextLibrary);
      setPendingVideoFile(null);

      // Persist immediately so video & library are saved and live right away
      const saved = await api.updateSettings({
        dashboardVideoEnabled: true,
        dashboardVideoUrl: uploaded.url,
        dashboardVideoConfig: payload.config,
        dashboardVideoLibrary: nextLibrary,
      });
      lastSettingsUpdatedRef.current = saved.settings.updatedAt;
      onSettingsUpdated(saved.settings);
      onToast('success', `"${payload.title}" uploaded, activated on dashboard, and saved to Recent Videos.`);
    } catch (err: any) {
      if (!String(err?.message || '').toLowerCase().includes('cancel')) {
        onToast('error', err.message || 'Could not upload dashboard video.');
      } else {
        onToast('info', 'Video upload cancelled.');
      }
    } finally {
      setUploadingVideo(false);
      setVideoProgress(null);
      videoAbortRef.current = null;
    }
  };

  const handleUseLibraryVideo = async (item: DashboardVideoLibraryItem) => {
    const nextConfig: DashboardVideoDisplayConfig = {
      ...dashboardVideoConfig,
      clipStartSec: item.clipStartSec ?? 0,
      clipEndSec: item.clipEndSec ?? 0,
      focusX: item.focusX ?? dashboardVideoConfig.focusX ?? 50,
      focusY: item.focusY ?? dashboardVideoConfig.focusY ?? 50,
      scale: item.scale ?? dashboardVideoConfig.scale ?? 1,
      fitMode: item.fitMode || dashboardVideoConfig.fitMode || 'cover',
    };
    const nextLibrary = dashboardVideoLibrary.map((v) => ({
      ...v,
      isActive: v.id === item.id,
    }));
    setDashboardVideoUrl(item.url);
    if (item.posterUrl && !dashboardVideoPosterUrl) {
      setDashboardVideoPosterUrl(item.posterUrl);
    }
    setDashboardVideoEnabled(true);
    setDashboardVideoConfig(nextConfig);
    setDashboardVideoLibrary(nextLibrary);
    try {
      const saved = await api.updateSettings({
        dashboardVideoEnabled: true,
        dashboardVideoUrl: item.url,
        dashboardVideoConfig: nextConfig,
        dashboardVideoLibrary: nextLibrary,
      });
      lastSettingsUpdatedRef.current = saved.settings.updatedAt;
      onSettingsUpdated(saved.settings);
      onToast('success', `Switched live dashboard video to "${item.title}" without re-uploading.`);
    } catch (err: any) {
      onToast('error', err.message || 'Could not switch dashboard video.');
    }
  };

  const handleRenameLibraryVideo = async (id: string, nextTitle: string) => {
    const trimmed = nextTitle.trim();
    if (!trimmed) return;
    const nextLibrary = dashboardVideoLibrary.map((v) =>
      v.id === id ? { ...v, title: trimmed } : v
    );
    setDashboardVideoLibrary(nextLibrary);
    try {
      const saved = await api.updateSettings({ dashboardVideoLibrary: nextLibrary });
      lastSettingsUpdatedRef.current = saved.settings.updatedAt;
      onSettingsUpdated(saved.settings);
      onToast('success', 'Video renamed.');
    } catch (err: any) {
      onToast('error', err.message || 'Could not rename video.');
    }
  };

  const handleDeleteLibraryVideo = async (item: DashboardVideoLibraryItem) => {
    if (deletingVideoId) return;
    setDeletingVideoId(item.id);
    try {
      const res = await api.deleteDashboardVideo(item.id);
      lastSettingsUpdatedRef.current = res.settings.updatedAt;
      onSettingsUpdated(res.settings);
      setDashboardVideoLibrary(res.settings.dashboardVideoLibrary || []);
      setDashboardVideoUrl(res.settings.dashboardVideoUrl || '');
      setDashboardVideoEnabled(Boolean(res.settings.dashboardVideoEnabled));
      onToast('info', `Deleted "${item.title}" from saved videos.`);
    } catch (err: any) {
      onToast('error', err.message || 'Could not delete video.');
    } finally {
      setDeletingVideoId(null);
    }
  };

  const handleDeleteCurrentVideo = async () => {
    const activeMatch = dashboardVideoLibrary.find((v) => v.url === dashboardVideoUrl);
    if (activeMatch) {
      await handleDeleteLibraryVideo(activeMatch);
      return;
    }
    try {
      const res = await api.updateSettings({
        dashboardVideoEnabled: false,
        dashboardVideoUrl: '',
      });
      lastSettingsUpdatedRef.current = res.settings.updatedAt;
      onSettingsUpdated(res.settings);
      setDashboardVideoUrl('');
      setDashboardVideoEnabled(false);
      onToast('info', 'Current playing dashboard video removed.');
    } catch (err: any) {
      onToast('error', err.message || 'Could not remove current video.');
    }
  };

  const handleDeactivateCurrentVideo = async () => {
    try {
      const nextLibrary = dashboardVideoLibrary.map((v) => ({ ...v, isActive: false }));
      const res = await api.updateSettings({
        dashboardVideoEnabled: false,
        dashboardVideoLibrary: nextLibrary,
      });
      lastSettingsUpdatedRef.current = res.settings.updatedAt;
      onSettingsUpdated(res.settings);
      setDashboardVideoEnabled(false);
      setDashboardVideoLibrary(nextLibrary);
      onToast('info', 'Dashboard background video paused.');
    } catch (err: any) {
      onToast('error', err.message || 'Could not deactivate video.');
    }
  };

  const handleDashboardPosterUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    posterAbortRef.current?.abort();
    const controller = new AbortController();
    posterAbortRef.current = controller;
    setUploadingPoster(true);
    setPosterProgress({
      percent: 0,
      loaded: 0,
      total: file.size,
      fileName: file.name,
      label: `Uploading fallback poster (${file.name})`,
    });
    try {
      const prepared = await prepareMediaForUpload(file, 'posters');
      const uploaded = await api.uploadMedia(prepared, 'posters', file.name, {
        signal: controller.signal,
        onProgress: (info) =>
          setPosterProgress({
            percent: info.percent,
            loaded: info.loaded,
            total: info.total,
            fileName: file.name,
            label: `Uploading fallback poster (${file.name})`,
          }),
      });
      setDashboardVideoPosterUrl(uploaded.url);
      onToast('success', 'Fallback poster image uploaded successfully.');
    } catch (err: any) {
      if (!String(err?.message || '').toLowerCase().includes('cancel')) {
        onToast('error', err.message || 'Could not upload poster image.');
      } else {
        onToast('info', 'Poster upload cancelled.');
      }
    } finally {
      setUploadingPoster(false);
      setPosterProgress(null);
      posterAbortRef.current = null;
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedAccent = brandAccentColor.trim();
    if (cleanedAccent && !isValidHexColor(cleanedAccent)) {
      onToast('error', 'Brand accent color must be a valid 6-digit hex code (e.g. #F59E0B).');
      return;
    }

    const ensuredEnabled = enabledThemes.includes(defaultThemePreset)
      ? enabledThemes
      : [...enabledThemes, defaultThemePreset];

    let nextLibrary = dashboardVideoLibrary;
    const trimmedVideoUrl = dashboardVideoUrl.trim();
    if (trimmedVideoUrl && !nextLibrary.some((v) => v.url === trimmedVideoUrl)) {
      nextLibrary = [
        {
          id: `vid-${Date.now()}`,
          url: trimmedVideoUrl,
          posterUrl: dashboardVideoPosterUrl.trim() || undefined,
          title: 'Dashboard Background Video',
          clipStartSec: dashboardVideoConfig.clipStartSec,
          clipEndSec: dashboardVideoConfig.clipEndSec,
          focusX: dashboardVideoConfig.focusX,
          focusY: dashboardVideoConfig.focusY,
          scale: dashboardVideoConfig.scale,
          fitMode: dashboardVideoConfig.fitMode,
          createdAt: new Date().toISOString(),
          isActive: dashboardVideoEnabled,
        },
        ...nextLibrary.map((v) => ({ ...v, isActive: false })),
      ].slice(0, 20);
      setDashboardVideoLibrary(nextLibrary);
    }

    setSavingSettings(true);
    try {
      const res = await api.updateSettings({
        platformName,
        tagline,
        currency,
        supportEmail,
        supportPhone,
        maxTicketsPerOrder: Number(maxTicketsPerOrder),
        allowMemoriesUploads,
        requireVerificationToBuy: false,
        maintenanceMode,
        defaultThemePreset,
        defaultColorMode,
        enabledThemes: ensuredEnabled,
        brandAccentColor: cleanedAccent,
        brandLogoUrl: brandLogoUrl.trim(),
        heroBannerMessage: heroBannerMessage.trim(),
        dashboardCopy,
        dashboardVideoEnabled,
        dashboardVideoUrl: trimmedVideoUrl,
        dashboardVideoPosterUrl: dashboardVideoPosterUrl.trim(),
        dashboardVideoConfig,
        dashboardVideoLibrary: nextLibrary,
      });
      lastSettingsUpdatedRef.current = res.settings.updatedAt;
      onSettingsUpdated(res.settings);
      if (applyDefaultToSelf && onSaveThemePreferences) {
        await onSaveThemePreferences(null, defaultColorMode, null, {
          followPlatformDefault: true,
        });
      }
      onToast('success', 'Platform, dashboard texts, video & theme settings saved live.');
    } catch (err: any) {
      onToast('error', err.message || 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  if (section === 'users') {
    const adminUsers = users.filter((u) => u.role === 'admin');

    return (
      <PageStage className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
              Admin Team &amp; User Management
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Add or remove administrators, update credentials and roles, approve password resets, and inspect member history.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, username, email..."
                className="h-10 pl-9 pr-3.5 rounded-xl de-input text-xs w-60"
              />
            </div>
            <button
              type="button"
              onClick={() => setIsAddAdminOpen(true)}
              className="min-h-[40px] px-4 rounded-xl de-bg-accent font-semibold text-xs inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Add Admin
            </button>
          </div>
        </div>

        {/* Admin-Approved Forgot Password Requests */}
        {passwordRecoveryRequests.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-mono uppercase tracking-[0.2em] de-text-accent font-semibold">
                Password Recovery Requests ({passwordRecoveryRequests.filter((r) => r.status === 'pending').length} pending)
              </h3>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {passwordRecoveryRequests.slice(0, 12).map((reqItem) => (
                <div
                  key={reqItem.id}
                  className="rounded-2xl border de-surface p-4 space-y-2.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[var(--text-primary)] truncate">
                        {reqItem.userName}
                      </div>
                      <div className="font-mono text-[var(--text-muted)] truncate">
                        @{reqItem.userUsername} · {reqItem.userEmail}
                      </div>
                    </div>
                    <span
                      className={`font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${
                        reqItem.status === 'pending'
                          ? 'de-bg-accent-soft de-text-accent'
                          : reqItem.status === 'approved'
                            ? 'bg-emerald-500/15 text-emerald-500'
                            : reqItem.status === 'completed'
                              ? 'de-surface-subtle text-[var(--text-muted)]'
                              : 'bg-red-500/15 text-red-500'
                      }`}
                    >
                      {reqItem.status}
                    </span>
                  </div>

                  <div className="text-[11px] text-[var(--text-muted)]">
                    Requested {formatRelativeTime(reqItem.requestedAt)}
                    {reqItem.approvalCode && (
                      <span className="block mt-1 font-mono text-emerald-500 font-bold">
                        Approval Code: {reqItem.approvalCode}
                      </span>
                    )}
                  </div>

                  {reqItem.status === 'pending' && (
                    <div className="flex items-center gap-2 pt-1.5 border-t border-[var(--surface-border)]">
                      <button
                        type="button"
                        disabled={processingRecoveryId === reqItem.id}
                        onClick={() => handleApproveRecovery(reqItem)}
                        className="flex-1 min-h-[34px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold disabled:opacity-50"
                      >
                        Approve Reset
                      </button>
                      <button
                        type="button"
                        disabled={processingRecoveryId === reqItem.id}
                        onClick={() => handleRejectRecovery(reqItem)}
                        className="min-h-[34px] px-3 rounded-lg border border-red-500/40 text-red-500 font-semibold disabled:opacity-50"
                      >
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Dedicated Administrators Control Grid */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-mono uppercase tracking-[0.2em] de-text-accent font-semibold">
              Platform Administrators ({adminUsers.length})
            </h3>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {adminUsers.map((adm) => {
              const isSelf = adm.id === currentAdminId;
              return (
                <div
                  key={adm.id}
                  className="rounded-2xl border de-surface p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[var(--text-primary)] truncate">
                        {adm.fullName}
                      </div>
                      <div className="text-xs font-mono text-[var(--text-muted)] truncate">
                        @{adm.username} · {adm.email}
                      </div>
                    </div>
                    <span className="font-mono text-[10px] uppercase tracking-wider de-text-accent font-bold shrink-0">
                      {isSelf ? 'ADMIN · YOU' : 'ADMIN'}
                    </span>
                  </div>

                  <div className="text-xs text-[var(--text-muted)] flex items-center justify-between">
                    <span>{adm.phone}</span>
                    <span className={adm.status === 'active' ? 'text-emerald-500 font-mono' : 'text-red-500 font-mono'}>
                      {adm.status.toUpperCase()}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--surface-border)]">
                    <button
                      type="button"
                      onClick={() => openEditAccount(adm)}
                      className="min-h-[34px] px-3 rounded-lg border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)]"
                    >
                      <KeyRound className="w-3.5 h-3.5 de-text-accent" />
                      Reset Password / Edit
                    </button>
                    {!isSelf && (
                      <>
                        <button
                          type="button"
                          onClick={() => toggleUserRole(adm)}
                          className="min-h-[34px] px-3 rounded-lg border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-1 hover:border-[var(--accent)]"
                        >
                          <Shield className="w-3.5 h-3.5" />
                          Revoke Admin
                        </button>
                        <button
                          type="button"
                          onClick={() => setRemovingTarget(adm)}
                          className="min-h-[34px] px-3 rounded-lg border border-red-500/40 text-red-500 text-xs font-semibold inline-flex items-center gap-1 hover:bg-red-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove Admin
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Full Accounts Table */}
        <div className="rounded-3xl border de-surface overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--surface-border)] text-[var(--text-muted)] font-mono uppercase">
              <tr>
                <th className="p-3.5">Member</th>
                <th className="p-3.5">Contact</th>
                <th className="p-3.5">Role &amp; Status</th>
                <th className="p-3.5">Password Security</th>
                <th className="p-3.5">Activity</th>
                <th className="p-3.5 text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--surface-border)]">
              {filteredUsers.map((u) => (
                <tr key={u.id} className="hover:bg-[var(--surface-subtle)] transition-colors">
                  <td className="p-3.5">
                    <div className="font-semibold text-[var(--text-primary)]">
                      {u.fullName}
                    </div>
                    <div className="text-[var(--text-muted)] font-mono">@{u.username}</div>
                  </td>
                  <td className="p-3.5">
                    <div>{u.email}</div>
                    <div className="text-[var(--text-muted)] font-mono">{u.phone}</div>
                  </td>
                  <td className="p-3.5 font-mono uppercase">
                    <span className={u.role === 'admin' ? 'de-text-accent font-bold' : 'text-[var(--text-muted)]'}>
                      {u.role}
                    </span>{' '}
                    ·{' '}
                    <span className={u.status === 'active' ? 'text-emerald-500' : 'text-red-500'}>
                      {u.status}
                    </span>
                  </td>
                  <td className="p-3.5 font-mono text-[11px] text-[var(--text-muted)]">
                    <div>Protected (PBKDF2)</div>
                    {u.passwordLastUpdatedAt && (
                      <div className="text-[10px]">Updated {formatRelativeTime(u.passwordLastUpdatedAt)}</div>
                    )}
                  </td>
                  <td className="p-3.5 font-mono tabular-nums">
                    {u.ticketsCount} passes · {formatMoney(u.totalSpent, currency)}
                  </td>
                  <td className="p-3.5 text-right space-x-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEditAccount(u)}
                      className="px-2.5 py-1.5 rounded-lg border de-border-accent de-text-accent font-semibold inline-flex items-center gap-1"
                    >
                      <KeyRound className="w-3 h-3" />
                      Reset Password / Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => inspectUser(u.id)}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--surface-border)] de-surface-subtle font-semibold hover:border-[var(--accent)]"
                    >
                      History
                    </button>
                    {u.id !== currentAdminId && (
                      <>
                        <button
                          type="button"
                          onClick={() => toggleUserRole(u)}
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--surface-border)] de-surface-subtle font-semibold inline-flex items-center gap-1 hover:border-[var(--accent)]"
                        >
                          <Shield className="w-3 h-3" />
                          {u.role === 'admin' ? 'Make User' : 'Make Admin'}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleUserStatus(u)}
                          className={`px-2.5 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1 ${
                            u.status === 'active'
                              ? 'border de-border-accent de-text-accent'
                              : 'bg-emerald-600 text-white'
                          }`}
                        >
                          {u.status === 'active' ? (
                            <>
                              <UserX className="w-3 h-3" /> Suspend
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-3 h-3" /> Reactivate
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setRemovingTarget(u)}
                          className="px-2.5 py-1.5 rounded-lg border border-red-500/40 text-red-500 font-semibold inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" />
                          Remove
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Add Admin Modal */}
        {isAddAdminOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setIsAddAdminOpen(false)}
          >
            <form
              onSubmit={handleCreateAdmin}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl border de-modal p-5 sm:p-6 pb-safe space-y-4 max-h-[92dvh] overflow-y-auto animate-modal-reveal"
            >
              <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--surface-border)] mx-auto" />
              <div className="flex items-center justify-between">
                <h3 className="font-display text-xl font-bold">Add New Administrator</h3>
                <button
                  type="button"
                  onClick={() => setIsAddAdminOpen(false)}
                  className="w-11 h-11 sm:w-9 sm:h-9 rounded-xl hover:bg-[var(--surface-subtle)] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={newAdminName}
                    onChange={(e) => setNewAdminName(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl de-input text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Username
                  </label>
                  <input
                    type="text"
                    required
                    value={newAdminUsername}
                    onChange={(e) => setNewAdminUsername(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl de-input text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl de-input text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={newAdminPhone}
                    onChange={(e) => setNewAdminPhone(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl de-input text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Password (8+ chars)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newAdminPassword}
                    onChange={(e) => setNewAdminPassword(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl de-input text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Confirm Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newAdminConfirm}
                    onChange={(e) => setNewAdminConfirm(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl de-input text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddAdminOpen(false)}
                  className="min-h-[40px] px-4 rounded-xl border border-[var(--surface-border)] text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingAdmin}
                  className="min-h-[40px] px-5 rounded-xl de-bg-accent text-xs font-semibold"
                >
                  {creatingAdmin ? 'Creating...' : 'Create Admin'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Update Admin / User & Password Modal */}
        {editingAccount && (
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setEditingAccount(null)}
          >
            <form
              onSubmit={handleSaveAccountEdit}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl rounded-t-3xl sm:rounded-3xl border de-modal p-5 sm:p-6 pb-safe space-y-4 max-h-[92dvh] overflow-y-auto animate-modal-reveal"
            >
              <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--surface-border)] mx-auto" />
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-xl font-bold">Update Account &amp; Security</h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    Modify profile details, role permissions, or set a new password for {editingAccount.fullName}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingAccount(null)}
                  className="w-11 h-11 sm:w-9 sm:h-9 rounded-xl hover:bg-[var(--surface-subtle)] flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl de-input text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Username
                  </label>
                  <input
                    type="text"
                    required
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl de-input text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl de-input text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl de-input text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    value={editCity}
                    onChange={(e) => setEditCity(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl de-input text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                      Role
                    </label>
                    <select
                      value={editRole}
                      disabled={editingAccount.id === currentAdminId}
                      onChange={(e) => setEditRole(e.target.value as 'user' | 'admin')}
                      className="w-full h-10 px-2.5 rounded-xl de-input text-xs disabled:opacity-60"
                    >
                      <option value="user">User</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                      Status
                    </label>
                    <select
                      value={editStatus}
                      disabled={editingAccount.id === currentAdminId}
                      onChange={(e) => setEditStatus(e.target.value as 'active' | 'suspended')}
                      className="w-full h-10 px-2.5 rounded-xl de-input text-xs disabled:opacity-60"
                    >
                      <option value="active">Active</option>
                      <option value="suspended">Suspended</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--surface-border)] space-y-3">
                <div className="text-xs font-semibold de-text-accent flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5" />
                  Set New Password (optional — leave blank to keep current password)
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="password"
                    minLength={8}
                    value={editNewPassword}
                    onChange={(e) => setEditNewPassword(e.target.value)}
                    placeholder="New password (8+ chars)"
                    className="h-10 px-3 rounded-xl de-input text-sm"
                  />
                  <input
                    type="password"
                    minLength={8}
                    value={editConfirmPassword}
                    onChange={(e) => setEditConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    className="h-10 px-3 rounded-xl de-input text-sm"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingAccount(null)}
                  className="min-h-[40px] px-4 rounded-xl border border-[var(--surface-border)] text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAccountEdit}
                  className="min-h-[40px] px-5 rounded-xl de-bg-accent text-xs font-semibold"
                >
                  {savingAccountEdit ? 'Saving...' : 'Save Updates'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Confirm Remove Account Modal */}
        {removingTarget && (
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setRemovingTarget(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border de-modal p-5 sm:p-6 pb-safe space-y-4 max-h-[92dvh] overflow-y-auto animate-modal-reveal"
            >
              <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--surface-border)] mx-auto" />
              <div className="w-11 h-11 rounded-xl bg-red-500/15 text-red-500 flex items-center justify-center">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-lg font-bold">
                  Remove {removingTarget.role === 'admin' ? 'Administrator' : 'Member'} Account?
                </h3>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  You are permanently removing <strong className="text-[var(--text-primary)]">{removingTarget.fullName}</strong> (
                  <span className="font-mono">@{removingTarget.username}</span>). Their active sessions will be terminated immediately.
                </p>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRemovingTarget(null)}
                  className="min-h-[44px] px-4 rounded-xl border border-[var(--surface-border)] text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deletingTarget}
                  onClick={handleConfirmRemoveAccount}
                  className="min-h-[44px] px-5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold"
                >
                  {deletingTarget ? 'Removing...' : 'Confirm Remove'}
                </button>
              </div>
            </div>
          </div>
        )}

        {selectedUserHistory && (
          <div
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setSelectedUserHistory(null)}
          >
            <div
              className="w-full max-w-2xl rounded-t-3xl sm:rounded-3xl border de-modal p-5 sm:p-6 pb-safe space-y-4 max-h-[92dvh] overflow-y-auto animate-modal-reveal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--surface-border)] mx-auto" />
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-xl font-bold">
                    {selectedUserHistory.user.fullName}
                  </h3>
                  <p className="text-xs font-mono text-[var(--text-muted)]">
                    @{selectedUserHistory.user.username} · {selectedUserHistory.user.email}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedUserHistory(null)}
                  className="min-h-[44px] sm:min-h-[34px] px-3.5 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold"
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl de-surface-subtle border border-[var(--surface-border)]">
                  <div className="text-[var(--text-muted)]">Orders</div>
                  <div className="font-mono font-bold text-lg tabular-nums">{selectedUserHistory.orders.length}</div>
                </div>
                <div className="p-3 rounded-xl de-surface-subtle border border-[var(--surface-border)]">
                  <div className="text-[var(--text-muted)]">Tickets</div>
                  <div className="font-mono font-bold text-lg tabular-nums">{selectedUserHistory.tickets.length}</div>
                </div>
                <div className="p-3 rounded-xl de-surface-subtle border border-[var(--surface-border)]">
                  <div className="text-[var(--text-muted)]">Memories</div>
                  <div className="font-mono font-bold text-lg tabular-nums">{selectedUserHistory.memories.length}</div>
                </div>
              </div>
              <div className="space-y-2 text-xs">
                <div className="font-semibold text-[var(--text-muted)] uppercase">Order History</div>
                {selectedUserHistory.orders.length === 0 ? (
                  <p className="text-[var(--text-muted)]">No ticket orders found.</p>
                ) : (
                  selectedUserHistory.orders.map((o) => (
                    <div key={o.id} className="p-2.5 rounded-xl de-surface-subtle border border-[var(--surface-border)] flex justify-between">
                      <span>
                        {o.orderNumber} · {o.eventTitle} ({o.quantity}x)
                      </span>
                      <span className="font-mono uppercase">{o.status}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </PageStage>
    );
  }

  if (section === 'memories') {
    const list = onlyReportedMemories
      ? memories.filter((m) => m.reports && m.reports.length > 0)
      : memories;

    return (
      <PageStage className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
              Event Memories Moderation
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Review reported posts, hide or restore memories, and remove inappropriate uploads.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOnlyReportedMemories((p) => !p)}
            className={`min-h-[40px] px-4 rounded-xl border text-xs font-semibold whitespace-nowrap ${
              onlyReportedMemories
                ? 'de-bg-accent border-transparent'
                : 'border-[var(--surface-border)] de-surface hover:border-[var(--accent)]'
            }`}
          >
            {onlyReportedMemories ? 'Showing Reported Only' : 'Filter Reported Only'}
          </button>
        </div>

        {list.length === 0 ? (
          <div className="p-10 rounded-3xl border de-surface text-center text-sm text-[var(--text-muted)]">
            No event memories to moderate.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {list.map((m) => (
              <div
                key={m.id}
                className="p-4 rounded-2xl border de-surface flex gap-4"
              >
                <div className="w-28 h-24 rounded-xl overflow-hidden bg-black shrink-0 border border-[var(--surface-border)]">
                  {m.mediaType === 'video' ? (
                    <video src={resolveMediaUrl(m.mediaUrl)} className="w-full h-full object-cover" />
                  ) : (
                    <img src={resolveMediaUrl(m.mediaUrl)} alt={m.eventTitle} className="w-full h-full object-cover" />
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold truncate">{m.userName}</span>
                    <span className="font-mono text-[11px] de-text-accent">
                      {m.reports?.length || 0} reports {m.isHidden ? '· HIDDEN' : ''}
                    </span>
                  </div>
                  <div className="text-[var(--text-muted)] truncate">{m.eventTitle}</div>
                  <p className="text-[var(--text-secondary)] line-clamp-2">{m.caption}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleModerateMemory(m.id, { isHidden: !m.isHidden })}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--surface-border)] de-surface-subtle font-semibold inline-flex items-center gap-1 hover:border-[var(--accent)]"
                    >
                      {m.isHidden ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      {m.isHidden ? 'Restore' : 'Hide'}
                    </button>
                    {m.reports && m.reports.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleModerateMemory(m.id, { clearReports: true })}
                        className="px-2.5 py-1.5 rounded-lg border border-[var(--surface-border)] de-surface-subtle font-semibold hover:border-[var(--accent)]"
                      >
                        Dismiss Reports
                      </button>
                    )}
                    {confirmDeleteMemoryId === m.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            await handleDeleteMemory(m.id);
                            setConfirmDeleteMemoryId(null);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white font-bold"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteMemoryId(null)}
                          className="px-2 py-1.5 rounded-lg border border-[var(--surface-border)]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteMemoryId(m.id)}
                        className="px-2.5 py-1.5 rounded-lg border border-red-500/40 text-red-500 font-semibold inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" /> Delete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </PageStage>
    );
  }

  if (section === 'announcements') {
    const publishedEventsList = events.filter((ev) => ev.status === 'published');
    return (
      <PageStage className="space-y-8 max-w-5xl">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Announcements &amp; Marketing Campaigns
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Broadcast global updates or launch targeted lifecycle marketing campaigns across user segments.
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-6 items-start">
          {/* Standard Platform Announcements */}
          <form
            onSubmit={handlePublishAnnouncement}
            className="rounded-3xl border de-surface p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Megaphone className="w-4 h-4 de-text-accent" />
              <h3 className="font-display text-lg font-bold">Platform Announcement</h3>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Title
                </label>
                <input
                  type="text"
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Venue doors open 1 hour early..."
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Priority
                </label>
                <select
                  value={annPriority}
                  onChange={(e) => setAnnPriority(e.target.value as any)}
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                >
                  <option value="normal">Normal</option>
                  <option value="important">Important</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Message
              </label>
              <textarea
                rows={3}
                required
                value={annMessage}
                onChange={(e) => setAnnMessage(e.target.value)}
                className="w-full p-3 rounded-xl de-input text-sm"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)]">
                Target Audience
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAnnAudience('all')}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-semibold ${
                    annAudience === 'all'
                      ? 'de-bg-accent border-transparent'
                      : 'border-[var(--surface-border)] de-surface-subtle'
                  }`}
                >
                  All Active Users
                </button>
                <button
                  type="button"
                  onClick={() => setAnnAudience('specific')}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-semibold ${
                    annAudience === 'specific'
                      ? 'de-bg-accent border-transparent'
                      : 'border-[var(--surface-border)] de-surface-subtle'
                  }`}
                >
                  Selected Users
                </button>
              </div>

              {annAudience === 'specific' && (
                <div className="grid sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto p-3 rounded-xl border border-[var(--surface-border)] de-surface-subtle">
                  {users.map((u) => (
                    <label key={u.id} className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={annSelectedUsers.includes(u.id)}
                        onChange={(e) =>
                          setAnnSelectedUsers((prev) =>
                            e.target.checked ? [...prev, u.id] : prev.filter((id) => id !== u.id)
                          )
                        }
                      />
                      <span className="truncate">
                        {u.fullName} (@{u.username})
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={publishingAnn}
              className="min-h-[42px] px-5 rounded-xl de-bg-accent font-semibold text-xs inline-flex items-center gap-2"
            >
              <Megaphone className="w-4 h-4" />
              {publishingAnn ? 'Publishing...' : 'Publish Announcement'}
            </button>
          </form>

          {/* Automated Marketing Campaign Studio */}
          <form
            onSubmit={handleLaunchCampaign}
            className="rounded-3xl border de-surface p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 de-text-accent" />
              <h3 className="font-display text-lg font-bold">Segmented Marketing Campaign</h3>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Campaign Name
                </label>
                <input
                  type="text"
                  required
                  value={campTitle}
                  onChange={(e) => setCampTitle(e.target.value)}
                  placeholder="Summer Early-Bird Wave"
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Campaign Type
                </label>
                <select
                  value={campType}
                  onChange={(e) => setCampType(e.target.value as MarketingCampaign['type'])}
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                >
                  <option value="launch">Event Launch</option>
                  <option value="early-bird">Early-Bird Offer</option>
                  <option value="reminder">Countdown Reminder</option>
                  <option value="referral">Referral Push</option>
                  <option value="loyalty">VIP / Loyalty Reward</option>
                  <option value="re-engagement">Re-Engagement</option>
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Audience Segment
                </label>
                <select
                  value={campSegment}
                  onChange={(e) => setCampSegment(e.target.value as CampaignSegment)}
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                >
                  <option value="all">All Active Members</option>
                  <option value="interests">Matched Interests</option>
                  <option value="ticket-holders">Past Ticket Holders</option>
                  <option value="inactive">Inactive Members (14d+)</option>
                  <option value="high-loyalty">High Loyalty (200+ pts)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Featured Event Link (Optional)
                </label>
                <select
                  value={campPromoEventId}
                  onChange={(e) => setCampPromoEventId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                >
                  <option value="">General Platform Notification</option>
                  {publishedEventsList.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {campSegment === 'interests' && (
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Target Interests (comma-separated)
                </label>
                <input
                  type="text"
                  value={campInterests}
                  onChange={(e) => setCampInterests(e.target.value)}
                  placeholder="Music & Concerts, Festivals & Nightlife"
                  className="w-full h-10 px-3 rounded-xl de-input text-xs"
                />
              </div>
            )}

            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Notification Headline
              </label>
              <input
                type="text"
                required
                value={campSubject}
                onChange={(e) => setCampSubject(e.target.value)}
                placeholder="48h Early-Bird Access Open Now"
                className="w-full h-10 px-3 rounded-xl de-input text-sm"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Campaign Copy
              </label>
              <textarea
                rows={2}
                required
                value={campMessage}
                onChange={(e) => setCampMessage(e.target.value)}
                placeholder="Grab your passes before public tier prices adjust..."
                className="w-full p-3 rounded-xl de-input text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={launchingCamp}
              className="min-h-[42px] px-5 rounded-xl de-bg-accent font-semibold text-xs inline-flex items-center gap-2"
            >
              <Send className="w-3.5 h-3.5" />
              {launchingCamp ? 'Sending...' : 'Launch Automated Campaign'}
            </button>
          </form>
        </div>

        {/* Campaign History */}
        {campaigns.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-xs font-mono uppercase tracking-[0.2em] de-text-accent font-semibold">
              Dispatched Marketing Campaigns ({campaigns.length})
            </h3>
            <div className="grid sm:grid-cols-2 gap-3">
              {campaigns.map((c) => (
                <div key={c.id} className="p-4 rounded-2xl border de-surface space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono uppercase de-text-accent font-bold">
                      {c.type} · {c.targetSegment}
                    </span>
                    <span className="font-mono text-emerald-500 font-semibold tabular-nums">
                      {c.sentCount} delivered
                    </span>
                  </div>
                  <div className="font-bold text-sm text-[var(--text-primary)]">{c.subject}</div>
                  <p className="text-[var(--text-secondary)] line-clamp-2">{c.message}</p>
                  <div className="text-[11px] text-[var(--text-muted)] pt-1">
                    {c.promoEventTitle ? `Linked: ${c.promoEventTitle} · ` : ''}
                    {formatRelativeTime(c.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recent Announcements */}
        <div className="space-y-3">
          <h3 className="text-xs font-mono uppercase tracking-[0.2em] text-[var(--text-muted)] font-semibold">
            Recent Announcements ({announcements.length})
          </h3>
          {announcements.map((a) => (
            <div
              key={a.id}
              className="p-4 rounded-2xl border de-surface flex items-start justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="text-[11px] font-mono uppercase de-text-accent">
                  {a.priority} · {a.targetAudience} · {formatRelativeTime(a.createdAt)}
                </div>
                <div className="font-semibold text-sm text-[var(--text-primary)]">{a.title}</div>
                <p className="text-xs text-[var(--text-secondary)]">{a.message}</p>
              </div>
              {confirmDeleteAnnId === a.id ? (
                <div className="inline-flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await api.deleteAnnouncement(a.id);
                        onToast('info', `Deleted "${a.title}".`);
                        setConfirmDeleteAnnId(null);
                        onRefresh();
                      } catch (err: any) {
                        onToast('error', err.message || 'Could not delete announcement.');
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAnnId(null)}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--surface-border)] text-xs"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteAnnId(a.id)}
                  className="p-2 text-[var(--text-muted)] hover:text-red-500"
                  aria-label="Delete announcement"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          ))}
        </div>
      </PageStage>
    );
  }

  if (section === 'analytics') {
    return (
      <PageStage className="space-y-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
              Growth, Engagement &amp; Financial Analytics
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Live engagement funnel, referral virality, organizer rankings, and exportable revenue ledger.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loadingGrowth}
              onClick={() => {
                setLoadingGrowth(true);
                api
                  .getAdminGrowthAnalytics()
                  .then((res) => setGrowthAnalytics(res))
                  .finally(() => setLoadingGrowth(false));
              }}
              className="min-h-[42px] px-3.5 rounded-xl border de-surface text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingGrowth ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={exportEventReportCsv}
              className="min-h-[42px] px-4 rounded-xl de-bg-accent font-semibold text-xs inline-flex items-center gap-2 whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              Export CSV Report
            </button>
          </div>
        </div>

        {/* Real Growth KPI Strip */}
        {growthAnalytics && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
              <div className="p-4 rounded-2xl border de-surface space-y-1">
                <div className="text-[11px] font-mono text-[var(--text-muted)] uppercase">DAU / WAU / MAU</div>
                <div className="font-display text-xl font-extrabold tabular-nums">
                  {growthAnalytics.dau} / {growthAnalytics.wau} / {growthAnalytics.mau}
                </div>
              </div>
              <div className="p-4 rounded-2xl border de-surface space-y-1">
                <div className="text-[11px] font-mono text-[var(--text-muted)] uppercase">View → Order</div>
                <div className="font-display text-xl font-extrabold de-text-accent tabular-nums">
                  {growthAnalytics.viewToOrderConversionRate}%
                </div>
                <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                  {growthAnalytics.totalEventViews} views
                </div>
              </div>
              <div className="p-4 rounded-2xl border de-surface space-y-1">
                <div className="text-[11px] font-mono text-[var(--text-muted)] uppercase">Repeat Buyers</div>
                <div className="font-display text-xl font-extrabold tabular-nums">
                  {growthAnalytics.repeatBuyerRate}%
                </div>
                <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                  {growthAnalytics.totalSavedEvents} saves
                </div>
              </div>
              <div className="p-4 rounded-2xl border de-surface space-y-1">
                <div className="text-[11px] font-mono text-[var(--text-muted)] uppercase">Viral Shares</div>
                <div className="font-display text-xl font-extrabold tabular-nums">
                  {growthAnalytics.totalEventShares}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                  {growthAnalytics.referralSignups} referral signups
                </div>
              </div>
              <div className="p-4 rounded-2xl border de-surface space-y-1">
                <div className="text-[11px] font-mono text-[var(--text-muted)] uppercase">Active Ads</div>
                <div className="font-display text-xl font-extrabold tabular-nums">
                  {growthAnalytics.activeAdsCount}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                  {growthAnalytics.totalAdImpressions} impressions
                </div>
              </div>
              <div className="p-4 rounded-2xl border de-surface space-y-1">
                <div className="text-[11px] font-mono text-[var(--text-muted)] uppercase">Service Fees</div>
                <div className="font-display text-xl font-extrabold text-emerald-500 tabular-nums">
                  {formatMoney(growthAnalytics.estimatedCommissionRevenue, currency)}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                  {growthAnalytics.campaignsSent} campaigns sent
                </div>
              </div>
            </div>

            {/* Event Conversion & Organizer Leaderboards */}
            <div className="grid lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 p-5 rounded-3xl border de-surface space-y-3 overflow-x-auto">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 de-text-accent" />
                  <h3 className="font-display text-base font-extrabold">Top Event Discovery &amp; Conversion</h3>
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[var(--surface-border)] text-[var(--text-muted)] font-mono uppercase">
                    <tr>
                      <th className="py-2 pr-3">Event</th>
                      <th className="py-2 px-2">Views</th>
                      <th className="py-2 px-2">Saves</th>
                      <th className="py-2 px-2">Shares</th>
                      <th className="py-2 px-2">Sold</th>
                      <th className="py-2 pl-2 text-right">Conv.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--surface-border)]">
                    {growthAnalytics.topEvents.map((ev) => (
                      <tr key={ev.id}>
                        <td className="py-2.5 pr-3 font-semibold truncate max-w-[180px]">{ev.title}</td>
                        <td className="py-2.5 px-2 font-mono tabular-nums">{ev.views}</td>
                        <td className="py-2.5 px-2 font-mono tabular-nums">{ev.saves}</td>
                        <td className="py-2.5 px-2 font-mono tabular-nums">{ev.shares}</td>
                        <td className="py-2.5 px-2 font-mono tabular-nums">{ev.sold}</td>
                        <td className="py-2.5 pl-2 text-right font-mono font-bold de-text-accent tabular-nums">
                          {ev.conversionRate}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="lg:col-span-5 p-5 rounded-3xl border de-surface space-y-3">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 de-text-accent" />
                  <h3 className="font-display text-base font-extrabold">Top Organizers &amp; Loyalty Leaders</h3>
                </div>
                <div className="divide-y divide-[var(--surface-border)] text-xs">
                  {growthAnalytics.topOrganizers.slice(0, 5).map((org) => (
                    <div key={org.organizerName} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{org.organizerName}</div>
                        <div className="text-[11px] text-[var(--text-muted)] font-mono">
                          {org.eventsCount} events · {org.followers} followers · {org.ticketsSold} sold
                        </div>
                      </div>
                      <div className="font-mono font-bold de-text-accent shrink-0 tabular-nums">
                        {formatMoney(org.revenue, currency)}
                      </div>
                    </div>
                  ))}
                </div>
                {growthAnalytics.loyaltyLeaderboard.length > 0 && (
                  <div className="pt-2 border-t border-[var(--surface-border)] space-y-1.5">
                    <div className="text-[11px] font-mono uppercase text-[var(--text-muted)]">
                      Top Loyalty Advocates
                    </div>
                    {growthAnalytics.loyaltyLeaderboard.slice(0, 4).map((m) => (
                      <div key={m.userId} className="flex items-center justify-between text-xs">
                        <span className="truncate">
                          {m.fullName} <span className="text-[var(--text-muted)]">({m.tier})</span>
                        </span>
                        <span className="font-mono font-bold tabular-nums">{m.points} pts</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        <div className="grid lg:grid-cols-2 gap-6">
          <div className="p-5 sm:p-6 rounded-3xl border de-surface space-y-4">
            <h3 className="font-display text-base font-extrabold">Revenue by Event ({currency})</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={overview?.revenueByEvent || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--surface-border)" opacity={0.6} />
                  <XAxis
                    dataKey="title"
                    tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                    tickFormatter={(v) => String(v).slice(0, 12)}
                  />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--surface-elevated)',
                      border: '1px solid var(--surface-border)',
                      borderRadius: '14px',
                      fontSize: '12px',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <Bar dataKey="revenue" fill="var(--accent)" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="p-5 sm:p-6 rounded-3xl border de-surface space-y-3">
            <h3 className="font-display text-base font-extrabold">Payment Method Volume</h3>
            {!overview?.paymentMethodBreakdown?.length ? (
              <p className="text-xs text-[var(--text-muted)] py-8">
                Approved payment breakdown will populate as ticket orders are verified.
              </p>
            ) : (
              <div className="divide-y divide-[var(--surface-border)]">
                {overview.paymentMethodBreakdown.map((pm) => (
                  <div key={pm.name} className="py-3 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-semibold text-[var(--text-primary)]">{pm.name}</div>
                      <div className="text-[var(--text-muted)]">{pm.count} approved order(s)</div>
                    </div>
                    <div className="font-mono font-bold tabular-nums de-text-accent">
                      {formatMoney(pm.amount, currency)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </PageStage>
    );
  }

  return (
    <PageStage className="space-y-7 max-w-4xl">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
          General Platform Settings
        </h2>
        <p className="text-sm text-[var(--text-secondary)]">
          Configure global platform settings, support contacts, and default platform parameters.
        </p>
      </div>

      <form
        onSubmit={handleSaveSettings}
        className="rounded-3xl border de-surface p-6 space-y-5"
      >
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Platform Name
            </label>
            <input
              type="text"
              required
              value={platformName}
              onChange={(e) => setPlatformName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl de-input text-sm"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Default Currency
            </label>
            <input
              type="text"
              required
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl de-input font-mono text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
            Platform Tagline
          </label>
          <input
            type="text"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            className="w-full h-11 px-3.5 rounded-xl de-input text-sm"
          />
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Support Email
            </label>
            <input
              type="email"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl de-input text-sm"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Support Phone
            </label>
            <input
              type="text"
              value={supportPhone}
              onChange={(e) => setSupportPhone(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl de-input text-sm"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Max Tickets / Order
            </label>
            <input
              type="number"
              min="1"
              max="50"
              value={maxTicketsPerOrder}
              onChange={(e) => setMaxTicketsPerOrder(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl de-input font-mono text-sm"
            />
          </div>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-[var(--surface-border)] text-sm">
          <label className="flex items-center gap-2.5 cursor-pointer min-h-[40px]">
            <input
              type="checkbox"
              checked={allowMemoriesUploads}
              onChange={(e) => setAllowMemoriesUploads(e.target.checked)}
            />
            Allow attendees to upload Event Memories
          </label>
          <label className="flex items-center gap-2.5 cursor-pointer de-text-accent min-h-[40px]">
            <input
              type="checkbox"
              checked={maintenanceMode}
              onChange={(e) => setMaintenanceMode(e.target.checked)}
            />
            Pause new ticket checkouts (Maintenance Mode)
          </label>
        </div>

        {/* Dashboard Cinematic Video Studio + Saved Library + Size & Segment Controls */}
        <div className="space-y-5 pt-6 border-t border-[var(--surface-border)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold">Dashboard Cinematic Video Studio</h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Upload high-quality videos (up to 500 MB), pick exact start/end segments, adjust size &amp; focal crop, or reuse saved videos instantly.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 cursor-pointer font-semibold text-xs">
                <input
                  type="checkbox"
                  checked={dashboardVideoEnabled}
                  onChange={(e) => setDashboardVideoEnabled(e.target.checked)}
                  className="rounded accent-[var(--accent)]"
                />
                Enable Video Background
              </label>
              {dashboardVideoUrl && (
                <>
                  {dashboardVideoEnabled && (
                    <button
                      type="button"
                      onClick={handleDeactivateCurrentVideo}
                      className="min-h-[34px] px-3 rounded-xl border border-[var(--surface-border)] text-xs font-semibold hover:border-[var(--accent)]"
                    >
                      Deactivate
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={Boolean(deletingVideoId)}
                    onClick={handleDeleteCurrentVideo}
                    className="min-h-[34px] px-3 rounded-xl border border-red-500/40 text-red-500 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-red-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Current Playing Video
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Video Source URL or Upload (MP4 / WebM / MOV up to 500 MB)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={dashboardVideoUrl}
                  onChange={(e) => setDashboardVideoUrl(e.target.value)}
                  placeholder="/uploads/videos/video.mp4 or https://..."
                  className="w-full h-11 px-3.5 rounded-xl de-input font-mono text-xs"
                />
                <label className="min-h-[44px] px-3.5 rounded-xl de-surface border hover:border-[var(--accent)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingVideo ? 'Uploading...' : 'Choose Video'}</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/ogg,video/quicktime"
                    className="hidden"
                    onChange={handleSelectDashboardVideoFile}
                    disabled={uploadingVideo}
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Fallback Poster Image URL
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={dashboardVideoPosterUrl}
                  onChange={(e) => setDashboardVideoPosterUrl(e.target.value)}
                  placeholder="/uploads/posters/poster.jpg or https://..."
                  className="w-full h-11 px-3.5 rounded-xl de-input font-mono text-xs"
                />
                <label className="min-h-[44px] px-3.5 rounded-xl de-surface border hover:border-[var(--accent)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingPoster ? 'Uploading...' : 'Upload'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleDashboardPosterUpload}
                    disabled={uploadingPoster}
                  />
                </label>
              </div>
              {posterProgress && (
                <div className="mt-2">
                  <UploadProgressBar
                    compact
                    progress={posterProgress}
                    onCancel={() => posterAbortRef.current?.abort()}
                  />
                </div>
              )}
            </div>
          </div>

          {pendingVideoFile ? (
            <DashboardVideoEditor
              pendingFile={pendingVideoFile}
              initialConfig={dashboardVideoConfig}
              uploadProgress={videoProgress}
              busy={uploadingVideo}
              onCancelPending={() => setPendingVideoFile(null)}
              onCancelUpload={() => videoAbortRef.current?.abort()}
              onConfirmUpload={handleConfirmDashboardVideoUpload}
            />
          ) : (
            dashboardVideoUrl && (
              <DashboardVideoEditor
                existingVideoUrl={resolveMediaUrl(dashboardVideoUrl)}
                initialConfig={dashboardVideoConfig}
                onChangeConfig={(next) => setDashboardVideoConfig(next)}
              />
            )
          )}

          {/* Saved Recent Dashboard Videos Library */}
          {dashboardVideoLibrary.length > 0 && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider de-text-accent font-semibold">
                <Film className="w-3.5 h-3.5" />
                Recent Saved Dashboard Videos ({dashboardVideoLibrary.length}) — Switch Instantly Without Re-Uploading
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                {dashboardVideoLibrary.map((item) => {
                  const isCurrent = item.url === dashboardVideoUrl && dashboardVideoEnabled;
                  return (
                    <div
                      key={item.id}
                      className={`p-3 rounded-2xl border flex gap-3 items-start ${
                        isCurrent ? 'de-border-accent de-bg-accent-soft' : 'de-surface-subtle border-[var(--surface-border)]'
                      }`}
                    >
                      <div className="w-24 h-16 rounded-xl overflow-hidden bg-black shrink-0 border border-[var(--surface-border)]">
                        <video
                          src={resolveMediaUrl(item.url)}
                          poster={item.posterUrl ? resolveMediaUrl(item.posterUrl) : undefined}
                          muted
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0 space-y-1.5 text-xs">
                        <input
                          type="text"
                          defaultValue={item.title}
                          onBlur={(e) => {
                            if (e.target.value.trim() && e.target.value.trim() !== item.title) {
                              handleRenameLibraryVideo(item.id, e.target.value);
                            }
                          }}
                          className="w-full bg-transparent font-bold text-[var(--text-primary)] truncate focus:outline-none border-b border-transparent focus:border-[var(--accent)]"
                        />
                        <div className="text-[11px] font-mono text-[var(--text-muted)]">
                          {item.sizeBytes ? formatUploadBytes(item.sizeBytes) : 'Saved'}
                          {item.durationSec ? ` · ${Math.round(item.durationSec)}s` : ''}
                          {isCurrent ? ' · LIVE' : ''}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleUseLibraryVideo(item)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 ${
                              isCurrent
                                ? 'de-bg-accent text-[var(--accent-foreground)]'
                                : 'border border-[var(--surface-border)] de-surface hover:border-[var(--accent)]'
                            }`}
                          >
                            {isCurrent ? <Check className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                            {isCurrent ? 'Active' : 'Use This Video'}
                          </button>
                          <button
                            type="button"
                            disabled={deletingVideoId === item.id}
                            onClick={() => handleDeleteLibraryVideo(item)}
                            className="px-2.5 py-1 rounded-lg border border-red-500/40 text-red-500 text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-red-500/10"
                          >
                            <Trash2 className="w-3 h-3" />
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Editable / Blankable Dashboard Texts & Section Visibility Studio */}
        <div className="space-y-4 pt-6 border-t border-[var(--surface-border)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold">Dashboard Texts &amp; Section Visibility</h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Edit any text appearing on the user dashboard or clear a field completely to leave it blank.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setDashboardCopy((prev) => ({
                    ...prev,
                    heroEyebrow: '',
                    heroTitle: '',
                    heroCtaLabel: '',
                    statPassesLabel: '',
                    statPendingLabel: '',
                    statMemoriesLabel: '',
                    statAlertsLabel: '',
                    featuredLabel: '',
                    featuredCtaLabel: '',
                    recommendedTitle: '',
                    recommendedSubtitle: '',
                    trendingTitle: '',
                    trendingSubtitle: '',
                    curatedTitle: '',
                    curatedSubtitle: '',
                    memoriesTitle: '',
                    memoriesSubtitle: '',
                    recentTitle: '',
                    ordersTitle: '',
                  }))
                }
                className="min-h-[34px] px-3 rounded-xl border border-[var(--surface-border)] text-xs font-semibold hover:border-[var(--accent)]"
              >
                Leave All Texts Blank
              </button>
              <button
                type="button"
                onClick={() =>
                  setDashboardCopy((prev) => ({
                    ...prev,
                    heroEyebrow: undefined,
                    heroTitle: undefined,
                    heroCtaLabel: undefined,
                    statPassesLabel: undefined,
                    statPendingLabel: undefined,
                    statMemoriesLabel: undefined,
                    statAlertsLabel: undefined,
                    featuredLabel: undefined,
                    featuredCtaLabel: undefined,
                    recommendedTitle: undefined,
                    recommendedSubtitle: undefined,
                    trendingTitle: undefined,
                    trendingSubtitle: undefined,
                    curatedTitle: undefined,
                    curatedSubtitle: undefined,
                    memoriesTitle: undefined,
                    memoriesSubtitle: undefined,
                    recentTitle: undefined,
                    ordersTitle: undefined,
                  }))
                }
                className="min-h-[34px] px-3 rounded-xl border border-[var(--surface-border)] text-xs font-semibold hover:border-[var(--accent)] inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                Restore Defaults
              </button>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(
              [
                ['heroEyebrow', 'Hero Eyebrow Text', 'SEASON 2026'],
                ['heroTitle', 'Hero Main Heading', `${platformName} 2026`],
                ['heroCtaLabel', 'Welcome CTA Label', 'Discover Events'],
                ['statPassesLabel', 'Stat 1 Label', 'Active Passes'],
                ['statPendingLabel', 'Stat 2 Label', 'Pending Proofs'],
                ['statMemoriesLabel', 'Stat 3 Label', 'My Memories'],
                ['statAlertsLabel', 'Stat 4 Label', 'Unread Alerts'],
                ['featuredLabel', 'Featured Label', 'Featured Experience'],
                ['featuredCtaLabel', 'Featured Button Text', 'Reserve Tickets'],
                ['recommendedTitle', 'Recommended Section Title', 'Recommended For You'],
                ['recommendedSubtitle', 'Recommended Subtitle', 'Curated from your interests and saved passes.'],
                ['trendingTitle', 'Trending Section Title', 'Trending Now'],
                ['trendingSubtitle', 'Trending Subtitle', 'Popular upcoming experiences across the city.'],
                ['curatedTitle', 'Curated Section Title', 'Curated For You'],
                ['curatedSubtitle', 'Curated Subtitle', 'Select a category or browse all live events.'],
                ['memoriesTitle', 'Memories Section Title', 'Community Memories'],
                ['memoriesSubtitle', 'Memories Subtitle', 'Highlights shared by attendees from recent events.'],
                ['recentTitle', 'Recently Added Title', 'Recently Added'],
                ['ordersTitle', 'Recent Orders Title', 'Recent Orders'],
              ] as Array<[keyof DashboardCopyConfig, string, string]>
            ).map(([key, label, defVal]) => {
              const rawVal = dashboardCopy[key];
              const displayVal = rawVal !== undefined ? String(rawVal) : defVal;
              return (
                <div key={String(key)}>
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    <span>{label}</span>
                    {rawVal === '' && (
                      <span className="text-[10px] font-mono de-text-accent">BLANK</span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={displayVal}
                    onChange={(e) =>
                      setDashboardCopy((prev) => ({
                        ...prev,
                        [key]: e.target.value,
                      }))
                    }
                    placeholder="Leave empty to hide"
                    className="w-full h-10 px-3 rounded-xl de-input text-xs"
                  />
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-2 text-xs">
            {(
              [
                ['showGreeting', 'Welcome Strip'],
                ['showFeatured', 'Featured Stage'],
                ['showStats', 'Stat Counters'],
                ['showAnnouncements', 'Announcements'],
                ['showRecommended', 'Recommended'],
                ['showTrending', 'Trending Shelf'],
                ['showCurated', 'Curated Grid'],
                ['showMemories', 'Memories Preview'],
                ['showRecent', 'Recent & Orders'],
              ] as Array<[keyof DashboardCopyConfig, string]>
            ).map(([key, label]) => (
              <label key={String(key)} className="flex items-center gap-2 cursor-pointer p-2.5 rounded-xl border border-[var(--surface-border)] de-surface-subtle">
                <input
                  type="checkbox"
                  checked={dashboardCopy[key] !== false}
                  onChange={(e) =>
                    setDashboardCopy((prev) => ({
                      ...prev,
                      [key]: e.target.checked,
                    }))
                  }
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="space-y-5 pt-4 border-t border-[var(--surface-border)]">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 de-text-accent" />
            <h3 className="font-display text-lg font-extrabold text-[var(--text-primary)]">
              Brand &amp; Multi-Theme Controls
            </h3>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            Configure the global default theme, allowed user themes, custom brand accent, header logo, and hero banner message. Changes sync across connected clients in real time.
          </p>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Default Platform Theme
              </label>
              <select
                value={defaultThemePreset}
                onChange={(e) => handleSelectDefaultTheme(e.target.value as ThemePresetId)}
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm"
              >
                {ALL_THEME_IDS.map((id) => (
                  <option key={id} value={id}>
                    {THEMES[id].name} — {THEMES[id].tagline}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Default Color Mode
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['dark', 'light'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setDefaultColorMode(mode)}
                    className={`h-11 rounded-xl border text-xs font-semibold capitalize transition-colors ${
                      defaultColorMode === mode
                        ? 'de-bg-accent border-transparent'
                        : 'border-[var(--surface-border)] de-surface-subtle text-[var(--text-secondary)]'
                    }`}
                  >
                    {mode} Mode
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-2">
              Available User Themes ({enabledThemes.length}/{ALL_THEME_IDS.length} enabled)
            </label>
            <div className="grid sm:grid-cols-2 gap-2.5">
              {ALL_THEME_IDS.map((id) => {
                const def = THEMES[id];
                const checked = enabledThemes.includes(id);
                const isDefault = id === defaultThemePreset;
                return (
                  <label
                    key={id}
                    className={`flex items-center justify-between gap-2 p-3 rounded-xl border cursor-pointer text-xs transition-colors ${
                      checked
                        ? 'de-border-accent de-surface-subtle'
                        : 'border-[var(--surface-border)] opacity-60'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleEnabledTheme(id)}
                      />
                      <span className="flex items-center gap-1 shrink-0">
                        {def.swatches.map((sw, sIdx) => (
                          <span
                            key={sIdx}
                            className="w-3 h-3 rounded-full border border-white/25"
                            style={{ backgroundColor: sw }}
                          />
                        ))}
                      </span>
                      <span className="truncate font-semibold">{def.name}</span>
                    </span>
                    {isDefault && (
                      <span className="text-[10px] font-mono uppercase de-text-accent font-bold shrink-0">
                        Default
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Global Brand Accent Override
              </label>
              <div className="flex flex-wrap items-center gap-1.5 mb-2">
                {ACCENT_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setBrandAccentColor(hex)}
                    title={hex}
                    aria-label={`Select accent ${hex}`}
                    className={`w-7 h-7 rounded-lg border transition-transform hover:scale-105 ${
                      brandAccentColor.toLowerCase() === hex.toLowerCase()
                        ? 'border-[var(--text-primary)] ring-2 ring-[var(--accent)]'
                        : 'border-[var(--surface-border)]'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                {brandAccentColor && (
                  <button
                    type="button"
                    onClick={() => setBrandAccentColor('')}
                    className="h-7 px-2 rounded-lg border border-[var(--surface-border)] text-[11px] inline-flex items-center gap-1 text-[var(--text-muted)]"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                )}
              </div>
              <input
                type="text"
                value={brandAccentColor}
                onChange={(e) => setBrandAccentColor(e.target.value)}
                placeholder="Theme default (or #F59E0B)"
                className="w-full h-10 px-3 rounded-xl de-input font-mono text-xs"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Custom Brand Logo (PNG / SVG / WebP)
              </label>
              <div className="flex items-center gap-3">
                {brandLogoUrl ? (
                  <img
                    src={resolveMediaUrl(brandLogoUrl)}
                    alt="Brand logo preview"
                    className="w-11 h-11 rounded-xl object-cover border border-[var(--surface-border)] shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-xl border border-dashed border-[var(--surface-border)] flex items-center justify-center text-[10px] font-mono text-[var(--text-muted)] shrink-0">
                    SVG
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <label className="min-h-[38px] px-3 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:border-[var(--accent)]">
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingLogo ? 'Uploading...' : 'Upload Logo'}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingLogo}
                      onChange={handleBrandLogoUpload}
                      className="hidden"
                    />
                  </label>
                  {brandLogoUrl && (
                    <button
                      type="button"
                      onClick={() => setBrandLogoUrl('')}
                      className="min-h-[38px] px-3 rounded-xl border border-[var(--surface-border)] text-xs text-red-500 font-semibold"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
              {logoProgress && (
                <div className="mt-2">
                  <UploadProgressBar
                    compact
                    progress={logoProgress}
                    onCancel={() => logoAbortRef.current?.abort()}
                  />
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
              Hero Promotional Banner Message (Optional)
            </label>
            <input
              type="text"
              maxLength={180}
              value={heroBannerMessage}
              onChange={(e) => setHeroBannerMessage(e.target.value)}
              placeholder="e.g. Early Bird VIP passes open now for Addis Music Week!"
              className="w-full h-11 px-3.5 rounded-xl de-input text-sm"
            />
          </div>
          <label className="flex items-center gap-2.5 cursor-pointer text-xs text-[var(--text-secondary)] pt-1">
            <input
              type="checkbox"
              checked={applyDefaultToSelf}
              onChange={(e) => setApplyDefaultToSelf(e.target.checked)}
            />
            Also switch my active screen to the global Default Platform Theme &amp; Color Mode on save
          </label>
        </div>

        <button
          type="submit"
          disabled={savingSettings}
          className="min-h-[44px] px-6 rounded-xl de-bg-accent font-semibold text-sm transition-transform active:scale-[0.98]"
        >
          {savingSettings ? 'Saving...' : 'Save Platform Settings'}
        </button>
      </form>

      {/* Admin Password Update Card */}
      <form
        onSubmit={handleUpdateSelfPassword}
        className="rounded-3xl border de-surface p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 de-text-accent" />
          <h3 className="font-display text-lg font-extrabold text-[var(--text-primary)]">
            Update Admin Password
          </h3>
        </div>
        <p className="text-xs text-[var(--text-secondary)]">
          Change your signed-in administrator password. Updating your password invalidates other active sessions on your account.
        </p>

        <div className="grid sm:grid-cols-3 gap-4">
          <input
            type="password"
            required
            value={selfCurrentPw}
            onChange={(e) => setSelfCurrentPw(e.target.value)}
            placeholder="Current password"
            className="h-11 px-3.5 rounded-xl de-input text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            value={selfNewPw}
            onChange={(e) => setSelfNewPw(e.target.value)}
            placeholder="New password (8+ chars)"
            className="h-11 px-3.5 rounded-xl de-input text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            value={selfConfirmPw}
            onChange={(e) => setSelfConfirmPw(e.target.value)}
            placeholder="Confirm new password"
            className="h-11 px-3.5 rounded-xl de-input text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={updatingSelfPw}
          className="min-h-[44px] px-5 rounded-xl de-surface-subtle border border-[var(--surface-border)] hover:border-[var(--accent)] text-sm font-semibold"
        >
          {updatingSelfPw ? 'Updating...' : 'Update Admin Password'}
        </button>
      </form>
    </PageStage>
  );
};
