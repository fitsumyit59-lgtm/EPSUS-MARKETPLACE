import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { User, BirthdayWish, BirthdayAchievement, BirthdayPrivacySettings } from '../types';
import { api } from '../services/api';

interface BirthdayWallProps {
  userId: string;
  currentUser: User | null;
  onRefreshUser?: () => void;
}

export const BirthdayWall: React.FC<BirthdayWallProps> = ({
  userId,
  currentUser,
  onRefreshUser,
}) => {
  const [profileUser, setProfileUser] = useState<User | null>(null);
  const [isBirthdayToday, setIsBirthdayToday] = useState(false);
  const [daysUntilBirthday, setDaysUntilBirthday] = useState<number>(999);
  const [wishes, setWishes] = useState<BirthdayWish[]>([]);
  const [achievements, setAchievements] = useState<BirthdayAchievement[]>([]);
  const [privacy, setPrivacy] = useState<BirthdayPrivacySettings | null>(null);
  const [loading, setLoading] = useState(true);

  // New wish state
  const [newWishText, setNewWishText] = useState('');
  const [selectedEmoji, setSelectedEmoji] = useState('🎂');
  const [giftType, setGiftType] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Owner settings modal state
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [editVisibility, setEditVisibility] = useState<'public' | 'friends' | 'private'>('public');
  const [editShowBirthYear, setEditShowBirthYear] = useState(false);
  const [isSavingPrivacy, setIsSavingPrivacy] = useState(false);

  // Owner Analytics drawer state
  const [showAnalyticsDrawer, setShowAnalyticsDrawer] = useState(false);
  const [analytics, setAnalytics] = useState<any>(null);

  const isOwner = currentUser?.id === userId;

  useEffect(() => {
    loadWallData();
  }, [userId]);

  const loadWallData = async () => {
    setLoading(true);
    try {
      const res = await api.getBirthdayWall(userId);
      setProfileUser(res.user);
      setIsBirthdayToday(res.isBirthdayToday);
      setDaysUntilBirthday(res.daysUntilBirthday);
      setWishes(res.wishes || []);
      setAchievements(res.achievements || []);
      setPrivacy(res.privacy);
      setEditVisibility(res.privacy?.visibility || 'public');
      setEditShowBirthYear(res.privacy?.showBirthYear || false);

      if (currentUser?.id === userId) {
        const memRes = await api.getBirthdayMemories();
        setAnalytics(memRes.analytics);
      }
    } catch (err) {
      console.error('Failed to load birthday wall:', err);
    } finally {
      setLoading(false);
    }
  };

  const handlePostWish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !newWishText.trim()) return;
    setIsSubmitting(true);
    try {
      await api.sendBirthdayWish(userId, {
        text: newWishText,
        emojiReaction: selectedEmoji,
        giftType: giftType || undefined,
      });
      setNewWishText('');
      setGiftType(null);
      loadWallData();
    } catch (err) {
      console.error('Failed to post wish:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLikeWish = async (wishId: string) => {
    try {
      const res = await api.likeBirthdayWish(wishId);
      setWishes((prev) =>
        prev.map((w) =>
          w.id === wishId
            ? { ...w, likesCount: res.likesCount, likedByMe: res.liked }
            : w
        )
      );
    } catch (err) {
      console.error('Failed to like wish:', err);
    }
  };

  const handleSavePrivacySettings = async () => {
    setIsSavingPrivacy(true);
    try {
      await api.updateBirthdaySettings({
        showBirthYear: editShowBirthYear,
        birthdayVisibility: editVisibility,
        birthdayPrivacySettings: {
          showBirthYear: editShowBirthYear,
          visibility: editVisibility,
          allowWishes: true,
          allowComments: true,
          notifyFriends: true,
          autoPostBirthday: true,
        },
      });
      setShowPrivacyModal(false);
      loadWallData();
      if (onRefreshUser) onRefreshUser();
    } catch (err) {
      console.error('Failed to save privacy settings:', err);
    } finally {
      setIsSavingPrivacy(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-8 text-center space-y-3">
        <span className="material-symbols-outlined text-3xl text-amber-400 animate-spin">
          sync
        </span>
        <p className="text-xs text-zinc-400">Loading Birthday Wall...</p>
      </div>
    );
  }

  if (!profileUser) {
    return (
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-center text-zinc-400 text-xs">
        User profile not found.
      </div>
    );
  }

  const giftsCount = wishes.filter((w) => w.gift).length;

  return (
    <div className="space-y-6">
      {/* Top Banner Status Card */}
      <div className="relative overflow-hidden bg-zinc-950 border border-zinc-800 rounded-3xl p-6 text-left shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-4">
            <div className="relative shrink-0">
              <img
                src={profileUser.avatar}
                alt={profileUser.name}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover border-4 border-emerald-500 shadow-lg"
              />
              {isBirthdayToday && (
                <div className="absolute -top-3 -right-1 text-2xl animate-bounce">👑</div>
              )}
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-black text-zinc-100">
                  {profileUser.name}'s Birthday Wall
                </h2>
                {isBirthdayToday && (
                  <span className="bg-emerald-500 text-zinc-950 text-[10px] font-black uppercase px-2 py-0.5 rounded-full border border-emerald-300">
                    Celebrating Today!
                  </span>
                )}
              </div>

              <p className="text-xs text-emerald-400 font-medium flex items-center gap-2">
                {isBirthdayToday ? (
                   <span>🎉 Wish {profileUser.name.split(' ')[0]} an unforgettable birthday!</span>
                ) : (
                  <span>🎂 Birthday in {daysUntilBirthday} {daysUntilBirthday === 1 ? 'day' : 'days'}</span>
                )}
              </p>

              <div className="flex items-center gap-3 text-xs text-zinc-300 font-semibold pt-1">
                <span className="flex items-center gap-1">
                  <span className="text-emerald-500 text-[16px]">💌</span> {wishes.length} Wishes
                </span>
                <span className="flex items-center gap-1">
                  <span className="text-emerald-500 text-[16px]">🎁</span> {giftsCount} Virtual Gifts
                </span>
              </div>
            </div>
          </div>

          {/* Owner Quick Action Controls */}
          {isOwner && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowAnalyticsDrawer(true)}
                className="px-3.5 py-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">analytics</span>
                <span>Birthday Insights</span>
              </button>

              <button
                type="button"
                onClick={() => setShowPrivacyModal(true)}
                className="p-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl transition-all border border-zinc-700"
                title="Birthday Privacy Settings"
              >
                <span className="material-symbols-outlined text-[18px]">settings</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Unlocked Achievements Showcase */}
      {achievements.length > 0 && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-3">
          <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
            <span>🏆</span> Birthday Achievements & Badges
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {achievements.map((ach) => (
              <div
                key={ach.id}
                className="bg-zinc-950 border border-zinc-800 p-3 rounded-xl flex items-center gap-3 hover:border-emerald-500/30 transition-colors"
              >
                <span className="text-2xl">{ach.icon}</span>
                <div className="min-w-0">
                  <h4 className="text-xs font-bold text-zinc-100 truncate">{ach.title}</h4>
                  <p className="text-[10px] text-zinc-400 truncate">{ach.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Post a Wish Box */}
      {currentUser && (
        <form onSubmit={handlePostWish} className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-3 shadow-md">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-zinc-200 uppercase tracking-wider flex items-center gap-1.5">
              <span>✍️</span> Leave a Wish for {profileUser.name.split(' ')[0]}
            </h3>
            <div className="flex items-center gap-1">
              {['🎂', '🥳', '🍾', '👑', '🎈', '💖'].map((e) => (
                <button
                  key={e}
                  type="button"
                  onClick={() => setSelectedEmoji(e)}
                  className={`text-sm p-1 rounded-lg transition-all ${
                    selectedEmoji === e ? 'bg-emerald-500/20 border border-emerald-400 scale-110' : 'hover:bg-zinc-800'
                  }`}
                >
                  {e}
                </button>
              ))}
            </div>
          </div>

          <textarea
            rows={2}
            value={newWishText}
            onChange={(e) => setNewWishText(e.target.value)}
            placeholder={`Write your birthday message... ${selectedEmoji}`}
            required
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500 resize-none"
          />

          {/* Quick Gift Toggle */}
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1 overflow-x-auto py-1">
              <span className="text-[11px] text-zinc-400 mr-1">Attach Gift:</span>
              {[
                { type: 'cake', icon: '🎂', label: 'Cake' },
                { type: 'champagne', icon: '🍾', label: 'Bubbly' },
                { type: 'crown', icon: '👑', label: 'Crown' },
                { type: 'giftbox', icon: '🎁', label: 'Mystery Box' },
              ].map((g) => (
                <button
                  key={g.type}
                  type="button"
                  onClick={() => setGiftType(giftType === g.type ? null : g.type)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
                    giftType === g.type
                      ? 'bg-emerald-600 text-white font-bold'
                      : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                  }`}
                >
                  <span>{g.icon}</span>
                  <span>{g.label}</span>
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={isSubmitting || !newWishText.trim()}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-xl text-xs transition-all shadow-md shrink-0 disabled:opacity-50"
            >
              {isSubmitting ? 'Posting...' : 'Post Wish'}
            </button>
          </div>
        </form>
      )}

      {/* Wishes List Feed */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
          Birthday Wishes & Messages ({wishes.length})
        </h3>

        {wishes.length === 0 ? (
          <div className="text-center py-10 bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
            <span className="text-3xl">💌</span>
            <h4 className="text-sm font-bold text-zinc-200 mt-2">No Wishes Yet</h4>
            <p className="text-xs text-zinc-400 mt-1">Be the first to wish {profileUser.name} a Happy Birthday!</p>
          </div>
        ) : (
          <div className="space-y-3">
            {wishes.map((wish) => (
              <div
                key={wish.id}
                className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 space-y-3 shadow-md"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={wish.senderAvatar}
                      alt={wish.senderName}
                      className="w-10 h-10 rounded-full object-cover border border-zinc-700"
                    />
                    <div>
                      <h4 className="text-xs font-bold text-zinc-200">{wish.senderName}</h4>
                      <p className="text-[10px] text-zinc-400">
                        {new Date(wish.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>

                  {wish.emojiReaction && (
                    <span className="text-2xl">{wish.emojiReaction}</span>
                  )}
                </div>

                <p className="text-xs text-zinc-200 leading-relaxed">{wish.text}</p>

                {/* Virtual Gift Card Attachment */}
                {wish.gift && (
                  <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 flex items-center gap-3">
                    <span className="text-3xl">{wish.gift.icon}</span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-emerald-400">
                        Sent Virtual Gift: {wish.gift.name}
                      </div>
                      <div className="text-[11px] text-zinc-300 italic">
                        "{wish.gift.message || 'Happy Birthday!'}"
                      </div>
                    </div>
                  </div>
                )}

                {/* Voice Note Simulation */}
                {wish.voiceNoteUrl && (
                  <div className="bg-zinc-950 border border-zinc-800 p-2.5 rounded-xl flex items-center gap-3 text-xs text-amber-300">
                    <span className="material-symbols-outlined">graphic_eq</span>
                    <span>Voice Message ({wish.voiceDuration || 5}s)</span>
                    <audio controls src={wish.voiceNoteUrl} className="h-6 w-48 ml-auto" />
                  </div>
                )}

                {/* Footer Likes */}
                <div className="flex items-center justify-between pt-2 border-t border-zinc-800/60 text-xs">
                  <button
                    type="button"
                    onClick={() => handleLikeWish(wish.id)}
                    className={`flex items-center gap-1 font-semibold transition-all ${
                      wish.likedByMe ? 'text-pink-400' : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[16px]">
                      {wish.likedByMe ? 'favorite' : 'favorite_border'}
                    </span>
                    <span>{wish.likesCount || 0}</span>
                  </button>

                  <span className="text-[10px] text-zinc-500">EUS Birthday Wall</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Privacy Settings Modal */}
      {showPrivacyModal && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-3xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-zinc-100 flex items-center gap-2">
                <span className="material-symbols-outlined text-emerald-400">lock</span>
                Birthday Privacy Settings
              </h3>
              <button onClick={() => setShowPrivacyModal(false)} className="text-zinc-400 hover:text-white">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="space-y-3 text-xs text-zinc-300">
              <div>
                <label className="block font-semibold mb-1">Birthday Visibility</label>
                <select
                  value={editVisibility}
                  onChange={(e) => setEditVisibility(e.target.value as any)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-2.5 text-xs text-zinc-100"
                >
                  <option value="public">🌍 Public (Visible to all students)</option>
                  <option value="friends">👥 Friends Only</option>
                  <option value="private">🔒 Private (Me Only)</option>
                </select>
              </div>

              <div className="flex items-center justify-between bg-zinc-950 p-3 rounded-xl border border-zinc-800">
                <span>Display Birth Year on Profile</span>
                <input
                  type="checkbox"
                  checked={editShowBirthYear}
                  onChange={(e) => setEditShowBirthYear(e.target.checked)}
                  className="w-4 h-4 accent-emerald-500 rounded"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleSavePrivacySettings}
              disabled={isSavingPrivacy}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition-all shadow-md"
            >
              {isSavingPrivacy ? 'Saving...' : 'Save Privacy Settings'}
            </button>
          </div>
        </div>
      )}

      {/* Analytics Insights Drawer */}
      {showAnalyticsDrawer && analytics && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md bg-zinc-900 border border-amber-500/40 rounded-3xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-emerald-400 flex items-center gap-2">
                <span className="material-symbols-outlined">analytics</span>
                Birthday Analytics & Memories
              </h3>
              <button onClick={() => setShowAnalyticsDrawer(false)} className="text-zinc-400 hover:text-white">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="bg-zinc-950 border border-zinc-800 p-3 rounded-2xl">
                <div className="text-2xl font-black text-emerald-400">{analytics.wishesReceived}</div>
                <div className="text-[10px] text-zinc-400 mt-0.5">Wishes Received</div>
              </div>

              <div className="bg-zinc-950 border border-zinc-800 p-3 rounded-2xl">
                <div className="text-2xl font-black text-emerald-400">{analytics.giftsCount}</div>
                <div className="text-[10px] text-zinc-400 mt-0.5">Virtual Gifts</div>
              </div>

              <div className="bg-zinc-950 border border-zinc-800 p-3 rounded-2xl">
                <div className="text-2xl font-black text-emerald-400">{analytics.profileVisitorsCount}</div>
                <div className="text-[10px] text-zinc-400 mt-0.5">Birthday Profile Visitors</div>
              </div>

              <div className="bg-zinc-950 border border-zinc-800 p-3 rounded-2xl">
                <div className="text-2xl font-black text-emerald-400">{analytics.reactionsCount}</div>
                <div className="text-[10px] text-zinc-400 mt-0.5">Reactions & Likes</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowAnalyticsDrawer(false)}
              className="w-full py-2.5 bg-zinc-800 text-zinc-200 font-bold rounded-xl text-xs"
            >
              Close Insights
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
