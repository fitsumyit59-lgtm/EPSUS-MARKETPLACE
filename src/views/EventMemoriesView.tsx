import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Calendar,
  Camera,
  Flag,
  Heart,
  ImagePlus,
  MapPin,
  MessageCircle,
  Send,
  Share2,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { AdCampaignItem, EventItem, EventMemory, PlatformSettings, User } from '../types';
import { api, createIdempotencyKey } from '../services/api';
import { formatRelativeTime, prepareMediaForUpload, resolveMediaUrl } from '../lib/media';
import { useOverlayDismiss } from '../lib/navigation';
import { UploadProgressBar, UploadProgressState } from '../components/UploadProgressBar';
import { MemoryVideoPlayer, muteAllMemoryVideos } from '../components/MemoryVideoPlayer';
import { AdSlot } from '../components/AdSlot';

interface PublicMember {
  id: string;
  fullName: string;
  username: string;
  avatar: string;
  bio: string;
  city: string;
  role: 'user' | 'admin';
  verified: boolean;
  createdAt: string;
  memoriesCount: number;
}

interface EventMemoriesViewProps {
  user: User;
  events: EventItem[];
  memories: EventMemory[];
  settings: PlatformSettings;
  ads?: AdCampaignItem[];
  isAuthenticated?: boolean;
  hasMoreMemories?: boolean;
  onLoadMoreMemories?: () => Promise<void> | void;
  onMemoriesChange: React.Dispatch<React.SetStateAction<EventMemory[]>>;
  onSelectEvent?: (event: EventItem) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const EventMemoriesView: React.FC<EventMemoriesViewProps> = ({
  user,
  events,
  memories,
  settings,
  ads = [],
  isAuthenticated = true,
  hasMoreMemories,
  onLoadMoreMemories,
  onMemoriesChange,
  onSelectEvent,
  onToast,
}) => {
  const [filterEventId, setFilterEventId] = useState<string>('all');
  const [onlyMine, setOnlyMine] = useState(false);

  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState<string>(events[0]?.id || '');
  const [caption, setCaption] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgressState | null>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);
  const [posting, setPosting] = useState(false);
  const [confirmDiscardDraft, setConfirmDiscardDraft] = useState(false);

  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [commentingId, setCommentingId] = useState<string | null>(null);
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [memberModal, setMemberModal] = useState<{
    loading: boolean;
    member: PublicMember;
  } | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(12);
  const [loadingMore, setLoadingMore] = useState(false);
  const [confirmDeleteMemoryId, setConfirmDeleteMemoryId] = useState<string | null>(null);
  const postIdempotencyKeyRef = useRef<string>(createIdempotencyKey('mem'));

  const requestCloseComposer = () => {
    if ((caption.trim() || mediaUrl) && !posting) {
      setConfirmDiscardDraft(true);
      return;
    }
    setIsComposerOpen(false);
  };

  useOverlayDismiss(isComposerOpen, requestCloseComposer);
  useOverlayDismiss(confirmDiscardDraft, () => setConfirmDiscardDraft(false));
  useOverlayDismiss(Boolean(reportingId), () => setReportingId(null));
  useOverlayDismiss(Boolean(memberModal), () => setMemberModal(null));

  useEffect(() => {
    setVisibleLimit(12);
    muteAllMemoryVideos();
  }, [onlyMine, filterEventId]);

  useEffect(() => {
    if (isComposerOpen || confirmDiscardDraft || reportingId || memberModal) {
      muteAllMemoryVideos();
    }
  }, [isComposerOpen, confirmDiscardDraft, reportingId, memberModal]);

  const filteredMemories = useMemo(() => {
    return memories.filter((m) => {
      if (onlyMine && m.userId !== user.id) return false;
      if (filterEventId !== 'all' && m.eventId !== filterEventId) return false;
      return true;
    });
  }, [memories, onlyMine, filterEventId, user.id]);

