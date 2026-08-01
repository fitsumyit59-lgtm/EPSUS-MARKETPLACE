import React, { useRef, useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Clip, ClipComment, User } from '../../types';
import { RobustVideoPlayer } from './RobustVideoPlayer';
import { VerifiedBadge } from '../VerifiedBadge';
import { api } from '../../services/api';
import { useShare } from '../../context/ShareContext';
import { ClipInteractionsModal } from './ClipInteractionsModal';
import { ClipAnalyticsModal } from './ClipAnalyticsModal';
import { ClipHistoryModal } from './ClipHistoryModal';
import { ClipSoundDetailsModal } from './ClipSoundDetailsModal';

interface ClipsFeedProps {
  clips?: Clip[];
  reels?: Clip[];
  initialIndex?: number;
  currentUser: User | null;
  onClose: () => void;
  onOpenUpload?: () => void;
  onOpenAuth?: () => void;
  onNavigateToProfile?: (userId: string) => void;
  onViewProfile?: (userId: string) => void;
  onReelsUpdate?: () => void;
}

const CATEGORIES = [
  'all',
  'Entertainment',
  'Tech & AI',
  'Education',
  'Campus Life',
  'Business',
  'Music & Audio',
  'Fashion & Art',
  'Sports & Fitness',
  'Gaming',
];

