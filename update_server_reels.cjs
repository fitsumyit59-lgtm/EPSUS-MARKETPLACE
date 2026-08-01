const fs = require('fs');

let serverContent = fs.readFileSync('server.ts', 'utf8');

// 1. Add SEED_REELS definition before SEED_POSTS or SEED_COMMUNITIES if missing
const seedReelsCode = `
const SEED_REELS: Reel[] = [
  {
    id: 'r-demo-1',
    userId: 'u-1',
    userName: 'Kirubel Tadesse',
    userAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200',
    userVerified: true,
    videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-girl-in-neon-sign-1232-large.mp4',
    thumbnailUrl: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&q=80&w=400',
    caption: 'Neon night aesthetic in Addis! 🌆✨ Exploring the vibrant evening culture in the city center. What is your favorite spot?',
    hashtags: ['AddisAbaba', 'NeonVibes', 'CampusLife', 'Ethiopia'],
    mentions: ['Dawit Tadesse'],
    location: 'Bole, Addis Ababa',
    category: 'Entertainment',
    visibility: 'public',
    allowComments: true,
    allowDuet: true,
    allowDownloads: true,
    likesCount: 142,
    commentsCount: 18,
    sharesCount: 35,
    savesCount: 52,
    viewsCount: 1280,
    createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
    duration: 14,
    aspectRatio: '9:16',
    rotation: 0,
    status: 'active',
    featured: true,
    pinned: true,
    comments: [
      {
        id: 'rc-1',
        reelId: 'r-demo-1',
        userId: 'u-2',
        userName: 'Dawit Tadesse',
        userAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=200',
        text: 'Incredible lighting! We definitely need to film the next EPSUS reel here.',
        createdAt: new Date(Date.now() - 3600000 * 8).toISOString(),
        likesCount: 12,
        isPinned: true
      },
      {
        id: 'rc-2',
        reelId: 'r-demo-1',
        userId: 'u-3',
        userName: 'Helen Mulugeta',
        userAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=200',
        text: 'This looks so futuristic! 🔥🔥',
        createdAt: new Date(Date.now() - 3600000 * 4).toISOString(),
        likesCount: 5
      }
    ],
    analytics: {
      watchTimeSeconds: 15360,
      avgWatchDuration: 12.0,
      completionRatePercent: 85,
      reach: 2100,
      impressions: 3400
    }
  },
  {
    id: 'r-demo-2',
    userId: 'u-2',
    userName: 'Dawit Tadesse',
    userAvatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=200',
    userVerified: true,
    videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-tree-with-yellow-leaves-2652-large.mp4',
    thumbnailUrl: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&q=80&w=400',
    caption: 'Peaceful golden hour morning walk in the botanical gardens 🌿🍃 Nature therapy before coding!',
    hashtags: ['Nature', 'Peaceful', 'MorningRoutine', 'Wellness'],
    mentions: [],
    location: 'Entoto Park, Addis Ababa',
    category: 'Lifestyle',
    visibility: 'public',
    allowComments: true,
    allowDuet: true,
    allowDownloads: true,
    likesCount: 98,
    commentsCount: 7,
    sharesCount: 19,
    savesCount: 31,
    viewsCount: 840,
    createdAt: new Date(Date.now() - 3600000 * 36).toISOString(),
    duration: 11,
    aspectRatio: '9:16',
    rotation: 0,
    status: 'active',
    featured: false,
    pinned: false,
    comments: [
      {
        id: 'rc-3',
        reelId: 'r-demo-2',
        userId: 'u-1',
        userName: 'Kirubel Tadesse',
        userAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200',
        text: 'So calming! Entoto morning breeze is unmatched.',
        createdAt: new Date(Date.now() - 3600000 * 30).toISOString(),
        likesCount: 8
      }
    ],
    analytics: {
      watchTimeSeconds: 8400,
      avgWatchDuration: 10.0,
      completionRatePercent: 91,
      reach: 1200,
      impressions: 1800
    }
  },
  {
    id: 'r-demo-3',
    userId: 'u-3',
    userName: 'Helen Mulugeta',
    userAvatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=200',
    userVerified: false,
    videoUrl: 'https://assets.mixkit.co/videos/preview/mixkit-hands-holding-a-smartphone-with-green-screen-41527-large.mp4',
    thumbnailUrl: 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&q=80&w=400',
    caption: 'Quick tour of the newly upgraded EPSUS platform features! Check out marketplace escrows and social reels! 🚀📱',
    hashtags: ['TechInAfrica', 'EPSUS', 'AppUpdate', 'StudentLife'],
    mentions: ['Kirubel Tadesse'],
    location: 'AAU Tech Campus',
    category: 'Tech',
    visibility: 'public',
    allowComments: true,
    allowDuet: true,
    allowDownloads: true,
    likesCount: 215,
    commentsCount: 29,
    sharesCount: 68,
    savesCount: 89,
    viewsCount: 2450,
    createdAt: new Date(Date.now() - 3600000 * 48).toISOString(),
    duration: 15,
    aspectRatio: '9:16',
    rotation: 0,
    status: 'active',
    featured: true,
    pinned: false,
    comments: [],
    analytics: {
      watchTimeSeconds: 31850,
      avgWatchDuration: 13.0,
      completionRatePercent: 88,
      reach: 3500,
      impressions: 5200
    }
  }
];
`;

