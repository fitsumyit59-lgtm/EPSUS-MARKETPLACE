import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { User, BirthdayWish } from '../types';
import { api } from '../services/api';

interface BirthdayUser {
  id: string;
  name: string;
  avatar: string;
  role: string;
  dob?: string;
  isBirthdayToday: boolean;
  daysUntilBirthday: number;
  wishesCount: number;
  giftsCount: number;
  mutualFriendsCount: number;
  dormLocation?: { block: string; building: string; room: string };
}

interface CommunityBirthdayHubProps {
  currentUser: User | null;
  onNavigateToProfile?: (userId: string) => void;
}

export const CommunityBirthdayHub: React.FC<CommunityBirthdayHubProps> = ({
  currentUser,
  onNavigateToProfile,
}) => {
  const [todayBirthdays, setTodayBirthdays] = useState<BirthdayUser[]>([]);
  const [upcomingBirthdays, setUpcomingBirthdays] = useState<BirthdayUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUserForWish, setSelectedUserForWish] = useState<BirthdayUser | null>(null);

  // Form state inside Wish Modal
  const [wishText, setWishText] = useState('');
  const [selectedEmoji, setSelectedEmoji] = useState('🎂');
  const [selectedGiftType, setSelectedGiftType] = useState<string | null>('cake');
  const [giftMessage, setGiftMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sendSuccess, setSendSuccess] = useState(false);
  const [activeTab, setActiveTab] = useState<'today' | 'upcoming'>('today');

  useEffect(() => {
    loadBirthdays();
  }, []);

  const loadBirthdays = async () => {
    setLoading(true);
    try {
      const [todayData, upcomingData] = await Promise.all([
        api.getTodayBirthdays(),
        api.getUpcomingBirthdays(),
      ]);
      setTodayBirthdays(todayData || []);
      setUpcomingBirthdays(upcomingData || []);
    } catch (err) {
      console.error('Failed to load community birthdays:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSendWishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserForWish || !currentUser) return;
    setIsSending(true);
    setSendSuccess(false);

    try {
      await api.sendBirthdayWish(selectedUserForWish.id, {
        text: wishText || 'Happy Birthday! 🎉',
        emojiReaction: selectedEmoji,
        giftType: selectedGiftType || undefined,
        giftMessage: giftMessage || wishText || 'Wishing you the best on your birthday!',
      });
      setSendSuccess(true);
      setTimeout(() => {
        setSelectedUserForWish(null);
        setWishText('');
        setGiftMessage('');
        setSendSuccess(false);
        loadBirthdays();
      }, 1500);
    } catch (err) {
      console.error('Failed to send wish:', err);
    } finally {
      setIsSending(false);
    }
  };

  const giftOptions = [
    { type: 'cake', name: 'Birthday Cake', icon: '🎂', desc: 'Delicious multi-tier cake' },
    { type: 'champagne', name: 'Champagne', icon: '🍾', desc: 'Celebration toast' },
    { type: 'balloons', name: 'Party Balloons', icon: '🎈', desc: 'Colorful fiesta balloons' },
    { type: 'crown', name: 'Royal Crown', icon: '👑', desc: 'Day-long profile crown' },
    { type: 'star', name: 'Golden Star', icon: '⭐', desc: 'Campus celebrity badge' },
    { type: 'giftbox', name: 'Mystery Gift Box', icon: '🎁', desc: 'Surprise virtual item' },
  ];

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 sm:p-6 space-y-6 shadow-xl">
      {/* Header Banner */}
      <div className="relative overflow-hidden bg-gradient-to-r from-amber-950/60 via-purple-950/60 to-pink-950/60 border border-amber-500/30 rounded-2xl p-5 sm:p-6 text-left">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-400 tracking-wider uppercase">
              <span className="text-base">🎂</span> Community Signature Experience
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-zinc-100">
              Campus Birthday Ecosystem
            </h2>
            <p className="text-xs sm:text-sm text-zinc-300 max-w-lg">
              Celebrate student birthdays, send personalized wishes & virtual gifts, and leave lasting memories on your friends' birthday walls!
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('today')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'today'
                  ? 'bg-amber-500 text-zinc-950 shadow-lg shadow-amber-500/20'
                  : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
              }`}
            >
              <span>🎉 Today</span>
              <span className="ml-1 bg-zinc-950/40 px-1.5 py-0.5 rounded-full text-[10px]">
                {todayBirthdays.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('upcoming')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'upcoming'
                  ? 'bg-amber-500 text-zinc-950 shadow-lg shadow-amber-500/20'
                  : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
              }`}
            >
              <span>📅 Upcoming</span>
              <span className="ml-1 bg-zinc-950/40 px-1.5 py-0.5 rounded-full text-[10px]">
                {upcomingBirthdays.length}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Sections */}
      {loading ? (
        <div className="py-12 text-center space-y-3">
          <span className="material-symbols-outlined text-3xl text-amber-400 animate-spin">
            sync
          </span>
          <p className="text-xs text-zinc-400">Loading campus birthday calendar...</p>
        </div>
      ) : activeTab === 'today' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-amber-300 flex items-center gap-2">
              <span>🎉</span> Today's Birthdays ({todayBirthdays.length})
            </h3>
            <span className="text-xs text-zinc-400">Real-time celebration active</span>
          </div>

          {todayBirthdays.length === 0 ? (
            <div className="text-center py-10 bg-zinc-950/50 border border-zinc-800/80 rounded-2xl p-6">
              <span className="text-3xl">🎈</span>
              <h4 className="text-sm font-bold text-zinc-200 mt-2">No Birthdays Today</h4>
              <p className="text-xs text-zinc-400 mt-1">
                Check the "Upcoming" tab to see birthdays arriving this week!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {todayBirthdays.map((bUser) => (
                <motion.div
                  key={bUser.id}
                  whileHover={{ y: -2 }}
                  className="bg-zinc-950 border border-amber-500/40 hover:border-amber-400/80 rounded-2xl p-4 shadow-lg flex flex-col justify-between transition-all relative overflow-hidden group"
                >
                  <div className="absolute top-0 right-0 bg-gradient-to-l from-amber-500/20 to-transparent p-2 rounded-bl-xl text-[10px] font-bold text-amber-300 flex items-center gap-1">
                    👑 Birthday Royalty
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="relative shrink-0">
                      <img
                        src={bUser.avatar}
                        alt={bUser.name}
                        className="w-14 h-14 rounded-full object-cover border-2 border-amber-400 shadow-md"
                      />
                      <span className="absolute -bottom-1 -right-1 text-sm">🎂</span>
                    </div>

                    <div className="space-y-1 min-w-0 flex-1">
                      <h4
                        onClick={() => onNavigateToProfile && onNavigateToProfile(bUser.id)}
                        className="text-sm font-bold text-zinc-100 hover:text-amber-300 truncate cursor-pointer transition-colors"
                      >
                        {bUser.name}
                      </h4>
                      <div className="text-[11px] text-zinc-400 flex items-center gap-2">
                        <span className="capitalize">{bUser.role}</span>
                        <span>•</span>
                        <span>{bUser.dormLocation?.block || 'Campus'}</span>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-amber-300/90 font-medium pt-1">
                        <span>💌 {bUser.wishesCount} Wishes</span>
                        <span>🎁 {bUser.giftsCount} Gifts</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onNavigateToProfile && onNavigateToProfile(bUser.id)}
                      className="px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-xl text-xs font-semibold transition-all border border-zinc-700/80"
                    >
                      View Wall
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedUserForWish(bUser)}
                      className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 rounded-xl text-xs font-bold transition-all shadow-md shadow-amber-500/20 flex items-center gap-1"
                    >
                      <span>🎁 Wish & Gift</span>
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-amber-300 flex items-center gap-2">
              <span>📅</span> Upcoming Birthdays ({upcomingBirthdays.length})
            </h3>
            <span className="text-xs text-zinc-400">Next 30 days</span>
          </div>

          {upcomingBirthdays.length === 0 ? (
            <div className="text-center py-10 bg-zinc-950/50 border border-zinc-800/80 rounded-2xl p-6">
              <span className="text-3xl">🗓️</span>
              <h4 className="text-sm font-bold text-zinc-200 mt-2">No Upcoming Birthdays</h4>
              <p className="text-xs text-zinc-400 mt-1">No friends have birthdays in the next 30 days.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {upcomingBirthdays.map((bUser) => (
                <div
                  key={bUser.id}
                  className="bg-zinc-950 border border-zinc-800 hover:border-zinc-700 rounded-2xl p-4 flex items-center justify-between gap-3 transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={bUser.avatar}
                      alt={bUser.name}
                      className="w-12 h-12 rounded-full object-cover border border-zinc-700"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <h4
                        onClick={() => onNavigateToProfile && onNavigateToProfile(bUser.id)}
                        className="text-xs font-bold text-zinc-200 hover:text-amber-300 truncate cursor-pointer"
                      >
                        {bUser.name}
                      </h4>
                      <p className="text-[10px] text-zinc-400 capitalize">{bUser.role}</p>
                      <span className="inline-block bg-amber-500/10 text-amber-300 text-[10px] font-bold px-2 py-0.5 rounded-full border border-amber-500/20">
                        In {bUser.daysUntilBirthday} {bUser.daysUntilBirthday === 1 ? 'day' : 'days'}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedUserForWish(bUser)}
                    className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-xs font-semibold shrink-0 transition-all border border-zinc-700"
                  >
                    Send Early Wish
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Wish & Gift Composer Modal */}
      {selectedUserForWish && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-md bg-zinc-900 border border-amber-500/40 rounded-3xl p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto"
          >
            <button
              onClick={() => setSelectedUserForWish(null)}
              className="absolute top-4 right-4 text-zinc-400 hover:text-white"
            >
              <span className="material-symbols-outlined text-xl">close</span>
            </button>

            <div className="flex items-center gap-3 mb-4">
              <img
                src={selectedUserForWish.avatar}
                alt={selectedUserForWish.name}
                className="w-12 h-12 rounded-full object-cover border-2 border-amber-400"
              />
              <div>
                <h3 className="text-base font-bold text-zinc-100">
                  Send Birthday Wish to {selectedUserForWish.name}
                </h3>
                <p className="text-xs text-amber-400">
                  {selectedUserForWish.isBirthdayToday ? '🎉 Celebrating Today!' : `In ${selectedUserForWish.daysUntilBirthday} days`}
                </p>
              </div>
            </div>

            {sendSuccess ? (
              <div className="py-8 text-center space-y-3 bg-emerald-950/40 border border-emerald-500/40 rounded-2xl p-4">
                <span className="text-4xl">🎉</span>
                <h4 className="text-base font-bold text-emerald-300">Birthday Wish & Gift Sent!</h4>
                <p className="text-xs text-zinc-300">
                  Your wish has been posted to {selectedUserForWish.name}'s Birthday Wall!
                </p>
              </div>
            ) : (
              <form onSubmit={handleSendWishSubmit} className="space-y-4">
                {/* Emoji Reaction Selector */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Select Celebration Emoji
                  </label>
                  <div className="flex items-center gap-2">
                    {['🎂', '🍾', '🥳', '👑', '🎈', '✨', '💖'].map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => setSelectedEmoji(emoji)}
                        className={`text-xl p-2 rounded-xl transition-all ${
                          selectedEmoji === emoji ? 'bg-amber-500/20 border-2 border-amber-400 scale-110' : 'bg-zinc-800 hover:bg-zinc-700'
                        }`}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Digital Gift Picker */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Attach Digital Gift (Free)
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {giftOptions.map((g) => (
                      <button
                        key={g.type}
                        type="button"
                        onClick={() => setSelectedGiftType(selectedGiftType === g.type ? null : g.type)}
                        className={`p-2.5 rounded-xl border text-center transition-all ${
                          selectedGiftType === g.type
                            ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                            : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700 text-zinc-300'
                        }`}
                      >
                        <div className="text-2xl">{g.icon}</div>
                        <div className="text-[11px] font-bold mt-1 truncate">{g.name}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Wish Message */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">
                    Your Birthday Wish Message
                  </label>
                  <textarea
                    rows={3}
                    value={wishText}
                    onChange={(e) => setWishText(e.target.value)}
                    placeholder={`Write something special for ${selectedUserForWish.name}...`}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-amber-400 resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSending}
                  className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black rounded-xl text-xs transition-all shadow-lg flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isSending ? (
                    <>
                      <span className="material-symbols-outlined text-base animate-spin">sync</span>
                      Sending Wish...
                    </>
                  ) : (
                    <>
                      <span className="text-base">🚀</span>
                      Post Wish & Deliver Virtual Gift
                    </>
                  )}
                </button>
              </form>
            )}
          </motion.div>
        </div>
      )}
    </div>
  );
};
