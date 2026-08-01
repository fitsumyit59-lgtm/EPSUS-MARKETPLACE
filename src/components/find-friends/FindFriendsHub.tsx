import React, { useState, useEffect } from 'react';
import {
  Users,
  Sparkles,
  Search,
  Filter,
  UserPlus,
  MessageSquare,
  ShieldCheck,
  GraduationCap,
  MapPin,
  Heart,
  SlidersHorizontal,
  Star,
  Zap,
  CheckCircle2,
  RefreshCw,
  Target,
  Smile,
  Globe,
  Award,
  BookOpen,
  Rocket,
  Dumbbell,
  Headphones,
  Code,
  Camera,
  Languages,
  Gamepad2,
  Lock,
  UserCheck,
  Check,
  X,
  ChevronRight,
  Flame,
  BadgeCheck,
  Settings,
  ShieldAlert,
  Volume2
} from 'lucide-react';
import {
  FindFriendsProfile,
  FindFriendsGoal,
  FindFriendsCommunitySpace
} from '../../types';
import { api } from '../../services/api';
import { OnboardingModal } from './OnboardingModal';
import { UserProfileDetailModal } from './UserProfileDetailModal';

interface FindFriendsHubProps {
  currentUser: any;
  onOpenChatThread?: (userId: string, userName: string) => void;
}

