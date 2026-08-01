import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { User, CommunityPost, Reel, Product, Story } from '../../types';
import { VerifiedBadge } from '../VerifiedBadge';

interface CreatorProfileProps {
  user: User;
  stats: {
    postsCount: number;
    reelsCount: number;
    productsCount: number;
    followersCount: number;
    followingCount: number;
    totalLikes: number;
  };
  posts: CommunityPost[];
  reels: Reel[];
  products: Product[];
  bookmarks: any[];
  currentUser: User | null;
  onFollow: () => void;
  onMessage: () => void;
  onEdit?: () => void;
  onSelectPost: (post: CommunityPost) => void;
  onSelectReel: (reel: Reel) => void;
  onSelectProduct: (product: Product) => void;
  onDeletePost?: (postId: string) => void;
  onDeleteReel?: (reelId: string) => void;
}

export const CreatorProfile: React.FC<CreatorProfileProps> = ({
  user,
  stats,
  posts,
  reels,
  products,
  bookmarks,
  currentUser,
  onFollow,
  onMessage,
  onEdit,
  onSelectPost,
  onSelectReel,
  onSelectProduct,
  onDeletePost,
  onDeleteReel,
}) => {
  const [activeTab, setActiveTab] = useState<'posts' | 'reels' | 'shop' | 'saved'>('posts');
  if (!user || !stats) return null;

  const isOwnProfile = currentUser?.id === user.id;

  const tabs = [
    { id: 'posts', label: 'Posts', icon: 'grid_view' },
    { id: 'reels', label: 'Reels', icon: 'play_circle' },
    { id: 'shop', label: 'Shop', icon: 'shopping_bag' },
    { id: 'saved', label: 'Saved', icon: 'bookmark' },
  ];

  return (
    <div className="bg-zinc-950 min-h-screen text-zinc-100 pb-20">
      {/* Banner & Profile Info */}
      <div className="relative">
        <div className="h-48 md:h-64 bg-gradient-to-br from-zinc-800 to-zinc-900 overflow-hidden">
          {user.bannerUrl ? (
            <img src={user.bannerUrl} alt="Banner" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full opacity-20 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-transparent to-transparent" />
        </div>

        <div className="max-w-4xl mx-auto px-4 -mt-16 md:-mt-24 relative z-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="flex flex-col md:flex-row items-center md:items-end gap-6 text-center md:text-left">
              <div className="relative">
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="w-32 h-32 md:w-40 md:h-40 rounded-3xl object-cover ring-8 ring-zinc-950 shadow-2xl"
                />
                {user.isOnline && (
                  <div className="absolute bottom-2 right-2 w-6 h-6 bg-emerald-500 border-4 border-zinc-950 rounded-full animate-pulse" />
                )}
              </div>

              <div className="pb-2 space-y-1">
                <div className="flex items-center justify-center md:justify-start gap-2">
                  <h1 className="text-display-md text-white tracking-tight">{user.name}</h1>
                  {user.verified && <VerifiedBadge rank={user.sellerRank} verified={true} size="md" showLabel={false} />}
                </div>
                <p className="text-zinc-500 font-bold text-sm tracking-wide">@{user.name.replace(/\s+/g, '').toLowerCase()}</p>
                <div className="flex items-center justify-center md:justify-start gap-6 pt-3">
                  <div className="text-center md:text-left">
                    <span className="block text-xl font-display font-black text-white">{stats.followersCount}</span>
                    <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest opacity-80">Followers</span>
                  </div>
                  <div className="text-center md:text-left">
                    <span className="block text-xl font-display font-black text-white">{stats.followingCount}</span>
                    <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest opacity-80">Following</span>
                  </div>
                  <div className="text-center md:text-left">
                    <span className="block text-xl font-display font-black text-white">{stats.totalLikes}</span>
                    <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest opacity-80">Likes</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 pb-2">
              {isOwnProfile ? (
                <button 
                  onClick={onEdit}
                  className="flex-1 md:flex-none px-8 py-3 bg-zinc-800 hover:bg-zinc-700 text-white rounded-2xl font-black text-sm transition-all border border-zinc-700/50 shadow-xl"
                >
                  Edit Profile
                </button>
              ) : (
                <>
                  <button 
                    onClick={onFollow}
                    className="flex-1 md:flex-none px-8 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-2xl font-black text-sm transition-all shadow-xl shadow-emerald-900/20"
                  >
                    Follow
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="mt-8 space-y-4 max-w-2xl">
            <p className="text-zinc-300 text-sm leading-relaxed whitespace-pre-line font-medium">
              {user.bio || 'EUS Student • Creative Soul • Campus Explorer'}
            </p>
            <div className="flex flex-wrap gap-2">
              <span className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-900 rounded-xl border border-zinc-800 text-[11px] font-bold text-zinc-400">
                <span className="material-symbols-outlined text-sm text-emerald-500">school</span>
                {user.department || 'Freshman'}
              </span>
              <span className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-900 rounded-xl border border-zinc-800 text-[11px] font-bold text-zinc-400">
                <span className="material-symbols-outlined text-sm text-emerald-500">location_on</span>
                {user.dormLocation?.block || 'Campus'}
              </span>
              <span className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-900 rounded-xl border border-zinc-800 text-[11px] font-bold text-zinc-400">
                <span className="material-symbols-outlined text-sm text-emerald-500">calendar_today</span>
                Joined {new Date(user.createdAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="max-w-4xl mx-auto px-4 mt-8">
        <div className="flex items-center justify-center border-b border-zinc-800">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex-1 md:flex-none md:px-12 py-4 flex flex-col md:flex-row items-center gap-2 relative transition-all group ${
                activeTab === tab.id ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <span className="material-symbols-outlined text-xl">{tab.icon}</span>
              <span className="text-[10px] md:text-xs font-black uppercase tracking-widest">{tab.label}</span>
              {activeTab === tab.id && (
                <motion.div
                  layoutId="activeTab"
                  className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 to-cyan-500"
                />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Content Area */}
      <div className="max-w-4xl mx-auto px-4 py-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === 'posts' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {posts.length > 0 ? (
                  posts.filter(p => p && p.id).map((post) => (
                    <div 
                      key={post.id} 
                      className="bg-zinc-900/40 border-flat overflow-hidden group hover:bg-zinc-900/60 transition-all relative"
                    >
                      {post.photos && post.photos[0] && (
                        <div className="aspect-[4/3] overflow-hidden cursor-pointer" onClick={() => onSelectPost(post)}>
                          <img src={post.photos[0]} alt="Post" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" />
                        </div>
                      )}
                      <div className="p-6 space-y-4">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-black uppercase tracking-widest text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-md">{post.category}</span>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold text-zinc-600 uppercase tracking-tighter">{new Date(post.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                            {isOwnProfile && onDeletePost && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (confirm('Are you sure you want to delete this post?')) {
                                    onDeletePost(post.id);
                                  }
                                }}
                                className="p-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-lg transition-colors border border-rose-500/20"
                                title="Delete Post"
                              >
                                <span className="material-symbols-outlined text-[16px]">delete</span>
                              </button>
                            )}
                          </div>
                        </div>
                        <h3 className="text-display-xs text-white line-clamp-1 cursor-pointer" onClick={() => onSelectPost(post)}>{post.title}</h3>
                        <p className="text-[13px] text-zinc-500 line-clamp-2 leading-relaxed font-medium cursor-pointer" onClick={() => onSelectPost(post)}>{post.content}</p>
                        <div className="flex items-center gap-5 pt-4 border-t border-zinc-800/40">
                          <span className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-400">
                            <span className="material-symbols-outlined text-[16px] text-emerald-500/70">favorite</span>
                            {post.likesCount}
                          </span>
                          <span className="flex items-center gap-1.5 text-[11px] font-bold text-zinc-400">
                            <span className="material-symbols-outlined text-[16px] text-zinc-600">chat_bubble</span>
                            {post.commentsCount}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="col-span-full py-20 text-center space-y-4">
                    <span className="material-symbols-outlined text-4xl text-zinc-800">grid_off</span>
                    <p className="text-zinc-500 font-bold">No posts yet</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'reels' && (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2 md:gap-4">
                {reels.length > 0 ? (
                  reels.filter(r => r && r.id).map((reel) => (
                    <div 
                      key={reel.id} 
                      className="aspect-[9/16] bg-zinc-900 rounded-2xl overflow-hidden relative group shadow-xl"
                    >
                      <img src={reel.thumbnailUrl} alt="Reel thumbnail" className="w-full h-full object-cover cursor-pointer" onClick={() => onSelectReel(reel)} />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />
                      {isOwnProfile && onDeleteReel && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (confirm('Are you sure you want to delete this clip?')) {
                              onDeleteReel(reel.id);
                            }
                          }}
                          className="absolute top-2 right-2 p-1.5 bg-black/60 hover:bg-rose-600 text-white rounded-xl transition-colors backdrop-blur-md border border-white/10 z-10"
                          title="Delete Clip"
                        >
                          <span className="material-symbols-outlined text-[16px]">delete</span>
                        </button>
                      )}
                      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between cursor-pointer" onClick={() => onSelectReel(reel)}>
                        <span className="flex items-center gap-1 text-[10px] font-black text-white">
                          <span className="material-symbols-outlined text-[14px]">play_arrow</span>
                          {reel.viewsCount || 0}
                        </span>
                        <span className="flex items-center gap-1 text-[10px] font-black text-white">
                          <span className="material-symbols-outlined text-[14px]">favorite</span>
                          {reel.likesCount}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="col-span-full py-20 text-center space-y-4">
                    <span className="material-symbols-outlined text-4xl text-zinc-800">play_circle_off</span>
                    <p className="text-zinc-500 font-bold">No reels created yet</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'shop' && (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {products.length > 0 ? (
                  products.filter(p => p && p.id).map((product) => (
                    <div 
                      key={product.id} 
                      onClick={() => onSelectProduct(product)}
                      className="bg-zinc-900 rounded-2xl p-3 border border-zinc-800 group cursor-pointer hover:border-emerald-500/50 transition-all"
                    >
                      <div className="aspect-square rounded-xl overflow-hidden mb-3 relative">
                        <img src={product.photos[0]} alt={product.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                        <div className="absolute top-2 right-2 px-2 py-0.5 bg-zinc-950/80 text-emerald-400 text-[8px] font-black uppercase rounded-lg border border-emerald-500/30">
                          {product.category}
                        </div>
                      </div>
                      <h4 className="font-bold text-xs truncate mb-1">{product.name}</h4>
                      <div className="flex items-center justify-between">
                        <span className="text-emerald-400 font-black text-sm">{product.price.toLocaleString()} ETB</span>
                        <span className="material-symbols-outlined text-zinc-500 text-sm">arrow_forward</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="col-span-full py-20 text-center space-y-4">
                    <span className="material-symbols-outlined text-4xl text-zinc-800">shopping_bag</span>
                    <p className="text-zinc-500 font-bold">No products listed</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'saved' && (
              <div className="py-20 text-center space-y-4">
                <span className="material-symbols-outlined text-4xl text-zinc-800">bookmark</span>
                <p className="text-zinc-500 font-bold">Saved items will appear here</p>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};