  const openMemberShowcase = async (mem: {
    userId: string;
    userName: string;
    userUsername: string;
    userAvatar: string;
  }) => {
    setMemberModal({
      loading: true,
      member: {
        id: mem.userId,
        fullName: mem.userName,
        username: mem.userUsername,
        avatar: mem.userAvatar,
        bio: '',
        city: '',
        role: 'user',
        verified: false,
        createdAt: '',
        memoriesCount: memories.filter((m) => m.userId === mem.userId).length,
      },
    });
    try {
      const res = await api.getPublicMemberProfile(mem.userId);
      setMemberModal({ loading: false, member: res.member });
    } catch {
      setMemberModal((cur) => (cur ? { ...cur, loading: false } : null));
    }
  };

  const handleJumpToEvent = (eventId: string) => {
    const found = events.find((e) => e.id === eventId);
    if (found && onSelectEvent) {
      setMemberModal(null);
      onSelectEvent(found);
    } else {
      setFilterEventId(eventId);
    }
  };

  const handleMediaSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVideo =
      file.type.startsWith('video/') ||
      /\.(mp4|mov|webm|mkv|avi|m4v|ogv|3gp|mpeg)$/i.test(file.name);
    setUploading(true);
    const controller = new AbortController();
    uploadAbortRef.current = controller;
    setUploadProgress({
      percent: 0,
      loaded: 0,
      total: file.size,
      fileName: file.name,
      label: `Uploading ${isVideo ? 'video' : 'photo'}: ${file.name}`,
    });
    try {
      const uploaded = isVideo
        ? await api.uploadBinaryMedia(file, 'memories', {
            signal: controller.signal,
            onProgress: (info) =>
              setUploadProgress({ ...info, fileName: file.name, label: `Uploading video: ${file.name}` }),
          })
        : await api.uploadMedia(
            await prepareMediaForUpload(file, 'memories'),
            'memories',
            file.name,
            {
              signal: controller.signal,
              onProgress: (info) =>
                setUploadProgress({ ...info, fileName: file.name, label: `Uploading photo: ${file.name}` }),
            }
          );
      setMediaUrl(uploaded.url);
      setMediaType(isVideo ? 'video' : 'image');
      onToast('success', `${isVideo ? 'Video' : 'Photo'} ready to post.`);
    } catch (err: any) {
      if (String(err?.message || '').includes('cancel')) {
        onToast('info', 'Upload cancelled.');
      } else {
        onToast('error', err.message || 'Media upload failed.');
      }
    } finally {
      setUploading(false);
      setUploadProgress(null);
      uploadAbortRef.current = null;
      e.target.value = '';
    }
  };

  const handleCreateMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (posting) return;
    if (!selectedEventId || !mediaUrl) {
      onToast('error', 'Please select an event and upload a photo or video.');
      return;
    }
    setPosting(true);
    try {
      const res = await api.createMemory(
        {
          eventId: selectedEventId,
          caption,
          mediaUrl,
          mediaType,
        },
        postIdempotencyKeyRef.current
      );
      postIdempotencyKeyRef.current = createIdempotencyKey('mem');
      onMemoriesChange((prev) =>
        prev.some((m) => m.id === res.memory.id) ? prev : [res.memory, ...prev]
      );
      setCaption('');
      setMediaUrl('');
      setConfirmDiscardDraft(false);
      setIsComposerOpen(false);
      onToast('success', 'Event memory published.');
    } catch (err: any) {
      onToast('error', err.message || 'Could not publish memory.');
    } finally {
      setPosting(false);
    }
  };

  const handleLike = async (memId: string) => {
    const target = memories.find((m) => m.id === memId);
    if (!target) return;
    const previousLikes = target.likes;
    const alreadyLiked = previousLikes.includes(user.id);
    const optimisticLikes = alreadyLiked
      ? previousLikes.filter((id) => id !== user.id)
      : [...previousLikes, user.id];

    onMemoriesChange((prev) =>
      prev.map((m) => (m.id === memId ? { ...m, likes: optimisticLikes } : m))
    );

    try {
      const res = await api.toggleLikeMemory(memId);
      onMemoriesChange((prev) =>
        prev.map((m) => (m.id === memId ? { ...m, likes: res.likes } : m))
      );
    } catch (err: any) {
      onMemoriesChange((prev) =>
        prev.map((m) => (m.id === memId ? { ...m, likes: previousLikes } : m))
      );
      onToast('error', err.message || 'Failed to update like.');
    }
  };

  const handleAddComment = async (memId: string) => {
    const text = commentText.trim();
    if (!text || commentingId === memId) return;

    const idemKey = createIdempotencyKey('cmt');
    const tempId = `temp-${idemKey}`;
    const optimisticComment = {
      id: tempId,
      memoryId: memId,
      userId: user.id,
      userName: user.fullName,
      userUsername: user.username,
      userAvatar: user.avatar || '',
      text,
      createdAt: new Date().toISOString(),
    };

    setCommentingId(memId);
    setCommentText('');
    onMemoriesChange((prev) =>
      prev.map((m) =>
        m.id === memId
          ? {
              ...m,
              commentsCount: (m.commentsCount || 0) + 1,
              comments: [...(m.comments || []), optimisticComment],
            }
          : m
      )
    );

    try {
      const res = await api.commentMemory(memId, text, idemKey);
      onMemoriesChange((prev) =>
        prev.map((m) => {
          if (m.id !== memId) return m;
          const withoutTemp = (m.comments || []).filter((c) => c.id !== tempId);
          const alreadyHasReal = withoutTemp.some((c) => c.id === res.comment.id);
          return {
            ...m,
            commentsCount: res.commentsCount,
            comments: alreadyHasReal ? withoutTemp : [...withoutTemp, res.comment],
          };
        })
      );
    } catch (err: any) {
      onMemoriesChange((prev) =>
        prev.map((m) =>
          m.id === memId
            ? {
                ...m,
                commentsCount: Math.max(0, (m.commentsCount || 1) - 1),
                comments: (m.comments || []).filter((c) => c.id !== tempId),
              }
            : m
        )
      );
      setCommentText(text);
      onToast('error', err.message || 'Failed to add comment.');
    } finally {
      setCommentingId(null);
    }
  };

  const handleDelete = async (memId: string) => {
    try {
      await api.deleteMemory(memId);
      onMemoriesChange(memories.filter((m) => m.id !== memId));
      onToast('info', 'Memory deleted.');
    } catch (err: any) {
      onToast('error', err.message || 'Failed to delete memory.');
    }
  };

  const handleShare = (mem: EventMemory) => {
    const shareText = `${mem.userName} shared a memory from ${mem.eventTitle}: "${mem.caption}"`;
    if (navigator.share) {
      navigator
        .share({ title: mem.eventTitle, text: shareText, url: window.location.href })
        .catch(() => {});
    } else {
      navigator.clipboard?.writeText(`${shareText} — ${window.location.href}`).catch(() => {});
      onToast('success', 'Memory link copied to clipboard.');
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingId) return;
    try {
      await api.reportMemory(reportingId, reportReason || 'Inappropriate content');
      setReportingId(null);
      setReportReason('');
      onToast('info', 'Memory reported to moderators.');
    } catch (err: any) {
      onToast('error', err.message || 'Could not submit report.');
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--surface-border)] pb-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-[0.2em] de-text-accent">
            Attendee Gallery
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold mt-1">
            Event Memories
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Share photos and video highlights from live experiences.
          </p>
        </div>

        {(settings.allowMemoriesUploads || user.role === 'admin') && (
          <button
            type="button"
            onClick={() => {
              postIdempotencyKeyRef.current = createIdempotencyKey('mem');
              setSelectedEventId((prev) => prev || events[0]?.id || '');
              setIsComposerOpen(true);
            }}
            className="min-h-[44px] px-5 rounded-xl de-bg-accent font-semibold text-sm inline-flex items-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Camera className="w-4 h-4" />
            Share Memory
          </button>
        )}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative inline-flex p-1 rounded-2xl de-surface-subtle border">
          {[
            { id: 'all', mine: false, label: 'All Memories' },
            { id: 'mine', mine: true, label: 'My Posts' },
          ].map((tab) => {
            const active = onlyMine === tab.mine;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setOnlyMine(tab.mine)}
                className={`relative min-h-[38px] px-4 rounded-xl text-xs font-semibold whitespace-nowrap z-10 ${
                  active
                    ? 'text-[var(--accent-foreground)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="memories-filter-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl de-bg-accent -z-10"
                  />
                )}
                {tab.label}
              </button>
            );
          })}
        </div>

        <select
          value={filterEventId}
          onChange={(e) => setFilterEventId(e.target.value)}
          className="h-10 px-3.5 rounded-xl border de-input text-xs font-medium max-w-xs"
        >
          <option value="all">All Events</option>
          {events.map((evt) => (
            <option key={evt.id} value={evt.id}>
              {evt.title}
            </option>
          ))}
        </select>
      </div>

      {/* Memories Feed Ad Placement */}
      <AdSlot
        ads={ads}
        placement="memories_feed"
        variant="banner"
        isAuthenticated={isAuthenticated}
        onNavigateEvent={(id) => {
          const found = events.find((e) => e.id === id);
          if (found && onSelectEvent) onSelectEvent(found);
        }}
        onToast={onToast}
      />

      {filteredMemories.length === 0 ? (
        <div className="rounded-3xl border de-surface p-12 text-center space-y-3">
          <Camera className="w-8 h-8 de-text-accent mx-auto" />
          <h2 className="font-display text-xl font-bold">No event memories posted yet</h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Be the first to share a photo or video moment from an event.
          </p>
        </div>
      ) : (
        <>
          <div className="grid md:grid-cols-2 xl:grid-cols-3 min-[2560px]:grid-cols-4 gap-6">
            {filteredMemories.slice(0, visibleLimit).map((mem) => {
              const isLiked = mem.likes.includes(user.id);
              const canDelete = mem.userId === user.id || user.role === 'admin';
              const comments = mem.comments || [];

              return (
                <article
                  key={mem.id}
                  className="rounded-3xl border de-surface overflow-hidden flex flex-col de-card-lift"
                >
                  <div className="p-4 flex items-center justify-between gap-3 border-b border-[var(--surface-border)]">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          openMemberShowcase({
                            userId: mem.userId,
                            userName: mem.userName,
                            userUsername: mem.userUsername,
                            userAvatar: mem.userAvatar,
                          })
                        }
                        className="shrink-0 rounded-full hover:ring-2 hover:ring-[var(--accent)]"
                        aria-label={`View ${mem.userName} profile`}
                      >
                        {mem.userAvatar ? (
                          <img
                            src={resolveMediaUrl(mem.userAvatar)}
                            alt={mem.userName}
                            loading="lazy"
                            decoding="async"
                            className="w-10 h-10 rounded-full object-cover"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full de-bg-accent-soft font-display font-bold text-sm flex items-center justify-center">
                            {mem.userName.charAt(0).toUpperCase()}
                          </div>
                        )}
                      </button>

                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() =>
                            openMemberShowcase({
                              userId: mem.userId,
                              userName: mem.userName,
                              userUsername: mem.userUsername,
                              userAvatar: mem.userAvatar,
                            })
                          }
                          className="text-left text-sm font-semibold truncate hover:underline block max-w-full"
                        >
                          {mem.userName}{' '}
                          <span className="font-normal text-[var(--text-muted)] text-xs">
                            @{mem.userUsername}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleJumpToEvent(mem.eventId)}
                          className="text-left text-[11px] font-mono de-text-accent hover:underline truncate block max-w-full"
                        >
                          {mem.eventTitle} · {formatRelativeTime(mem.createdAt)}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {canDelete ? (
                        confirmDeleteMemoryId === mem.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                await handleDelete(mem.id);
                                setConfirmDeleteMemoryId(null);
                              }}
                              className="min-h-[36px] px-2.5 rounded-lg bg-red-600 text-white text-[11px] font-bold"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteMemoryId(null)}
                              className="min-h-[36px] px-2 rounded-lg border border-[var(--surface-border)] text-[11px]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteMemoryId(mem.id)}
                            className="w-11 h-11 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-red-500 hover:bg-red-500/10"
                            aria-label="Delete memory"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          onClick={() => setReportingId(mem.id)}
                          className="w-11 h-11 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:de-text-accent"
                          aria-label="Report memory"
                        >
                          <Flag className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="aspect-[4/3] bg-black overflow-hidden">
                    {mem.mediaType === 'video' ? (
                      <MemoryVideoPlayer
                        src={resolveMediaUrl(mem.mediaUrl)}
                        forceMuted={Boolean(
                          isComposerOpen || confirmDiscardDraft || reportingId || memberModal
                        )}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <img
                        src={resolveMediaUrl(mem.mediaUrl)}
                        alt={mem.caption || mem.eventTitle}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>

                  <div className="p-4 sm:p-5 space-y-4 flex-1 flex flex-col justify-between">
                    {mem.caption && (
                      <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                        {mem.caption}
                      </p>
                    )}

                    <div className="pt-2 border-t border-[var(--surface-border)] flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <button
                          type="button"
                          onClick={() => handleLike(mem.id)}
                          className={`min-h-[44px] px-1 inline-flex items-center gap-1.5 text-xs font-semibold ${
                            isLiked
                              ? 'text-red-500'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          <Heart className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                          <span className="tabular-nums">{mem.likes.length}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setOpenCommentsId((cur) => (cur === mem.id ? null : mem.id))
                          }
                          className="min-h-[44px] px-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span className="tabular-nums">{mem.commentsCount}</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleShare(mem)}
                        className="min-h-[44px] px-1 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)] hover:de-text-accent"
                      >
                        <Share2 className="w-4 h-4" />
                        Share
                      </button>
                    </div>

                    {openCommentsId === mem.id && (
                      <div className="pt-3 border-t border-[var(--surface-border)] space-y-3 animate-fade-in">
                        <div className="space-y-2 max-h-44 overflow-y-auto">
                          {comments.length === 0 ? (
                            <p className="text-xs text-[var(--text-muted)]">
                              No comments yet. Start the conversation.
                            </p>
                          ) : (
                            comments.map((c) => (
                              <div key={c.id} className="text-xs flex items-start gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    openMemberShowcase({
                                      userId: c.userId,
                                      userName: c.userName,
                                      userUsername: c.userUsername,
                                      userAvatar: c.userAvatar,
                                    })
                                  }
                                  className="font-semibold hover:underline shrink-0"
                                >
                                  {c.userName}:
                                </button>
                                <span className="text-[var(--text-secondary)] flex-1">{c.text}</span>
                                <span className="text-[10px] text-[var(--text-muted)] shrink-0">
                                  {formatRelativeTime(c.createdAt)}
                                </span>
                              </div>
                            ))
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={commentText}
                            onChange={(e) => setCommentText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddComment(mem.id);
                              }
                            }}
                            placeholder="Write a comment..."
                            className="flex-1 h-10 px-3 rounded-xl border de-input text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddComment(mem.id)}
                            className="h-10 px-3.5 rounded-xl de-bg-accent font-semibold text-xs inline-flex items-center justify-center"
                            aria-label="Send comment"
                          >
                            <Send className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
          {(filteredMemories.length > visibleLimit || hasMoreMemories) && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                disabled={loadingMore}
                onClick={async () => {
                  if (filteredMemories.length > visibleLimit) {
                    setVisibleLimit((prev) => prev + 12);
                  } else if (onLoadMoreMemories) {
                    setLoadingMore(true);
                    try {
                      await onLoadMoreMemories();
                      setVisibleLimit((prev) => prev + 12);
                    } finally {
                      setLoadingMore(false);
                    }
                  }
                }}
                className="min-h-[44px] px-6 rounded-xl border de-surface text-xs font-semibold hover:border-[var(--accent)] disabled:opacity-50"
              >
                {loadingMore ? 'Loading older memories...' : 'Load More Memories'}
              </button>
            </div>
          )}
        </>
      )}

      {/* Member Showcase Modal */}
      {memberModal && (
        <div
          className="fixed inset-0 z-50 de-modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setMemberModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border de-modal p-5 sm:p-6 pb-safe space-y-5 max-h-[92dvh] overflow-y-auto animate-modal-reveal"
          >
            <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--surface-border)] mx-auto" />
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                {memberModal.member.avatar ? (
                  <img
                    src={resolveMediaUrl(memberModal.member.avatar)}
                    alt={memberModal.member.fullName}
                    className="w-16 h-16 rounded-2xl object-cover shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl de-bg-accent-soft font-display text-2xl font-bold flex items-center justify-center shrink-0">
                    {memberModal.member.fullName.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <h3 className="font-display text-lg font-bold truncate">
                    {memberModal.member.fullName}
                  </h3>
                  <div className="text-xs font-mono text-[var(--text-muted)]">
                    @{memberModal.member.username}
                  </div>
                  {memberModal.member.city && (
                    <div className="text-xs text-[var(--text-secondary)] inline-flex items-center gap-1 mt-1">
                      <MapPin className="w-3 h-3 de-text-accent" />
                      {memberModal.member.city}
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMemberModal(null)}
                className="w-11 h-11 sm:w-9 sm:h-9 rounded-xl de-surface-subtle border hover:border-[var(--accent)] flex items-center justify-center shrink-0"
                aria-label="Close member profile"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {memberModal.member.bio && (
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed p-3 rounded-xl de-surface-subtle border">
                {memberModal.member.bio}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl de-surface-subtle border">
                <div className="text-[var(--text-muted)]">Shared Memories</div>
                <div className="font-mono font-bold text-base mt-0.5 tabular-nums">
                  {memberModal.member.memoriesCount}
                </div>
              </div>
              <div className="p-3 rounded-xl de-surface-subtle border">
                <div className="text-[var(--text-muted)]">Member Since</div>
                <div className="font-mono font-semibold text-xs mt-1 inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3 de-text-accent" />
                  {memberModal.member.createdAt
                    ? new Date(memberModal.member.createdAt).toLocaleDateString('en-US', {
                        month: 'short',
                        year: 'numeric',
                      })
                    : '2026'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMemberModal(null)}
              className="w-full min-h-[44px] rounded-xl border border-[var(--surface-border)] hover:border-[var(--accent)] text-xs font-semibold"
            >
              Close Profile
            </button>
          </div>
        </div>
      )}

      {/* Share Memory Modal */}
      {isComposerOpen && (
        <div
          className="fixed inset-0 z-50 de-modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={requestCloseComposer}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleCreateMemory}
            className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl border de-modal p-5 sm:p-6 pb-safe space-y-5 max-h-[92dvh] overflow-y-auto animate-modal-reveal"
          >
            <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--surface-border)] mx-auto" />
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">Share Event Memory</h2>
              <button
                type="button"
                onClick={requestCloseComposer}
                className="w-11 h-11 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center de-surface-subtle border hover:border-[var(--accent)]"
                aria-label="Close composer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1.5">
                Associated Event
              </label>
              <select
                required
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl de-input border text-sm"
              >
                {events.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1.5">
                Photo or Video
              </label>
              <label className="flex flex-col items-center justify-center gap-2 min-h-[120px] p-4 rounded-2xl border border-dashed border-[var(--surface-border)] hover:border-[var(--accent)] cursor-pointer text-xs text-[var(--text-secondary)]">
                <div className="flex items-center gap-2 de-text-accent font-semibold">
                  <ImagePlus className="w-5 h-5" />
                  <Video className="w-5 h-5" />
                </div>
                <span>
                  {uploading ? 'Uploading media...' : 'Select event photo or video (photos 16MB · videos 500MB)'}
                </span>
                <input
                  type="file"
                  accept="image/*,video/*,.mp4,.mov,.webm,.mkv,.avi,.m4v,.ogv,.3gp"
                  onChange={handleMediaSelect}
                  className="hidden"
                />
              </label>
              {uploadProgress && (
                <div className="mt-3">
                  <UploadProgressBar
                    progress={uploadProgress}
                    onCancel={() => uploadAbortRef.current?.abort()}
                  />
                </div>
              )}
              {mediaUrl && (
                <div className="mt-3 rounded-xl overflow-hidden border border-[var(--surface-border)] max-h-48 bg-black">
                  {mediaType === 'video' ? (
                    <video src={mediaUrl} controls className="w-full max-h-48 object-cover" />
                  ) : (
                    <img
                      src={mediaUrl}
                      alt="Memory preview"
                      className="w-full max-h-48 object-cover"
                    />
                  )}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs text-[var(--text-secondary)] mb-1.5">Caption</label>
              <textarea
                rows={3}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Tell attendees about this moment..."
                className="w-full p-3.5 rounded-xl de-input border text-sm"
              />
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={requestCloseComposer}
                className="min-h-[44px] px-4 rounded-xl border border-[var(--surface-border)] text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={posting || uploading || !mediaUrl}
                className="min-h-[44px] px-5 rounded-xl de-bg-accent disabled:opacity-50 font-semibold text-sm"
              >
                {posting ? 'Publishing...' : 'Publish Memory'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Unsaved Draft Confirmation */}
      {confirmDiscardDraft && (
        <div
          className="fixed inset-0 z-[60] de-modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setConfirmDiscardDraft(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl border de-modal p-5 sm:p-6 pb-safe space-y-4 animate-modal-reveal"
          >
            <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--surface-border)] mx-auto" />
            <h3 className="font-display text-lg font-bold">Discard memory draft?</h3>
            <p className="text-xs text-[var(--text-secondary)]">
              You have selected media or written a caption that has not been posted yet.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDiscardDraft(false)}
                className="min-h-[44px] px-4 rounded-xl de-bg-accent text-xs font-semibold"
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDiscardDraft(false);
                  setCaption('');
                  setMediaUrl('');
                  setIsComposerOpen(false);
                }}
                className="min-h-[44px] px-4 rounded-xl border border-[var(--surface-border)] text-xs font-semibold"
              >
                Discard
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {reportingId && (
        <div
          className="fixed inset-0 z-50 de-modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setReportingId(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleReportSubmit}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border de-modal p-5 sm:p-6 pb-safe space-y-4 animate-modal-reveal"
          >
            <div className="sm:hidden w-10 h-1 rounded-full bg-[var(--surface-border)] mx-auto" />
            <h3 className="font-display text-lg font-bold">Report Memory</h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Flag inappropriate photos, spam, or abusive captions for moderator review.
            </p>
            <textarea
              required
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Describe the issue..."
              className="w-full p-3 rounded-xl de-input border text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportingId(null)}
                className="min-h-[44px] px-4 rounded-xl border border-[var(--surface-border)] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-red-600 text-white text-xs font-semibold"
              >
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
