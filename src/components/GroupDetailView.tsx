import React, { useState, useEffect, useRef } from 'react';
import { useModalScrollLock } from '../hooks/useModalScrollLock';
import {
  User,
  CommunityGroup,
  GroupRole,
  GroupPermission,
  GroupChatMessage,
  GroupResourceFile,
  GroupEvent,
  GroupMember,
  Product,
  ShareableItem,
} from '../types';
import { SharedItemCard } from './share/SharedItemCard';
import { api } from '../services/api';
import {
  MessageSquare,
  Users,
  FolderDown,
  Calendar,
  ShieldCheck,
  ShoppingBag,
  Settings,
  X,
  Send,
  Paperclip,
  Smile,
  Pin,
  Trash2,
  FileText,
  Download,
  Plus,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Globe,
  MapPin,
  UserCheck,
  UserX,
  Volume2,
  Crown,
  Share2,
  Tag,
  Clock,
  Sparkles,
  Search,
  Check,
  Info,
  Phone,
} from 'lucide-react';

interface GroupDetailViewProps {
  group: CommunityGroup;
  currentUser: User | null;
  onBack: () => void;
  onOpenAuth: () => void;
  onUpdateGroup: (updatedGroup: CommunityGroup) => void;
  onNavigateToProduct?: (productId: string) => void;
  onOpenSharedItem?: (item: ShareableItem) => void;
}

