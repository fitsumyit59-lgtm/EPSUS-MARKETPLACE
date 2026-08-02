import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useModalScrollLock } from '../hooks/useModalScrollLock';
import { useScrollRestoration } from '../hooks/useScrollRestoration';
import { useFormDraft } from '../hooks/useFormDraft';
import { saveViewState, getViewState } from '../services/navigationState';
import {
  User,
  CommunityPost,
  CommunityGroup,
  CommunityCategory,
  PostType,
  Story,
  Reel,
  ShareableItem,
} from '../types';
import { api } from '../services/api';
import { GroupDetailView } from '../components/GroupDetailView';
import { StoriesBar } from '../components/social/StoriesBar';
import { ClipsFeed } from '../components/social/ClipsFeed';
import { ClipUploadModal } from '../components/social/ClipUploadModal';
import { ClipsCreatorDashboard } from '../components/social/ClipsCreatorDashboard';
import { PostCard } from '../components/social/PostCard';
import { CommunityBirthdayHub } from '../components/CommunityBirthdayHub';
import { FindFriendsHub } from '../components/find-friends/FindFriendsHub';

interface CommunityViewProps {
  currentUser: User | null;
  onNavigate: (view: string, id?: string) => void;
  onOpenAuth: () => void;
  onOpenSharedItem?: (item: ShareableItem) => void;
}