export const FindFriendsHub: React.FC<FindFriendsHubProps> = ({
  currentUser,
  onOpenChatThread
}) => {
  // Main state
  const [activeSubTab, setActiveSubTab] = useState<'daily' | 'discover' | 'requests' | 'friends' | 'study' | 'spaces' | 'privacy'>('daily');
  const [myProfile, setMyProfile] = useState<FindFriendsProfile | null>(null);
  const [feedMatches, setFeedMatches] = useState<any[]>([]);
  const [friendRequests, setFriendRequests] = useState<any[]>([]);
  const [myFriends, setMyFriends] = useState<any[]>([]);
  const [spaces, setSpaces] = useState<FindFriendsCommunitySpace[]>([]);
  const [loading, setLoading] = useState(true);

  // Social Presence state
  const [mySocialStatus, setMySocialStatus] = useState<string>(() => {
    return localStorage.getItem('eus_my_social_status') || 'Available';
  });
  const [customStatusText, setCustomStatusText] = useState<string>(() => {
    return localStorage.getItem('eus_custom_status_text') || 'Prepping for Midterms 📚';
  });

  // Friend Category Assignments map (friendId -> category[])
  const [friendCategoryMap, setFriendCategoryMap] = useState<Record<string, string[]>>(() => {
    try {
      const saved = localStorage.getItem('eus_friend_categories');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('All');

  // Call / Invite Modal State
  const [activeSocialModal, setActiveSocialModal] = useState<{
    type: 'voice' | 'video' | 'study_invite' | 'project_invite' | 'share_notes';
    friendName: string;
    friendId: string;
  } | null>(null);

  // Modals state
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [selectedProfileModal, setSelectedProfileModal] = useState<any>(null);

  // Search & Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGoal, setSelectedGoal] = useState<string>('All');
  const [selectedInterest, setSelectedInterest] = useState<string>('All');
  const [selectedDept, setSelectedDept] = useState<string>('All');
  const [selectedUni, setSelectedUni] = useState<string>('All');
  const [selectedGender, setSelectedGender] = useState<string>('Any');
  const [onlineOnlyFilter, setOnlineOnlyFilter] = useState(false);
  const [verifiedOnlyFilter, setVerifiedOnlyFilter] = useState(false);
  const [sortBy, setSortBy] = useState<'compatibility' | 'newest' | 'online'>('compatibility');
  const [showFiltersPanel, setShowFiltersPanel] = useState(false);

  // Passed / Hidden session IDs
  const [passedUserIds, setPassedUserIds] = useState<string[]>([]);

  // Load initial profile, feed & data
  const loadData = async () => {
    setLoading(true);
    try {
      const [profRes, feedRes, reqsRes, friendsRes, spacesRes] = await Promise.allSettled([
        api.getFindFriendsProfile(),
        api.getFindFriendsFeed({
          q: searchQuery,
          goal: selectedGoal,
          interest: selectedInterest,
          department: selectedDept,
          university: selectedUni,
          gender: selectedGender,
          onlineOnly: onlineOnlyFilter ? 'true' : 'false',
          verifiedOnly: verifiedOnlyFilter ? 'true' : 'false',
          sort: sortBy
        }),
        api.getFindFriendsRequests(),
        api.getMyFindFriendsList(),
        api.getFindFriendsSpaces()
      ]);

      if (profRes.status === 'fulfilled') {
        const prof = profRes.value;
        setMyProfile(prof);
        if (prof && !prof.completedOnboarding) {
          setShowOnboarding(true);
        }
      }

      if (feedRes.status === 'fulfilled') {
        setFeedMatches(feedRes.value || []);
      }

      if (reqsRes.status === 'fulfilled') {
        setFriendRequests(reqsRes.value || []);
      }

      if (friendsRes.status === 'fulfilled') {
        setMyFriends(friendsRes.value || []);
      }

      if (spacesRes.status === 'fulfilled') {
        setSpaces(spacesRes.value || []);
      }
    } catch (err) {
      console.error('Error loading Find Friends data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [searchQuery, selectedGoal, selectedInterest, selectedDept, selectedUni, selectedGender, onlineOnlyFilter, verifiedOnlyFilter, sortBy]);

  // Handle saving profile from onboarding/editor
  const handleSaveProfile = async (updated: Partial<FindFriendsProfile>) => {
    try {
      const saved = await api.updateFindFriendsProfile(updated);
      setMyProfile(saved);
      // Reload feed to re-calculate compatibility with updated interests/goals
      const feed = await api.getFindFriendsFeed({ sort: sortBy });
      setFeedMatches(feed);
    } catch (err) {
      console.error('Error saving profile:', err);
    }
  };

  // Handle sending friend request
  const handleSendRequest = async (targetUserId: string, msg?: string) => {
    try {
      await api.sendFindFriendRequest(targetUserId, msg);
      // Update local feed match state
      setFeedMatches(prev => prev.map(m => {
        if (m.profile.userId === targetUserId) {
          return { ...m, requestStatus: 'pending', isOutgoingRequest: true };
        }
        return m;
      }));

      // Reload requests
      const reqs = await api.getFindFriendsRequests();
      setFriendRequests(reqs);
    } catch (err) {
      console.error(err);
    }
  };

  // Handle Accepting Request
  const handleAcceptRequest = async (requestId: string) => {
    try {
      await api.acceptFindFriendRequest(requestId);
      const reqs = await api.getFindFriendsRequests();
      setFriendRequests(reqs);
      const friendsList = await api.getMyFindFriendsList();
      setMyFriends(friendsList);
    } catch (err) {
      console.error(err);
    }
  };

  // Handle Declining Request
  const handleDeclineRequest = async (requestId: string) => {
    try {
      await api.declineFindFriendRequest(requestId);
      const reqs = await api.getFindFriendsRequests();
      setFriendRequests(reqs);
    } catch (err) {
      console.error(err);
    }
  };

  // Handle Toggle Friend Category
  const handleToggleCategoryTag = (friendId: string, category: string) => {
    setFriendCategoryMap(prev => {
      const existing = prev[friendId] || [];
      const updated = existing.includes(category)
        ? existing.filter(c => c !== category)
        : [...existing, category];
      const nextMap = { ...prev, [friendId]: updated };
      localStorage.setItem('eus_friend_categories', JSON.stringify(nextMap));
      return nextMap;
    });
  };

  const handleUpdateSocialStatus = (status: string, custom?: string) => {
    setMySocialStatus(status);
    localStorage.setItem('eus_my_social_status', status);
    if (custom !== undefined) {
      setCustomStatusText(custom);
      localStorage.setItem('eus_custom_status_text', custom);
    }
  };

  // Handle Toggle Favorite Friend
  const handleToggleFavorite = async (friendId: string) => {
    try {
      const res = await api.toggleFavoriteFriend(friendId);
      setMyFriends(prev => prev.map(f => f.friendId === friendId ? { ...f, isFavorite: res.isFavorite } : f));
    } catch (err) {
      console.error(err);
    }
  };

  // Handle Block User
  const handleBlockUser = async (targetUserId: string) => {
    try {
      await api.blockFindFriendsUser(targetUserId);
      setFeedMatches(prev => prev.filter(m => m.profile.userId !== targetUserId));
      setSelectedProfileModal(null);
    } catch (err) {
      console.error(err);
    }
  };

  // Handle Report User
  const handleReportUser = async (targetUserId: string, reason: string) => {
    try {
      await api.reportContent('user', targetUserId, reason);
      alert('Thank you for keeping our community safe. Your report has been submitted to moderators.');
    } catch (err) {
      console.error(err);
    }
  };

  // Filtered visible matches in feed
  const visibleMatches = feedMatches.filter(m => !passedUserIds.includes(m.profile.userId));
  const incomingRequests = friendRequests.filter(r => r.isIncoming && r.status === 'pending');
  const outgoingRequests = friendRequests.filter(r => !r.isIncoming && r.status === 'pending');

  return (
    <div className="space-y-6 pb-12 animate-fadeIn">
      {/* HERO BANNER & STATUS */}
      <div className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-emerald-950 via-neutral-900 to-indigo-950 border border-emerald-500/30 p-6 md:p-8 shadow-2xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 w-80 h-80 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
              <Sparkles className="w-4 h-4" /> Smart Campus Connections
            </div>
            <h1 className="text-2xl md:text-4xl font-extrabold text-white tracking-tight">
              Find Friends, Partners & Collaborators
            </h1>
            <p className="text-neutral-300 text-sm md:text-base leading-relaxed">
              Discover campus peers matched intelligently by shared interests, academic goals, department, personality, and lifestyle.
            </p>

            {/* Quick Metrics */}
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <div className="flex items-center gap-2 bg-neutral-900/80 border border-neutral-800 px-3.5 py-1.5 rounded-xl text-xs text-neutral-300">
                <Users className="w-4 h-4 text-emerald-400" />
                <span className="font-bold text-white">{feedMatches.length}</span> Active Matches
              </div>
              <div className="flex items-center gap-2 bg-neutral-900/80 border border-neutral-800 px-3.5 py-1.5 rounded-xl text-xs text-neutral-300">
                <UserCheck className="w-4 h-4 text-indigo-400" />
                <span className="font-bold text-white">{myFriends.length}</span> Connected Friends
              </div>
              {incomingRequests.length > 0 && (
                <div className="flex items-center gap-2 bg-amber-500/10 border border-amber-500/30 px-3.5 py-1.5 rounded-xl text-xs text-amber-400 animate-pulse">
                  <UserPlus className="w-4 h-4" />
                  <span className="font-bold">{incomingRequests.length}</span> Incoming Requests
                </div>
              )}
            </div>
          </div>

          {/* Profile Edit Action */}
          <div className="bg-neutral-900/90 border border-neutral-800 rounded-2xl p-4 flex flex-col items-center justify-center text-center space-y-3 min-w-[220px]">
            <div className="relative">
              <img
                src={myProfile?.avatar || currentUser?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200'}
                alt="My Profile"
                className="w-16 h-16 rounded-full object-cover border-2 border-emerald-500 shadow-lg shadow-emerald-500/20"
              />
              <span className="absolute bottom-0 right-0 w-4 h-4 bg-emerald-500 rounded-full border-2 border-neutral-900" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">{myProfile?.displayName || currentUser?.name}</h4>
              <p className="text-xs text-emerald-400 font-medium">Match Profile Setup</p>
            </div>
            <button
              onClick={() => setShowOnboarding(true)}
              className="w-full py-2 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-emerald-500/20 transition-all"
            >
              <Settings className="w-3.5 h-3.5" /> Edit Match Profile
            </button>
          </div>
        </div>
      </div>

      {/* NAVIGATION SUB-TABS */}
      <div className="flex items-center gap-2 border-b border-neutral-800 overflow-x-auto pb-1">
        <button
          onClick={() => setActiveSubTab('daily')}
          className={`px-4 py-3 text-xs md:text-sm font-bold flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
            activeSubTab === 'daily'
              ? 'border-emerald-500 text-emerald-400 bg-emerald-500/10 rounded-t-xl'
              : 'border-transparent text-neutral-400 hover:text-white hover:bg-neutral-800/40 rounded-t-xl'
          }`}
        >
          <Sparkles className="w-4 h-4" /> Daily Matches
        </button>

        <button
          onClick={() => setActiveSubTab('discover')}
          className={`px-4 py-3 text-xs md:text-sm font-bold flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
            activeSubTab === 'discover'
              ? 'border-emerald-500 text-emerald-400 bg-emerald-500/10 rounded-t-xl'
              : 'border-transparent text-neutral-400 hover:text-white hover:bg-neutral-800/40 rounded-t-xl'
          }`}
        >
          <Search className="w-4 h-4" /> Discover & Search
        </button>

        <button
          onClick={() => setActiveSubTab('requests')}
          className={`px-4 py-3 text-xs md:text-sm font-bold flex items-center gap-2 border-b-2 transition-all whitespace-nowrap relative ${
            activeSubTab === 'requests'
              ? 'border-emerald-500 text-emerald-400 bg-emerald-500/10 rounded-t-xl'
              : 'border-transparent text-neutral-400 hover:text-white hover:bg-neutral-800/40 rounded-t-xl'
          }`}
        >
          <UserPlus className="w-4 h-4" /> Requests
          {incomingRequests.length > 0 && (
            <span className="w-5 h-5 rounded-full bg-emerald-500 text-black font-extrabold text-[10px] flex items-center justify-center">
              {incomingRequests.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveSubTab('friends')}
          className={`px-4 py-3 text-xs md:text-sm font-bold flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
            activeSubTab === 'friends'
              ? 'border-emerald-500 text-emerald-400 bg-emerald-500/10 rounded-t-xl'
              : 'border-transparent text-neutral-400 hover:text-white hover:bg-neutral-800/40 rounded-t-xl'
          }`}
        >
          <Heart className="w-4 h-4 text-red-400" /> My Friends ({myFriends.length})
        </button>

        <button
          onClick={() => setActiveSubTab('study')}
          className={`px-4 py-3 text-xs md:text-sm font-bold flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
            activeSubTab === 'study'
              ? 'border-emerald-500 text-emerald-400 bg-emerald-500/10 rounded-t-xl'
              : 'border-transparent text-neutral-400 hover:text-white hover:bg-neutral-800/40 rounded-t-xl'
          }`}
        >
          <BookOpen className="w-4 h-4 text-amber-400" /> Study & Collab
        </button>

        <button
          onClick={() => setActiveSubTab('spaces')}
          className={`px-4 py-3 text-xs md:text-sm font-bold flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
            activeSubTab === 'spaces'
              ? 'border-emerald-500 text-emerald-400 bg-emerald-500/10 rounded-t-xl'
              : 'border-transparent text-neutral-400 hover:text-white hover:bg-neutral-800/40 rounded-t-xl'
          }`}
        >
          <Users className="w-4 h-4 text-indigo-400" /> Public Spaces & Guilds
        </button>

        <button
          onClick={() => setActiveSubTab('privacy')}
          className={`px-4 py-3 text-xs md:text-sm font-bold flex items-center gap-2 border-b-2 transition-all whitespace-nowrap ${
            activeSubTab === 'privacy'
              ? 'border-emerald-500 text-emerald-400 bg-emerald-500/10 rounded-t-xl'
              : 'border-transparent text-neutral-400 hover:text-white hover:bg-neutral-800/40 rounded-t-xl'
          }`}
        >
          <ShieldCheck className="w-4 h-4 text-purple-400" /> Privacy & Safety
        </button>
      </div>

      {/* ======================================================== */}
      {/* SUB TAB 1: DAILY MATCHES */}
      {/* ======================================================== */}
      {activeSubTab === 'daily' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-emerald-400" /> Top Curated Matches for You Today
              </h2>
              <p className="text-xs text-neutral-400">
                Sorted by AI compatibility based on your goals ({myProfile?.lookingFor?.join(', ') || 'General'}).
              </p>
            </div>
            <button
              onClick={loadData}
              className="px-3 py-1.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-semibold flex items-center gap-1.5 transition-colors border border-neutral-700"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-96 rounded-3xl bg-neutral-900 border border-neutral-800 animate-pulse" />
              ))}
            </div>
          ) : visibleMatches.length === 0 ? (
            <div className="text-center py-16 bg-neutral-900/50 rounded-3xl border border-neutral-800 space-y-3">
              <Sparkles className="w-12 h-12 text-emerald-400 mx-auto opacity-50" />
              <h3 className="text-base font-bold text-white">No More Matches Right Now</h3>
              <p className="text-xs text-neutral-400 max-w-sm mx-auto">
                Try tweaking your matching preferences or search filters to discover more students.
              </p>
              <button
                onClick={() => setShowOnboarding(true)}
                className="px-4 py-2 rounded-xl bg-emerald-500 text-black font-bold text-xs"
              >
                Update Preferences
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleMatches.map((m) => {
                const { profile, compatibilityScore, matchReasons, isFriend, requestStatus } = m;
                return (
                  <div
                    key={profile.userId}
                    className="group relative rounded-3xl bg-neutral-900 border border-neutral-800 hover:border-emerald-500/40 overflow-hidden shadow-xl hover:shadow-2xl transition-all duration-300 flex flex-col"
                  >
                    {/* Image Cover */}
                    <div className="relative h-60 w-full bg-neutral-950 overflow-hidden">
                      <img
                        src={profile.avatar}
                        alt={profile.displayName}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-neutral-900 via-transparent to-black/30" />

                      {/* Score Badge */}
                      <div className="absolute top-3 left-3 bg-emerald-500 text-black font-black text-xs px-3 py-1 rounded-full flex items-center gap-1 shadow-lg shadow-emerald-500/20">
                        <Sparkles className="w-3.5 h-3.5" /> {compatibilityScore}% Match
                      </div>

                      {/* Verified Badge */}
                      {profile.verified && (
                        <div className="absolute top-3 right-3 bg-black/60 backdrop-blur-md border border-white/20 text-blue-400 px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1">
                          <BadgeCheck className="w-3.5 h-3.5" /> Verified
                        </div>
                      )}

                      {/* Voice Indicator */}
                      {profile.voiceIntroUrl && (
                        <div className="absolute bottom-3 right-3 bg-purple-600/90 text-white px-2.5 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 shadow-md">
                          <Volume2 className="w-3 h-3" /> Voice Intro
                        </div>
                      )}
                    </div>

                    {/* Card Body */}
                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <h3 className="text-lg font-bold text-white group-hover:text-emerald-400 transition-colors">
                            {profile.displayName}
                            {profile.age && <span className="text-neutral-400 font-normal">, {profile.age}</span>}
                          </h3>
                          {profile.isOnline && (
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" title="Online now" />
                          )}
                        </div>

                        <p className="text-xs text-neutral-300 font-medium flex items-center gap-1">
                          <GraduationCap className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span className="truncate">{profile.university} • {profile.department}</span>
                        </p>

                        {/* Top Match Reason */}
                        {matchReasons.length > 0 && (
                          <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-3 py-1.5 text-[11px] text-emerald-300 font-medium flex items-center gap-1.5">
                            <Zap className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <span className="truncate">{matchReasons[0]}</span>
                          </div>
                        )}

                        {/* Looking For Pills */}
                        {profile.lookingFor && profile.lookingFor.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1">
                            {profile.lookingFor.slice(0, 3).map((goal: string) => (
                              <span
                                key={goal}
                                className="px-2 py-0.5 rounded-lg bg-neutral-800 text-neutral-300 text-[10px] font-medium border border-neutral-700"
                              >
                                {goal}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Card Actions */}
                      <div className="pt-3 border-t border-neutral-800/80 flex items-center gap-2">
                        <button
                          onClick={() => setSelectedProfileModal(profile)}
                          className="flex-1 py-2 px-3 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1"
                        >
                          View Profile
                        </button>

                        {isFriend ? (
                          <button
                            onClick={() => onOpenChatThread?.(profile.userId, profile.displayName)}
                            className="py-2 px-3 rounded-xl bg-emerald-500 text-black font-bold text-xs flex items-center gap-1 shadow-md shadow-emerald-500/10"
                          >
                            <MessageSquare className="w-3.5 h-3.5" /> Chat
                          </button>
                        ) : requestStatus === 'pending' ? (
                          <span className="py-2 px-3 rounded-xl bg-neutral-800/80 text-neutral-400 text-[11px] font-medium border border-neutral-700">
                            Requested
                          </span>
                        ) : (
                          <button
                            onClick={() => handleSendRequest(profile.userId)}
                            className="py-2 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs flex items-center gap-1 shadow-md shadow-emerald-500/20 transition-all"
                          >
                            <UserPlus className="w-3.5 h-3.5" /> Connect
                          </button>
                        )}

                        <button
                          onClick={() => setPassedUserIds([...passedUserIds, profile.userId])}
                          title="Pass profile"
                          className="w-8 h-8 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white flex items-center justify-center transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* SUB TAB 2: DISCOVER & SEARCH */}
      {/* ======================================================== */}
      {activeSubTab === 'discover' && (
        <div className="space-y-6">
          {/* Search Bar & Filter Controls */}
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-4 space-y-4">
            <div className="flex items-center gap-3">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 top-3 w-4 h-4 text-neutral-400" />
                <input
                  type="text"
                  placeholder="Search students by name, department, interest, or goals..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-2xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-3 text-neutral-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              <button
                onClick={() => setShowFiltersPanel(!showFiltersPanel)}
                className={`px-4 py-2.5 rounded-2xl border text-xs font-bold flex items-center gap-2 transition-all ${
                  showFiltersPanel
                    ? 'bg-emerald-500 text-black border-emerald-500'
                    : 'bg-neutral-800 border-neutral-700 text-neutral-200 hover:bg-neutral-700'
                }`}
              >
                <SlidersHorizontal className="w-4 h-4" /> Filters
              </button>
            </div>

            {/* Expanded Filters Panel */}
            {showFiltersPanel && (
              <div className="pt-4 border-t border-neutral-800 grid grid-cols-1 md:grid-cols-4 gap-4 animate-fadeIn">
                <div>
                  <label className="block text-xs font-medium text-neutral-400 mb-1">Looking For Goal</label>
                  <select
                    value={selectedGoal}
                    onChange={(e) => setSelectedGoal(e.target.value)}
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    <option value="All">All Goals</option>
                    <option value="New Friends">New Friends</option>
                    <option value="Study Partner">Study Partner</option>
                    <option value="Gym Partner">Gym Partner</option>
                    <option value="Business Partner">Business Partner</option>
                    <option value="Coding Partner">Coding Partner</option>
                    <option value="Startup Co-founder">Startup Co-founder</option>
                    <option value="Music Producer">Music Producer</option>
                    <option value="DJ Partner">DJ Partner</option>
                    <option value="Gaming Friend">Gaming Friend</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-400 mb-1">Gender</label>
                  <select
                    value={selectedGender}
                    onChange={(e) => setSelectedGender(e.target.value)}
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    <option value="Any">Any Gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-400 mb-1">Sort By</label>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-3 py-2 text-xs text-white"
                  >
                    <option value="compatibility">Highest Compatibility Score</option>
                    <option value="online">Online Now First</option>
                    <option value="newest">Recently Joined</option>
                  </select>
                </div>

                <div className="flex items-center gap-4 pt-4">
                  <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={onlineOnlyFilter}
                      onChange={(e) => setOnlineOnlyFilter(e.target.checked)}
                      className="rounded border-neutral-700 text-emerald-500 bg-neutral-800"
                    />
                    Online Now
                  </label>
                  <label className="flex items-center gap-2 text-xs text-neutral-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={verifiedOnlyFilter}
                      onChange={(e) => setVerifiedOnlyFilter(e.target.checked)}
                      className="rounded border-neutral-700 text-emerald-500 bg-neutral-800"
                    />
                    Verified
                  </label>
                </div>
              </div>
            )}
          </div>

          {/* Results Grid */}
          {feedMatches.length === 0 ? (
            <div className="text-center py-16 bg-neutral-900/50 rounded-3xl border border-neutral-800">
              <Search className="w-10 h-10 text-neutral-500 mx-auto mb-2" />
              <h3 className="text-base font-bold text-white">No Matching Students Found</h3>
              <p className="text-xs text-neutral-400">Try adjusting search keywords or clearing filter choices.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {feedMatches.map((m) => (
                <div
                  key={m.profile.userId}
                  className="rounded-3xl bg-neutral-900 border border-neutral-800 hover:border-emerald-500/40 p-5 flex flex-col justify-between space-y-4 transition-all"
                >
                  <div className="flex items-start gap-4">
                    <img
                      src={m.profile.avatar}
                      alt={m.profile.displayName}
                      className="w-16 h-16 rounded-2xl object-cover border border-neutral-700"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <h3 className="text-base font-bold text-white truncate">{m.profile.displayName}</h3>
                        <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                          {m.compatibilityScore}%
                        </span>
                      </div>
                      <p className="text-xs text-neutral-400 truncate mt-0.5">{m.profile.department}</p>
                      <p className="text-[11px] text-neutral-500 truncate">{m.profile.university}</p>
                    </div>
                  </div>

                  <p className="text-xs text-neutral-300 line-clamp-2 bg-neutral-800/40 p-2.5 rounded-xl border border-neutral-800">
                    {m.profile.bio || 'Campus student looking to build connections!'}
                  </p>

                  <div className="flex items-center gap-2 pt-2 border-t border-neutral-800">
                    <button
                      onClick={() => setSelectedProfileModal(m.profile)}
                      className="flex-1 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white font-semibold text-xs transition-colors"
                    >
                      View Profile
                    </button>
                    {m.isFriend ? (
                      <button
                        onClick={() => onOpenChatThread?.(m.profile.userId, m.profile.displayName)}
                        className="py-2 px-4 rounded-xl bg-emerald-500 text-black font-bold text-xs"
                      >
                        Chat
                      </button>
                    ) : (
                      <button
                        onClick={() => handleSendRequest(m.profile.userId)}
                        className="py-2 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs"
                      >
                        Connect
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* SUB TAB 3: FRIEND REQUESTS */}
      {/* ======================================================== */}
      {activeSubTab === 'requests' && (
        <div className="space-y-6">
          {/* Incoming Requests Section */}
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2 mb-4">
              <UserPlus className="w-5 h-5 text-emerald-400" /> Incoming Friend Requests ({incomingRequests.length})
            </h2>

            {incomingRequests.length === 0 ? (
              <div className="text-center py-10 bg-neutral-900/40 rounded-2xl border border-neutral-800">
                <p className="text-xs text-neutral-400">No pending incoming friend requests.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {incomingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="p-4 rounded-2xl bg-neutral-900 border border-neutral-800 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={req.targetProfile?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200'}
                        alt="Sender"
                        className="w-12 h-12 rounded-2xl object-cover border border-neutral-700"
                      />
                      <div>
                        <h4 className="text-sm font-bold text-white">{req.targetProfile?.displayName || 'Campus Peer'}</h4>
                        <p className="text-xs text-neutral-400">{req.targetProfile?.department} • {req.targetProfile?.university}</p>
                        {req.message && (
                          <p className="text-xs text-emerald-300 italic mt-1 bg-emerald-500/10 p-2 rounded-xl border border-emerald-500/20">
                            "{req.message}"
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleAcceptRequest(req.id)}
                        className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs shadow-md shadow-emerald-500/20 transition-all"
                      >
                        Accept
                      </button>
                      <button
                        onClick={() => handleDeclineRequest(req.id)}
                        className="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-400 text-xs font-semibold"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Outgoing Requests */}
          {outgoingRequests.length > 0 && (
            <div className="pt-4 border-t border-neutral-800">
              <h3 className="text-sm font-bold text-neutral-400 mb-3">Sent Requests ({outgoingRequests.length})</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {outgoingRequests.map((req) => (
                  <div key={req.id} className="p-3.5 rounded-2xl bg-neutral-900/60 border border-neutral-800 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <img
                        src={req.targetProfile?.avatar}
                        alt="Recipient"
                        className="w-10 h-10 rounded-xl object-cover"
                      />
                      <div>
                        <h4 className="text-xs font-bold text-white">{req.targetProfile?.displayName}</h4>
                        <span className="text-[10px] text-neutral-400">Status: Pending</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* SUB TAB 4: MY FRIENDS & FAVORITES */}
      {/* ======================================================== */}
      {activeSubTab === 'friends' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Heart className="w-5 h-5 text-red-400" /> Connected Friends ({myFriends.length})
            </h2>
          </div>

          {myFriends.length === 0 ? (
            <div className="text-center py-16 bg-neutral-900/50 rounded-3xl border border-neutral-800 space-y-3">
              <Heart className="w-12 h-12 text-neutral-600 mx-auto" />
              <h3 className="text-base font-bold text-white">No Connected Friends Yet</h3>
              <p className="text-xs text-neutral-400 max-w-sm mx-auto">
                Explore Daily Matches and send friend requests to build your campus network!
              </p>
              <button
                onClick={() => setActiveSubTab('daily')}
                className="px-4 py-2 rounded-xl bg-emerald-500 text-black font-bold text-xs"
              >
                Browse Matches
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {myFriends.map((f) => (
                <div
                  key={f.relationId}
                  className="p-4 rounded-2xl bg-neutral-900 border border-neutral-800 hover:border-neutral-700 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="relative">
                      <img src={f.avatar} alt={f.displayName} className="w-12 h-12 rounded-2xl object-cover" />
                      {f.isOnline && (
                        <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 border-2 border-neutral-900 rounded-full" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-white truncate">{f.displayName}</h4>
                      <p className="text-xs text-neutral-400 truncate">{f.department}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => handleToggleFavorite(f.friendId)}
                      className={`p-2 rounded-xl transition-colors ${
                        f.isFavorite ? 'text-amber-400 bg-amber-500/10' : 'text-neutral-500 hover:text-amber-400 bg-neutral-800'
                      }`}
                    >
                      <Star className="w-4 h-4 fill-current" />
                    </button>
                    <button
                      onClick={() => onOpenChatThread?.(f.friendId, f.displayName)}
                      className="p-2 rounded-xl bg-emerald-500 text-black font-bold text-xs hover:bg-emerald-400"
                    >
                      <MessageSquare className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* SUB TAB 5: PUBLIC SPACES & GUILDS */}
      {/* ======================================================== */}
      {activeSubTab === 'spaces' && (
        <div className="space-y-6">
          <div className="text-center max-w-lg mx-auto mb-6">
            <h2 className="text-xl font-bold text-white flex items-center justify-center gap-2">
              <Users className="w-6 h-6 text-indigo-400" /> Public Community Spaces
            </h2>
            <p className="text-xs text-neutral-400 mt-1">
              Join live campus interest groups to discuss, study, produce music, and collaborate with like-minded students.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {spaces.map((sp) => (
              <div
                key={sp.id}
                className="p-6 rounded-3xl bg-neutral-900 border border-neutral-800 hover:border-indigo-500/40 transition-all flex flex-col justify-between space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center text-xl font-bold">
                      ⚡
                    </div>
                    <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
                      {sp.onlineCount} Online Now
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-white">{sp.name}</h3>
                    <p className="text-xs text-neutral-400 mt-1 leading-relaxed">{sp.description}</p>
                  </div>

                  <div className="flex flex-wrap gap-1 pt-1">
                    {sp.tags.map((t) => (
                      <span key={t} className="text-[10px] font-medium text-neutral-400 bg-neutral-800 px-2 py-0.5 rounded-md">
                        {t}
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  onClick={() => alert(`Joined ${sp.name}! You are now connected to room discussions.`)}
                  className="w-full py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition-all shadow-md shadow-indigo-600/20 flex items-center justify-center gap-1.5"
                >
                  Join Public Room ({sp.membersCount} Members)
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* SUB TAB 6: PRIVACY & SAFETY */}
      {/* ======================================================== */}
      {activeSubTab === 'privacy' && (
        <div className="space-y-6 max-w-2xl mx-auto">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-purple-500/10 text-purple-400 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-white">Privacy & Visibility Settings</h2>
                <p className="text-xs text-neutral-400">Control who can discover your profile and message you.</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-neutral-800/40 border border-neutral-800">
                <div>
                  <h4 className="text-xs font-semibold text-white">Hide Age on Match Cards</h4>
                  <p className="text-[11px] text-neutral-400">Keep your age private from public feeds.</p>
                </div>
                <input
                  type="checkbox"
                  checked={myProfile?.privacy?.hideAge || false}
                  onChange={(e) => handleSaveProfile({ privacy: { ...myProfile!.privacy, hideAge: e.target.checked } })}
                  className="rounded text-emerald-500"
                />
              </div>

              <div className="flex items-center justify-between p-3.5 rounded-2xl bg-neutral-800/40 border border-neutral-800">
                <div>
                  <h4 className="text-xs font-semibold text-white">Hide Online Status Indicator</h4>
                  <p className="text-[11px] text-neutral-400">Don't show when you are currently active.</p>
                </div>
                <input
                  type="checkbox"
                  checked={myProfile?.privacy?.hideOnlineStatus || false}
                  onChange={(e) => handleSaveProfile({ privacy: { ...myProfile!.privacy, hideOnlineStatus: e.target.checked } })}
                  className="rounded text-emerald-500"
                />
              </div>

              <div className="p-4 rounded-2xl bg-neutral-800/40 border border-neutral-800 space-y-2">
                <h4 className="text-xs font-semibold text-white">Who can send you direct messages?</h4>
                <select
                  value={myProfile?.privacy?.whoCanMessage || 'everyone'}
                  onChange={(e) => handleSaveProfile({ privacy: { ...myProfile!.privacy, whoCanMessage: e.target.value as any } })}
                  className="w-full bg-neutral-900 border border-neutral-700 rounded-xl p-2.5 text-xs text-white"
                >
                  <option value="everyone">Everyone on EUS</option>
                  <option value="friends">Friends Only</option>
                  <option value="matches">High Compatibility Matches Only</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODALS */}
      {myProfile && (
        <OnboardingModal
          isOpen={showOnboarding}
          onClose={() => setShowOnboarding(false)}
          initialProfile={myProfile}
          onSave={handleSaveProfile}
          isEditing={myProfile.completedOnboarding}
        />
      )}

      <UserProfileDetailModal
        isOpen={!!selectedProfileModal}
        onClose={() => setSelectedProfileModal(null)}
        profile={selectedProfileModal}
        compatibilityScore={feedMatches.find(m => m.profile.userId === selectedProfileModal?.userId)?.compatibilityScore || 85}
        matchReasons={feedMatches.find(m => m.profile.userId === selectedProfileModal?.userId)?.matchReasons || []}
        isFriend={myFriends.some(f => f.friendId === selectedProfileModal?.userId)}
        requestStatus={feedMatches.find(m => m.profile.userId === selectedProfileModal?.userId)?.requestStatus}
        onSendRequest={handleSendRequest}
        onOpenChat={(uid, name) => {
          setSelectedProfileModal(null);
          onOpenChatThread?.(uid, name);
        }}
        onBlockUser={handleBlockUser}
        onReportUser={handleReportUser}
      />
    </div>
  );
};