export const ClipsFeed: React.FC<ClipsFeedProps> = ({
  clips: initialClips,
  reels: initialReels,
  currentUser,
  onClose,
  onOpenUpload,
  onNavigateToProfile,
}) => {
  const { openShareModal } = useShare();
  const [clips, setClips] = useState<Clip[]>(initialClips || initialReels || []);
  const [activeIndex, setActiveIndex] = useState(0);
  const [activeTab, setActiveTab] = useState<'for_you' | 'following' | 'trending' | 'saved'>('for_you');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [nextCursor, setNextCursor] = useState<string | null>(null);

  // Layout States
  const [showDesktopSidePanel, setShowDesktopSidePanel] = useState(true);
  const [isCommentDrawerOpenMobile, setIsCommentDrawerOpenMobile] = useState(false);
  const [comments, setComments] = useState<ClipComment[]>([]);
  const [newCommentText, setNewCommentText] = useState('');
  const [replyingToComment, setReplyingToComment] = useState<ClipComment | null>(null);
  const [loadingComments, setLoadingComments] = useState(false);

  // Modals & Menu States
  const [isInteractionsOpen, setIsInteractionsOpen] = useState(false);
  const [interactionsTab, setInteractionsTab] = useState<'likes' | 'saves' | 'shares' | 'reposts' | 'comments'>('likes');
  const [isAnalyticsOpen, setIsAnalyticsOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isSoundDetailsOpen, setIsSoundDetailsOpen] = useState(false);
  const [selectedSoundTitle, setSelectedSoundTitle] = useState('');
  const [selectedSoundAuthor, setSelectedSoundAuthor] = useState('');
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);

  // Report Modal State
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Inappropriate content');
  const [reportingClipId, setReportingClipId] = useState<string | null>(null);

  // Toast Notifications & Help Shortcuts
  const [toastMsg, setToastMsg] = useState('');
  const [showShortcutsHelp, setShowShortcutsHelp] = useState(false);

  // Touch Swipe Gesture Tracking
  const touchStartY = useRef<number | null>(null);
  const lastWheelTime = useRef<number>(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const watchTimerRef = useRef<{ clipId: string; startTime: number }>({ clipId: '', startTime: Date.now() });
  const clipRefs = useRef<(HTMLDivElement | null)[]>([]);

  const activeClip = clips[activeIndex];

  // Dynamic VH calculation for mobile viewports
  useEffect(() => {
    const setVh = () => {
      const vh = window.innerHeight * 0.01;
      document.documentElement.style.setProperty('--vh', `${vh}px`);
    };
    setVh();
    window.addEventListener('resize', setVh);
    return () => window.removeEventListener('resize', setVh);
  }, []);

  // Fetch feeds from API
  const loadFeedClips = async (reset = false, cursor?: string | null) => {
    setLoading(true);
    try {
      const res = await api.getClipsPaginated({
        feedType: activeTab,
        category: categoryFilter !== 'all' ? categoryFilter : undefined,
        q: searchQuery || undefined,
        cursor: reset ? undefined : cursor,
        limit: 10,
      });

      if (reset) {
        setClips(res.clips);
        setActiveIndex(0);
      } else {
        setClips(prev => [...prev, ...res.clips]);
      }

      setNextCursor(res.nextCursor);
      setHasMore(res.hasMore);
    } catch (err) {
      console.error('Failed to load feed clips', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFeedClips(true);
  }, [activeTab, categoryFilter, searchQuery]);

  // Track view & watch duration
  useEffect(() => {
    if (activeClip) {
      if (watchTimerRef.current.clipId && watchTimerRef.current.clipId !== activeClip.id) {
        const watchSec = Math.round((Date.now() - watchTimerRef.current.startTime) / 1000);
        if (watchSec > 1) {
          api.viewClip(watchTimerRef.current.clipId, watchSec).catch(() => {});
        }
      }
      watchTimerRef.current = { clipId: activeClip.id, startTime: Date.now() };
      api.viewClip(activeClip.id, 0).catch(() => {});

      // Auto load comments for desktop side panel if open
      loadCommentsForActiveClip(activeClip.id);
    }
  }, [activeIndex, activeClip?.id]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2500);
  };

  const scrollToIndex = useCallback((index: number) => {
    if (index < 0 || index >= clips.length) return;
    setActiveIndex(index);
    if (clipRefs.current[index]) {
      clipRefs.current[index]?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }

    if (index >= clips.length - 2 && hasMore && nextCursor && !loading) {
      loadFeedClips(false, nextCursor);
    }
  }, [clips.length, hasMore, nextCursor, loading]);

  // Touch Swipe Gesture Recognizer for Mobile
  const handleTouchStartFeed = (e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEndFeed = (e: React.TouchEvent) => {
    if (touchStartY.current === null) return;
    const touchEndY = e.changedTouches[0].clientY;
    const diffY = touchStartY.current - touchEndY;

    if (Math.abs(diffY) > 50) {
      if (diffY > 0) {
        // Swipe Up -> Next Clip
        scrollToIndex(Math.min(clips.length - 1, activeIndex + 1));
      } else {
        // Swipe Down -> Prev Clip
        scrollToIndex(Math.max(0, activeIndex - 1));
      }
    }
    touchStartY.current = null;
  };

  // Debounced Scroll Wheel for Desktop
  const handleWheelFeed = (e: React.WheelEvent) => {
    const now = Date.now();
    if (now - lastWheelTime.current < 400) return;

    if (Math.abs(e.deltaY) > 30) {
      lastWheelTime.current = now;
      if (e.deltaY > 0) {
        scrollToIndex(Math.min(clips.length - 1, activeIndex + 1));
      } else {
        scrollToIndex(Math.max(0, activeIndex - 1));
      }
    }
  };

  // Keyboard Shortcuts Handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing in an input
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) {
        return;
      }

      switch (e.key) {
        case 'ArrowDown':
        case 'j':
        case 'J':
        case 'PageDown':
          e.preventDefault();
          scrollToIndex(Math.min(clips.length - 1, activeIndex + 1));
          break;
        case 'ArrowUp':
        case 'k':
        case 'K':
        case 'PageUp':
          e.preventDefault();
          scrollToIndex(Math.max(0, activeIndex - 1));
          break;
        case 'l':
        case 'L':
          if (activeClip) handleLikeToggle(activeClip.id);
          break;
        case 'c':
        case 'C':
          setShowDesktopSidePanel(prev => !prev);
          setIsCommentDrawerOpenMobile(prev => !prev);
          break;
        case '?':
          setShowShortcutsHelp(prev => !prev);
          break;
        case 'Escape':
          if (isCommentDrawerOpenMobile) setIsCommentDrawerOpenMobile(false);
          else if (isReportOpen) setIsReportOpen(false);
          else if (showShortcutsHelp) setShowShortcutsHelp(false);
          else onClose();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, clips, activeClip, isCommentDrawerOpenMobile, isReportOpen, showShortcutsHelp, scrollToIndex, onClose]);

  // Social Interactions (Like, Save, Follow, Share)
  const handleLikeToggle = async (clipId: string) => {
    setClips(prev => prev.map(c => {
      if (c && c.id === clipId) {
        const liked = !c.likedByMe;
        return {
          ...c,
          likedByMe: liked,
          likesCount: liked ? (c.likesCount || 0) + 1 : Math.max(0, (c.likesCount || 0) - 1)
        };
      }
      return c;
    }));

    try {
      await api.likeClip(clipId);
    } catch (err) {
      // Rollback
      setClips(prev => prev.map(c => {
        if (c && c.id === clipId) {
          const liked = !c.likedByMe;
          return {
            ...c,
            likedByMe: liked,
            likesCount: liked ? (c.likesCount || 0) + 1 : Math.max(0, (c.likesCount || 0) - 1)
          };
        }
        return c;
      }));
      showToast('Like failed. Check connection.');
    }
  };

  const handleSaveToggle = async (clipId: string) => {
    setClips(prev => prev.map(c => {
      if (c && c.id === clipId) {
        const saved = !c.savedByMe;
        return {
          ...c,
          savedByMe: saved,
          savesCount: saved ? (c.savesCount || 0) + 1 : Math.max(0, (c.savesCount || 0) - 1)
        };
      }
      return c;
    }));

    try {
      const res = await api.saveClip(clipId);
      showToast(res.saved ? 'Saved to bookmarks' : 'Removed from bookmarks');
    } catch (err) {
      showToast('Action failed.');
    }
  };

  const handleRepostToggle = async (clipId: string) => {
    setClips(prev => prev.map(c => {
      if (c && c.id === clipId) {
        const reposted = !c.repostedByMe;
        return {
          ...c,
          repostedByMe: reposted,
          repostsCount: reposted ? (c.repostsCount || 0) + 1 : Math.max(0, (c.repostsCount || 0) - 1)
        };
      }
      return c;
    }));

    try {
      const res = await api.repostClip(clipId);
      showToast(res.reposted ? 'Clip reposted to your feed!' : 'Repost removed');
    } catch (err) {
      showToast('Repost failed');
    }
  };

  const handleNotInterested = async (clipId: string) => {
    try {
      await api.markClipNotInterested(clipId);
      setClips(prev => prev.filter(c => c && c.id !== clipId));
      showToast('Clip hidden. We will show fewer clips like this.');
      setIsMoreMenuOpen(false);
    } catch (err) {
      showToast('Failed to hide clip');
    }
  };

  const handleMuteUser = async (userId: string, userName: string) => {
    try {
      const res = await api.muteUser(userId);
      if (res.muted) {
        setClips(prev => prev.filter(c => c.userId !== userId));
        showToast(`Muted @${userName}. Their clips will be hidden.`);
      } else {
        showToast(`Unmuted @${userName}`);
      }
      setIsMoreMenuOpen(false);
    } catch (err) {
      showToast('Mute failed');
    }
  };

  const handleBlockUser = async (userId: string, userName: string) => {
    if (!confirm(`Are you sure you want to block @${userName}?`)) return;
    try {
      const res = await api.blockUser(userId);
      if (res.blocked) {
        setClips(prev => prev.filter(c => c.userId !== userId));
        showToast(`Blocked @${userName}.`);
      }
      setIsMoreMenuOpen(false);
    } catch (err) {
      showToast('Block failed');
    }
  };

  const openInteractions = (tab: 'likes' | 'saves' | 'shares' | 'reposts' | 'comments') => {
    setInteractionsTab(tab);
    setIsInteractionsOpen(true);
  };

  const handleFollowToggle = async (creatorId: string) => {
    setClips(prev => prev.map(c => {
      if (c.userId === creatorId) {
        return { ...c, followedCreatorByMe: !c.followedCreatorByMe };
      }
      return c;
    }));
    try {
      await api.toggleFollow(creatorId);
      showToast('Follow updated');
    } catch (err) {
      showToast('Follow update failed');
    }
  };

  const handleShareClick = async (clip: Clip) => {
    api.shareClip(clip.id).catch(() => {});
    setClips(prev => prev.map(c => c && c.id === clip.id ? { ...c, sharesCount: (c.sharesCount || 0) + 1 } : c));

    if (openShareModal) {
      openShareModal({
        id: clip.id,
        title: clip.caption || 'Check out this clip',
        type: 'clip',
        imageUrl: clip.thumbnailUrl || clip.videoUrl,
        url: window.location.origin + '?clip=' + clip.id
      });
    } else if (navigator.share) {
      try {
        await navigator.share({
          title: clip.caption || 'Clip',
          text: clip.caption,
          url: window.location.origin + '?clip=' + clip.id
        });
      } catch {}
    } else {
      navigator.clipboard.writeText(window.location.origin + '?clip=' + clip.id);
      showToast('Clip link copied to clipboard!');
    }
  };

  // Comment System
  const loadCommentsForActiveClip = async (clipId: string) => {
    setLoadingComments(true);
    try {
      const res = await api.getClipComments(clipId);
      setComments(res || []);
    } catch (err) {
      console.error('Failed to load comments', err);
    } finally {
      setLoadingComments(false);
    }
  };

  const handleAddCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim() || !activeClip) return;

    const text = newCommentText.trim();
    setNewCommentText('');
    const parentId = replyingToComment ? replyingToComment.id : undefined;

    try {
      const added = await api.addClipComment(activeClip.id, text, parentId);
      setComments(prev => [added, ...prev]);
      setReplyingToComment(null);
      setClips(prev => prev.map(c => c && c.id === activeClip.id ? { ...c, commentsCount: (c.commentsCount || 0) + 1 } : c));
      showToast('Comment posted!');
    } catch (err) {
      showToast('Failed to post comment');
    }
  };

  const handleLikeComment = async (commentId: string) => {
    if (!activeClip) return;
    setComments(prev => prev.map(c => {
      if (c && c.id === commentId) {
        const liked = !c.likedByMe;
        return {
          ...c,
          likedByMe: liked,
          likesCount: liked ? (c.likesCount || 0) + 1 : Math.max(0, (c.likesCount || 0) - 1)
        };
      }
      return c;
    }));

    try {
      await api.likeClipComment(activeClip.id, commentId);
    } catch (err) {
      showToast('Could not like comment');
    }
  };

  const handlePinComment = async (commentId: string) => {
    if (!activeClip) return;
    try {
      const res = await api.pinClipComment(activeClip.id, commentId);
      setComments(prev => prev.map(c => c && c.id === commentId ? { ...c, isPinned: res.isPinned } : c));
      showToast(res.isPinned ? 'Comment pinned!' : 'Comment unpinned');
    } catch (err) {
      showToast('Pin failed');
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!activeClip) return;
    try {
      await api.deleteClipComment(activeClip.id, commentId);
      setComments(prev => prev.filter(c => c && c.id !== commentId));
      setClips(prev => prev.map(c => c && c.id === activeClip.id ? { ...c, commentsCount: Math.max(0, (c.commentsCount || 1) - 1) } : c));
      showToast('Comment deleted');
    } catch (err) {
      showToast('Failed to delete comment');
    }
  };

  // Report System
  const submitReport = async () => {
    if (!reportingClipId) return;
    try {
      await api.reportClip(reportingClipId, reportReason);
      showToast('Report submitted for moderation. Thank you.');
      setIsReportOpen(false);
    } catch (err) {
      showToast('Failed to submit report.');
    }
  };

  return (
    <div 
      className="fixed inset-0 z-[100] bg-zinc-950 text-white flex flex-col font-sans select-none overflow-hidden animate-fade-in"
      style={{ height: 'calc(var(--vh, 1vh) * 100)' }}
    >
      {/* Toast Notification Banner */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-[160] bg-emerald-400 text-black px-4 py-2 rounded-full font-bold text-xs shadow-2xl flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-sm">check_circle</span>
            <span>{toastMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Header Navigation Bar */}
      <div className="absolute top-0 left-0 right-0 z-30 px-4 py-3 bg-gradient-to-b from-black/90 via-black/50 to-transparent flex items-center justify-between gap-3 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        {/* Left: Back & Close */}
        <div className="flex items-center gap-2">
          <button
            onClick={onClose}
            aria-label="Close Clips Viewer"
            className="p-2.5 bg-black/50 hover:bg-black/80 backdrop-blur-md rounded-full text-white border border-white/20 transition-all shadow-lg flex items-center justify-center min-w-[40px] min-h-[40px]"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
          
          <button
            onClick={() => setIsHistoryOpen(true)}
            aria-label="Clip Watch History"
            className="p-2.5 bg-black/50 hover:bg-black/80 backdrop-blur-md rounded-full text-zinc-300 hover:text-emerald-400 border border-white/20 transition-all flex items-center justify-center min-w-[40px] min-h-[40px]"
            title="Watch & Saved History"
          >
            <span className="material-symbols-outlined text-lg">history</span>
          </button>

          <button
            onClick={() => setShowShortcutsHelp(true)}
            aria-label="Keyboard Shortcuts"
            className="hidden sm:flex p-2.5 bg-black/50 hover:bg-black/80 backdrop-blur-md rounded-full text-zinc-300 hover:text-white border border-white/20 transition-all items-center justify-center min-w-[40px] min-h-[40px]"
            title="Keyboard Shortcuts (?)"
          >
            <span className="material-symbols-outlined text-lg">keyboard</span>
          </button>
        </div>

        {/* Center: Feed Type Pill Tabs */}
        <div className="flex items-center gap-1 bg-black/50 backdrop-blur-md p-1 border border-white/20 rounded-full overflow-x-auto max-w-[60vw] scrollbar-none">
          {[
            { id: 'for_you', label: 'For You' },
            { id: 'following', label: 'Following' },
            { id: 'trending', label: '🔥 Trending' },
            { id: 'saved', label: 'Saved' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3 py-1 rounded-full text-xs font-bold transition-all whitespace-nowrap ${activeTab === tab.id ? 'bg-emerald-500 text-black shadow-md scale-105' : 'text-zinc-300 hover:text-white'}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Right: Category Filter & Upload Button */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowDesktopSidePanel(prev => !prev)}
            aria-label="Toggle Desktop Side Panel"
            className="hidden lg:flex p-2.5 bg-black/50 hover:bg-black/80 backdrop-blur-md rounded-full text-zinc-300 hover:text-emerald-400 border border-white/20 transition-all items-center justify-center min-w-[40px] min-h-[40px]"
            title={showDesktopSidePanel ? "Hide Side Comments" : "Show Side Comments"}
          >
            <span className="material-symbols-outlined text-lg">
              {showDesktopSidePanel ? 'side_navigation' : 'view_column'}
            </span>
          </button>

          {onOpenUpload && (
            <button
              onClick={onOpenUpload}
              className="px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold rounded-full flex items-center gap-1.5 shadow-lg transition-all"
            >
              <span className="material-symbols-outlined text-sm">add</span>
              <span className="hidden sm:inline">Create</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Container: Mobile Fullscreen / Desktop Dual Column */}
      <div 
        className="w-full flex-1 flex items-center justify-center overflow-hidden relative"
        onTouchStart={handleTouchStartFeed}
        onTouchEnd={handleTouchEndFeed}
        onWheel={handleWheelFeed}
      >
        {/* CENTER VIDEO FEED COLUMN */}
        <div 
          ref={containerRef}
          className={`h-full overflow-y-scroll snap-y snap-mandatory scrollbar-none transition-all duration-300 ${
            showDesktopSidePanel 
              ? 'w-full lg:w-[calc(100%-420px)] lg:max-w-[700px]' 
              : 'w-full max-w-[800px]'
          }`}
        >
          {clips.length === 0 && !loading ? (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-zinc-400 space-y-4">
              <span className="material-symbols-outlined text-6xl text-zinc-600">movie_off</span>
              <p className="text-lg font-bold text-white">No clips in this feed</p>
              <p className="text-xs max-w-xs">Upload your short video clip or switch feed categories above!</p>
              {onOpenUpload && (
                <button
                  onClick={onOpenUpload}
                  className="px-6 py-2.5 bg-emerald-500 text-black text-xs font-bold rounded-xl shadow-lg hover:bg-emerald-400 transition-colors"
                >
                  Upload First Clip
                </button>
              )}
            </div>
          ) : (
            clips.map((clip, index) => {
              const isCurrentlyActive = index === activeIndex;
              const isNearViewport = Math.abs(index - activeIndex) <= 1;

              return (
                <div 
                  key={clip.id}
                  ref={(el) => { clipRefs.current[index] = el; }}
                  data-index={index}
                  className="w-full h-full snap-start relative flex items-center justify-center bg-black overflow-hidden"
                >
                  {/* Robust Video Player */}
                  {isNearViewport ? (
                    <RobustVideoPlayer
                      src={clip.videoUrl}
                      poster={clip.thumbnailUrl}
                      autoPlay={isCurrentlyActive}
                      loop={true}
                      aspectRatio={clip.aspectRatio || '9:16'}
                      isActive={isCurrentlyActive}
                      captionText={clip.caption}
                      soundTitle={clip.soundTitle}
                      onLikeTrigger={() => handleLikeToggle(clip.id)}
                      className="w-full h-full"
                    />
                  ) : (
                    <img src={clip.thumbnailUrl} alt="" className="w-full h-full object-cover filter blur-md" />
                  )}

                  {/* Mobile Left Side Info Overlay */}
                  <div className="absolute bottom-6 left-4 right-20 z-20 space-y-2.5 pointer-events-auto pb-[env(safe-area-inset-bottom)]">
                    {/* Creator Header */}
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onNavigateToProfile && onNavigateToProfile(clip.userId)}
                        className="flex items-center gap-2 group text-left"
                      >
                        <img
                          src={clip.userAvatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150'}
                          alt={clip.userName}
                          className="w-10 h-10 rounded-full border-2 border-emerald-400 object-cover shadow-lg group-hover:scale-105 transition-transform shrink-0"
                        />
                        <div>
                          <div className="flex items-center gap-1">
                            <span className="font-bold text-sm text-white drop-shadow group-hover:underline">{clip.userName}</span>
                            {clip.userVerified && <VerifiedBadge size="sm" />}
                          </div>
                          {clip.location && (
                            <span className="text-[10px] text-zinc-300 drop-shadow flex items-center gap-0.5">
                              <span className="material-symbols-outlined text-[10px] text-emerald-400">location_on</span>
                              {clip.location}
                            </span>
                          )}
                        </div>
                      </button>

                      {currentUser && currentUser.id !== clip.userId && (
                        <button
                          type="button"
                          onClick={() => handleFollowToggle(clip.userId)}
                          className={`px-3 py-1 rounded-full text-xs font-bold transition-all shadow-md ${clip.followedCreatorByMe ? 'bg-zinc-800/80 text-zinc-300 border border-zinc-700' : 'bg-emerald-500 text-black hover:bg-emerald-400'}`}
                        >
                          {clip.followedCreatorByMe ? 'Following' : '+ Follow'}
                        </button>
                      )}
                    </div>

                    {/* Caption & Hashtags */}
                    {clip.caption && (
                      <p className="text-xs sm:text-sm text-white/95 drop-shadow leading-relaxed line-clamp-3 font-normal max-w-lg">
                        {clip.caption}
                      </p>
                    )}

                    {clip.hashtags && clip.hashtags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {clip.hashtags.map(tag => (
                          <span key={tag} className="text-[11px] font-bold text-emerald-400 drop-shadow hover:underline cursor-pointer">
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Sound Audio Ticker */}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSoundTitle(clip.soundTitle || 'Original Sound');
                        setSelectedSoundAuthor(clip.userName);
                        setIsSoundDetailsOpen(true);
                      }}
                      className="flex items-center gap-2 text-xs text-zinc-300 hover:text-emerald-400 drop-shadow pt-0.5 text-left transition-colors group cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-sm text-emerald-400 animate-spin">music_note</span>
                      <span className="truncate max-w-[200px] font-medium group-hover:underline">{clip.soundTitle || `${clip.userName} • Original Audio`}</span>
                    </button>
                  </div>

                  {/* Right Floating Action Controls */}
                  <div className="absolute bottom-12 right-4 z-20 flex flex-col items-center gap-3.5 pb-[env(safe-area-inset-bottom)]">
                    {/* Like Button */}
                    <div className="flex flex-col items-center gap-0.5">
                      <button
                        onClick={() => handleLikeToggle(clip.id)}
                        className={`p-3 rounded-full backdrop-blur-md border transition-all ${clip.likedByMe ? 'bg-rose-500/30 border-rose-500 text-rose-500 scale-110 shadow-[0_0_20px_rgba(244,63,94,0.6)]' : 'bg-black/50 border-white/20 text-white hover:bg-black/80'}`}
                        aria-label="Like Clip"
                      >
                        <span className={`material-symbols-outlined text-2xl ${clip.likedByMe ? 'fill-1' : ''}`}>
                          favorite
                        </span>
                      </button>
                      <button
                        onClick={() => openInteractions('likes')}
                        className="text-[11px] font-bold drop-shadow hover:text-rose-400 transition-colors"
                        title="View who liked this clip"
                      >
                        {clip.likesCount || 0}
                      </button>
                    </div>

                    {/* Comments Button */}
                    <div className="flex flex-col items-center gap-0.5">
                      <button
                        onClick={() => setIsCommentDrawerOpenMobile(true)}
                        className="p-3 bg-black/50 hover:bg-black/80 backdrop-blur-md border border-white/20 text-white rounded-full transition-all"
                        aria-label="Open Comments"
                      >
                        <span className="material-symbols-outlined text-2xl">chat</span>
                      </button>
                      <button
                        onClick={() => openInteractions('comments')}
                        className="text-[11px] font-bold drop-shadow hover:text-emerald-400 transition-colors"
                        title="View commenter list"
                      >
                        {clip.commentsCount || 0}
                      </button>
                    </div>

                    {/* Bookmark Save Button */}
                    <div className="flex flex-col items-center gap-0.5">
                      <button
                        onClick={() => handleSaveToggle(clip.id)}
                        className={`p-3 rounded-full backdrop-blur-md border transition-all ${clip.savedByMe ? 'bg-amber-500/30 border-amber-500 text-amber-400 scale-110 shadow-[0_0_20px_rgba(245,158,11,0.6)]' : 'bg-black/50 border-white/20 text-white hover:bg-black/80'}`}
                        aria-label="Save Bookmark"
                      >
                        <span className={`material-symbols-outlined text-2xl ${clip.savedByMe ? 'fill-1' : ''}`}>
                          bookmark
                        </span>
                      </button>
                      <button
                        onClick={() => openInteractions('saves')}
                        className="text-[11px] font-bold drop-shadow hover:text-amber-400 transition-colors"
                        title="View users who saved"
                      >
                        {clip.savesCount || 0}
                      </button>
                    </div>

                    {/* Repost Button */}
                    <div className="flex flex-col items-center gap-0.5">
                      <button
                        onClick={() => handleRepostToggle(clip.id)}
                        className={`p-3 rounded-full backdrop-blur-md border transition-all ${clip.repostedByMe ? 'bg-emerald-500/30 border-emerald-500 text-emerald-400 scale-110 shadow-[0_0_20px_rgba(16,185,129,0.6)]' : 'bg-black/50 border-white/20 text-white hover:bg-black/80'}`}
                        aria-label="Repost Clip"
                        title="Repost clip to your followers"
                      >
                        <span className="material-symbols-outlined text-2xl">repeat</span>
                      </button>
                      <button
                        onClick={() => openInteractions('reposts')}
                        className="text-[11px] font-bold drop-shadow hover:text-emerald-400 transition-colors"
                        title="View who reposted"
                      >
                        {clip.repostsCount || 0}
                      </button>
                    </div>

                    {/* Share Button */}
                    <div className="flex flex-col items-center gap-0.5">
                      <button
                        onClick={() => handleShareClick(clip)}
                        className="p-3 bg-black/50 hover:bg-black/80 backdrop-blur-md border border-white/20 text-white rounded-full transition-all"
                        aria-label="Share Clip"
                      >
                        <span className="material-symbols-outlined text-2xl">share</span>
                      </button>
                      <button
                        onClick={() => openInteractions('shares')}
                        className="text-[11px] font-bold drop-shadow hover:text-emerald-400 transition-colors"
                        title="View share counts"
                      >
                        {clip.sharesCount || 0}
                      </button>
                    </div>

                    {/* Analytics Button (For Creator or Admin) */}
                    {(currentUser?.id === clip.userId || currentUser?.role === 'admin' || currentUser?.role === 'owner') && (
                      <button
                        onClick={() => setIsAnalyticsOpen(true)}
                        title="Clip Performance Analytics"
                        className="p-3 bg-emerald-500/20 hover:bg-emerald-500/40 backdrop-blur-md border border-emerald-500/40 text-emerald-400 rounded-full transition-all shadow-lg"
                      >
                        <span className="material-symbols-outlined text-xl">analytics</span>
                      </button>
                    )}

                    {/* More Options Button */}
                    <div className="relative">
                      <button
                        onClick={() => setIsMoreMenuOpen(prev => !prev)}
                        title="More Options"
                        className="p-2.5 bg-black/40 hover:bg-black/80 backdrop-blur-md border border-white/10 text-zinc-300 hover:text-white rounded-full transition-all"
                      >
                        <span className="material-symbols-outlined text-lg">more_vert</span>
                      </button>

                      {/* More Options Dropdown Popup */}
                      {isMoreMenuOpen && (
                        <div 
                          className="absolute bottom-12 right-0 w-48 bg-zinc-950 border border-zinc-800 rounded-2xl p-1.5 shadow-2xl z-[150] space-y-1 animate-scale-up"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() => handleNotInterested(clip.id)}
                            className="w-full px-3 py-2 text-left text-xs text-zinc-300 hover:text-white hover:bg-zinc-800/80 rounded-xl flex items-center gap-2"
                          >
                            <span className="material-symbols-outlined text-sm text-zinc-400">visibility_off</span>
                            <span>Not Interested</span>
                          </button>

                          {currentUser && currentUser.id !== clip.userId && (
                            <>
                              <button
                                onClick={() => handleMuteUser(clip.userId, clip.userName)}
                                className="w-full px-3 py-2 text-left text-xs text-zinc-300 hover:text-white hover:bg-zinc-800/80 rounded-xl flex items-center gap-2"
                              >
                                <span className="material-symbols-outlined text-sm text-amber-400">volume_off</span>
                                <span>Mute Creator</span>
                              </button>

                              <button
                                onClick={() => handleBlockUser(clip.userId, clip.userName)}
                                className="w-full px-3 py-2 text-left text-xs text-rose-400 hover:bg-rose-500/10 rounded-xl flex items-center gap-2"
                              >
                                <span className="material-symbols-outlined text-sm">block</span>
                                <span>Block Creator</span>
                              </button>
                            </>
                          )}

                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(window.location.origin + '?clip=' + clip.id);
                              showToast('Link copied!');
                              setIsMoreMenuOpen(false);
                            }}
                            className="w-full px-3 py-2 text-left text-xs text-zinc-300 hover:text-white hover:bg-zinc-800/80 rounded-xl flex items-center gap-2"
                          >
                            <span className="material-symbols-outlined text-sm text-emerald-400">link</span>
                            <span>Copy Link</span>
                          </button>

                          <button
                            onClick={() => {
                              setIsMoreMenuOpen(false);
                              setReportingClipId(clip.id);
                              setIsReportOpen(true);
                            }}
                            className="w-full px-3 py-2 text-left text-xs text-zinc-400 hover:text-rose-400 hover:bg-zinc-800/80 rounded-xl flex items-center gap-2"
                          >
                            <span className="material-symbols-outlined text-sm">flag</span>
                            <span>Report Clip</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* DESKTOP SIDE PANEL (COMMENTS & RECOMMENDED QUEUE) */}
        {showDesktopSidePanel && activeClip && (
          <div className="hidden lg:flex flex-col w-[420px] h-full bg-zinc-950 border-l border-zinc-800 shadow-2xl z-20">
            {/* Header / Active Creator Summary */}
            <div className="p-4 border-b border-zinc-800 bg-zinc-900/40 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img
                  src={activeClip.userAvatar}
                  alt={activeClip.userName}
                  className="w-10 h-10 rounded-full border-2 border-emerald-400 object-cover"
                />
                <div>
                  <div className="flex items-center gap-1 font-bold text-sm text-white">
                    <span>{activeClip.userName}</span>
                    {activeClip.userVerified && <VerifiedBadge size="sm" />}
                  </div>
                  <span className="text-[11px] text-zinc-400">{activeClip.soundTitle || 'Original Sound'}</span>
                </div>
              </div>

              {currentUser && currentUser.id !== activeClip.userId && (
                <button
                  onClick={() => handleFollowToggle(activeClip.userId)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${activeClip.followedCreatorByMe ? 'bg-zinc-800 text-zinc-300 border border-zinc-700' : 'bg-emerald-500 text-black hover:bg-emerald-400'}`}
                >
                  {activeClip.followedCreatorByMe ? 'Following' : '+ Follow'}
                </button>
              )}
            </div>

            {/* Caption & Metadata Section */}
            <div className="p-4 border-b border-zinc-850 space-y-2 bg-zinc-900/20">
              <p className="text-xs text-zinc-200 leading-relaxed font-normal">{activeClip.caption}</p>
              {activeClip.hashtags && activeClip.hashtags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {activeClip.hashtags.map(t => (
                    <span key={t} className="text-[11px] font-bold text-emerald-400 hover:underline cursor-pointer">#{t}</span>
                  ))}
                </div>
              )}
              <div className="flex items-center gap-4 text-[11px] font-mono text-zinc-400 pt-1">
                <span>{activeClip.viewsCount || 0} views</span>
                <span>•</span>
                <span>{activeClip.likesCount || 0} likes</span>
                <span>•</span>
                <span>{activeClip.commentsCount || 0} comments</span>
              </div>
            </div>

            {/* Comments Stream */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Comments</h4>

              {loadingComments ? (
                <div className="py-12 text-center text-zinc-500 text-xs font-medium">Loading comments...</div>
              ) : comments.length === 0 ? (
                <div className="py-12 text-center text-zinc-500 text-xs">No comments yet. Start the conversation!</div>
              ) : (
                comments.map(c => (
                  <div key={c.id} className="flex items-start gap-3 group">
                    <img src={c.userAvatar} alt="" className="w-8 h-8 rounded-full object-cover border border-zinc-800 shrink-0" />
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-white">{c.userName}</span>
                        <span className="text-[10px] text-zinc-500 font-mono">{new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <p className="text-xs text-zinc-300 leading-normal">{c.text}</p>

                      <div className="flex items-center gap-4 text-[11px] text-zinc-400 pt-1">
                        <button 
                          onClick={() => handleLikeComment(c.id)}
                          className={`flex items-center gap-1 ${c.likedByMe ? 'text-rose-400 font-bold' : 'hover:text-white'}`}
                        >
                          <span className="material-symbols-outlined text-sm">favorite</span>
                          <span>{c.likesCount || 0}</span>
                        </button>

                        <button 
                          onClick={() => setReplyingToComment(c)}
                          className="hover:text-white font-medium"
                        >
                          Reply
                        </button>

                        {(currentUser?.id === activeClip.userId || currentUser?.role === 'admin') && (
                          <button 
                            onClick={() => handlePinComment(c.id)}
                            className={`hover:text-amber-400 ${c.isPinned ? 'text-amber-400 font-bold' : ''}`}
                          >
                            {c.isPinned ? 'Pinned' : 'Pin'}
                          </button>
                        )}

                        {(currentUser?.id === c.userId || currentUser?.id === activeClip.userId || currentUser?.role === 'admin') && (
                          <button 
                            onClick={() => handleDeleteComment(c.id)}
                            className="hover:text-rose-400"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Comment Form Input */}
            <form onSubmit={handleAddCommentSubmit} className="p-4 border-t border-zinc-800 bg-zinc-900/60">
              {replyingToComment && (
                <div className="flex justify-between items-center bg-zinc-800/80 px-3 py-1.5 rounded-xl mb-2 text-xs text-emerald-400">
                  <span>Replying to @{replyingToComment.userName}</span>
                  <button type="button" onClick={() => setReplyingToComment(null)} className="text-zinc-400 hover:text-white">×</button>
                </div>
              )}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newCommentText}
                  onChange={(e) => setNewCommentText(e.target.value)}
                  placeholder="Add a comment..."
                  className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="submit"
                  disabled={!newCommentText.trim()}
                  className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold rounded-xl transition-colors disabled:opacity-50 min-h-[40px]"
                >
                  Post
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* MOBILE COMMENT DRAWER SHEET */}
      <AnimatePresence>
        {isCommentDrawerOpenMobile && activeClip && (
          <div 
            className="lg:hidden fixed inset-0 z-[140] bg-black/70 backdrop-blur-sm flex justify-end animate-fade-in"
            onClick={() => setIsCommentDrawerOpenMobile(false)}
          >
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 220 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full h-[75vh] max-h-[600px] mt-auto bg-zinc-950 border-t border-zinc-800 rounded-t-3xl flex flex-col shadow-2xl"
            >
              {/* Drawer Handle & Header */}
              <div className="p-4 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/50 rounded-t-3xl">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-emerald-400 text-xl">chat</span>
                  <h3 className="text-base font-bold text-white">Comments ({comments.length})</h3>
                </div>
                <button
                  onClick={() => setIsCommentDrawerOpenMobile(false)}
                  className="p-1 text-zinc-400 hover:text-white rounded-lg"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>

              {/* Comment List */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {loadingComments ? (
                  <div className="py-12 text-center text-zinc-400">Loading comments...</div>
                ) : comments.length === 0 ? (
                  <div className="py-12 text-center text-zinc-500">No comments yet. Be the first!</div>
                ) : (
                  comments.map(c => (
                    <div key={c.id} className="flex items-start gap-3 group">
                      <img src={c.userAvatar} alt="" className="w-8 h-8 rounded-full object-cover border border-zinc-800" />
                      <div className="flex-1 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-white">{c.userName}</span>
                          <span className="text-[10px] text-zinc-500">{new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                        <p className="text-xs text-zinc-300">{c.text}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Comment Input */}
              <form onSubmit={handleAddCommentSubmit} className="p-4 border-t border-zinc-800 bg-zinc-900/60 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCommentText}
                    onChange={(e) => setNewCommentText(e.target.value)}
                    placeholder="Add a comment..."
                    className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="submit"
                    disabled={!newCommentText.trim()}
                    className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold rounded-xl transition-colors disabled:opacity-50"
                  >
                    Post
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* KEYBOARD SHORTCUTS HELP MODAL */}
      {showShortcutsHelp && (
        <div 
          className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setShowShortcutsHelp(false)}
        >
          <div 
            className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6 max-w-md w-full text-white space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-emerald-400">keyboard</span>
                <h3 className="text-base font-bold">Keyboard Shortcuts</h3>
              </div>
              <button onClick={() => setShowShortcutsHelp(false)} className="text-zinc-400 hover:text-white">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              {[
                { key: '↓ / J', desc: 'Next Clip' },
                { key: '↑ / K', desc: 'Previous Clip' },
                { key: 'Space', desc: 'Play / Pause' },
                { key: 'M', desc: 'Mute / Unmute' },
                { key: 'L', desc: 'Like Clip' },
                { key: 'C', desc: 'Toggle Side Comments' },
                { key: 'F', desc: 'Toggle Fullscreen' },
                { key: 'Esc', desc: 'Exit Viewer' },
              ].map(s => (
                <div key={s.key} className="flex items-center justify-between bg-zinc-900 border border-zinc-800 p-2.5 rounded-xl">
                  <span className="text-zinc-400 font-medium">{s.desc}</span>
                  <code className="bg-zinc-800 text-emerald-400 px-2 py-0.5 rounded font-mono font-bold text-[11px]">{s.key}</code>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* REPORT MODAL */}
      {isReportOpen && (
        <div 
          className="fixed inset-0 z-[150] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in"
          onClick={() => setIsReportOpen(false)}
        >
          <div 
            className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6 max-w-sm w-full text-white space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold">Report Content</h3>
            <p className="text-xs text-zinc-400">Please select a reason for reporting this video clip:</p>

            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="Inappropriate content">Inappropriate content</option>
              <option value="Spam or misleading">Spam or misleading</option>
              <option value="Harassment or hate speech">Harassment or hate speech</option>
              <option value="Copyright infringement">Copyright infringement</option>
            </select>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setIsReportOpen(false)}
                className="px-4 py-2 bg-zinc-900 text-zinc-400 text-xs font-bold rounded-xl"
              >
                Cancel
              </button>
              <button
                onClick={submitReport}
                className="px-4 py-2 bg-rose-500 text-white text-xs font-bold rounded-xl hover:bg-rose-600"
              >
                Submit Report
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CLIP INTERACTIONS LIST MODAL */}
      {isInteractionsOpen && activeClip && (
        <ClipInteractionsModal
          isOpen={isInteractionsOpen}
          clipId={activeClip.id}
          initialTab={interactionsTab}
          onClose={() => setIsInteractionsOpen(false)}
          onNavigateToProfile={onNavigateToProfile}
        />
      )}

      {/* CREATOR DETAILED ANALYTICS MODAL */}
      {isAnalyticsOpen && activeClip && (
        <ClipAnalyticsModal
          isOpen={isAnalyticsOpen}
          clip={activeClip}
          onClose={() => setIsAnalyticsOpen(false)}
        />
      )}

      {/* USER WATCH & INTERACTION HISTORY MODAL */}
      {isHistoryOpen && (
        <ClipHistoryModal
          isOpen={isHistoryOpen}
          onClose={() => setIsHistoryOpen(false)}
          onSelectClip={(selectedClip) => {
            const index = clips.findIndex(c => c && c.id === selectedClip.id);
            if (index >= 0) {
              scrollToIndex(index);
            } else {
              setClips(prev => [selectedClip, ...prev]);
              setActiveIndex(0);
            }
            setIsHistoryOpen(false);
          }}
        />
      )}

      {/* SOUND AUDIO DETAILS MODAL */}
      {isSoundDetailsOpen && (
        <ClipSoundDetailsModal
          isOpen={isSoundDetailsOpen}
          soundTitle={selectedSoundTitle}
          soundAuthor={selectedSoundAuthor}
          onClose={() => setIsSoundDetailsOpen(false)}
          onSelectClip={(selectedClip) => {
            const index = clips.findIndex(c => c && c.id === selectedClip.id);
            if (index >= 0) {
              scrollToIndex(index);
            } else {
              setClips(prev => [selectedClip, ...prev]);
              setActiveIndex(0);
            }
            setIsSoundDetailsOpen(false);
          }}
          onUseSound={() => {
            setIsSoundDetailsOpen(false);
            if (onOpenUpload) onOpenUpload();
          }}
        />
      )}
    </div>
  );
};

export const ReelsFeed = ClipsFeed;
