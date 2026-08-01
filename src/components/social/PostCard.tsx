import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Heart, 
  MessageCircle, 
  Send, 
  Bookmark, 
  MoreHorizontal, 
  Verified,
  BarChart3,
  Calendar,
  Search,
  CheckCircle2,
  Share2
} from 'lucide-react';
import { CommunityPost, User } from '../../types';
import { useShare } from '../../context/ShareContext';

interface PostCardProps {
  post: CommunityPost;
  currentUser: User | null;
  onLike: (postId: string) => void;
  onSave: (postId: string) => void;
  onComment: (postId: string) => void;
  onVotePoll: (postId: string, optionId: string) => void;
  onRSVP: (postId: string) => void;
  onNavigateToUser: (userId: string) => void;
  onReport: (postId: string) => void;
}

export const PostCard: React.FC<PostCardProps> = ({
  post,
  currentUser,
  onLike,
  onSave,
  onComment,
  onVotePoll,
  onRSVP,
  onNavigateToUser,
  onReport
}) => {
  const { openShareModal } = useShare();
  const [showFullCaption, setShowFullCaption] = useState(false);
  const [isLiked, setIsLiked] = useState(post.likedByMe);
  const [likesCount, setLikesCount] = useState(post.likesCount);

  const handleLikeLocal = () => {
    setIsLiked(!isLiked);
    setLikesCount(prev => isLiked ? prev - 1 : prev + 1);
    onLike(post.id);
  };

  return (
    <div className="glass-panel border border-zinc-800/80 sm:rounded-2xl overflow-hidden max-w-[470px] mx-auto w-full mb-6">
      {/* Header */}
      <div className="flex items-center justify-between p-3.5">
        <div className="flex items-center gap-3">
          <div 
            className="w-10 h-10 rounded-full bg-gradient-to-tr from-emerald-400 via-emerald-500 to-emerald-600 p-[2px] cursor-pointer shadow-level-1"
            onClick={() => onNavigateToUser(post.authorId)}
          >
            <div className="w-full h-full rounded-full border-[2px] border-zinc-950 overflow-hidden bg-zinc-900">
              <img 
                src={post.authorAvatar} 
                alt={post.authorName} 
                className="w-full h-full object-cover"
              />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span 
                className="text-[13px] font-bold text-zinc-100 hover:text-emerald-400 cursor-pointer tracking-tight"
                onClick={() => onNavigateToUser(post.authorId)}
              >
                {post.authorName}
              </span>
              {post.authorVerified && <Verified className="w-3.5 h-3.5 text-blue-500 fill-current" />}
              <span className="text-zinc-500 text-[11px] font-medium tracking-wide">• {new Date(post.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
            </div>
            {post.communityName && (
              <p className="text-[10px] text-zinc-400 font-medium">in {post.communityName}</p>
            )}
          </div>
        </div>
        <button 
          onClick={() => onReport(post.id)}
          className="text-zinc-400 hover:text-white transition-colors"
        >
          <MoreHorizontal className="w-5 h-5" />
        </button>
      </div>

      {/* Media */}
      <div className="relative aspect-square sm:aspect-auto sm:min-h-[300px] bg-zinc-950 flex items-center justify-center">
        {post.photos && post.photos.length > 0 ? (
          <img 
            src={post.photos[0]} 
            alt="Post content" 
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="p-10 text-center space-y-4">
             <h2 className="text-xl font-bold text-white tracking-tight">{post.title}</h2>
             <p className="text-sm text-zinc-300 leading-relaxed line-clamp-6">{post.content}</p>
          </div>
        )}

        {/* Specialized Overlays */}
        {post.postType === 'poll' && (
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-6 opacity-0 hover:opacity-100 transition-opacity">
            <div className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-5 w-full max-w-xs space-y-3">
              <div className="flex items-center gap-2 text-emerald-400 mb-2">
                <BarChart3 className="w-4 h-4" />
                <span className="text-xs font-bold uppercase tracking-wider">Live Poll</span>
              </div>
              {post.pollOptions?.map(opt => {
                if (!opt) return null;
                const total = (post.pollOptions || []).reduce((a, b) => a + (b?.votes || 0), 0);
                const pct = total > 0 ? Math.round(((opt.votes || 0) / total) * 100) : 0;
                return (
                  <button
                    key={opt.id}
                    onClick={() => onVotePoll(post.id, opt.id)}
                    className="w-full relative overflow-hidden rounded-lg p-2.5 text-left border border-zinc-800 bg-zinc-950/50 hover:bg-zinc-800 transition-all text-xs"
                  >
                    <div className="absolute inset-0 bg-emerald-500/10" style={{ width: `${pct}%` }} />
                    <div className="relative flex justify-between">
                      <span className="font-bold text-zinc-100">{opt.text}</span>
                      <span className="text-zinc-500">{pct}%</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Action Bar */}
      <div className="px-3.5 pb-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            <button 
              onClick={handleLikeLocal}
              className={`p-2 rounded-xl transition-all active-press ${isLiked ? 'text-rose-500 hover:bg-rose-500/10' : 'text-zinc-100 hover:text-emerald-400 hover:bg-zinc-800/60'}`}
            >
              <Heart className={`w-6 h-6 ${isLiked ? 'fill-current' : ''}`} strokeWidth={isLiked ? 2 : 1.5} />
            </button>
            <button 
              onClick={() => onComment(post.id)}
              className="p-2 rounded-xl text-zinc-100 hover:text-emerald-400 hover:bg-zinc-800/60 transition-all active-press"
            >
              <MessageCircle className="w-6 h-6" strokeWidth={1.5} />
            </button>
            <button 
              onClick={() => {
                openShareModal({
                  type: 'post',
                  id: post.id,
                  title: post.title || post.content.substring(0, 60) || 'Community Post',
                  description: post.content,
                  imageUrl: post.photos?.[0] || post.videoUrl,
                  authorName: post.authorName,
                  authorAvatar: post.authorAvatar,
                  category: post.communityId || 'General'
                });
              }}
              className="p-2 rounded-xl text-zinc-100 hover:text-emerald-400 hover:bg-zinc-800/60 transition-all active-press"
              title="Share post"
            >
              <Send className="w-6 h-6" strokeWidth={1.5} />
            </button>
          </div>
          <button 
            onClick={() => onSave(post.id)}
            className={`p-2 rounded-xl transition-all active-press ${post.savedByMe ? 'text-emerald-400 hover:bg-emerald-500/10' : 'text-zinc-100 hover:text-emerald-400 hover:bg-zinc-800/60'}`}
          >
            <Bookmark className={`w-6 h-6 ${post.savedByMe ? 'fill-current' : ''}`} strokeWidth={post.savedByMe ? 2 : 1.5} />
          </button>
        </div>

        {/* Likes Count */}
        <div className="text-[13px] font-bold text-zinc-100">
          {likesCount.toLocaleString()} likes
        </div>

        {/* Caption */}
        <div className="text-[13px] leading-relaxed">
          <span 
            className="font-bold text-zinc-100 mr-2 cursor-pointer hover:underline"
            onClick={() => onNavigateToUser(post.authorId)}
          >
            {post.authorName}
          </span>
          <span className="text-zinc-300">
            {showFullCaption ? post.content : (post.content.length > 100 ? `${post.content.substring(0, 100)}...` : post.content)}
          </span>
          {post.content.length > 100 && !showFullCaption && (
            <button 
              onClick={() => setShowFullCaption(true)}
              className="text-zinc-500 ml-1 hover:text-zinc-300 font-medium"
            >
              more
            </button>
          )}
        </div>

        {/* Tags */}
        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {post.tags.map(tag => (
              <span key={tag} className="text-emerald-400 hover:text-emerald-300 hover:underline cursor-pointer text-[13px] font-medium">
                {tag.startsWith('#') ? tag : `#${tag}`}
              </span>
            ))}
          </div>
        )}

        {/* Specialized Details (Event/LostFound) */}
        {(post.postType === 'event' || post.postType === 'lost_found') && (
           <div className="mt-2 p-3 rounded-lg bg-zinc-900/50 border border-zinc-800/50 space-y-2">
              {post.postType === 'event' && post.eventDetails && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-blue-400 text-[10px] font-bold uppercase tracking-widest">
                      <Calendar className="w-3 h-3" />
                      Upcoming Event
                    </div>
                    <span className="text-[10px] text-zinc-500 font-mono">{post.eventDetails.rsvpCount} RSVP'd</span>
                  </div>
                  <h4 className="text-xs font-bold text-white">{post.eventDetails.title}</h4>
                  <div className="text-[10px] text-zinc-400 space-y-0.5">
                    <p>{post.eventDetails.date} • {post.eventDetails.time}</p>
                    <p>{post.eventDetails.location}</p>
                  </div>
                  <button 
                    onClick={() => onRSVP(post.id)}
                    className={`w-full py-1.5 rounded-lg text-[10px] font-bold transition-all ${
                      post.eventDetails.userRSVPd 
                        ? 'bg-zinc-800 text-zinc-400 border border-zinc-700' 
                        : 'bg-blue-600 text-white hover:bg-blue-500'
                    }`}
                  >
                    {post.eventDetails.userRSVPd ? '✓ Attending' : 'RSVP Now'}
                  </button>
                </div>
              )}

              {post.postType === 'lost_found' && post.lostFoundDetails && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-amber-400 text-[10px] font-bold uppercase tracking-widest">
                    <Search className="w-3 h-3" />
                    {post.lostFoundDetails.status.toUpperCase()} ITEM
                  </div>
                  <h4 className="text-xs font-bold text-white">{post.lostFoundDetails.item}</h4>
                  <p className="text-[10px] text-zinc-400">At {post.lostFoundDetails.location}</p>
                  <button className="w-full py-1.5 rounded-lg bg-amber-600/10 text-amber-400 border border-amber-500/30 text-[10px] font-bold hover:bg-amber-600/20 transition-all">
                    Contact Owner
                  </button>
                </div>
              )}
           </div>
        )}

        {/* View Comments Link */}
        <button 
          onClick={() => onComment(post.id)}
          className="text-zinc-500 text-xs hover:text-zinc-400 transition-colors"
        >
          View all {post.commentsCount} comments
        </button>

        {/* Add Comment Input (Fake for now, logic handled by onComment) */}
        <div className="flex items-center justify-between border-t border-zinc-800/30 pt-2 mt-1">
          <input 
            type="text" 
            placeholder="Add a comment..." 
            className="bg-transparent text-xs text-zinc-300 w-full focus:outline-none placeholder-zinc-600"
            onFocus={() => onComment(post.id)}
          />
          <button 
            className="text-blue-500 text-xs font-bold opacity-50 hover:opacity-100 transition-opacity"
            onClick={() => onComment(post.id)}
          >
            Post
          </button>
        </div>
      </div>
    </div>
  );
};