export const CommunityView: React.FC<CommunityViewProps> = ({
  currentUser,
  onNavigate,
  onOpenAuth,
  onOpenSharedItem,
}) => {
  // Scroll position restoration
  useScrollRestoration('community');

  const savedCommunityState = useMemo(() => getViewState('community_view_state', {}), []);

  const [activeTab, setActiveTab] = useState<'foryou' | 'feed' | 'communities' | 'polls' | 'events' | 'lost_found' | 'saved' | 'birthdays' | 'find_friends'>(
    savedCommunityState.activeTab || 'foryou'
  );
  const [selectedCategory, setSelectedCategory] = useState<string>(savedCommunityState.selectedCategory || 'All');
  const [searchQuery, setSearchQuery] = useState(savedCommunityState.searchQuery || '');

  useEffect(() => {
    saveViewState('community_view_state', { activeTab, selectedCategory, searchQuery });
  }, [activeTab, selectedCategory, searchQuery]);
  
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [communities, setCommunities] = useState<CommunityGroup[]>([]);
  const [stories, setStories] = useState<Story[]>([]);
  const [reels, setReels] = useState<Reel[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedGroupForDetail, setSelectedGroupForDetail] = useState<CommunityGroup | null>(null);
  const [selectedPostForDetail, setSelectedPostForDetail] = useState<CommunityPost | null>(null);
  const [showPostComments, setShowPostComments] = useState(false);
  const [isReelsOpen, setIsReelsOpen] = useState(false);
  const [isCreatorStudioOpen, setIsCreatorStudioOpen] = useState(false);
  const [activeReelIndex, setActiveReelIndex] = useState(0);

  // New Post Modal State
  const [isCreatingPost, setIsCreatingPost] = useState(false);
  const [postTitle, setPostTitle] = useState('');
  const [postContent, setPostContent] = useState('');
  const [postType, setPostType] = useState<PostType>('discussion');
  const [postCategory, setPostCategory] = useState<CommunityCategory>('General');
  const [selectedCommunityId, setSelectedCommunityId] = useState<string>('');
  const [postPhotoUrl, setPostPhotoUrl] = useState('');
  const [postTags, setPostTags] = useState('');
  const [pollOpts, setPollOpts] = useState<string[]>(['Option 1', 'Option 2']);
  const [eventDate, setEventDate] = useState('');
  const [eventTime, setEventTime] = useState('');
  const [eventLocation, setEventLocation] = useState('');
  const [lostFoundStatus, setLostFoundStatus] = useState<'lost' | 'found'>('lost');
  const [lostFoundItem, setLostFoundItem] = useState('');
  const [lostFoundLocation, setLostFoundLocation] = useState('');
  const [posting, setPosting] = useState(false);

  // Story Creation State
  const [isCreatingStory, setIsCreatingStory] = useState(false);
  const [storyMediaUrl, setStoryMediaUrl] = useState('');
  const [storyMediaType, setStoryMediaType] = useState<'image' | 'video'>('image');
  const [storyCaption, setStoryCaption] = useState('');

  // Reel Creation State
  const [isCreatingReel, setIsCreatingReel] = useState(false);
  const [reelVideoUrl, setReelVideoUrl] = useState('');
  const [reelThumbnailUrl, setReelThumbnailUrl] = useState('');
  const [reelCaption, setReelCaption] = useState('');
  const [reelHashtags, setReelHashtags] = useState('');

  // Expanded Post Comments State
  const [expandedPostId, setExpandedPostId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);
  const [visiblePostCount, setVisiblePostCount] = useState(10);

  // Create Community / Group Modal
  const [isCreatingCommunity, setIsCreatingCommunity] = useState(false);
  const [commType, setCommType] = useState<'group' | 'channel'>('group');
  const [commSubType, setCommSubType] = useState<'standard' | 'business' | 'marketplace_seller' | 'study' | 'department' | 'club' | 'verified_channel' | 'official_marketplace' | 'brand_channel'>('standard');
  const [commName, setCommName] = useState('');
  const [commUsername, setCommUsername] = useState('');
  const [commDesc, setCommDesc] = useState('');
  const [commCat, setCommCat] = useState<CommunityCategory>('General');
  const [commTags, setCommTags] = useState('#Tech,#Code,#EUS');
  const [commLogo, setCommLogo] = useState('');
  const [commBanner, setCommBanner] = useState('');
  const [commPrivacy, setCommPrivacy] = useState<import('../types').GroupPrivacy>('public');
  const [commApproval, setCommApproval] = useState(false);
  const [commWelcome, setCommWelcome] = useState('');
  const [commLocation, setCommLocation] = useState('');
  const [creatingComm, setCreatingComm] = useState(false);

  // Selection state
  const [selectedStory, setSelectedStory] = useState<Story | null>(null);

  // Report Modal
  const [reportPostId, setReportPostId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);
  const [reportSuccess, setReportSuccess] = useState(false);

  useModalScrollLock(Boolean(isCreatingPost || isCreatingCommunity || reportPostId || isReelsOpen || isCreatingStory || isCreatingReel || selectedStory || isCreatorStudioOpen));

  useEffect(() => {
    fetchData();
    fetchSocialData();
    const interval = setInterval(() => {
      fetchData(true);
      fetchSocialData();
    }, 15000);
    return () => clearInterval(interval);
  }, [activeTab, selectedCategory, searchQuery]);

  const fetchSocialData = async () => {
    try {
      const [storiesRes, reelsRes] = await Promise.all([
        api.getStories(),
        api.getReels(),
      ]);
      setStories(storiesRes);
      setReels(reelsRes);
    } catch (err: any) {
      if (!err?.message?.includes('Rate exceeded')) {
        console.error('Error fetching social data:', err);
      }
    }
  };

  const fetchData = async (silent = false) => {
    if (!silent && posts.length === 0) setLoading(true);
    try {
      let fetchedType: string | undefined = undefined;
      if (activeTab === 'polls') fetchedType = 'poll';
      if (activeTab === 'events') fetchedType = 'event';
      if (activeTab === 'lost_found') fetchedType = 'lost_found';

      const [postsRes, commsRes] = await Promise.all([
        api.getPosts({
          category: selectedCategory !== 'All' ? selectedCategory : undefined,
          type: fetchedType,
          search: searchQuery || undefined,
        }),
        api.getCommunities({
          search: searchQuery || undefined,
          category: selectedCategory !== 'All' ? selectedCategory : undefined,
        }),
      ]);

      setPosts(postsRes);
      setCommunities(commsRes);
    } catch (err: any) {
      if (err?.message !== 'Failed to fetch' && !err?.message?.includes('Rate exceeded')) {
        console.error('Error fetching community data:', err);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchData();
  };

  const handleLike = async (postId: string) => {
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    // Optimistic update
    setPosts((prev) =>
      prev.map((p) => {
        if (p && p.id === postId) {
          const newStatus = !p.likedByMe;
          return {
            ...p,
            likedByMe: newStatus,
            likesCount: (p.likesCount || 0) + (newStatus ? 1 : -1)
          };
        }
        return p;
      })
    );
    try {
      const res = await api.likePost(postId);
      // Optional: sync with real server value
      setPosts((prev) =>
        prev.map((p) =>
          p && p.id === postId
            ? { ...p, likesCount: res.likesCount, likedByMe: res.likedByMe }
            : p
        )
      );
    } catch (err) {
      console.error('Like error:', err);
      fetchData(true); // Revert on error by refetching
    }
  };

  const handleSave = async (postId: string) => {
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    // Optimistic update
    setPosts((prev) =>
      prev.map((p) => {
        if (p && p.id === postId) {
          const newStatus = !p.savedByMe;
          return {
            ...p,
            savedByMe: newStatus,
            savesCount: (p.savesCount || 0) + (newStatus ? 1 : -1)
          };
        }
        return p;
      })
    );
    try {
      const res = await api.savePost(postId);
      setPosts((prev) =>
        prev.map((p) =>
          p && p.id === postId
            ? { ...p, savesCount: res.savesCount, savedByMe: res.savedByMe }
            : p
        )
      );
    } catch (err) {
      console.error('Save error:', err);
      fetchData(true);
    }
  };

  const handleCreateStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    if (!storyMediaUrl) return;

    setPosting(true);
    try {
      await api.createStory({
        mediaUrl: storyMediaUrl,
        mediaType: storyMediaType,
        caption: storyCaption,
      });
      setIsCreatingStory(false);
      setStoryMediaUrl('');
      setStoryCaption('');
      fetchSocialData();
    } catch (err) {
      console.error('Create story error:', err);
    } finally {
      setPosting(false);
    }
  };

  const handleCreateReel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    if (!reelVideoUrl) return;

    setPosting(true);
    try {
      const hashtags = reelHashtags.split(',').map(s => s.trim().replace('#', '')).filter(Boolean);
      await api.createReel({
        videoUrl: reelVideoUrl,
        thumbnailUrl: reelThumbnailUrl || 'https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&q=80&w=400',
        caption: reelCaption,
        hashtags,
      });
      setIsCreatingReel(false);
      setReelVideoUrl('');
      setReelThumbnailUrl('');
      setReelCaption('');
      setReelHashtags('');
      fetchSocialData();
    } catch (err) {
      console.error('Create reel error:', err);
    } finally {
      setPosting(false);
    }
  };

  const handleVotePoll = async (postId: string, optionId: string) => {
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    // Optimistic update
      setPosts((prev) =>
        (prev || []).map((p) => {
          if (p && p.id === postId && p.pollOptions) {
            const oldVoteId = p.myPollVoteId;
            const newOpts = p.pollOptions.map(opt => {
              if (!opt) return opt;
              let change = 0;
              if (opt.id === oldVoteId) change--;
              if (opt.id === optionId) change++;
              const currentVotes = opt.votes ?? (opt as any).votesCount ?? 0;
              return { ...opt, votes: Math.max(0, currentVotes + change) };
            });
            return { ...p, pollOptions: newOpts, myPollVoteId: optionId };
          }
          return p;
        })
      );
      try {
        const updatedOpts = await api.votePoll(postId, optionId);
        setPosts((prev) =>
          (prev || []).map((p) =>
            p && p.id === postId ? { ...p, pollOptions: updatedOpts, myPollVoteId: optionId } : p
          )
        );
      } catch (err) {
        console.error('Poll vote error:', err);
        fetchData(true);
      }
    };

    const handleRSVP = async (postId: string) => {
      if (!currentUser) {
        onOpenAuth();
        return;
      }
      // Optimistic update
      setPosts((prev) =>
        (prev || []).map((p) => {
          if (p && p.id === postId && p.eventDetails) {
            const currentRSVP = (p.eventDetails as any).isUserRSVPd ?? (p.eventDetails as any).userRSVPd ?? false;
            const newStatus = !currentRSVP;
            return {
              ...p,
              eventDetails: {
                ...p.eventDetails,
                isUserRSVPd: newStatus,
                userRSVPd: newStatus,
                rsvpCount: (p.eventDetails.rsvpCount || 0) + (newStatus ? 1 : -1)
              }
            };
          }
          return p;
        })
      );
      try {
        const updatedDetails = await api.rsvpEvent(postId);
        setPosts((prev) =>
          (prev || []).map((p) =>
            p && p.id === postId && p.eventDetails
              ? { ...p, eventDetails: updatedDetails }
              : p
          )
        );
    } catch (err) {
      console.error('RSVP error:', err);
      fetchData(true);
    }
  };

  const handleAddComment = async (postId: string) => {
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    if (!commentText?.trim()) return;

    setSubmittingComment(true);
    try {
      const newCm = await api.addComment(postId, commentText);
      setPosts((prev) =>
        prev.map((p) => {
          if (p && p.id === postId) {
            const existingComments = p.comments || [];
            return {
              ...p,
              comments: [...existingComments, newCm],
              commentsCount: existingComments.length + 1,
            };
          }
          return p;
        })
      );
      setCommentText('');
    } catch (err) {
      console.error('Comment error:', err);
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    if (!postTitle?.trim() || !postContent?.trim()) return;

    setPosting(true);
    try {
      const newPost = await api.createPost({
        title: postTitle,
        content: postContent,
        postType,
        category: postCategory,
        communityId: selectedCommunityId || undefined,
        photos: postPhotoUrl ? [postPhotoUrl] : undefined,
        pollOptions: postType === 'poll' ? pollOpts.filter((o) => o?.trim().length > 0).map((txt, idx) => ({ id: 'opt-' + idx, text: txt, votes: 0 })) : undefined,
        eventDetails:
          postType === 'event'
            ? {
                title: postTitle,
                date: eventDate || 'TBD',
                time: eventTime || 'TBD',
                location: eventLocation || 'Campus Center',
                organizer: currentUser.name,
                rsvpCount: 1,
              }
            : undefined,
        lostFoundDetails:
          postType === 'lost_found'
            ? {
                status: lostFoundStatus,
                item: lostFoundItem || postTitle,
                location: lostFoundLocation || 'Campus Ground',
                date: 'Recently',
                contactPhone: currentUser.phone,
              }
            : undefined,
        tags: postTags
          ? postTags
              .split(',')
              .map((t) => t?.trim())
              .map((t) => (t.startsWith('#') ? t : `#${t}`))
          : ['#EUS'],
      });

      setPosts((prev) => [newPost, ...prev]);
      setIsCreatingPost(false);
      resetPostForm();
    } catch (err) {
      console.error('Create post error:', err);
    } finally {
      setPosting(false);
    }
  };

  const resetPostForm = () => {
    setPostTitle('');
    setPostContent('');
    setPostType('discussion');
    setPostCategory('General');
    setSelectedCommunityId('');
    setPostPhotoUrl('');
    setPostTags('');
    setPollOpts(['Option 1', 'Option 2']);
  };

  const handleToggleFollowCommunity = async (comm: CommunityGroup) => {
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    try {
      if (comm.isJoined) {
        await api.leaveCommunity(comm.id);
        setCommunities((prev) =>
          (prev || []).map((c) =>
            c && c.id === comm.id ? { ...c, isJoined: false, memberCount: Math.max(0, c.memberCount - 1) } : c
          )
        );
      } else {
        await api.joinCommunity(comm.id);
        setCommunities((prev) =>
          (prev || []).map((c) => (c && c.id === comm.id ? { ...c, isJoined: true, memberCount: c.memberCount + 1 } : c))
        );
      }
    } catch (err) {
      console.error('Community follow error:', err);
    }
  };

  const handleCreateCommunity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    if (!commName?.trim() || !commDesc?.trim()) return;

    setCreatingComm(true);
    try {
      const newGroup = await api.createCommunity({
        name: commName,
        username: commUsername || undefined,
        description: commDesc,
        category: commCat,
        type: commType,
        subType: commSubType,
        tags: commTags.split(',').map((t) => t?.trim()).filter((t) => t.length > 0),
        logo: commLogo || undefined,
        banner: commBanner || undefined,
        privacy: commPrivacy,
        approvalRequired: commApproval,
        welcomeMessage: commWelcome || undefined,
        location: commLocation || undefined,
      });

      setCommunities((prev) => [newGroup, ...prev]);
      setIsCreatingCommunity(false);
      setSelectedGroupForDetail(newGroup);
      setCommName('');
      setCommUsername('');
      setCommDesc('');
    } catch (err) {
      console.error('Create community error:', err);
    } finally {
      setCreatingComm(false);
    }
  };

  const handleReportPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    if (!reportPostId || !reportReason?.trim()) return;

    setSubmittingReport(true);
    try {
      await api.reportContent('post', reportPostId, reportReason);
      setReportSuccess(true);
      setTimeout(() => {
        setReportPostId(null);
        setReportReason('');
        setReportSuccess(false);
      }, 1500);
    } catch (err) {
      console.error('Report error:', err);
    } finally {
      setSubmittingReport(false);
    }
  };

  const categoriesList: CommunityCategory[] = [
    'General',
    'Technology',
    'Freshmen',
    'Dormitories',
    'Sports',
    'Academic',
    'Clubs',
    'Events',
    'Lost & Found',
  ];

  const filteredPosts = posts.filter((p) => {
    if (!p) return false;
    if (activeTab === 'saved') return p.savedByMe;
    if (activeTab === 'foryou' && currentUser) {
      const userBlock = typeof currentUser.dormLocation === 'string' ? currentUser.dormLocation : currentUser.dormLocation?.block;
      const matchesDorm = userBlock && (p.content.includes(userBlock) || p.title.includes(userBlock) || p.category === 'Dormitories');
      const matchesDept = currentUser.department && (p.content.toLowerCase().includes(currentUser.department.toLowerCase()) || p.category === 'Academic' || p.category === 'Departments');
      const matchesInterest = currentUser.interests?.some((tag) => p.tags.some((pt) => pt.toLowerCase().includes(tag.toLowerCase().replace('#', ''))));
      return matchesDorm || matchesDept || matchesInterest || p.isPinned || true;
    }
    return true;
  });

  if (selectedGroupForDetail) {
    return (
      <GroupDetailView
        group={selectedGroupForDetail}
        currentUser={currentUser}
        onBack={() => setSelectedGroupForDetail(null)}
        onOpenAuth={onOpenAuth}
        onUpdateGroup={(updatedGroup) => {
          setSelectedGroupForDetail(updatedGroup);
          setCommunities((prev) =>
            (prev || []).map((c) => (c && updatedGroup && c.id === updatedGroup.id ? updatedGroup : c))
          );
        }}
        onNavigateToProduct={(prodId) => onNavigate('product', prodId)}
        onOpenSharedItem={onOpenSharedItem}
      />
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 pb-20 pt-2">
      {/* Top Hero Banner / Community Header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-900/40 via-zinc-900 to-teal-900/30 border border-emerald-500/20 p-6 shadow-2xl">
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold mb-3">
                <span className="material-symbols-outlined text-sm">groups</span>
                EUS University Community
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                The Student Square & Guilds
              </h1>
              <p className="mt-1 text-sm text-zinc-300 max-w-2xl">
                Connect with classmates, join campus tech guilds & dorm councils, debate in real-time polls, find lost items, and organize events.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  if (!currentUser) onOpenAuth();
                  else setIsCreatingReel(true);
                }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white font-bold text-sm shadow-lg hover:shadow-indigo-500/25 transition-all scale-100 hover:scale-[1.02] active:scale-95"
              >
                <span className="material-symbols-outlined text-lg">movie</span>
                Post Clip
              </button>

              <button
                onClick={() => {
                  if (!currentUser) onOpenAuth();
                  else setIsCreatingPost(true);
                }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 text-zinc-950 font-bold text-sm shadow-lg hover:bg-emerald-400 transition-all scale-100 hover:scale-[1.02] active:scale-95"
              >
                <span className="material-symbols-outlined text-lg">add_circle</span>
                Create Post
              </button>

              <button
                onClick={() => {
                  if (!currentUser) onOpenAuth();
                  else setIsCreatingCommunity(true);
                }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 text-sm font-semibold transition-all"
              >
                <span className="material-symbols-outlined text-lg">group_add</span>
                New Sub-Community
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-6 flex flex-wrap items-center justify-between border-b border-zinc-800 pb-3 gap-3">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
            <button
              onClick={() => setActiveTab('foryou')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                activeTab === 'foryou'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
              }`}
            >
              <span className="material-symbols-outlined text-base">auto_awesome</span>
              For You
            </button>

            <button
              onClick={() => {
                if (reels.length > 0) {
                  setIsReelsOpen(true);
                } else {
                  setActiveTab('feed');
                }
              }}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap text-zinc-400 hover:text-white hover:bg-zinc-800/60`}
            >
              <span className="material-symbols-outlined text-base text-rose-500">play_circle</span>
              Clips
            </button>

            <button
              onClick={() => setActiveTab('feed')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                activeTab === 'feed'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
              }`}
            >
              <span className="material-symbols-outlined text-base">forum</span>
              All Discussions
            </button>

            <button
              onClick={() => setActiveTab('communities')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                activeTab === 'communities'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
              }`}
            >
              <span className="material-symbols-outlined text-base">diversity_3</span>
              Sub-Communities ({communities.length})
            </button>

            <button
              onClick={() => setActiveTab('find_friends')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold transition-all whitespace-nowrap ${
                activeTab === 'find_friends'
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-black shadow-lg shadow-emerald-500/25 scale-105'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
              }`}
            >
              <span className="material-symbols-outlined text-base">person_search</span>
              Find Friends & Partners
            </button>

            <button
              onClick={() => setActiveTab('birthdays')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                activeTab === 'birthdays'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
              }`}
            >
              <span>🎂</span>
              Campus Birthdays
            </button>

            <button
              onClick={() => setActiveTab('polls')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                activeTab === 'polls'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
              }`}
            >
              <span className="material-symbols-outlined text-base">poll</span>
              Polls & Debates
            </button>

            <button
              onClick={() => setActiveTab('events')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                activeTab === 'events'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
              }`}
            >
              <span className="material-symbols-outlined text-base">event</span>
              Events
            </button>

            <button
              onClick={() => setActiveTab('lost_found')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                activeTab === 'lost_found'
                  ? 'bg-emerald-600 text-white shadow-md'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
              }`}
            >
              <span className="material-symbols-outlined text-base">find_in_page</span>
              Lost & Found
            </button>

            {currentUser && (
              <button
                onClick={() => setActiveTab('saved')}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                  activeTab === 'saved'
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-800/60'
                }`}
              >
                <span className="material-symbols-outlined text-base">bookmark</span>
                Saved
              </button>
            )}
          </div>

          {/* Search Bar */}
          <form onSubmit={handleSearch} className="relative w-full md:w-64">
            <input
              type="text"
              placeholder="Search discussions, tags..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition-colors"
            />
            <span className="material-symbols-outlined absolute left-2.5 top-2 text-zinc-500 text-base">
              search
            </span>
          </form>
        </div>

        {/* Category Pills Bar */}
        {activeTab !== 'communities' && (
          <div className="mt-3 flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
            <button
              onClick={() => setSelectedCategory('All')}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                selectedCategory === 'All'
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 font-bold'
                  : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
              }`}
            >
              All Categories
            </button>
            {categoriesList.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-all whitespace-nowrap ${
                  selectedCategory === cat
                    ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 font-bold'
                    : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Content Layout (Feed + Sidebar) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        {activeTab === 'foryou' && stories.length > 0 && (
          <div className="mb-6">
            <StoriesBar
              stories={stories}
              currentUser={currentUser}
              onSelectStory={(s) => setSelectedStory(s)}
              onAddStory={() => {
                if (!currentUser) onOpenAuth();
                else setIsCreatingStory(true);
              }}
            />
          </div>
        )}

        {activeTab === 'find_friends' ? (
          <FindFriendsHub
            currentUser={currentUser}
            onOpenChatThread={(userId, userName) => {
              onNavigate('chat', userId);
            }}
          />
        ) : activeTab === 'birthdays' ? (
          <CommunityBirthdayHub
            currentUser={currentUser}
            onNavigateToProfile={(userId) => onNavigate('profile', userId)}
          />
        ) : activeTab === 'communities' ? (
          /* Sub-Communities Tab Layout */
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <span className="material-symbols-outlined text-emerald-400">groups</span>
                Discover Campus Sub-Communities & Guilds
              </h2>
              <span className="text-xs text-zinc-400">
                Join guilds to participate in private discussions & updates
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {communities.map((comm) => (
                <div
                  key={comm.id}
                  className="glass-panel border border-zinc-800/80 hover:border-emerald-500/30 rounded-3xl overflow-hidden transition-all group flex flex-col justify-between premium-hover"
                >
                  <div 
                    onClick={() => setSelectedGroupForDetail(comm)}
                    className="cursor-pointer"
                  >
                    {/* Banner */}
                    <div className="h-32 bg-zinc-800 relative">
                      <img
                        src={comm.banner}
                        alt={comm.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/20 to-transparent" />
                      <span className="absolute top-3 right-3 px-3 py-1 rounded-xl bg-zinc-950/80 backdrop-blur-md text-[10px] font-bold text-emerald-400 border border-emerald-500/20 uppercase tracking-widest shadow-md">
                        {comm.category}
                      </span>
                    </div>

                    {/* Content */}
                    <div className="px-5 pb-4 relative">
                      {/* Logo */}
                      <div className="relative -mt-10 mb-3 inline-block">
                        <div className="w-16 h-16 rounded-2xl ring-[4px] ring-zinc-950 shadow-level-1 bg-zinc-800 overflow-hidden relative border border-zinc-700/50">
                          <img
                            src={comm.logo}
                            alt={comm.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <h3 className="text-lg font-black text-zinc-100 group-hover:text-emerald-400 transition-colors tracking-tight line-clamp-1">
                          {comm.name}
                        </h3>
                        {comm.username && <span className="text-[11px] bg-emerald-500/10 text-emerald-400 font-bold px-1.5 py-0.5 rounded-md border border-emerald-500/20">{comm.username}</span>}
                      </div>

                      <p className="text-[13px] text-zinc-400 mt-2 line-clamp-2 leading-relaxed">
                        {comm.description}
                      </p>

                      <div className="mt-4 flex items-center gap-4 text-[13px] text-zinc-500 border-t border-zinc-800/80 pt-3">
                        <span className="flex items-center gap-1.5 font-bold text-zinc-300">
                          <span className="material-symbols-outlined text-[16px] text-emerald-400">groups</span>
                          {comm.memberCount.toLocaleString()} Members
                        </span>
                        <span className="flex items-center gap-1.5 font-bold text-zinc-300">
                          <span className="material-symbols-outlined text-[16px] text-blue-400">forum</span>
                          {comm.chatMessages?.length || 0} Messages
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Footer Action */}
                  <div className="px-5 py-4 bg-zinc-950/40 border-t border-zinc-800/80 flex items-center justify-between">
                    <button
                      onClick={() => setSelectedGroupForDetail(comm)}
                      className="text-[13px] font-bold text-emerald-400 hover:text-emerald-300 transition-colors flex items-center gap-1.5 active-press"
                    >
                      Enter Workspace <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
                    </button>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleFollowCommunity(comm);
                      }}
                      className={`px-5 py-2 rounded-xl text-[13px] font-bold tracking-tight transition-all active-press ${
                        comm.isJoined
                          ? 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:bg-zinc-800 hover:text-zinc-300'
                          : 'bg-emerald-500 text-zinc-950 hover:bg-emerald-400 shadow-level-1 shadow-emerald-500/20'
                      }`}
                    >
                      {comm.isJoined ? 'Joined' : 'Join Guild'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* Posts Feed Grid + Sidebar */
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Feed Column (2 cols on desktop) */}
            <div className="lg:col-span-2 space-y-4">
              {loading ? (
                /* Skeleton Loader */
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 animate-pulse space-y-3"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-zinc-800" />
                        <div className="space-y-2 flex-1">
                          <div className="w-32 h-3 bg-zinc-800 rounded" />
                          <div className="w-20 h-2 bg-zinc-800 rounded" />
                        </div>
                      </div>
                      <div className="w-3/4 h-4 bg-zinc-800 rounded" />
                      <div className="w-full h-16 bg-zinc-800 rounded" />
                    </div>
                  ))}
                </div>
              ) : filteredPosts.length === 0 ? (
                /* Empty Feed State */
                <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-10 text-center space-y-3">
                  <span className="material-symbols-outlined text-4xl text-zinc-600">
                    forum
                  </span>
                  <h3 className="text-base font-bold text-zinc-300">No posts found</h3>
                  <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                    Be the first student to start a discussion, ask a question, or list an event in this category!
                  </p>
                  <button
                    onClick={() => {
                      if (!currentUser) onOpenAuth();
                      else setIsCreatingPost(true);
                    }}
                    className="mt-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all"
                  >
                    + Create First Post
                  </button>
                </div>
              ) : (
                /* Render Instagram-style Post Cards */
                <div className="space-y-4 max-w-[470px] mx-auto">
                  {filteredPosts.slice(0, visiblePostCount).map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      currentUser={currentUser}
                      onLike={handleLike}
                      onSave={handleSave}
                      onComment={(pid) => {
                        setSelectedPostForDetail(post);
                        setShowPostComments(true);
                      }}
                      onVotePoll={handleVotePoll}
                      onRSVP={handleRSVP}
                      onNavigateToUser={(uid) => onNavigate('profile', uid)}
                      onReport={(pid) => setReportPostId(pid)}
                    />
                  ))}

                  {visiblePostCount < filteredPosts.length && (
                    <div className="pt-4 pb-8 text-center">
                      <button
                        onClick={() => setVisiblePostCount(prev => prev + 10)}
                        className="px-6 py-3 bg-zinc-900 hover:bg-zinc-800 text-emerald-400 font-bold text-xs rounded-2xl border border-emerald-500/30 shadow-lg transition-all active:scale-95"
                      >
                        Load More Posts ({filteredPosts.length - visiblePostCount} remaining)
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right Sidebar (Desktop) */}
            <div className="hidden lg:block space-y-4">
              {/* Trending Communities Box */}
              <div className="bg-zinc-900/90 border border-zinc-800/80 rounded-2xl p-4 space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span className="material-symbols-outlined text-emerald-400 text-lg">
                    trending_up
                  </span>
                  Trending Guilds & Communities
                </h3>

                <div className="space-y-2.5">
                  {(communities || []).filter(c => c && c.id).slice(0, 4).map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between p-2 rounded-xl hover:bg-zinc-800/50 transition-colors cursor-pointer group"
                      onClick={() => setActiveTab('communities')}
                    >
                      <div className="flex items-center gap-2.5">
                        <img
                          src={c.logo}
                          alt={c.name}
                          className="w-8 h-8 rounded-lg object-cover"
                        />
                        <div>
                          <h4 className="text-xs font-bold text-zinc-200 group-hover:text-emerald-400">
                            {c.name}
                          </h4>
                          <span className="text-[10px] text-zinc-400">
                            {c.memberCount} members
                          </span>
                        </div>
                      </div>
                      <span className="material-symbols-outlined text-zinc-500 text-sm">
                        chevron_right
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Campus Reputation Leaderboard Box */}
              <div className="bg-zinc-900/90 border border-zinc-800/80 rounded-2xl p-4 space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span className="material-symbols-outlined text-amber-400 text-lg">
                    workspace_premium
                  </span>
                  Top Campus Contributors
                </h3>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between p-2 rounded-xl bg-zinc-950/60 border border-zinc-800/60">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-amber-400">#1</span>
                      <span className="font-bold text-zinc-200">Dawit Tadesse</span>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-extrabold text-[10px]">
                      ⚡ 98 Rep
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-2 rounded-xl bg-zinc-950/60 border border-zinc-800/60">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-zinc-400">#2</span>
                      <span className="font-bold text-zinc-200">Yoseph Gebre</span>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-extrabold text-[10px]">
                      ⚡ 95 Rep
                    </span>
                  </div>

                  <div className="flex items-center justify-between p-2 rounded-xl bg-zinc-950/60 border border-zinc-800/60">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-amber-700">#3</span>
                      <span className="font-bold text-zinc-200">Meron Alemayehu</span>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-extrabold text-[10px]">
                      ⚡ 89 Rep
                    </span>
                  </div>
                </div>
              </div>

              {/* Community Code of Conduct */}
              <div className="bg-emerald-950/20 border border-emerald-500/20 rounded-2xl p-4 space-y-2 text-xs text-zinc-300">
                <h4 className="font-bold text-emerald-400 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-sm">shield</span>
                  EUS Student Pledge
                </h4>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Help build a trustworthy university network. Be kind, keep sales honest, support fellow freshmen, and report suspicious activities.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* CREATE POST MODAL */}
      {/* Story Viewer Modal */}
      {selectedStory && (
        <div className="fixed inset-0 z-[110] bg-black/95 flex items-center justify-center p-4">
          <div className="absolute top-4 right-4 z-20">
            <button 
              onClick={() => setSelectedStory(null)}
              className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
          </div>
          
          <div className="relative w-full max-w-md aspect-[9/16] bg-zinc-900 rounded-3xl overflow-hidden shadow-2xl">
            {selectedStory.mediaType === 'image' ? (
              <img src={selectedStory.mediaUrl} className="w-full h-full object-cover" />
            ) : (
              <video src={selectedStory.mediaUrl} autoPlay loop className="w-full h-full object-cover" />
            )}
            
            <div className="absolute top-0 left-0 right-0 p-4 bg-gradient-to-b from-black/60 to-transparent">
              <div className="flex items-center gap-3">
                <img src={selectedStory.userAvatar} className="w-10 h-10 rounded-full border-2 border-white" />
                <div>
                  <p className="text-white font-bold text-sm">{selectedStory.userName}</p>
                  <p className="text-white/70 text-[10px]">{new Date(selectedStory.createdAt).toLocaleTimeString()}</p>
                </div>
              </div>
            </div>
            
            {selectedStory.caption && (
              <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/80 to-transparent">
                <p className="text-white text-sm">{selectedStory.caption}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create Story Modal */}
      {isCreatingStory && (
        <div className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-lg bg-zinc-950 border border-zinc-800 rounded-3xl overflow-hidden shadow-2xl"
          >
            <div className="p-6 border-b border-zinc-800 flex justify-between items-center">
              <h2 className="text-xl font-black text-white">Share a Story</h2>
              <button onClick={() => setIsCreatingStory(false)} className="text-zinc-500 hover:text-white">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
            
            <form onSubmit={handleCreateStory} className="p-6 space-y-6">
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => setStoryMediaType('image')}
                    className={`p-4 rounded-2xl border flex flex-col items-center gap-2 transition-all ${storyMediaType === 'image' ? 'bg-emerald-500/10 border-emerald-500 text-emerald-400' : 'bg-zinc-900 border-zinc-800 text-zinc-400'}`}
                  >
                    <span className="material-symbols-outlined">image</span>
                    <span className="text-xs font-bold">Photo Story</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStoryMediaType('video')}
                    className={`p-4 rounded-2xl border flex flex-col items-center gap-2 transition-all ${storyMediaType === 'video' ? 'bg-emerald-500/10 border-emerald-500 text-emerald-400' : 'bg-zinc-900 border-zinc-800 text-zinc-400'}`}
                  >
                    <span className="material-symbols-outlined">videocam</span>
                    <span className="text-xs font-bold">Video Story</span>
                  </button>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest ml-1 block mb-2">Upload Story Media</label>
                  <label className="flex flex-col items-center justify-center w-full h-32 bg-zinc-900 border border-zinc-800 border-dashed rounded-2xl cursor-pointer hover:bg-zinc-800/50 hover:border-emerald-500/50 transition-all relative overflow-hidden">
                    {storyMediaUrl ? (
                      storyMediaType === 'video' || storyMediaUrl.startsWith('data:video') ? (
                        <video src={storyMediaUrl} className="w-full h-full object-cover" />
                      ) : (
                        <img src={storyMediaUrl} className="w-full h-full object-cover" alt="Story preview" />
                      )
                    ) : (
                      <div className="flex flex-col items-center gap-2 text-zinc-500">
                        <span className="material-symbols-outlined text-2xl">cloud_upload</span>
                        <span className="text-xs font-bold">Click to upload</span>
                      </div>
                    )}
                    <input
                      type="file"
                      accept={storyMediaType === 'video' ? 'video/*' : 'image/*'}
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          try {
                            const uploaded = await api.uploadMedia(file);
                            if (uploaded?.url) {
                              setStoryMediaUrl(uploaded.url);
                            }
                          } catch (err) {
                            console.error('Failed to upload story media:', err);
                          }
                        }
                      }}
                      required={!storyMediaUrl}
                    />
                  </label>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-zinc-500 uppercase tracking-widest ml-1">Caption (Optional)</label>
                  <textarea
                    value={storyCaption}
                    onChange={(e) => setStoryCaption(e.target.value)}
                    placeholder="What's happening?"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl px-4 py-3 text-white text-sm focus:outline-none focus:border-emerald-500 min-h-[100px] resize-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={posting}
                className="w-full py-4 bg-emerald-500 hover:bg-emerald-400 disabled:bg-zinc-700 text-zinc-950 font-black rounded-2xl transition-all flex items-center justify-center gap-2"
              >
                {posting ? (
                  <div className="w-5 h-5 border-2 border-zinc-950/30 border-t-zinc-950 rounded-full animate-spin" />
                ) : (
                  <>
                    <span className="material-symbols-outlined">send</span>
                    Share Story
                  </>
                )}
              </button>
            </form>
          </motion.div>
        </div>
      )}



      {isCreatingPost && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-md z-50 flex items-center justify-center p-0 sm:p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-zinc-900 sm:border sm:border-zinc-800 sm:rounded-2xl max-w-lg w-full max-h-[95vh] h-full sm:h-auto overflow-hidden flex flex-col"
          >
            {/* Instagram Style Header */}
            <div className="flex items-center justify-between p-4 border-b border-zinc-800 bg-zinc-950/50 backdrop-blur-md shrink-0">
              <button
                onClick={() => setIsCreatingPost(false)}
                className="text-white hover:text-zinc-400"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
              <h3 className="text-sm font-bold text-white tracking-tight">Create New Post</h3>
              <button
                form="create-post-form"
                type="submit"
                disabled={posting || !postContent.trim() || !postTitle.trim()}
                className="text-blue-500 font-bold text-sm hover:text-blue-400 disabled:opacity-30 disabled:pointer-events-none transition-all"
              >
                {posting ? 'Posting...' : 'Share'}
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 overscroll-contain">
              {/* User Info */}
              <div className="flex items-center gap-3">
                <img 
                  src={currentUser?.avatar} 
                  className="w-8 h-8 rounded-full border border-zinc-800" 
                  alt={currentUser?.name}
                />
                <span className="text-sm font-bold text-white">{currentUser?.name}</span>
              </div>

              <form id="create-post-form" onSubmit={handleCreatePost} className="space-y-6">
                {/* Post Type Selector Pills */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                  {[
                    { type: 'discussion', label: 'Discussion' },
                    { type: 'poll', label: 'Poll' },
                    { type: 'event', label: 'Event' },
                    { type: 'lost_found', label: 'Lost/Found' },
                  ].map((item) => (
                    <button
                      key={item.type}
                      type="button"
                      onClick={() => setPostType(item.type as PostType)}
                      className={`py-1.5 px-4 rounded-full text-[11px] font-bold border transition-all whitespace-nowrap ${
                        postType === item.type
                          ? 'bg-white text-black border-white'
                          : 'bg-zinc-800 text-zinc-400 border-zinc-700 hover:border-zinc-500'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {/* Content Input (Large like Instagram) */}
                <div className="space-y-4">
                  <input
                    type="text"
                    required
                    placeholder="Write a title..."
                    value={postTitle}
                    onChange={(e) => setPostTitle(e.target.value)}
                    className="w-full bg-transparent text-lg font-bold text-white focus:outline-none placeholder-zinc-700 border-b border-zinc-800/50 pb-2"
                  />
                  <textarea
                    required
                    rows={6}
                    placeholder="Write a caption..."
                    value={postContent}
                    onChange={(e) => setPostContent(e.target.value)}
                    className="w-full bg-transparent text-sm text-zinc-300 focus:outline-none placeholder-zinc-700 resize-none leading-relaxed"
                  />
                </div>

                {/* Media Upload */}
                <div className="p-3 bg-zinc-950 border border-zinc-800 rounded-xl space-y-2">
                   <label className="text-[10px] font-bold text-zinc-500 uppercase flex items-center justify-between cursor-pointer hover:text-white transition-colors group">
                     <div className="flex items-center gap-1.5">
                       <span className="material-symbols-outlined text-xs group-hover:text-emerald-400">image</span>
                       Upload Media (Optional)
                     </div>
                     <span className="material-symbols-outlined text-[14px] opacity-0 group-hover:opacity-100 transition-opacity">add_circle</span>
                     <input
                       type="file"
                       accept="image/*,video/*"
                       className="hidden"
                       onChange={(e) => {
                         const file = e.target.files?.[0];
                         if (file) {
                           api.uploadMedia(file).then(res => {
                             if (res?.url) setPostPhotoUrl(res.url);
                           });
                         }
                       }}
                     />
                   </label>
                   {postPhotoUrl && (
                     <div className="relative rounded-lg overflow-hidden h-32 bg-zinc-900 border border-zinc-800 flex items-center justify-center">
                       {postPhotoUrl.startsWith('data:video') ? (
                         <video src={postPhotoUrl} className="max-h-full object-contain" controls />
                       ) : (
                         <img src={postPhotoUrl} alt="Preview" className="max-h-full object-contain" />
                       )}
                       <button
                         type="button"
                         onClick={() => setPostPhotoUrl('')}
                         className="absolute top-2 right-2 bg-black/60 p-1 rounded-full text-white hover:bg-black transition-colors"
                       >
                         <span className="material-symbols-outlined text-xs">close</span>
                       </button>
                     </div>
                   )}
                </div>

                {/* Target Community */}
                <div className="space-y-2">
                   <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest ml-1">Post to Community</label>
                   <select
                    value={selectedCommunityId}
                    onChange={(e) => setSelectedCommunityId(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-xs text-zinc-200 focus:outline-none focus:border-zinc-500"
                  >
                    <option value="">EUS Main Feed</option>
                    {(communities || []).filter(c => c && c.id).map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                {/* Conditional Poll/Event Config */}
                <AnimatePresence mode="wait">
                  {postType === 'poll' && (
                    <motion.div 
                      key="poll-config"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="bg-purple-950/10 border border-purple-500/20 rounded-xl p-4 space-y-3"
                    >
                      <label className="text-[10px] font-black text-purple-400 uppercase tracking-widest">Poll Options</label>
                      <div className="space-y-2">
                        {pollOpts.map((opt, idx) => (
                          <input
                            key={idx}
                            type="text"
                            value={opt}
                            onChange={(e) => {
                              const newOpts = [...pollOpts];
                              newOpts[idx] = e.target.value;
                              setPollOpts(newOpts);
                            }}
                            placeholder={`Option ${idx + 1}`}
                            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-purple-500"
                          />
                        ))}
                      </div>
                    </motion.div>
                  )}
                  {postType === 'event' && (
                    <motion.div 
                      key="event-config"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="bg-blue-950/10 border border-blue-500/20 rounded-xl p-4 space-y-3"
                    >
                       <label className="text-[10px] font-black text-blue-400 uppercase tracking-widest">Event Details</label>
                       <div className="grid grid-cols-2 gap-2">
                          <input
                            type="date"
                            value={eventDate}
                            onChange={(e) => setEventDate(e.target.value)}
                            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white"
                          />
                          <input
                            type="time"
                            value={eventTime}
                            onChange={(e) => setEventTime(e.target.value)}
                            className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white"
                          />
                       </div>
                       <input
                        type="text"
                        placeholder="Location"
                        value={eventLocation}
                        onChange={(e) => setEventLocation(e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-white"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </form>
            </div>
          </motion.div>
        </div>
      )}
      {/* CREATE SUB-COMMUNITY MODAL */}
      {isCreatingCommunity && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 overflow-y-auto overscroll-contain flex items-center justify-center p-3 sm:p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-md w-full p-5 sm:p-6 space-y-4 my-auto max-h-[85dvh] sm:max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <span className="material-symbols-outlined text-emerald-400">group_add</span>
                Create Campus Sub-Community / Guild
              </h3>
              <button
                onClick={() => setIsCreatingCommunity(false)}
                className="text-zinc-400 hover:text-white"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleCreateCommunity} className="space-y-3 text-xs max-h-[75vh] overflow-y-auto pr-1">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-zinc-400 mb-1 font-semibold">Community Type</label>
                  <select
                    value={commType}
                    onChange={(e) => {
                      const val = e.target.value as 'group' | 'channel';
                      setCommType(val);
                      if (val === 'group') setCommSubType('standard');
                      else setCommSubType('standard');
                    }}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-200"
                  >
                    <option value="group">Group (Interactive)</option>
                    <option value="channel">Channel (Announcements)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1 font-semibold">Specific Type</label>
                  <select
                    value={commSubType}
                    onChange={(e) => setCommSubType(e.target.value as any)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-200"
                  >
                    {commType === 'group' ? (
                      <>
                        <option value="standard">Standard Group</option>
                        <option value="business">Business Group</option>
                        <option value="marketplace_seller">Marketplace Seller Group</option>
                        <option value="study">Study Group</option>
                        <option value="department">Department Group</option>
                        <option value="club">Club Group</option>
                      </>
                    ) : (
                      <>
                        <option value="standard">Standard Channel</option>
                        <option value="verified_channel">Verified Channel</option>
                        <option value="official_marketplace">Official Marketplace</option>
                        <option value="brand_channel">Brand Channel</option>
                        <option value="business">Business Channel</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">Community Name</label>
                <input
                  type="text"
                  required
                  placeholder="E.g., EUS Tech Guild or Dorm Block 4 Council"
                  value={commName}
                  onChange={(e) => setCommName(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-200"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">Group @Handle (Username)</label>
                <input
                  type="text"
                  placeholder="E.g., @techguild or @block4"
                  value={commUsername}
                  onChange={(e) => setCommUsername(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-emerald-400 font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-zinc-400 mb-1 font-semibold">Category</label>
                  <select
                    value={commCat}
                    onChange={(e) => setCommCat(e.target.value as CommunityCategory)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-200"
                  >
                    {categoriesList.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-zinc-400 mb-1 font-semibold">Privacy Access</label>
                  <select
                    value={commPrivacy}
                    onChange={(e) => setCommPrivacy(e.target.value as import('../types').GroupPrivacy)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-200"
                  >
                    <option value="public">Public</option>
                    <option value="private">Private</option>
                    <option value="invite_only">Invite Only</option>
                    <option value="hidden">Hidden</option>
                  </select>
                </div>
              </div>

              {/* Beautiful Privacy Guide */}
              <div className="bg-zinc-950/40 border border-zinc-800/80 rounded-xl p-4 space-y-3">
                <h4 className="text-xs font-bold text-zinc-200 flex items-center gap-1.5 border-b border-zinc-800 pb-2">
                  <span className="material-symbols-outlined text-sm text-emerald-400">shield</span>
                  Privacy Access Guide
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex gap-2">
                    <span className="material-symbols-outlined text-emerald-400 text-lg shrink-0">public</span>
                    <div>
                      <p className="text-xs font-bold text-zinc-200">Public</p>
                      <p className="text-[10px] text-zinc-500 leading-tight">Visible in search. Anyone can join instantly without approval.</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <span className="material-symbols-outlined text-indigo-400 text-lg shrink-0">lock</span>
                    <div>
                      <p className="text-xs font-bold text-zinc-200">Private</p>
                      <p className="text-[10px] text-zinc-500 leading-tight">Visible in search. Users must request to join and require admin approval.</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <span className="material-symbols-outlined text-amber-400 text-lg shrink-0">mark_email_read</span>
                    <div>
                      <p className="text-xs font-bold text-zinc-200">Invite Only</p>
                      <p className="text-[10px] text-zinc-500 leading-tight">Visible in search. Joining is strictly via invite links generated by admins.</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <span className="material-symbols-outlined text-rose-400 text-lg shrink-0">visibility_off</span>
                    <div>
                      <p className="text-xs font-bold text-zinc-200">Hidden</p>
                      <p className="text-[10px] text-zinc-500 leading-tight">Not visible in search. Only invited members know it exists.</p>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">Description & Purpose</label>
                <textarea
                  required
                  rows={2}
                  placeholder="Explain what this community is for..."
                  value={commDesc}
                  onChange={(e) => setCommDesc(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-200"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">Hashtags / Tags (Comma separated)</label>
                <input
                  type="text"
                  placeholder="e.g. #Tech, #Coding, #EUS"
                  value={commTags}
                  onChange={(e) => setCommTags(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-200"
                />
              </div>

              <div className="flex flex-col gap-1 p-2.5 bg-zinc-950/60 rounded-xl border border-zinc-800">
                <label className="flex items-center gap-2 cursor-pointer text-zinc-300 font-semibold">
                  <input
                    type="checkbox"
                    id="appr"
                    checked={currentUser?.role === 'admin' ? commApproval : false}
                    onChange={(e) => {
                      if (currentUser?.role === 'admin') setCommApproval(e.target.checked);
                    }}
                    disabled={currentUser?.role !== 'admin'}
                    className="rounded text-emerald-500 focus:ring-emerald-500 disabled:opacity-50"
                  />
                  Require Admin Approval for New Members
                </label>
                {currentUser?.role !== 'admin' && (
                  <p className="text-[10px] text-zinc-500 pl-5">
                    Only system administrators can enforce admin-approval for new members.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 font-semibold">Welcome Message for Approved Members</label>
                <input
                  type="text"
                  placeholder="Welcome to the Guild! Check out pinned rules."
                  value={commWelcome}
                  onChange={(e) => setCommWelcome(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-zinc-200"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-zinc-400 mb-1 font-semibold">Logo Image</label>
                  <input
                    type="file"
                    accept="image/*"
                    id="comm-logo-upload"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onload = (ev) => {
                          if (ev.target?.result) setCommLogo(ev.target.result as string);
                        };
                        reader.readAsDataURL(file);
                      }
                    }}
                  />
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="comm-logo-upload"
                      className="px-3 py-2 bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 rounded-xl text-zinc-300 font-semibold cursor-pointer text-xs flex items-center justify-center gap-1 flex-1 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[14px]">photo_library</span>
                      {commLogo ? 'Change' : 'Select'}
                    </label>
                    {commLogo && (
                      <img src={commLogo} alt="Logo" className="w-8 h-8 rounded-lg object-cover border border-zinc-700" />
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1 font-semibold">Banner Image</label>
                  <input
                    type="file"
                    accept="image/*"
                    id="comm-banner-upload"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onload = (ev) => {
                          if (ev.target?.result) setCommBanner(ev.target.result as string);
                        };
                        reader.readAsDataURL(file);
                      }
                    }}
                  />
                  <div className="flex items-center gap-2">
                    <label
                      htmlFor="comm-banner-upload"
                      className="px-3 py-2 bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 rounded-xl text-zinc-300 font-semibold cursor-pointer text-xs flex items-center justify-center gap-1 flex-1 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[14px]">photo_library</span>
                      {commBanner ? 'Change' : 'Select'}
                    </label>
                    {commBanner && (
                      <img src={commBanner} alt="Banner" className="w-12 h-8 rounded-lg object-cover border border-zinc-700" />
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsCreatingCommunity(false)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingComm}
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold"
                >
                  {creatingComm ? 'Creating Guild...' : 'Create Production Guild'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REPORT CONTENT MODAL */}
      {reportPostId && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 overflow-y-auto overscroll-contain flex items-center justify-center p-3 sm:p-4">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl max-w-sm w-full p-5 space-y-3 my-auto max-h-[85dvh] sm:max-h-[90vh] overflow-y-auto">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <span className="material-symbols-outlined text-red-400">flag</span>
              Report Content to EUS Moderators
            </h3>

            {reportSuccess ? (
              <div className="bg-emerald-500/20 border border-emerald-500/40 p-3 rounded-xl text-center text-xs text-emerald-300 font-bold">
                ✓ Report submitted! Thank you for keeping campus safe.
              </div>
            ) : (
              <form onSubmit={handleReportPost} className="space-y-3 text-xs">
                <p className="text-zinc-400">
                  Please specify why this post violates EUS community guidelines:
                </p>
                <textarea
                  required
                  rows={3}
                  placeholder="Spam, harassment, misleading listing, dangerous content..."
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-zinc-200"
                />

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setReportPostId(null)}
                    className="px-3 py-1.5 rounded-xl bg-zinc-800 text-zinc-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingReport}
                    className="px-4 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold"
                  >
                    {submittingReport ? 'Submitting...' : 'Submit Report'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Mobile Floating Action Button (FAB) */}
      <div className="fixed bottom-20 right-4 md:hidden z-40 flex flex-col items-end gap-2">
        <button
          onClick={() => {
            if (!currentUser) onOpenAuth();
            else setIsCreatingPost(true);
          }}
          className="w-14 h-14 rounded-full bg-emerald-500 text-zinc-950 flex items-center justify-center shadow-2xl active:scale-95 transition-all border border-emerald-300/40 emerald-glow"
          title="Create New Post"
        >
          <span className="material-symbols-outlined text-[28px]">edit_note</span>
        </button>
      </div>

      {isReelsOpen && (
        <ClipsFeed
          clips={reels}
          currentUser={currentUser}
          onClose={() => setIsReelsOpen(false)}
          onOpenUpload={() => setIsCreatingReel(true)}
        />
      )}

      {/* Clip Upload Workflow Modal */}
      <ClipUploadModal
        isOpen={isCreatingReel}
        onClose={() => setIsCreatingReel(false)}
        onClipCreated={() => {
          fetchSocialData();
          setIsReelsOpen(true);
        }}
        onReelCreated={() => {
          fetchSocialData();
          setIsReelsOpen(true);
        }}
        onSuccess={() => {
          fetchSocialData();
          setIsReelsOpen(true);
        }}
      />

      {/* Creator Clips Dashboard Modal */}
      <ClipsCreatorDashboard
        isOpen={isCreatorStudioOpen}
        onClose={() => setIsCreatorStudioOpen(false)}
        onOpenUpload={() => {
          setIsCreatorStudioOpen(false);
          setIsCreatingReel(true);
        }}
        onSelectClip={(clip) => {
          setIsCreatorStudioOpen(false);
          setIsReelsOpen(true);
        }}
      />
    </div>
  );
};