if (!serverContent.includes('const SEED_REELS')) {
  serverContent = seedReelsCode + '\n' + serverContent;
}

// 2. Update database load check for reels
serverContent = serverContent.replace(
  /reels: Array\.isArray\(loadedObj\.reels\) \? loadedObj\.reels : \[\],/g,
  'reels: Array.isArray(loadedObj.reels) && loadedObj.reels.length > 0 ? loadedObj.reels : SEED_REELS,'
);

serverContent = serverContent.replace(
  /reels: \[\],/g,
  'reels: SEED_REELS,'
);

// 3. Replace existing /api/reels endpoints with production implementation
const oldReelsEndpointMarker = "app.get('/api/reels', (req, res) => {";
const newReelsEndpointsCode = `
// REELS SYSTEM ENDPOINTS

// Helper to sanitize reel with user context (likedByMe, savedByMe, followedCreatorByMe)
function formatReelForUser(reel: Reel, currentUserId?: string): Reel {
  const isLiked = currentUserId ? (db.bookmarks || []).some(b => b.userId === currentUserId && b.targetType === 'reel_like' && b.targetId === reel.id) : false;
  const isSaved = currentUserId ? (db.bookmarks || []).some(b => b.userId === currentUserId && b.targetType === 'reel' && b.targetId === reel.id) : false;
  const isFollowed = currentUserId ? (db.follows || []).some(f => f.followerId === currentUserId && f.followingId === reel.userId) : false;

  return {
    ...reel,
    likedByMe: isLiked,
    savedByMe: isSaved,
    followedCreatorByMe: isFollowed,
    commentsCount: reel.comments ? reel.comments.length : (reel.commentsCount || 0)
  };
}

// GET /api/reels (with search, category, user filter)
app.get('/api/reels', (req, res) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  const currentUserId = token ? db.tokens[token] : undefined;

  const { q, category, userId, status, visibility } = req.query;

  let list = db.reels || SEED_REELS;

  // Filter out rejected unless specifically requested by admin
  if (!status) {
    list = list.filter(r => r.status !== 'rejected');
  } else {
    list = list.filter(r => r.status === status);
  }

  if (category) {
    list = list.filter(r => r.category?.toLowerCase() === String(category).toLowerCase());
  }

  if (userId) {
    list = list.filter(r => r.userId === String(userId));
  }

  if (q) {
    const query = String(q).toLowerCase();
    list = list.filter(r => 
      r.caption.toLowerCase().includes(query) ||
      (r.hashtags && r.hashtags.some(h => h.toLowerCase().includes(query))) ||
      r.userName.toLowerCase().includes(query) ||
      (r.location && r.location.toLowerCase().includes(query))
    );
  }

  const formatted = list.map(r => formatReelForUser(r, currentUserId));
  res.json(formatted);
});

// GET /api/reels/analytics/creator (Creator Reels Analytics)
app.get('/api/reels/analytics/creator', requireAuth, (req, res) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  const userId = db.tokens[token!];

  const userReels = (db.reels || []).filter(r => r.userId === userId);

  const totalReels = userReels.length;
  const totalViews = userReels.reduce((acc, r) => acc + (r.viewsCount || 0), 0);
  const totalLikes = userReels.reduce((acc, r) => acc + (r.likesCount || 0), 0);
  const totalComments = userReels.reduce((acc, r) => acc + (r.commentsCount || 0), 0);
  const totalShares = userReels.reduce((acc, r) => acc + (r.sharesCount || 0), 0);
  const totalWatchTime = userReels.reduce((acc, r) => acc + (r.analytics?.watchTimeSeconds || 0), 0);

  res.json({
    totalReels,
    totalViews,
    totalLikes,
    totalComments,
    totalShares,
    totalWatchTimeSeconds: totalWatchTime,
    avgCompletionRatePercent: totalReels > 0 ? Math.round(userReels.reduce((acc, r) => acc + (r.analytics?.completionRatePercent || 80), 0) / totalReels) : 0,
    topReels: userReels.sort((a, b) => (b.viewsCount || 0) - (a.viewsCount || 0)).slice(0, 5)
  });
});

// GET /api/reels/:id
app.get('/api/reels/:id', (req, res) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  const currentUserId = token ? db.tokens[token] : undefined;

  const reel = (db.reels || []).find(r => r.id === req.params.id);
  if (!reel) return res.status(404).json({ error: 'Reel not found' });

  res.json(formatReelForUser(reel, currentUserId));
});

// POST /api/reels (Create Reel)
app.post('/api/reels', requireAuth, (req, res) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  const userId = db.tokens[token!];
  const user = db.users.find(u => u.id === userId)!;

  const {
    videoUrl,
    thumbnailUrl,
    caption,
    hashtags,
    mentions,
    location,
    category,
    visibility,
    allowComments,
    allowDuet,
    allowDownloads,
    duration,
    aspectRatio,
    rotation
  } = req.body;

  if (!videoUrl) {
    return res.status(400).json({ error: 'Video URL or file is required' });
  }

  const newReel: Reel = {
    id: 'r-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
    userId: user.id,
    userName: user.name,
    userAvatar: user.avatar,
    userVerified: user.verified,
    videoUrl,
    thumbnailUrl: thumbnailUrl || 'https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&q=80&w=400',
    caption: caption || '',
    hashtags: Array.isArray(hashtags) ? hashtags : (hashtags ? String(hashtags).split(',').map(s => s.trim().replace('#', '')).filter(Boolean) : []),
    mentions: Array.isArray(mentions) ? mentions : [],
    location: location || '',
    category: category || 'Entertainment',
    visibility: visibility || 'public',
    allowComments: allowComments !== false,
    allowDuet: allowDuet !== false,
    allowDownloads: allowDownloads !== false,
    likesCount: 0,
    commentsCount: 0,
    sharesCount: 0,
    savesCount: 0,
    viewsCount: 1,
    createdAt: new Date().toISOString(),
    duration: duration || 15,
    aspectRatio: aspectRatio || '9:16',
    rotation: rotation || 0,
    status: 'active',
    featured: false,
    pinned: false,
    comments: [],
    analytics: {
      watchTimeSeconds: 0,
      avgWatchDuration: 0,
      completionRatePercent: 100,
      reach: 1,
      impressions: 1
    }
  };

  db.reels.unshift(newReel);
  saveDatabase();

  res.json(formatReelForUser(newReel, userId));
});

// POST /api/reels/:id/like
app.post('/api/reels/:id/like', requireAuth, (req, res) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  const userId = db.tokens[token!];
  const user = db.users.find(u => u.id === userId)!;

  const reel = (db.reels || []).find(r => r.id === req.params.id);
  if (!reel) return res.status(404).json({ error: 'Reel not found' });

  db.bookmarks = db.bookmarks || [];
  const existingBookmarkIndex = db.bookmarks.findIndex(b => b.userId === userId && b.targetType === 'reel_like' && b.targetId === reel.id);

  let liked = false;
  if (existingBookmarkIndex >= 0) {
    db.bookmarks.splice(existingBookmarkIndex, 1);
    reel.likesCount = Math.max(0, (reel.likesCount || 0) - 1);
  } else {
    db.bookmarks.push({
      id: 'bm-' + Date.now(),
      userId,
      targetType: 'reel_like',
      targetId: reel.id,
      createdAt: new Date().toISOString()
    });
    reel.likesCount = (reel.likesCount || 0) + 1;
    liked = true;

    if (reel.userId !== userId) {
      sendSocialNotification(reel.userId, 'like', 'Reel Liked', \`\${user.name} liked your reel "\${reel.caption.substring(0, 30)}..."\`, userId, reel.id);
    }
  }

  saveDatabase();
  res.json({ success: true, liked, likesCount: reel.likesCount });
});

// POST /api/reels/:id/save (Bookmark)
app.post('/api/reels/:id/save', requireAuth, (req, res) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  const userId = db.tokens[token!];

  const reel = (db.reels || []).find(r => r.id === req.params.id);
  if (!reel) return res.status(404).json({ error: 'Reel not found' });

  db.bookmarks = db.bookmarks || [];
  const existingBookmarkIndex = db.bookmarks.findIndex(b => b.userId === userId && b.targetType === 'reel' && b.targetId === reel.id);

  let saved = false;
  if (existingBookmarkIndex >= 0) {
    db.bookmarks.splice(existingBookmarkIndex, 1);
    reel.savesCount = Math.max(0, (reel.savesCount || 0) - 1);
  } else {
    db.bookmarks.push({
      id: 'bm-' + Date.now(),
      userId,
      targetType: 'reel',
      targetId: reel.id,
      createdAt: new Date().toISOString()
    });
    reel.savesCount = (reel.savesCount || 0) + 1;
    saved = true;
  }

  saveDatabase();
  res.json({ success: true, saved, savesCount: reel.savesCount });
});

// POST /api/reels/:id/share
app.post('/api/reels/:id/share', (req, res) => {
  const reel = (db.reels || []).find(r => r.id === req.params.id);
  if (!reel) return res.status(404).json({ error: 'Reel not found' });

  reel.sharesCount = (reel.sharesCount || 0) + 1;
  saveDatabase();

  res.json({ success: true, sharesCount: reel.sharesCount });
});

// POST /api/reels/:id/view
app.post('/api/reels/:id/view', (req, res) => {
  const { watchTimeSeconds } = req.body;
  const reel = (db.reels || []).find(r => r.id === req.params.id);
  if (!reel) return res.status(404).json({ error: 'Reel not found' });

  reel.viewsCount = (reel.viewsCount || 0) + 1;
  if (!reel.analytics) {
    reel.analytics = { watchTimeSeconds: 0, avgWatchDuration: 0, completionRatePercent: 85, reach: 1, impressions: 1 };
  }
  if (watchTimeSeconds) {
    reel.analytics.watchTimeSeconds = (reel.analytics.watchTimeSeconds || 0) + Number(watchTimeSeconds);
    reel.analytics.avgWatchDuration = Math.round((reel.analytics.watchTimeSeconds / reel.viewsCount) * 10) / 10;
  }

  saveDatabase();
  res.json({ success: true, viewsCount: reel.viewsCount });
});

// GET /api/reels/:id/comments
app.get('/api/reels/:id/comments', (req, res) => {
  const reel = (db.reels || []).find(r => r.id === req.params.id);
  if (!reel) return res.status(404).json({ error: 'Reel not found' });

  res.json(reel.comments || []);
});

// POST /api/reels/:id/comments
app.post('/api/reels/:id/comments', requireAuth, (req, res) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  const userId = db.tokens[token!];
  const user = db.users.find(u => u.id === userId)!;

  const reel = (db.reels || []).find(r => r.id === req.params.id);
  if (!reel) return res.status(404).json({ error: 'Reel not found' });

  const { text, parentCommentId } = req.body;
  if (!text || !text.trim()) {
    return res.status(400).json({ error: 'Comment text is required' });
  }

  reel.comments = reel.comments || [];

  const newComment = {
    id: 'rc-' + Date.now() + '-' + Math.random().toString(36).substring(2, 5),
    reelId: reel.id,
    userId: user.id,
    userName: user.name,
    userAvatar: user.avatar,
    userRole: user.role,
    userVerified: user.verified,
    text: text.trim(),
    createdAt: new Date().toISOString(),
    likesCount: 0,
    parentCommentId
  };

  if (parentCommentId) {
    const parent = reel.comments.find(c => c.id === parentCommentId);
    if (parent) {
      parent.replies = parent.replies || [];
      parent.replies.push(newComment);
    } else {
      reel.comments.unshift(newComment);
    }
  } else {
    reel.comments.unshift(newComment);
  }

  reel.commentsCount = (reel.commentsCount || 0) + 1;

  if (reel.userId !== userId) {
    sendSocialNotification(reel.userId, 'comment', 'New Reel Comment', \`\${user.name} commented on your reel: "\${text.substring(0, 30)}..."\`, userId, reel.id);
  }

  saveDatabase();
  res.json(newComment);
});

// POST /api/reels/:id/comments/:commentId/like
app.post('/api/reels/:id/comments/:commentId/like', requireAuth, (req, res) => {
  const reel = (db.reels || []).find(r => r.id === req.params.id);
  if (!reel) return res.status(404).json({ error: 'Reel not found' });

  const comment = (reel.comments || []).find(c => c.id === req.params.commentId);
  if (!comment) return res.status(404).json({ error: 'Comment not found' });

  comment.likedByMe = !comment.likedByMe;
  comment.likesCount = comment.likedByMe ? (comment.likesCount || 0) + 1 : Math.max(0, (comment.likesCount || 0) - 1);

  saveDatabase();
  res.json({ success: true, comment });
});

// DELETE /api/reels/:id
app.delete('/api/reels/:id', requireAuth, (req, res) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  const userId = db.tokens[token!];
  const user = db.users.find(u => u.id === userId)!;

  const reelIndex = (db.reels || []).findIndex(r => r.id === req.params.id);
  if (reelIndex === -1) return res.status(404).json({ error: 'Reel not found' });

  const reel = db.reels[reelIndex];
  if (reel.userId !== userId && user.role !== 'admin' && user.role !== 'owner') {
    return res.status(403).json({ error: 'Unauthorized to delete this reel' });
  }

  db.reels.splice(reelIndex, 1);
  saveDatabase();

  res.json({ success: true, message: 'Reel deleted successfully' });
});

// ADMIN REELS MODERATION ENDPOINTS
app.get('/api/admin/reels', requireAuth, (req, res) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  const userId = db.tokens[token!];
  const user = db.users.find(u => u.id === userId)!;

  if (user.role !== 'admin' && user.role !== 'owner') {
    return res.status(403).json({ error: 'Admin access required' });
  }

  res.json(db.reels || []);
});

app.post('/api/admin/reels/:id/moderate', requireAuth, (req, res) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  const userId = db.tokens[token!];
  const user = db.users.find(u => u.id === userId)!;

  if (user.role !== 'admin' && user.role !== 'owner') {
    return res.status(403).json({ error: 'Admin access required' });
  }

  const reel = (db.reels || []).find(r => r.id === req.params.id);
  if (!reel) return res.status(404).json({ error: 'Reel not found' });

  const { action } = req.body; // 'approve' | 'reject' | 'feature' | 'pin' | 'delete'

  if (action === 'approve') reel.status = 'active';
  if (action === 'reject') reel.status = 'rejected';
  if (action === 'feature') reel.featured = !reel.featured;
  if (action === 'pin') reel.pinned = !reel.pinned;
  if (action === 'delete') {
    db.reels = db.reels.filter(r => r.id !== reel.id);
  }

  saveDatabase();
  res.json({ success: true, reel });
});
`;

if (serverContent.includes(oldReelsEndpointMarker)) {
  const index = serverContent.indexOf(oldReelsEndpointMarker);
  // Find where post endpoint ends
  const endOfOldEndpoints = serverContent.indexOf("// Interactions & Notifications Helper", index);
  if (endOfOldEndpoints !== -1) {
    serverContent = serverContent.substring(0, index) + newReelsEndpointsCode + "\n\n" + serverContent.substring(endOfOldEndpoints);
  }
}

fs.writeFileSync('server.ts', serverContent, 'utf8');
console.log('Successfully updated server.ts with SEED_REELS and Reel API endpoints');
