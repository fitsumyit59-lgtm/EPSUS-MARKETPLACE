const fs = require('fs');

let content = fs.readFileSync('src/components/social/ClipsFeed.backup.tsx', 'utf8');

const returnRegex = /return \([\s\S]*?\{\/\* KEYBOARD SHORTCUTS HELP MODAL \*\/\}/;

const newReturn = `return (
    <div 
      className="fixed inset-0 z-[100] bg-zinc-950 md:bg-black text-white flex flex-col md:flex-row font-sans select-none overflow-hidden animate-fade-in"
      style={{ height: 'calc(var(--vh, 1vh) * 100)' }}
    >
      {/* Toast Notification Banner */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-[160] bg-accent-primary text-black px-4 py-2 rounded-full font-bold text-xs shadow-2xl flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-sm">check_circle</span>
            <span>{toastMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* LEFT NAVIGATION (Desktop/Tablet) */}
      <div className="hidden md:flex flex-col w-[80px] lg:w-[260px] border-r border-zinc-900 bg-black py-4 px-2 lg:px-4 shrink-0">
        <div className="flex items-center gap-3 justify-center lg:justify-start lg:pl-2 mb-8">
            <button onClick={onClose} className="p-2 hover:bg-zinc-900 rounded-full text-zinc-400 hover:text-white transition-colors">
                <span className="material-symbols-outlined text-2xl">arrow_back</span>
            </button>
            <span className="hidden lg:block font-bricolage text-xl font-bold">EUS Nexus</span>
        </div>
        
        <div className="flex flex-col gap-2">
          {[
            { id: 'for_you', icon: 'home', label: 'For You' },
            { id: 'following', icon: 'group', label: 'Following' },
            { id: 'trending', icon: 'local_fire_department', label: 'Trending' },
            { id: 'saved', icon: 'bookmark', label: 'Saved' },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={\`flex items-center justify-center lg:justify-start gap-4 p-3 rounded-xl transition-all \${activeTab === tab.id ? 'bg-accent-primary/10 text-accent-primary' : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'}\`}
            >
              <span className="material-symbols-outlined text-2xl">{tab.icon}</span>
              <span className="hidden lg:block font-bold text-sm">{tab.label}</span>
            </button>
          ))}
        </div>

        <div className="mt-auto flex flex-col gap-2">
            <button onClick={() => setIsHistoryOpen(true)} className="flex items-center justify-center lg:justify-start gap-4 p-3 rounded-xl hover:bg-zinc-900 text-zinc-400 hover:text-white transition-all">
                <span className="material-symbols-outlined text-2xl">history</span>
                <span className="hidden lg:block font-bold text-sm">History</span>
            </button>
            <button onClick={() => setShowShortcutsHelp(true)} className="hidden lg:flex items-center justify-center lg:justify-start gap-4 p-3 rounded-xl hover:bg-zinc-900 text-zinc-400 hover:text-white transition-all">
                <span className="material-symbols-outlined text-2xl">keyboard</span>
                <span className="hidden lg:block font-bold text-sm">Shortcuts</span>
            </button>
            {onOpenUpload && (
                <button onClick={onOpenUpload} className="mt-2 flex items-center justify-center gap-2 p-3 lg:px-4 lg:py-3 bg-accent-primary text-black rounded-xl hover:bg-accent-primary font-bold transition-all shadow-lg">
                    <span className="material-symbols-outlined text-2xl">add</span>
                    <span className="hidden lg:block text-sm">Upload</span>
                </button>
            )}
        </div>
      </div>

      {/* CENTER PLAYER */}
      <div className="flex-1 relative flex justify-center items-center h-full bg-black">
        {/* Mobile Top Header (Hidden on Desktop/Tablet) */}
        <div className="md:hidden absolute top-0 left-0 right-0 z-30 px-4 py-3 bg-gradient-to-b from-black/90 to-transparent flex items-center justify-between gap-3 pt-[calc(0.75rem+env(safe-area-inset-top))]">
            <button onClick={onClose} className="p-2 bg-black/50 backdrop-blur-md rounded-full text-white flex items-center justify-center min-w-[40px] min-h-[40px]">
                <span className="material-symbols-outlined text-lg">arrow_back</span>
            </button>
            <div className="flex gap-1 bg-black/50 backdrop-blur-md p-1 border border-white/20 rounded-full overflow-x-auto scrollbar-none flex-1 max-w-[60vw]">
                {['for_you', 'following', 'trending', 'saved'].map(t => (
                    <button key={t} onClick={() => setActiveTab(t as any)} className={\`text-[10px] font-bold px-3 py-1.5 rounded-full transition-all whitespace-nowrap \${activeTab === t ? 'bg-accent-primary text-black shadow-md' : 'text-zinc-300'}\`}>
                        {t === 'for_you' ? 'For You' : t === 'following' ? 'Following' : t === 'trending' ? '🔥 Trending' : 'Saved'}
                    </button>
                ))}
            </div>
            {onOpenUpload && (
                <button onClick={onOpenUpload} className="p-2 bg-accent-primary text-black rounded-full shadow-lg flex items-center justify-center min-w-[40px] min-h-[40px]">
                    <span className="material-symbols-outlined text-lg">add</span>
                </button>
            )}
        </div>

        {/* Video Scroller Container */}
        <div 
            ref={containerRef}
            onScroll={handleScroll}
            className="w-full h-full md:h-[95vh] md:aspect-[9/16] relative overflow-y-scroll snap-y snap-mandatory hide-scrollbar md:rounded-2xl flex flex-col items-center bg-black"
        >
          {clips.length === 0 && !loading ? (
             <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-zinc-400 space-y-4">
              <span className="material-symbols-outlined text-6xl text-zinc-600">movie_off</span>
              <p className="text-lg font-bold text-white">No clips in this feed</p>
              {onOpenUpload && (
                <button onClick={onOpenUpload} className="px-6 py-2.5 bg-accent-primary text-black text-xs font-bold rounded-xl shadow-lg hover:bg-accent-primary transition-colors">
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
                  className="w-full h-[100vh] md:h-[95vh] md:aspect-[9/16] snap-start relative flex items-center justify-center bg-black overflow-hidden shrink-0"
                >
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
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img src={clip.thumbnailUrl} alt="" className="w-full h-full object-cover filter blur-md" />
                  )}

                  {/* Mobile & Desktop Overlay inside video */}
                  <div className="absolute bottom-6 left-4 right-20 z-20 space-y-2.5 pointer-events-auto pb-[env(safe-area-inset-bottom)] md:bottom-8 md:left-6 md:right-24">
                    {/* Creator Header */}
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => onNavigateToProfile && onNavigateToProfile(clip.userId)} className="flex items-center gap-2 group text-left">
                        <img src={clip.userAvatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=150'} alt={clip.userName} className="w-10 h-10 rounded-full border-2 border-accent-primary object-cover shadow-lg shrink-0" />
                        <div>
                          <div className="flex items-center gap-1">
                            <span className="font-bold text-sm text-white drop-shadow">{clip.userName}</span>
                            {clip.userVerified && <VerifiedBadge size="sm" />}
                          </div>
                          {clip.location && (
                            <span className="text-[10px] text-zinc-300 drop-shadow flex items-center gap-0.5">
                              <span className="material-symbols-outlined text-[10px] text-accent-primary">location_on</span>
                              {clip.location}
                            </span>
                          )}
                        </div>
                      </button>
                      {!clip.isMyClip && (
                        <button className="px-2 py-0.5 ml-2 border border-accent-primary text-accent-primary text-[10px] font-bold rounded hover:bg-accent-primary hover:text-black transition-colors drop-shadow">
                          Follow
                        </button>
                      )}
                    </div>
                    {/* Caption */}
                    <p className="text-xs text-white/90 drop-shadow max-w-[280px] line-clamp-3 break-words">
                      {clip.caption}
                    </p>
                    {/* Tags */}
                    {clip.tags && clip.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {clip.tags.slice(0, 3).map(tag => (
                          <span key={tag} className="text-[10px] font-bold text-accent-primary drop-shadow">#{tag}</span>
                        ))}
                      </div>
                    )}
                    {/* Sound Track */}
                    <button onClick={() => { setSelectedSoundTitle(clip.soundTitle || 'Original Audio'); setSelectedSoundAuthor(clip.userName); setIsSoundDetailsOpen(true); }} className="flex items-center gap-1.5 text-white/80 hover:text-white max-w-[200px] mt-2 group bg-black/40 px-2 py-1 rounded-full backdrop-blur-sm border border-white/10">
                      <span className="material-symbols-outlined text-xs animate-spin-slow">music_note</span>
                      <span className="text-[10px] truncate group-hover:underline">{clip.soundTitle || \`Original Sound - \${clip.userName}\`}</span>
                    </button>
                  </div>

                  {/* Right Side Action Buttons Overlay */}
                  <div className="absolute bottom-6 right-4 z-20 flex flex-col items-center gap-4 pb-[env(safe-area-inset-bottom)] md:bottom-8 md:right-6">
                    <button onClick={() => handleLikeToggle(clip.id)} className="flex flex-col items-center gap-1 group">
                      <div className="w-10 h-10 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center group-hover:bg-black/70 transition-colors border border-white/10">
                        <span className={\`material-symbols-outlined text-2xl \${clip.likedByMe ? 'text-rose-500 fill-current' : 'text-white'}\`}>favorite</span>
                      </div>
                      <span className="text-[10px] font-bold text-white drop-shadow">{clip.likesCount || 0}</span>
                    </button>
                    
                    <button onClick={() => setShowDesktopSidePanel(true)} className="flex flex-col items-center gap-1 group lg:hidden">
                      <div className="w-10 h-10 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center group-hover:bg-black/70 transition-colors border border-white/10">
                        <span className="material-symbols-outlined text-2xl text-white fill-current">chat_bubble</span>
                      </div>
                      <span className="text-[10px] font-bold text-white drop-shadow">{clip.commentsCount || 0}</span>
                    </button>

                    <button onClick={() => handleSaveToggle(clip.id)} className="flex flex-col items-center gap-1 group">
                      <div className="w-10 h-10 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center group-hover:bg-black/70 transition-colors border border-white/10">
                        <span className={\`material-symbols-outlined text-2xl \${clip.savedByMe ? 'text-yellow-400 fill-current' : 'text-white'}\`}>bookmark</span>
                      </div>
                      <span className="text-[10px] font-bold text-white drop-shadow">{clip.savesCount || 0}</span>
                    </button>

                    <button onClick={() => handleShareClip(clip)} className="flex flex-col items-center gap-1 group">
                      <div className="w-10 h-10 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center group-hover:bg-black/70 transition-colors border border-white/10">
                        <span className="material-symbols-outlined text-2xl text-white">send</span>
                      </div>
                      <span className="text-[10px] font-bold text-white drop-shadow">{clip.sharesCount || 0}</span>
                    </button>
                    
                    <button onClick={() => setIsInteractionsOpen(true)} className="flex flex-col items-center gap-1 group">
                      <div className="w-10 h-10 rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center group-hover:bg-black/70 transition-colors border border-white/10">
                        <span className="material-symbols-outlined text-2xl text-white">more_horiz</span>
                      </div>
                    </button>

                    {/* Spinning Disc / Avatar */}
                    <button onClick={() => { setSelectedSoundTitle(clip.soundTitle || 'Original Audio'); setSelectedSoundAuthor(clip.userName); setIsSoundDetailsOpen(true); }} className="mt-4 relative group">
                      <div className="w-10 h-10 rounded-full overflow-hidden border-[6px] border-zinc-800 animate-spin-slow">
                        <img src={clip.userAvatar} alt="" className="w-full h-full object-cover" />
                      </div>
                      <div className="absolute -top-2 -right-2 text-xl animate-bounce">🎵</div>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* RIGHT COMMENTS PANEL (Desktop) or OVERLAY (Mobile) */}
      <AnimatePresence>
        {(showDesktopSidePanel && window.innerWidth < 1024) && (
          <div className="fixed inset-0 z-[120] lg:hidden">
             <motion.div initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 25, stiffness: 200 }} className="absolute inset-x-0 bottom-0 bg-zinc-950/95 backdrop-blur-xl border-t border-zinc-800 rounded-t-3xl h-[75vh] flex flex-col shadow-[0_-10px_40px_rgba(0,0,0,0.5)]">
               <div className="p-4 border-b border-zinc-800 flex items-center justify-between">
                 <h3 className="font-bold text-base text-white">Comments ({activeClip?.commentsCount || 0})</h3>
                 <button onClick={() => setShowDesktopSidePanel(false)} className="p-2 hover:bg-zinc-800 rounded-full transition-colors text-white">
                   <span className="material-symbols-outlined">close</span>
                 </button>
               </div>
               {/* Mobile Comments Content */}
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
               {/* Mobile Comment Input */}
               <form onSubmit={handleAddCommentSubmit} className="p-4 border-t border-zinc-800 bg-zinc-900/60 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                 <div className="flex gap-2">
                   <input type="text" value={newCommentText} onChange={(e) => setNewCommentText(e.target.value)} placeholder="Add a comment..." className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-accent-primary" />
                   <button type="submit" disabled={!newCommentText.trim()} className="px-4 py-2 bg-accent-primary hover:bg-accent-primary text-black text-xs font-bold rounded-xl transition-colors disabled:opacity-50">Post</button>
                 </div>
               </form>
             </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Desktop Comments Right Panel */}
      <div className="hidden lg:flex flex-col w-[350px] xl:w-[400px] border-l border-zinc-900 bg-black shrink-0 relative z-[50]">
        <div className="p-4 border-b border-zinc-900 flex items-center justify-between">
          <h3 className="font-bold text-base text-white">Comments ({activeClip?.commentsCount || 0})</h3>
        </div>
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
        <form onSubmit={handleAddCommentSubmit} className="p-4 border-t border-zinc-900 bg-zinc-950 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div className="flex gap-2">
            <input type="text" value={newCommentText} onChange={(e) => setNewCommentText(e.target.value)} placeholder="Add a comment..." className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-accent-primary" />
            <button type="submit" disabled={!newCommentText.trim()} className="px-4 py-2 bg-accent-primary hover:bg-accent-primary text-black text-xs font-bold rounded-xl transition-colors disabled:opacity-50">Post</button>
          </div>
        </form>
      </div>

      {/* KEYBOARD SHORTCUTS HELP MODAL */}`;

// Let's use string operations instead of regex to be 100% safe
const startStr = '  return (\n    <div \n      className="fixed inset-0 z-[100] bg-zinc-950 text-white flex flex-col font-sans select-none overflow-hidden animate-fade-in"';
const endStr = '      {/* KEYBOARD SHORTCUTS HELP MODAL */}';

const startIndex = content.indexOf('  return (\n    <div \n      className="fixed inset-0 z-[100] bg-zinc-950');
const endIndex = content.indexOf(endStr);

if (startIndex === -1 || endIndex === -1) {
    console.error("Could not find start or end index", startIndex, endIndex);
} else {
    const before = content.substring(0, startIndex);
    const after = content.substring(endIndex); // This includes {/* KEYBOARD...
    
    // We append the newReturn (which ends with the same KEYBOARD comment, so we need to avoid doubling it)
    const newContent = before + newReturn.replace('      {/* KEYBOARD SHORTCUTS HELP MODAL */}', '') + after;
    fs.writeFileSync('src/components/social/ClipsFeed.tsx', newContent);
    console.log("Success string replace");
}