export const GroupDetailView: React.FC<GroupDetailViewProps> = ({
  group: initialGroup,
  currentUser,
  onBack,
  onOpenAuth,
  onUpdateGroup,
  onNavigateToProduct,
  onOpenSharedItem,
}) => {
  const [group, setGroup] = useState<CommunityGroup>(initialGroup);
  const [activeTab, setActiveTab] = useState<
    'chat' | 'files' | 'events' | 'members' | 'marketplace' | 'moderation' | 'settings'
  >('chat');

  // Real-time Chat state
  const [chatMessages, setChatMessages] = useState<GroupChatMessage[]>(group.chatMessages || []);
  const [msgText, setMsgText] = useState('');
  const [msgMediaUrl, setMsgMediaUrl] = useState('');
  const [showMediaInput, setShowMediaInput] = useState(false);
  const [replyToMsg, setReplyToMsg] = useState<GroupChatMessage | null>(null);
  const [sendingMsg, setSendingMsg] = useState(false);

  // Files state
  const [files, setFiles] = useState<GroupResourceFile[]>(group.files || []);
  const [fileSearch, setFileSearch] = useState('');
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [fileNameInput, setFileNameInput] = useState('');
  const [fileUrlInput, setFileUrlInput] = useState('');
  const [fileTypeInput, setFileTypeInput] = useState<'pdf' | 'zip' | 'code' | 'doc' | 'image'>('pdf');
  const [fileSizeInput, setFileSizeInput] = useState('2.5 MB');
  const [fileDescInput, setFileDescInput] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);

  // Events state
  const [events, setEvents] = useState<GroupEvent[]>(group.events || []);
  const [showCreateEventModal, setShowCreateEventModal] = useState(false);
  const [eventTitle, setEventTitle] = useState('');
  const [eventDesc, setEventDesc] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [eventTime, setEventTime] = useState('');
  const [eventLoc, setEventLoc] = useState('');
  const [eventMaxAtt, setEventMaxAtt] = useState('');
  const [eventTypeInput, setEventTypeInput] = useState<'Meeting' | 'Workshop' | 'Hackathon' | 'Competition' | 'Deadline'>('Workshop');
  const [creatingEvent, setCreatingEvent] = useState(false);

  // Members state
  const [members, setMembers] = useState<GroupMember[]>(group.members || []);
  const [memberSearch, setMemberSearch] = useState('');
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [userSearchTerm, setUserSearchTerm] = useState('');
  const [addingMemberId, setAddingMemberId] = useState<string | null>(null);
  const [sendingJoinReq, setSendingJoinReq] = useState(false);
  const [privateJoinNote, setPrivateJoinNote] = useState('');

  const [actionMember, setActionMember] = useState<GroupMember | null>(null);
  const [actionType, setActionType] = useState<'mute' | 'kick' | 'ban' | 'warn'>('mute');
  const [actionReason, setActionReason] = useState('');
  const [muteHours, setMuteHours] = useState(24);
  const [processingAction, setProcessingAction] = useState(false);

  // Marketplace products
  const [marketplaceProducts, setMarketplaceProducts] = useState<Product[]>([]);
  const [loadingMarketplace, setLoadingMarketplace] = useState(false);

  // Group Settings & Mod state
  const [settingsName, setSettingsName] = useState(group.name);
  const [settingsUsername, setSettingsUsername] = useState(group.username || '');
  const [settingsDesc, setSettingsDesc] = useState(group.description);
  const [settingsCat, setSettingsCat] = useState(group.category);
  const [settingsTags, setSettingsTags] = useState(group.tags.join(', '));
  const [settingsRules, setSettingsRules] = useState(group.rules.join('\n'));
  const [settingsWelcome, setSettingsWelcome] = useState(group.welcomeMessage || '');
  const [settingsLoc, setSettingsLoc] = useState(group.location || '');
  const [settingsPrivacy, setSettingsPrivacy] = useState(group.privacy);
  const [settingsApproval, setSettingsApproval] = useState(group.approvalRequired);
  const [settingsThemeColor, setSettingsThemeColor] = useState(group.customThemeColor || '#10b981');
  const [settingsLogo, setSettingsLogo] = useState(group.logo || '');
  const [settingsBanner, setSettingsBanner] = useState(group.banner || '');
  const [settingsFeatureChat, setSettingsFeatureChat] = useState(group.featureToggles?.enableChat ?? true);
  const [settingsFeatureFiles, setSettingsFeatureFiles] = useState(group.featureToggles?.enableFiles ?? true);
  const [settingsFeatureEvents, setSettingsFeatureEvents] = useState(group.featureToggles?.enableEvents ?? true);
  const [settingsFeatureMarket, setSettingsFeatureMarket] = useState(group.featureToggles?.enableMarketplace ?? true);
  const [customLinkTitle, setCustomLinkTitle] = useState('');
  const [customLinkUrl, setCustomLinkUrl] = useState('');
  const [customLinks, setCustomLinks] = useState(group.customLinks || []);
  const [privateFollowNote, setPrivateFollowNote] = useState('');
  const [sendingFollowReq, setSendingFollowReq] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  // Guild Voice/Video Call State
  const [activeGuildCall, setActiveGuildCall] = useState<'voice' | 'video' | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isCamOff, setIsCamOff] = useState(false);

  // Follow Request state
  const [followMsgInput, setFollowMsgInput] = useState('');
  const [showFollowModal, setShowFollowModal] = useState(false);
  const [following, setFollowing] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useModalScrollLock(Boolean(showAddMemberModal || showUploadModal || showCreateEventModal || actionMember || showFollowModal));

  // Synchronize group updates and polling
  useEffect(() => {
    fetchGroupDetails();
  }, [initialGroup.id]);

  useEffect(() => {
    if (activeTab === 'chat') {
      const interval = setInterval(() => {
        pollChatMessages();
      }, 3000);
      return () => clearInterval(interval);
    }
  }, [activeTab, group.id]);

  useEffect(() => {
    if (activeTab === 'marketplace') {
      fetchMarketplace();
    }
  }, [activeTab]);

  useEffect(() => {
    if (showAddMemberModal) {
      loadAllUsers();
    }
  }, [showAddMemberModal]);

  const loadAllUsers = async () => {
    try {
      const users = await api.getAllUsers();
      setAllUsers(users);
    } catch (err) {
      console.error('Failed to load users', err);
    }
  };

  const fetchGroupDetails = async () => {
    try {
      const refreshed = await api.getCommunityById(group.id);
      setGroup(refreshed);
      setChatMessages(refreshed.chatMessages || []);
      setFiles(refreshed.files || []);
      setEvents(refreshed.events || []);
      setMembers(refreshed.members || []);
      onUpdateGroup(refreshed);
    } catch (err) {
      console.error('Failed to fetch group details:', err);
    }
  };

  const pollChatMessages = async () => {
    try {
      const msgs = await api.getGroupChat(group.id);
      setChatMessages(msgs);
    } catch (err) {
      console.error('Chat polling error:', err);
    }
  };

  const fetchMarketplace = async () => {
    setLoadingMarketplace(true);
    try {
      const prods = await api.getGroupMarketplace(group.id);
      setMarketplaceProducts(prods);
    } catch (err) {
      console.error('Group marketplace fetch error:', err);
    } finally {
      setLoadingMarketplace(false);
    }
  };

  const handleFollowUnfollow = async () => {
    if (!currentUser) {
      onOpenAuth();
      return;
    }

    setFollowing(true);
    try {
      if (group.isJoined) {
        await api.leaveCommunity(group.id);
        const updated = { ...group, isJoined: false, userRole: 'Guest' as GroupRole, memberCount: Math.max(0, group.memberCount - 1) };
        setGroup(updated);
        onUpdateGroup(updated);
      } else {
        if (group.approvalRequired || group.privacy === 'private') {
          setShowFollowModal(true);
        } else {
          const res = await api.joinCommunity(group.id);
          const updated = { ...group, isJoined: true, userRole: 'Member' as GroupRole, memberCount: group.memberCount + 1 };
          setGroup(updated);
          onUpdateGroup(updated);
        }
      }
    } catch (err) {
      console.error('Follow error:', err);
    } finally {
      setFollowing(false);
    }
  };

  const handleSubmitFollowRequest = async () => {
    if (!currentUser) return;
    setFollowing(true);
    try {
      await api.joinCommunity(group.id, followMsgInput);
      setShowFollowModal(false);
      alert('Follow request submitted to group admins!');
    } catch (err) {
      console.error('Submit follow request error:', err);
    } finally {
      setFollowing(false);
    }
  };

  const handleSendChatMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    if (!msgText?.trim() && !msgMediaUrl?.trim()) return;

    setSendingMsg(true);
    try {
      const newMsg = await api.sendGroupChatMessage(group.id, {
        text: msgText,
        mediaUrl: msgMediaUrl || undefined,
        mediaType: msgMediaUrl ? 'image' : undefined,
        replyToId: replyToMsg?.id,
      });

      setChatMessages((prev) => [...prev, newMsg]);
      setMsgText('');
      setMsgMediaUrl('');
      setShowMediaInput(false);
      setReplyToMsg(null);
    } catch (err: any) {
      alert(err.message || 'Failed to send message.');
    } finally {
      setSendingMsg(false);
    }
  };

  const handleReactMessage = async (msgId: string, emoji: string) => {
    if (!currentUser) return;
    try {
      const updatedReactions = await api.reactToGroupChatMessage(group.id, msgId, emoji);
      setChatMessages((prev) =>
        prev.map((m) => (m && m.id === msgId ? { ...m, reactions: updatedReactions } : m))
      );
    } catch (err) {
      console.error('React error:', err);
    }
  };

  const handlePinMessage = async (msgId: string) => {
    try {
      const res = await api.pinGroupChatMessage(group.id, msgId);
      setChatMessages((prev) =>
        prev.map((m) => (m && m.id === msgId ? { ...m, isPinned: res.isPinned } : m))
      );
    } catch (err) {
      console.error('Pin message error:', err);
    }
  };

  const handleDeleteMessage = async (msgId: string) => {
    if (!confirm('Delete this message for everyone?')) return;
    try {
      await api.deleteGroupChatMessage(group.id, msgId);
      setChatMessages((prev) => prev.filter((m) => m && m.id !== msgId));
    } catch (err: any) {
      alert(err.message || 'Failed to delete message.');
    }
  };

  const handleUploadFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!fileNameInput?.trim() || !fileUrlInput?.trim()) return;

    setUploadingFile(true);
    try {
      const newFile = await api.uploadGroupFile(group.id, {
        name: fileNameInput,
        fileUrl: fileUrlInput,
        fileType: fileTypeInput as any,
        fileSize: fileSizeInput,
        description: fileDescInput,
        version: 'v1.0',
      });

      setFiles((prev) => [newFile, ...prev]);
      setShowUploadModal(false);
      setFileNameInput('');
      setFileUrlInput('');
      setFileDescInput('');
    } catch (err) {
      console.error('Upload file error:', err);
    } finally {
      setUploadingFile(false);
    }
  };

  const handleDownloadFile = async (fileId: string, url: string) => {
    try {
      const res = await api.trackFileDownload(group.id, fileId);
      setFiles((prev) =>
        prev.map((f) => (f && f.id === fileId ? { ...f, downloadsCount: res.downloadsCount } : f))
      );
      if (url && url !== '#') {
        window.open(url, '_blank');
      } else {
        const fileObj = files.find(f => f && f.id === fileId);
        const nameVal = fileObj?.name || (fileObj as any)?.fileName || fileId;
        const blob = new Blob([`EUS Guild Resource Document\nFilename: ${nameVal}\nCommunity: ${group.name}\nDownloaded at: ${new Date().toLocaleString()}`], { type: 'text/plain;charset=utf-8' });
        const downloadUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = downloadUrl;
        a.download = `${nameVal}.txt`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
    } catch (err) {
      console.error('Download file error:', err);
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!eventTitle?.trim() || !eventDate?.trim()) return;

    setCreatingEvent(true);
    try {
      const newEv = await api.createGroupEvent(group.id, {
        title: eventTitle,
        description: eventDesc,
        date: eventDate,
        time: eventTime || '12:00 PM',
        location: eventLoc || 'Campus Central',
        maxAttendees: eventMaxAtt ? Number(eventMaxAtt) : undefined,
        eventType: eventTypeInput as any,
      });

      setEvents((prev) => [newEv, ...prev]);
      setShowCreateEventModal(false);
      setEventTitle('');
      setEventDesc('');
      setEventDate('');
    } catch (err) {
      console.error('Create event error:', err);
    } finally {
      setCreatingEvent(false);
    }
  };

  const handleRSVPEvent = async (eventId: string) => {
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    try {
      const res = await api.rsvpGroupEvent(group.id, eventId);
      setEvents((prev) =>
        prev.map((e) =>
          e && e.id === eventId
            ? {
                ...e,
                rsvpCount: res.rsvpCount,
                rsvpedUserIds: res.isRsvped
                  ? [...(e.rsvpedUserIds || []), currentUser.id]
                  : (e.rsvpedUserIds || []).filter((id) => id !== currentUser.id),
              }
            : e
        )
      );
    } catch (err) {
      console.error('RSVP event error:', err);
    }
  };

  const handleRoleChange = async (targetUserId: string, newRole: GroupRole) => {
    try {
      const res = await api.updateMemberRole(group.id, targetUserId, newRole);
      setMembers((prev) =>
        prev.map((m) => (m && m.userId === targetUserId ? res.member : m))
      );
      alert(`Updated member role to ${newRole}`);
    } catch (err: any) {
      alert(err.message || 'Failed to update member role.');
    }
  };

  const handleTakeMemberAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionMember) return;

    setProcessingAction(true);
    try {
      await api.takeMemberAction(
        group.id,
        actionMember.userId,
        actionType,
        actionReason,
        muteHours
      );
      alert(`Successfully applied ${actionType.toUpperCase()} action.`);
      setActionMember(null);
      fetchGroupDetails();
    } catch (err: any) {
      alert(err.message || 'Failed to perform member action.');
    } finally {
      setProcessingAction(false);
    }
  };

  const handleProcessRequest = async (reqId: string, action: 'approve' | 'decline') => {
    try {
      await api.processJoinRequest(group.id, reqId, action);
      alert(`Request ${action}d!`);
      fetchGroupDetails();
    } catch (err: any) {
      alert(err.message || 'Failed to process join request.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const updated = await api.updateGroup(group.id, {
        name: settingsName,
        username: settingsUsername,
        description: settingsDesc,
        category: settingsCat as any,
        tags: settingsTags.split(',').map((t) => t?.trim()).filter((t) => t.length > 0),
        rules: settingsRules.split('\n').filter((r) => r?.trim().length > 0),
        welcomeMessage: settingsWelcome,
        location: settingsLoc,
        privacy: settingsPrivacy,
        approvalRequired: settingsApproval,
        customThemeColor: settingsThemeColor,
        logo: settingsLogo,
        banner: settingsBanner,
        customLinks,
        featureToggles: {
          enableChat: settingsFeatureChat,
          enableFiles: settingsFeatureFiles,
          enableEvents: settingsFeatureEvents,
          enableMarketplace: settingsFeatureMarket,
        },
      });

      setGroup(updated);
      onUpdateGroup(updated);
      alert('Community customization saved successfully!');
    } catch (err: any) {
      alert(err.message || 'Failed to update settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleToggleSuspendAdmin = async () => {
    if (!confirm(`Are you sure you want to ${group.isSuspended ? 'unsuspend' : 'suspend'} this community?`)) return;
    try {
      const res = await api.suspendCommunityAdmin(group.id);
      alert(res.isSuspended ? 'Community has been suspended by System Admin.' : 'Community unsuspended.');
      fetchGroupDetails();
    } catch (err: any) {
      alert(err.message || 'Failed to toggle suspension.');
    }
  };

  const handleDeleteGuildAdmin = async () => {
    if (!confirm(`ADMIN WARNING: Are you sure you want to PERMANENTLY delete "${group.name}" from the entire platform?`)) return;
    try {
      await api.deleteCommunityAdmin(group.id);
      alert('Community deleted permanently.');
      onBack();
    } catch (err: any) {
      alert(err.message || 'Failed to delete community.');
    }
  };

  const handleDeleteUserAdmin = async (userId: string, userName: string) => {
    if (!confirm(`ADMIN WARNING: Delete standard user "${userName}" permanently from the entire system?`)) return;
    try {
      await api.deleteUserAdmin(userId);
      alert(`User "${userName}" deleted from system.`);
      setActionMember(null);
      fetchGroupDetails();
    } catch (err: any) {
      alert(err.message || 'Failed to delete user.');
    }
  };

  const handleAddMember = async (targetUserId: string) => {
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    
    setAddingMemberId(targetUserId);
    try {
      const res = await api.addGroupMember(group.id, targetUserId);
      if (res.success) {
        alert('Member added successfully.');
        fetchGroupDetails(); // refresh members list
        setShowAddMemberModal(false);
      }
    } catch (err: any) {
      alert(err.message || 'Failed to add member.');
    } finally {
      setAddingMemberId(null);
    }
  };

  const handleSendPrivateJoinRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    setSendingJoinReq(true);
    try {
      const res = await api.joinCommunity(group.id, privateJoinNote);
      alert(res.message || `Request sent to Creator ${group.ownerName}!`);
      fetchGroupDetails();
    } catch (err: any) {
      alert(err.message || 'Failed to submit join request.');
    } finally {
      setSendingJoinReq(false);
    }
  };

  const handleCopyInviteLink = () => {
    const link = `${window.location.origin}/group/${group.username || group.id}`;
    navigator.clipboard.writeText(link);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const userRole = group.userRole || 'Guest';
  const hasModPermissions =
    ['Owner', 'Chief Owner', 'Admin', 'Moderator'].includes(userRole) ||
    (group.userPermissions || []).includes('mute_members');

  const isChannel = group.type === 'channel';
  
  const canSendMessage = 
    group.userPermissions?.includes('send_messages') || 
    ['Owner', 'Chief Owner', 'Admin'].includes(userRole) ||
    (!isChannel && group.isJoined); // For standard groups, joined members can send if not restricted

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 pb-16">
      {/* Platform System Admin Control Bar */}
      {(currentUser?.role === 'admin') && (
        <div className="bg-red-950/80 border-b border-red-500/40 px-4 py-2.5 backdrop-blur-md sticky top-0 z-50">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-2 text-red-300 font-extrabold">
              <ShieldCheck className="w-4 h-4 text-red-400" />
              <span>Platform System Admin Control Panel</span>
              {group.isSuspended && (
                <span className="px-2 py-0.5 rounded-full bg-red-500/30 text-red-300 border border-red-500/50 font-bold">
                  [SUSPENDED]
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleToggleSuspendAdmin}
                className="px-3 py-1 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-bold transition-all"
              >
                {group.isSuspended ? 'Unsuspend Community' : 'Suspend Community'}
              </button>
              <button
                onClick={handleDeleteGuildAdmin}
                className="px-3 py-1 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold transition-all shadow-md"
              >
                Delete Community
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Banner & Header */}
      <div className="relative bg-zinc-900 border-b border-zinc-800">
        <div className="h-48 sm:h-64 w-full relative overflow-hidden bg-zinc-800">
          <img
            src={group.banner}
            alt={group.name}
            className="w-full h-full object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/40 to-transparent" />
          <button
            onClick={onBack}
            className="absolute top-4 left-4 z-20 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900/80 backdrop-blur-md border border-zinc-700/60 text-zinc-200 text-xs font-semibold hover:bg-zinc-800 transition-all"
          >
            ← Back to Guilds Hub
          </button>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative -mt-16 sm:-mt-20 pb-6 z-10">
          <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4">
            <div className="flex items-end gap-4">
              <img
                src={group.logo}
                alt={group.name}
                className="w-24 h-24 sm:w-32 sm:h-32 rounded-2xl border-4 border-zinc-950 object-cover shadow-2xl bg-zinc-800"
              />
              <div className="mb-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                    {group.name}
                  </h1>
                  <span className="text-emerald-400 text-sm font-semibold">
                    {group.username}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                      group.privacy === 'private'
                        ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                        : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                    }`}
                  >
                    {group.privacy === 'private' ? <Lock className="w-3 h-3" /> : <Globe className="w-3 h-3" />}
                    {group.privacy.toUpperCase()}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs font-bold">
                    <Crown className="w-3 h-3" />
                    Role: {userRole}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-zinc-400 mt-1 max-w-3xl">
                  {group.description}
                </p>
                <div className="flex items-center gap-4 text-xs text-zinc-400 mt-2 flex-wrap">
                  <span className="flex items-center gap-1 font-medium text-zinc-300">
                    <Users className="w-3.5 h-3.5 text-emerald-400" />
                    {group.memberCount.toLocaleString()} Members
                  </span>
                  {group.location && (
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-rose-400" />
                      {group.location}
                    </span>
                  )}
                  <span className="flex items-center gap-1 text-zinc-400">
                    <Clock className="w-3.5 h-3.5 text-indigo-400" />
                    Created {new Date(group.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                onClick={handleCopyInviteLink}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-200 hover:bg-zinc-700 text-xs font-semibold transition-all"
              >
                <Share2 className="w-4 h-4 text-emerald-400" />
                {copiedLink ? 'Link Copied!' : 'Invite'}
              </button>

              <button
                onClick={handleFollowUnfollow}
                disabled={following}
                className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl font-bold text-sm shadow-lg transition-all ${
                  group.isJoined
                    ? 'bg-zinc-800 text-zinc-300 border border-zinc-700 hover:bg-zinc-700'
                    : 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400 shadow-emerald-500/20'
                }`}
              >
                {group.isJoined ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    Followed
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    {group.approvalRequired ? 'Request to Follow' : 'Follow'}
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Group Tags & Rules Ribbon */}
          <div className="mt-4 pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-4 flex-wrap text-xs">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Tag className="w-3.5 h-3.5 text-zinc-500" />
              {group.tags.map((t, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded-md bg-zinc-800/80 border border-zinc-700/60 text-zinc-300 font-medium"
                >
                  {t}
                </span>
              ))}
            </div>
            {group.rules && group.rules.length > 0 && (
              <div className="text-zinc-400 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span className="font-semibold text-zinc-300">Rule 1:</span> {group.rules[0]}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Group Navigation Tabs */}
      <div className="sticky top-0 z-30 bg-zinc-900/90 backdrop-blur-md border-b border-zinc-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-1 overflow-x-auto scrollbar-none py-2">
          <button
            onClick={() => setActiveTab('chat')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
              activeTab === 'chat'
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            Chat Room
            {chatMessages.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-extrabold">
                {chatMessages.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('files')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
              activeTab === 'files'
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
            }`}
          >
            <FolderDown className="w-4 h-4" />
            Files & Repository ({files.length})
          </button>

          <button
            onClick={() => setActiveTab('events')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
              activeTab === 'events'
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
            }`}
          >
            <Calendar className="w-4 h-4" />
            Events ({events.length})
          </button>

          <button
            onClick={() => setActiveTab('members')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
              activeTab === 'members'
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
            }`}
          >
            <Users className="w-4 h-4" />
            Members ({members.length})
          </button>

          <button
            onClick={() => setActiveTab('marketplace')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
              activeTab === 'marketplace'
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            Group Market
          </button>

          {hasModPermissions && (
            <button
              onClick={() => setActiveTab('moderation')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                activeTab === 'moderation'
                  ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                  : 'text-amber-400/70 hover:text-amber-300 hover:bg-amber-950/20'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              Mod Queue
              {(group.joinRequests || []).filter((r) => r.status === 'pending').length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-500/30 text-amber-200 text-[10px] font-extrabold animate-pulse">
                  {(group.joinRequests || []).filter((r) => r.status === 'pending').length}
                </span>
              )}
            </button>
          )}

          {userRole === 'Owner' && (
            <button
              onClick={() => setActiveTab('settings')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${
                activeTab === 'settings'
                  ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/30'
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
              }`}
            >
              <Settings className="w-4 h-4" />
              Settings
            </button>
          )}
        </div>
      </div>

      {/* Main Tab Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 mb-24">
        {/* TAB 1: REAL-TIME CHAT */}
        {activeTab === 'chat' && (
          <div className="bg-zinc-900 rounded-2xl border border-zinc-800 flex flex-col h-[calc(100vh-320px)] min-h-[500px] shadow-2xl overflow-hidden">
            {/* Live Call Control Header */}
            <div className="px-4 py-2.5 bg-zinc-950/40 border-b border-zinc-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-zinc-400 shrink-0">
              <span className="font-bold flex items-center gap-1.5 text-zinc-300">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Live Guild Voice & Video Calling Room Active
              </span>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => {
                    setActiveGuildCall('voice');
                  }}
                  className="flex-1 sm:flex-none px-3 py-1.5 bg-emerald-600/10 hover:bg-emerald-600/20 text-emerald-400 border border-emerald-500/30 rounded-lg font-bold flex items-center justify-center gap-1 transition-all text-[11px]"
                >
                  <Phone className="w-3.5 h-3.5" /> Join Voice
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveGuildCall('video');
                  }}
                  className="flex-1 sm:flex-none px-3 py-1.5 bg-[#2aabee]/10 hover:bg-[#2aabee]/20 text-[#2aabee] border border-[#2aabee]/30 rounded-lg font-bold flex items-center justify-center gap-1 transition-all text-[11px]"
                >
                  <span className="material-symbols-outlined text-sm leading-none flex items-center justify-center">videocam</span> Join Video
                </button>
              </div>
            </div>

            {/* Pinned Messages Header */}
            {chatMessages.some((m) => m.isPinned) && (
              <div className="bg-emerald-950/40 border-b border-emerald-500/20 px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-emerald-400 font-semibold truncate">
                  <Pin className="w-3.5 h-3.5 flex-shrink-0" />
                  <span className="truncate">
                    Pinned: {chatMessages.find((m) => m.isPinned)?.text}
                  </span>
                </div>
                <span className="text-zinc-500 text-[10px] whitespace-nowrap">
                  By {chatMessages.find((m) => m.isPinned)?.senderName}
                </span>
              </div>
            )}

            {/* Chat History List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {chatMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 text-zinc-500">
                  <MessageSquare className="w-12 h-12 text-zinc-700 mb-2" />
                  <p className="font-bold text-zinc-300">No messages in this chat room yet</p>
                  <p className="text-xs text-zinc-500 mt-1">Be the first member to post a message!</p>
                </div>
              ) : (
                chatMessages.map((msg) => {
                  const isMine = msg.senderId === currentUser?.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-3 items-start group ${isMine ? 'flex-row-reverse' : ''}`}
                    >
                      <img
                        src={msg.senderAvatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80'}
                        alt={msg.senderName}
                        className="w-8 h-8 rounded-full object-cover border border-zinc-700 flex-shrink-0"
                      />

                      <div className={`max-w-[75%] ${isMine ? 'items-end' : 'items-start'}`}>
                        <div className="flex items-center gap-2 mb-1 text-xs">
                          <span className="font-bold text-zinc-200">{msg.senderName}</span>
                          <span className="px-1.5 py-0.2 rounded bg-zinc-800 text-[10px] text-zinc-400 font-medium">
                            {msg.senderRole || 'Member'}
                          </span>
                          <span className="text-[10px] text-zinc-500">
                            {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>

                        {/* Reply Banner preview if replied */}
                        {msg.replyToText && (
                          <div className="mb-1 p-2 rounded-lg bg-zinc-800/80 border-l-2 border-emerald-500 text-xs text-zinc-300 italic">
                            <span className="font-bold text-emerald-400">{msg.replyToSender}: </span>
                            {msg.replyToText}
                          </div>
                        )}

                        <div
                          className={`p-3.5 rounded-2xl text-sm ${
                            isMine
                              ? 'bg-emerald-600 text-white rounded-tr-none'
                              : 'bg-zinc-800 text-zinc-100 rounded-tl-none border border-zinc-700/60'
                          }`}
                        >
                          {msg.sharedItem && (
                            <div className="mb-2">
                              <SharedItemCard 
                                item={msg.sharedItem} 
                                onClick={(item) => onOpenSharedItem && onOpenSharedItem(item)}
                              />
                            </div>
                          )}
                          <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                          {msg.mediaUrl && (
                            <img
                              src={msg.mediaUrl}
                              alt="Media attachment"
                              className="mt-2 rounded-lg max-h-60 w-full object-cover border border-zinc-700"
                            />
                          )}
                        </div>

                        {/* Reactions row */}
                        <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                          {['👍', '🔥', '🚀', '❤️', '💡'].map((emoji) => {
                            const count = (msg.reactions?.[emoji] || []).length;
                            const reactedByMe = (msg.reactions?.[emoji] || []).includes(currentUser?.id || '');
                            return (
                              <button
                                key={emoji}
                                onClick={() => handleReactMessage(msg.id, emoji)}
                                className={`px-2 py-0.5 rounded-full text-xs flex items-center gap-1 border transition-all ${
                                  reactedByMe
                                    ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300 font-bold'
                                    : 'bg-zinc-800/60 border-zinc-700/60 text-zinc-400 hover:text-zinc-200'
                                }`}
                              >
                                <span>{emoji}</span>
                                {count > 0 && <span className="text-[10px]">{count}</span>}
                              </button>
                            );
                          })}

                          <button
                            onClick={() => setReplyToMsg(msg)}
                            className="text-[10px] text-zinc-500 hover:text-emerald-400 underline ml-1"
                          >
                            Reply
                          </button>

                          {hasModPermissions && (
                            <>
                              <button
                                onClick={() => handlePinMessage(msg.id)}
                                className="text-[10px] text-zinc-500 hover:text-amber-400 ml-1"
                                title="Pin message"
                              >
                                <Pin className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => handleDeleteMessage(msg.id)}
                                className="text-[10px] text-zinc-500 hover:text-rose-400 ml-1"
                                title="Delete message"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Floating Message Sending Panel (detached from chat window) */}
        {activeTab === 'chat' && (
          <div className="fixed bottom-0 left-0 w-full z-50 bg-zinc-950/80 backdrop-blur-xl border-t border-zinc-800 pb-[env(safe-area-inset-bottom)] shadow-[0_-10px_40px_rgba(0,0,0,0.5)]">
            <div className="max-w-7xl mx-auto">
              {/* Reply active bar */}
              {replyToMsg && (
                <div className="bg-zinc-800/90 border-b border-zinc-700 px-4 py-2 flex items-center justify-between text-xs">
                  <span className="text-zinc-300 truncate pr-4">
                    Replying to <span className="font-bold text-emerald-400">{replyToMsg.senderName}</span>: "{replyToMsg.text}"
                  </span>
                  <button
                    onClick={() => setReplyToMsg(null)}
                    className="text-zinc-400 hover:text-white flex-shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Media input expansion */}
              {showMediaInput && (
                <div className="p-3 bg-zinc-900 border-b border-zinc-800 flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Paste Image or Media URL..."
                    value={msgMediaUrl}
                    onChange={(e) => setMsgMediaUrl(e.target.value)}
                    className="flex-1 px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-zinc-200 focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    onClick={() => setShowMediaInput(false)}
                    className="text-xs text-zinc-400 hover:text-zinc-200"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {/* Send Message Input Form */}
              {canSendMessage ? (
                <form
                  onSubmit={handleSendChatMessage}
                  className="p-2 sm:p-3 flex items-center gap-2"
                >
                  <button
                    type="button"
                    onClick={() => setShowMediaInput(!showMediaInput)}
                    className="p-2.5 rounded-xl bg-zinc-900 text-zinc-400 hover:text-emerald-400 hover:bg-zinc-800 transition-all shadow-sm"
                    title="Attach Image / Media"
                  >
                    <Paperclip className="w-5 h-5" />
                  </button>

                  <input
                    type="text"
                    placeholder={
                      group.isJoined || group.privacy === 'public'
                        ? 'Write a message...'
                        : 'Join to chat...'
                    }
                    disabled={!group.isJoined && group.privacy !== 'public'}
                    value={msgText}
                    onChange={(e) => setMsgText(e.target.value)}
                    className="flex-1 px-4 py-3 rounded-xl bg-zinc-900 border border-zinc-800 text-sm text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all shadow-inner"
                  />

                  <button
                    type="submit"
                    disabled={sendingMsg || (!msgText?.trim() && !msgMediaUrl?.trim())}
                    className="px-4 sm:px-5 py-3 rounded-xl bg-emerald-500 text-zinc-950 font-bold text-sm hover:bg-emerald-400 disabled:opacity-50 transition-all shadow-lg shadow-emerald-500/20 flex items-center gap-1.5"
                  >
                    <Send className="w-4 h-4" />
                    <span className="hidden sm:inline">Send</span>
                  </button>
                </form>
              ) : (
                <div className="p-4 text-center text-zinc-500 text-sm font-medium">
                  {isChannel ? 'Only administrators can post in this channel.' : 'You do not have permission to send messages.'}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: FILES & RESOURCE REPOSITORY */}
        {activeTab === 'files' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-zinc-900 p-4 rounded-2xl border border-zinc-800">
              <div className="relative flex-1 w-full">
                <Search className="w-4 h-4 absolute left-3.5 top-3 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Search repository PDFs, code templates, slides, exam sheets..."
                  value={fileSearch}
                  onChange={(e) => setFileSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-zinc-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <button
                onClick={() => {
                  if (!currentUser) onOpenAuth();
                  else setShowUploadModal(true);
                }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 text-zinc-950 font-bold text-sm hover:bg-emerald-400 transition-all w-full sm:w-auto justify-center"
              >
                <Plus className="w-4 h-4" />
                Upload Resource File
              </button>
            </div>

            {/* Files Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {files
                .filter((f) => f.name.toLowerCase().includes(fileSearch.toLowerCase()))
                .map((file) => (
                  <div
                    key={file.id}
                    className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-emerald-500/40 transition-all shadow-lg flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                          <FileText className="w-6 h-6" />
                        </div>
                        <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-[10px] font-bold text-zinc-400 border border-zinc-700">
                          {file.version || 'v1.0'}
                        </span>
                      </div>

                      <h3 className="font-bold text-zinc-100 text-sm line-clamp-1">{file.name}</h3>
                      <p className="text-xs text-zinc-400 mt-1 line-clamp-2">
                        {file.description || 'University group resource document.'}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-zinc-800 flex items-center justify-between text-xs text-zinc-400">
                      <div>
                        <p className="text-[11px] font-semibold text-zinc-300">By {file.uploadedByName}</p>
                        <p className="text-[10px] text-zinc-500">{file.fileSize} • {file.downloadsCount} Downloads</p>
                      </div>

                      <button
                        onClick={() => handleDownloadFile(file.id, file.fileUrl)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500 hover:text-zinc-950 font-bold text-xs transition-all"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* TAB 3: EVENTS & MEETUPS */}
        {activeTab === 'events' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between bg-zinc-900 p-4 rounded-2xl border border-zinc-800">
              <div>
                <h2 className="text-lg font-bold text-white">Upcoming Group Activities & Events</h2>
                <p className="text-xs text-zinc-400">Hackathons, workshops, study sessions & inter-block competitions.</p>
              </div>

              <button
                onClick={() => {
                  if (!currentUser) onOpenAuth();
                  else setShowCreateEventModal(true);
                }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 text-zinc-950 font-bold text-sm hover:bg-emerald-400 transition-all"
              >
                <Plus className="w-4 h-4" />
                Schedule Event
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {events.map((ev) => {
                const isRsvped = (ev.rsvpedUserIds || []).includes(currentUser?.id || '');
                return (
                  <div
                    key={ev.id}
                    className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-emerald-500/30 transition-all shadow-xl flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 font-bold text-xs">
                          {ev.eventType}
                        </span>
                        <span className="text-xs text-zinc-400 flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-emerald-400" />
                          {ev.rsvpCount} RSVPed
                        </span>
                      </div>

                      <h3 className="text-base font-extrabold text-white">{ev.title}</h3>
                      <p className="text-xs text-zinc-400 mt-1 line-clamp-2">{ev.description}</p>

                      <div className="mt-4 space-y-1.5 text-xs text-zinc-300">
                        <p className="flex items-center gap-2">
                          <Calendar className="w-4 h-4 text-emerald-400" />
                          <span className="font-semibold">{ev.date}</span> at {ev.time}
                        </p>
                        <p className="flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-rose-400" />
                          <span>{ev.location}</span>
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 pt-3 border-t border-zinc-800 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <img
                          src={ev.organizerAvatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80'}
                          alt={ev.organizerName}
                          className="w-6 h-6 rounded-full object-cover"
                        />
                        <span className="text-xs text-zinc-400">By {ev.organizerName}</span>
                      </div>

                      <button
                        onClick={() => handleRSVPEvent(ev.id)}
                        className={`px-4 py-1.5 rounded-xl font-bold text-xs transition-all ${
                          isRsvped
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            : 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400'
                        }`}
                      >
                        {isRsvped ? '✓ RSVPed' : 'RSVP Now'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: MEMBERS & RBAC HIERARCHY */}
        {activeTab === 'members' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between bg-zinc-900 p-4 rounded-2xl border border-zinc-800 gap-4">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-3 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Search group members by name or role..."
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-zinc-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-zinc-400 whitespace-nowrap">
                  Total Members: {members.length}
                </span>
                
                {hasModPermissions && (
                  <button
                    onClick={() => setShowAddMemberModal(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 text-xs font-bold transition-all"
                  >
                    <Plus className="w-4 h-4" />
                    Add Member
                  </button>
                )}
              </div>
            </div>

            <div className="bg-zinc-900 rounded-2xl border border-zinc-800 divide-y divide-zinc-800 overflow-hidden shadow-xl">
              {members
                .filter((m) => m.name.toLowerCase().includes(memberSearch.toLowerCase()) || m.role.toLowerCase().includes(memberSearch.toLowerCase()))
                .map((m) => (
                  <div key={m.userId} className="p-4 flex items-center justify-between gap-4 hover:bg-zinc-800/40 transition-all">
                    <div className="flex items-center gap-3">
                      <img
                        src={m.avatar}
                        alt={m.name}
                        className="w-10 h-10 rounded-full object-cover border border-zinc-700"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-bold text-zinc-100 text-sm">{m.name}</p>
                          {m.verified && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              m.role === 'Owner'
                                ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                                : m.role === 'Admin' || m.role === 'Chief Owner'
                                ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-400'
                                : 'bg-zinc-800 border-zinc-700 text-zinc-300'
                            }`}
                          >
                            {m.role}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-500 mt-0.5">
                          Joined {new Date(m.joinedAt).toLocaleDateString()} {m.department ? `• ${m.department}` : ''}
                        </p>
                      </div>
                    </div>

                    {/* Mod Action Controls */}
                    {hasModPermissions && m.userId !== currentUser?.id && (
                      <div className="flex items-center gap-2">
                        {userRole === 'Owner' && (
                          <select
                            value={m.role}
                            onChange={(e) => handleRoleChange(m.userId, e.target.value as GroupRole)}
                            className="px-2 py-1 rounded-lg bg-zinc-800 border border-zinc-700 text-xs text-zinc-200 focus:outline-none"
                          >
                            <option value="Owner">Owner</option>
                            <option value="Chief Owner">Chief Owner</option>
                            <option value="Admin">Admin</option>
                            <option value="Moderator">Moderator</option>
                            <option value="Verified Leader">Verified Leader</option>
                            <option value="Member">Member</option>
                          </select>
                        )}

                        <button
                          onClick={() => setActionMember(m)}
                          className="px-3 py-1 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/30 text-xs font-semibold hover:bg-rose-500 hover:text-white transition-all"
                        >
                          Moderate
                        </button>

                        {(currentUser?.role === 'admin') && (m.role as string) !== 'admin' && (
                          <button
                            onClick={() => handleDeleteUserAdmin(m.userId, m.name)}
                            className="px-2.5 py-1 rounded-lg bg-red-700 hover:bg-red-600 text-white text-xs font-bold transition-all"
                            title="System Admin: Delete standard user from platform"
                          >
                            Delete User
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* TAB 5: GROUP NEXUS */}
        {activeTab === 'marketplace' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between bg-zinc-900 p-4 rounded-2xl border border-zinc-800">
              <div>
                <h2 className="text-lg font-bold text-white">Group Marketplace Listings</h2>
                <p className="text-xs text-zinc-400">Products & services listed specifically for members of {group.name}.</p>
              </div>
            </div>

            {loadingMarketplace ? (
              <div className="text-center py-12 text-zinc-500">Loading group products...</div>
            ) : marketplaceProducts.length === 0 ? (
              <div className="text-center py-12 bg-zinc-900 rounded-2xl border border-zinc-800 p-8">
                <ShoppingBag className="w-12 h-12 text-zinc-600 mx-auto mb-2" />
                <p className="font-bold text-zinc-200">No active marketplace items for this group yet</p>
                <p className="text-xs text-zinc-500 mt-1">Tag your marketplace listings with #{group.name.replace(/\s+/g, '')} to feature them here!</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {marketplaceProducts.map((p) => (
                  <div
                    key={p.id}
                    onClick={() => onNavigateToProduct && onNavigateToProduct(p.id)}
                    className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-emerald-500/40 cursor-pointer transition-all shadow-lg"
                  >
                    <img src={p.photos[0]} alt={p.name} className="w-full h-40 object-cover rounded-xl mb-3" />
                    <h3 className="font-bold text-zinc-100 text-sm">{p.name}</h3>
                    <p className="text-emerald-400 font-extrabold text-base mt-1">{p.price} ETB</p>
                    <p className="text-xs text-zinc-500 mt-1">Seller: {p.sellerName}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 6: MODERATION QUEUE & AUDIT LOGS */}
        {activeTab === 'moderation' && hasModPermissions && (
          <div className="space-y-8">
            {/* Join Requests Queue */}
            <div className="bg-zinc-900 p-6 rounded-2xl border border-zinc-800">
              <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                <Users className="w-5 h-5 text-amber-400" />
                Pending Join Requests ({(group.joinRequests || []).filter((r) => r.status === 'pending').length})
              </h2>

              {(group.joinRequests || []).filter((r) => r.status === 'pending').length === 0 ? (
                <p className="text-xs text-zinc-500">No pending join requests in queue.</p>
              ) : (
                <div className="space-y-3">
                  {(group.joinRequests || [])
                    .filter((r) => r.status === 'pending')
                    .map((req) => (
                      <div key={req.id} className="p-4 rounded-xl bg-zinc-800/60 border border-zinc-700/60 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <img src={req.userAvatar} alt={req.userName} className="w-10 h-10 rounded-full object-cover" />
                          <div>
                            <p className="font-bold text-sm text-zinc-200">{req.userName}</p>
                            <p className="text-xs text-zinc-400 italic">"{req.message}"</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleProcessRequest(req.id, 'approve')}
                            className="px-3 py-1.5 rounded-xl bg-emerald-500 text-zinc-950 font-bold text-xs hover:bg-emerald-400"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleProcessRequest(req.id, 'decline')}
                            className="px-3 py-1.5 rounded-xl bg-zinc-700 text-zinc-300 font-bold text-xs hover:bg-zinc-600"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* Audit Logs */}
            <div className="bg-zinc-900 p-6 rounded-2xl border border-zinc-800">
              <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-indigo-400" />
                Group Audit Trail Logs
              </h2>

              <div className="space-y-2">
                {(group.auditLogs || []).map((log) => (
                  <div key={log.id} className="p-3 rounded-xl bg-zinc-800/40 border border-zinc-700/40 text-xs flex items-center justify-between">
                    <div>
                      <span className="font-bold text-emerald-400">{log.actorName}: </span>
                      <span className="text-zinc-200">{log.details}</span>
                    </div>
                    <span className="text-[10px] text-zinc-500">{new Date(log.timestamp).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 7: GROUP SETTINGS & CUSTOMIZATION */}
        {activeTab === 'settings' && (userRole === 'Owner' || currentUser?.role === 'admin') && (
          <form onSubmit={handleSaveSettings} className="bg-zinc-900 p-6 sm:p-8 rounded-2xl border border-zinc-800 space-y-6 max-w-4xl mx-auto shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div>
                <h2 className="text-xl font-extrabold text-white flex items-center gap-2">
                  <Settings className="w-5 h-5 text-emerald-400" />
                  Community Branding & Customization
                </h2>
                <p className="text-xs text-zinc-400 mt-1">Configure theme accent, handle, privacy shields, links, and enabled features.</p>
              </div>
              <span className="px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold">
                {userRole === 'Owner' ? 'Creator Admin' : 'Platform System Admin'}
              </span>
            </div>

            {/* Basic Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">Community Name</label>
                <input
                  type="text"
                  required
                  value={settingsName}
                  onChange={(e) => setSettingsName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">Group @Handle (Username)</label>
                <input
                  type="text"
                  placeholder="@handle"
                  value={settingsUsername}
                  onChange={(e) => setSettingsUsername(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-emerald-400 font-mono focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-zinc-300 mb-1">Description & Purpose</label>
              <textarea
                rows={3}
                required
                value={settingsDesc}
                onChange={(e) => setSettingsDesc(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* Logo and Banner Upload with FileReader (Base64) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 p-4 rounded-2xl bg-zinc-950/60 border border-zinc-800">
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">Community Logo (Select from Gallery)</label>
                <div className="flex items-center gap-4">
                  <img
                    src={settingsLogo || 'https://images.unsplash.com/photo-1582213782179-e0d53f98f2ca?auto=format&fit=crop&w=120&q=80'}
                    alt="Logo Preview"
                    className="w-16 h-16 object-cover rounded-xl border border-zinc-850"
                  />
                  <div className="flex-1">
                    <input
                      type="file"
                      accept="image/*"
                      id="logo-upload"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          if (file.size > 8 * 1024 * 1024) {
                            alert('File size exceeds 8MB limit.');
                            return;
                          }
                          const reader = new FileReader();
                          reader.onload = (event) => {
                            if (event.target?.result) {
                              setSettingsLogo(event.target.result as string);
                            }
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                    />
                    <label
                      htmlFor="logo-upload"
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold cursor-pointer border border-zinc-700"
                    >
                      <span className="material-symbols-outlined text-sm">photo_library</span>
                      Select Logo
                    </label>
                    <p className="text-[10px] text-zinc-500 mt-1">Recommended size: 512x512 PNG/JPG</p>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">Community Banner (Select from Gallery)</label>
                <div className="flex items-center gap-4">
                  <img
                    src={settingsBanner || 'https://images.unsplash.com/photo-1557804506-669a67965ba0?auto=format&fit=crop&w=800&q=80'}
                    alt="Banner Preview"
                    className="w-24 h-12 object-cover rounded-xl border border-zinc-850"
                  />
                  <div className="flex-1">
                    <input
                      type="file"
                      accept="image/*"
                      id="banner-upload"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          if (file.size > 8 * 1024 * 1024) {
                            alert('File size exceeds 8MB limit.');
                            return;
                          }
                          const reader = new FileReader();
                          reader.onload = (event) => {
                            if (event.target?.result) {
                              setSettingsBanner(event.target.result as string);
                            }
                          };
                          reader.readAsDataURL(file);
                        }
                      }}
                    />
                    <label
                      htmlFor="banner-upload"
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold cursor-pointer border border-zinc-700"
                    >
                      <span className="material-symbols-outlined text-sm">photo_library</span>
                      Select Banner
                    </label>
                    <p className="text-[10px] text-zinc-500 mt-1">Recommended size: 1200x400 JPG</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Verification Request Status Block */}
            <div className="p-4 rounded-2xl bg-zinc-950/60 border border-zinc-800 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-extrabold text-zinc-200 flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-emerald-400 text-lg">verified</span>
                    Verified Creator & Premium Guild Status
                  </h3>
                  <p className="text-[11px] text-zinc-400 mt-1">
                    Verified communities are featured with a verification badge and get listed at the top of discover/search results.
                  </p>
                </div>
                <div>
                  {group.verified ? (
                    <span className="px-3 py-1 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center gap-1">
                      <span className="material-symbols-outlined text-sm">check_circle</span> Verified Guild
                    </span>
                  ) : group.verificationRequested ? (
                    <span className="px-3 py-1 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-bold flex items-center gap-1">
                      <span className="material-symbols-outlined text-sm">hourglass_empty</span> Pending Admin Review
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.requestCommunityVerification(group.id);
                          setGroup(prev => ({ ...prev, verificationRequested: true }));
                          alert('🎉 Verification request submitted to Platform Admin successfully! We will review your guild branding.');
                        } catch (err: any) {
                          alert(err.message || 'Failed to submit verification request.');
                        }
                      }}
                      className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs rounded-xl transition-all shadow-md shadow-emerald-500/10"
                    >
                      Request Verification
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Theme & Privacy Settings */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-2xl bg-zinc-950/60 border border-zinc-800">
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">Brand Accent Color</label>
                <div className="flex items-center gap-2 mt-1">
                  {['#10b981', '#6366f1', '#f59e0b', '#f43f5e', '#06b6d4', '#8b5cf6', '#eab308'].map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSettingsThemeColor(color)}
                      className={`w-7 h-7 rounded-full border-2 transition-transform ${
                        settingsThemeColor === color ? 'scale-110 border-white ring-2 ring-emerald-500/50' : 'border-transparent opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">Privacy Shield</label>
                <select
                  value={settingsPrivacy}
                  onChange={(e) => setSettingsPrivacy(e.target.value as any)}
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200"
                >
                  <option value="public">Public (Open access)</option>
                  <option value="private">Private (Creator approves newcomers)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">Join Approval</label>
                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="checkbox"
                    id="setAppr"
                    checked={settingsApproval}
                    onChange={(e) => setSettingsApproval(e.target.checked)}
                    className="rounded text-emerald-500 focus:ring-emerald-500"
                  />
                  <label htmlFor="setAppr" className="text-xs text-zinc-300 font-semibold cursor-pointer">
                    Require Creator Approval
                  </label>
                </div>
              </div>
            </div>

            {/* Custom Links Manager */}
            <div className="space-y-3 p-4 rounded-2xl bg-zinc-950/60 border border-zinc-800">
              <h3 className="text-xs font-extrabold text-zinc-200 uppercase tracking-wider">Custom External Links (Discord, GitHub, Drive)</h3>
              
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Link Label (e.g., Discord Channel)"
                  value={customLinkTitle}
                  onChange={(e) => setCustomLinkTitle(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200"
                />
                <input
                  type="url"
                  placeholder="https://..."
                  value={customLinkUrl}
                  onChange={(e) => setCustomLinkUrl(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-200"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (customLinkTitle?.trim() && customLinkUrl?.trim()) {
                      setCustomLinks([...customLinks, { id: 'link-' + Date.now(), title: customLinkTitle?.trim(), url: customLinkUrl?.trim() }]);
                      setCustomLinkTitle('');
                      setCustomLinkUrl('');
                    }
                  }}
                  className="px-4 py-2 bg-emerald-500 text-zinc-950 font-bold text-xs rounded-xl hover:bg-emerald-400"
                >
                  Add Link
                </button>
              </div>

              {customLinks.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {customLinks.map((lnk) => (
                    <div key={lnk.id} className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-emerald-400 font-medium">
                      <span>{lnk.title}</span>
                      <button
                        type="button"
                        onClick={() => setCustomLinks(customLinks.filter((l) => l.id !== lnk.id))}
                        className="text-zinc-500 hover:text-red-400"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Feature Toggles */}
            <div className="space-y-3 p-4 rounded-2xl bg-zinc-950/60 border border-zinc-800">
              <h3 className="text-xs font-extrabold text-zinc-200 uppercase tracking-wider">Module & Feature Toggles</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <label className="flex items-center gap-2 text-zinc-300 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsFeatureChat}
                    onChange={(e) => setSettingsFeatureChat(e.target.checked)}
                    className="rounded text-emerald-500"
                  />
                  Chat Room
                </label>
                <label className="flex items-center gap-2 text-zinc-300 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsFeatureFiles}
                    onChange={(e) => setSettingsFeatureFiles(e.target.checked)}
                    className="rounded text-emerald-500"
                  />
                  File Repository
                </label>
                <label className="flex items-center gap-2 text-zinc-300 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsFeatureEvents}
                    onChange={(e) => setSettingsFeatureEvents(e.target.checked)}
                    className="rounded text-emerald-500"
                  />
                  Events Calendar
                </label>
                <label className="flex items-center gap-2 text-zinc-300 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settingsFeatureMarket}
                    onChange={(e) => setSettingsFeatureMarket(e.target.checked)}
                    className="rounded text-emerald-500"
                  />
                  Group Market
                </label>
              </div>
            </div>

            {/* Welcome & Rules */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">Welcome Message for New Members</label>
                <input
                  type="text"
                  value={settingsWelcome}
                  onChange={(e) => setSettingsWelcome(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">Campus Location</label>
                <input
                  type="text"
                  value={settingsLoc}
                  onChange={(e) => setSettingsLoc(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">Community Rules (One rule per line)</label>
                <textarea
                  rows={3}
                  value={settingsRules}
                  onChange={(e) => setSettingsRules(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="px-8 py-3 rounded-xl bg-emerald-500 text-zinc-950 font-extrabold text-sm hover:bg-emerald-400 transition-all shadow-lg shadow-emerald-500/20"
            >
              {savingSettings ? 'Saving Changes...' : 'Save & Publish Community Settings'}
            </button>
          </form>
        )}
      </div>

      {/* MODAL 0: Add Member Modal */}
      {showAddMemberModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm overflow-y-auto overscroll-contain flex items-center justify-center p-3 sm:p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 sm:p-6 w-full max-w-lg flex flex-col my-auto max-h-[85dvh] sm:max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-white">Add Members</h3>
              <button onClick={() => setShowAddMemberModal(false)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="relative mb-4">
              <Search className="w-4 h-4 absolute left-3 top-3 text-zinc-400" />
              <input
                type="text"
                placeholder="Search users to add..."
                value={userSearchTerm}
                onChange={(e) => setUserSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-zinc-200 focus:outline-none focus:border-emerald-500"
              />
            </div>
            
            <div className="flex-1 overflow-y-auto space-y-2 pr-2">
              {allUsers
                .filter(u => 
                  !members.some(m => m.userId === u.id) && 
                  u.name.toLowerCase().includes(userSearchTerm.toLowerCase())
                )
                .map(u => (
                  <div key={u.id} className="flex items-center justify-between p-3 rounded-xl bg-zinc-800/50 hover:bg-zinc-800 transition-colors">
                    <div className="flex items-center gap-3">
                      <img src={u.avatar} alt={u.name} className="w-10 h-10 rounded-full object-cover" />
                      <div>
                        <p className="text-sm font-bold text-white">{u.name}</p>
                        <p className="text-xs text-zinc-400">{u.role}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleAddMember(u.id)}
                      disabled={addingMemberId === u.id}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 text-zinc-950 font-bold text-xs hover:bg-emerald-400 disabled:opacity-50 transition-colors"
                    >
                      {addingMemberId === u.id ? 'Adding...' : 'Add'}
                    </button>
                  </div>
              ))}
              {allUsers.filter(u => !members.some(m => m.userId === u.id)).length === 0 && (
                <p className="text-center text-zinc-500 text-sm py-4">No new users found to add.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 1: Upload File Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm overflow-y-auto overscroll-contain flex items-center justify-center p-3 sm:p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 sm:p-6 w-full max-w-md space-y-4 my-auto max-h-[85dvh] sm:max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Upload Resource File</h3>
              <button onClick={() => setShowUploadModal(false)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUploadFile} className="space-y-3">
              <input
                type="text"
                placeholder="File Title (e.g., Data Structures Guide.pdf)"
                required
                value={fileNameInput}
                onChange={(e) => setFileNameInput(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-zinc-200"
              />

              <input
                type="text"
                placeholder="File URL or Link"
                required
                value={fileUrlInput}
                onChange={(e) => setFileUrlInput(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-zinc-200"
              />

              <textarea
                placeholder="File Description..."
                rows={2}
                value={fileDescInput}
                onChange={(e) => setFileDescInput(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-zinc-200"
              />

              <button
                type="submit"
                disabled={uploadingFile}
                className="w-full py-2.5 rounded-xl bg-emerald-500 text-zinc-950 font-bold text-sm hover:bg-emerald-400"
              >
                Upload File to Group
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Create Event Modal */}
      {showCreateEventModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm overflow-y-auto overscroll-contain flex items-center justify-center p-3 sm:p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 sm:p-6 w-full max-w-md space-y-4 my-auto max-h-[85dvh] sm:max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Schedule Group Event</h3>
              <button onClick={() => setShowCreateEventModal(false)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateEvent} className="space-y-3">
              <input
                type="text"
                placeholder="Event Title"
                required
                value={eventTitle}
                onChange={(e) => setEventTitle(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-zinc-200"
              />

              <input
                type="text"
                placeholder="Date (e.g. Aug 15, 2026)"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-zinc-200"
              />

              <input
                type="text"
                placeholder="Time (e.g. 02:00 PM)"
                value={eventTime}
                onChange={(e) => setEventTime(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-zinc-200"
              />

              <input
                type="text"
                placeholder="Location"
                value={eventLoc}
                onChange={(e) => setEventLoc(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-zinc-200"
              />

              <textarea
                placeholder="Event Description..."
                rows={2}
                value={eventDesc}
                onChange={(e) => setEventDesc(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-zinc-200"
              />

              <button
                type="submit"
                disabled={creatingEvent}
                className="w-full py-2.5 rounded-xl bg-emerald-500 text-zinc-950 font-bold text-sm hover:bg-emerald-400"
              >
                Schedule Event
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Member Moderation Action Modal */}
      {actionMember && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm overflow-y-auto overscroll-contain flex items-center justify-center p-3 sm:p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 sm:p-6 w-full max-w-md space-y-4 my-auto max-h-[85dvh] sm:max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Moderate Member: {actionMember.name}</h3>
              <button onClick={() => setActionMember(null)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleTakeMemberAction} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">Action Type</label>
                <select
                  value={actionType}
                  onChange={(e) => setActionType(e.target.value as any)}
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-zinc-200"
                >
                  <option value="mute">Mute User (Disable chat)</option>
                  <option value="warn">Issue Warning Strike</option>
                  <option value="kick">Kick from Group</option>
                  <option value="ban">Ban User Permanently</option>
                </select>
              </div>

              {actionType === 'mute' && (
                <div>
                  <label className="block text-xs font-bold text-zinc-300 mb-1">Mute Duration (Hours)</label>
                  <input
                    type="number"
                    value={muteHours}
                    onChange={(e) => setMuteHours(Number(e.target.value))}
                    className="w-full px-3.5 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-zinc-200"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">Reason for Action</label>
                <input
                  type="text"
                  placeholder="Violation of group guidelines..."
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-zinc-200"
                />
              </div>

              <button
                type="submit"
                disabled={processingAction}
                className="w-full py-2.5 rounded-xl bg-rose-500 text-white font-bold text-sm hover:bg-rose-600"
              >
                Apply Action
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: Follow Request Modal */}
      {showFollowModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm overflow-y-auto overscroll-contain flex items-center justify-center p-3 sm:p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 sm:p-6 w-full max-w-md space-y-4 my-auto max-h-[85dvh] sm:max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Follow Private Guild</h3>
              <button onClick={() => setShowFollowModal(false)} className="text-zinc-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-zinc-400">
              This group requires admin approval. Introduce yourself to the admins below:
            </p>

            <textarea
              rows={3}
              placeholder="Why would you like to follow this guild?"
              value={followMsgInput}
              onChange={(e) => setFollowMsgInput(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-sm text-zinc-200"
            />

            <button
              onClick={handleSubmitFollowRequest}
              disabled={following}
              className="w-full py-2.5 rounded-xl bg-emerald-500 text-zinc-950 font-bold text-sm hover:bg-emerald-400"
            >
              {following ? 'Submitting...' : 'Submit Request to Admins'}
            </button>
          </div>
        </div>
      )}

      {/* Guild Live Voice & Video Call Modal */}
      {activeGuildCall && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md z-[100] flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6 sm:p-8 max-w-lg w-full text-center space-y-6 shadow-2xl relative overflow-hidden">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  {group.name} — Live {activeGuildCall === 'video' ? 'Video Conference' : 'Voice Stage'}
                </span>
              </div>
              <button
                onClick={() => setActiveGuildCall(null)}
                className="text-zinc-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative w-28 h-28 mx-auto my-2">
              <div className="w-full h-full rounded-full bg-emerald-500/20 border-2 border-emerald-500 animate-ping absolute inset-0" />
              <div className="w-full h-full rounded-full bg-zinc-900 border-2 border-emerald-500 flex items-center justify-center relative z-10 shadow-inner">
                {currentUser?.avatar ? (
                  <img src={currentUser?.avatar} className="w-20 h-20 rounded-full object-cover" alt="User Avatar" />
                ) : (
                  <span className="material-symbols-outlined text-4xl text-emerald-400">
                    {activeGuildCall === 'video' ? 'videocam' : 'mic'}
                  </span>
                )}
              </div>
            </div>

            <div>
              <h3 className="text-lg font-black text-white">{currentUser?.name || 'Connected Student'}</h3>
              <p className="text-xs text-emerald-400 font-bold mt-1 uppercase tracking-widest">
                {isMuted ? 'Muted' : 'Microphone Live'} • {activeGuildCall.toUpperCase()} ROOM
              </p>
            </div>

            {/* Audio Wave Visualizer Simulation */}
            <div className="flex items-center justify-center gap-1.5 h-10 py-2">
              {[40, 70, 30, 90, 50, 80, 20, 60, 95, 35].map((h, idx) => (
                <div
                  key={idx}
                  className="w-1.5 bg-emerald-500 rounded-full transition-all duration-300"
                  style={{
                    height: isMuted ? '4px' : `${h}%`,
                    opacity: isMuted ? 0.3 : 0.9,
                  }}
                />
              ))}
            </div>

            {/* Controls Bar */}
            <div className="flex items-center justify-center gap-4 pt-2">
              <button
                onClick={() => setIsMuted(!isMuted)}
                className={`w-12 h-12 rounded-full flex items-center justify-center font-bold transition-all ${
                  isMuted ? 'bg-rose-600 text-white' : 'bg-zinc-800 text-emerald-400 hover:bg-zinc-700'
                }`}
                title={isMuted ? 'Unmute Mic' : 'Mute Mic'}
              >
                <span className="material-symbols-outlined text-xl">{isMuted ? 'mic_off' : 'mic'}</span>
              </button>

              {activeGuildCall === 'video' && (
                <button
                  onClick={() => setIsCamOff(!isCamOff)}
                  className={`w-12 h-12 rounded-full flex items-center justify-center font-bold transition-all ${
                    isCamOff ? 'bg-rose-600 text-white' : 'bg-zinc-800 text-[#2aabee] hover:bg-zinc-700'
                  }`}
                  title={isCamOff ? 'Turn Camera On' : 'Turn Camera Off'}
                >
                  <span className="material-symbols-outlined text-xl">{isCamOff ? 'videocam_off' : 'videocam'}</span>
                </button>
              )}

              <button
                onClick={() => setActiveGuildCall(null)}
                className="w-14 h-14 rounded-full bg-rose-600 hover:bg-rose-500 text-white flex items-center justify-center shadow-lg transition-transform hover:scale-105"
                title="Disconnect & Leave Call"
              >
                <Phone className="w-6 h-6 rotate-[135deg]" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
