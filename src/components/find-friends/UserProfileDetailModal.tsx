import React, { useState } from 'react';
import {
  X,
  Sparkles,
  GraduationCap,
  MapPin,
  Mic,
  Volume2,
  Play,
  Pause,
  BadgeCheck,
  Heart,
  UserPlus,
  MessageSquare,
  ShieldAlert,
  Award,
  BookOpen,
  Target,
  Smile,
  Globe,
  Check,
  Zap,
  Star,
  Flame,
  UserCheck
} from 'lucide-react';
import { FindFriendsProfile } from '../../types';

interface UserProfileDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: FindFriendsProfile | null;
  compatibilityScore?: number;
  matchReasons?: string[];
  isFriend?: boolean;
  requestStatus?: 'pending' | 'accepted' | 'declined' | null;
  isOutgoingRequest?: boolean;
  onSendRequest: (targetUserId: string, msg?: string) => Promise<void>;
  onOpenChat: (userId: string, name: string) => void;
  onBlockUser: (targetUserId: string) => Promise<void>;
  onReportUser: (targetUserId: string, reason: string) => Promise<void>;
}

export const UserProfileDetailModal: React.FC<UserProfileDetailModalProps> = ({
  isOpen,
  onClose,
  profile,
  compatibilityScore = 88,
  matchReasons = [],
  isFriend = false,
  requestStatus = null,
  isOutgoingRequest = false,
  onSendRequest,
  onOpenChat,
  onBlockUser,
  onReportUser,
}) => {
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [customMsg, setCustomMsg] = useState('');
  const [showMsgBox, setShowMsgBox] = useState(false);
  const [sendingReq, setSendingReq] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('Inappropriate content or spam');

  if (!isOpen || !profile) return null;

  const photos = profile.photos && profile.photos.length > 0 ? profile.photos : [profile.avatar];

  const handleToggleVoiceAudio = () => {
    setIsPlayingAudio(!isPlayingAudio);
    if (!isPlayingAudio) {
      setTimeout(() => setIsPlayingAudio(false), 8000);
    }
  };

  const handleSendRequestClick = async () => {
    setSendingReq(true);
    try {
      await onSendRequest(profile.userId, customMsg);
      setShowMsgBox(false);
    } catch (e) {
      console.error(e);
    } finally {
      setSendingReq(false);
    }
  };

  const handleReportSubmit = async () => {
    await onReportUser(profile.userId, reportReason);
    setShowReportModal(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-neutral-900 border border-neutral-800 rounded-3xl shadow-2xl overflow-hidden my-6">
        {/* Top bar with close button */}
        <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
          <button
            onClick={() => setShowReportModal(true)}
            title="Report or Block"
            className="w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 text-neutral-400 hover:text-red-400 backdrop-blur-md flex items-center justify-center transition-colors border border-white/10"
          >
            <ShieldAlert className="w-5 h-5" />
          </button>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 text-white backdrop-blur-md flex items-center justify-center transition-colors border border-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Header Photo Carousel */}
        <div className="relative h-72 md:h-80 w-full bg-neutral-950 overflow-hidden group">
          <img
            src={photos[activePhotoIdx] || profile.avatar}
            alt={profile.displayName}
            className="w-full h-full object-cover object-center transition-all duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-neutral-900 via-neutral-900/40 to-transparent" />

          {/* Photos Switcher Thumbnails */}
          {photos.length > 1 && (
            <div className="absolute bottom-4 right-4 flex gap-1.5 z-10 bg-black/50 p-1.5 rounded-2xl backdrop-blur-md border border-white/10">
              {photos.map((p, idx) => (
                <button
                  key={idx}
                  onClick={() => setActivePhotoIdx(idx)}
                  className={`w-9 h-9 rounded-xl overflow-hidden border-2 transition-all ${
                    activePhotoIdx === idx ? 'border-emerald-500 scale-105' : 'border-transparent opacity-60 hover:opacity-100'
                  }`}
                >
                  <img src={p} alt="thumb" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* Compatibility Pill & Online badge */}
          <div className="absolute bottom-4 left-6 z-10 flex flex-wrap items-center gap-2">
            <div className="bg-emerald-500 text-black font-black text-xs px-3 py-1.5 rounded-full flex items-center gap-1.5 shadow-lg shadow-emerald-500/20">
              <Sparkles className="w-4 h-4" /> {compatibilityScore}% Match
            </div>
            {profile.isOnline && (
              <span className="bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 text-xs px-3 py-1 rounded-full font-semibold flex items-center gap-1.5 backdrop-blur-md">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> Online Now
              </span>
            )}
            {profile.verified && (
              <span className="bg-blue-500/20 border border-blue-500/40 text-blue-400 text-xs px-3 py-1 rounded-full font-semibold flex items-center gap-1 backdrop-blur-md">
                <BadgeCheck className="w-4 h-4" /> Verified Student
              </span>
            )}
          </div>
        </div>

        {/* Profile Details Body */}
        <div className="p-6 md:p-8 space-y-6 max-h-[60vh] overflow-y-auto">
          {/* Main Title & Basic Metadata */}
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl md:text-3xl font-extrabold text-white">{profile.displayName}</h1>
              {profile.age && !profile.privacy?.hideAge && (
                <span className="text-xl text-neutral-400 font-medium">, {profile.age}</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-y-2 gap-x-4 text-xs md:text-sm text-neutral-300 mt-2">
              <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
                <GraduationCap className="w-4 h-4" /> {profile.university}
              </span>
              <span className="text-neutral-600">•</span>
              <span>{profile.department} ({profile.academicYear})</span>
              {profile.campus && (
                <>
                  <span className="text-neutral-600">•</span>
                  <span className="flex items-center gap-1 text-neutral-400">
                    <MapPin className="w-3.5 h-3.5 text-neutral-400" /> {profile.campus}
                  </span>
                </>
              )}
            </div>

            {profile.languages && profile.languages.length > 0 && (
              <div className="flex items-center gap-2 text-xs text-neutral-400 mt-2">
                <Globe className="w-3.5 h-3.5 text-neutral-500" /> Speaks: {profile.languages.join(', ')}
              </div>
            )}
          </div>

          {/* Match Reasons Banner */}
          {matchReasons.length > 0 && (
            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-4 space-y-2">
              <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                <Zap className="w-4 h-4" /> Why you matched
              </h4>
              <ul className="space-y-1 text-xs text-neutral-200">
                {matchReasons.map((reason, idx) => (
                  <li key={idx} className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    {reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Voice Intro Player */}
          {profile.voiceIntroUrl && (
            <div className="bg-purple-900/20 border border-purple-500/30 rounded-2xl p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <button
                  onClick={handleToggleVoiceAudio}
                  className="w-11 h-11 rounded-2xl bg-purple-600 hover:bg-purple-500 text-white flex items-center justify-center transition-all shadow-lg shadow-purple-600/30"
                >
                  {isPlayingAudio ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                </button>
                <div>
                  <h4 className="text-xs font-bold text-purple-300 uppercase tracking-wider flex items-center gap-1">
                    <Volume2 className="w-3.5 h-3.5" /> Voice Greeting
                  </h4>
                  <p className="text-xs text-neutral-300 font-medium">Listen to {profile.displayName}'s voice intro</p>
                </div>
              </div>

              {isPlayingAudio && (
                <div className="flex items-center gap-1 px-3 py-1 bg-purple-500/20 rounded-full border border-purple-500/40 text-purple-300 text-xs animate-pulse">
                  Playing... 🎵
                </div>
              )}
            </div>
          )}

          {/* Bio */}
          {profile.bio && (
            <div>
              <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-2">About Me</h3>
              <p className="text-sm text-neutral-200 leading-relaxed bg-neutral-800/40 p-4 rounded-2xl border border-neutral-800">
                {profile.bio}
              </p>
            </div>
          )}

          {/* What I'm Looking For */}
          {profile.lookingFor && profile.lookingFor.length > 0 && (
            <div>
              <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Target className="w-4 h-4 text-emerald-400" /> What {profile.displayName} is Looking For
              </h3>
              <div className="flex flex-wrap gap-2">
                {profile.lookingFor.map((g) => (
                  <span
                    key={g}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold"
                  >
                    {g}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Interests & Personality */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {profile.interests && profile.interests.length > 0 && (
              <div>
                <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-amber-400" /> Interests
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {profile.interests.map((i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-lg bg-neutral-800 text-neutral-200 text-xs font-medium border border-neutral-700"
                    >
                      {i}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {profile.personality && profile.personality.length > 0 && (
              <div>
                <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Smile className="w-4 h-4 text-purple-400" /> Personality & Vibe
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {profile.personality.map((p) => (
                    <span
                      key={p}
                      className="px-2.5 py-1 rounded-lg bg-purple-950/40 text-purple-300 text-xs font-medium border border-purple-800/50"
                    >
                      {p}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Personal Goals / Aspirations */}
          {profile.personalGoals && profile.personalGoals.length > 0 && (
            <div>
              <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Flame className="w-4 h-4 text-indigo-400" /> Personal Goals & Aspirations
              </h3>
              <div className="flex flex-wrap gap-2">
                {profile.personalGoals.map((pg) => (
                  <span
                    key={pg}
                    className="px-3 py-1 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs font-medium"
                  >
                    🎯 {pg}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Badges & Achievements */}
          {profile.badges && profile.badges.length > 0 && (
            <div>
              <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Award className="w-4 h-4 text-amber-400" /> Badges & Recognition
              </h3>
              <div className="flex flex-wrap gap-2">
                {profile.badges.map((b) => (
                  <span
                    key={b}
                    className="px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-bold flex items-center gap-1"
                  >
                    <Star className="w-3.5 h-3.5" /> {b}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Modal Action Bar */}
        <div className="p-6 border-t border-neutral-800 bg-neutral-900/90 flex flex-col gap-3">
          {showMsgBox ? (
            <div className="space-y-3 animate-fadeIn">
              <textarea
                rows={2}
                value={customMsg}
                onChange={(e) => setCustomMsg(e.target.value)}
                placeholder={`Write a friendly greeting to ${profile.displayName}...`}
                className="w-full bg-neutral-800 border border-neutral-700 rounded-2xl p-3 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setShowMsgBox(false)}
                  className="px-4 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  disabled={sendingReq}
                  onClick={handleSendRequestClick}
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-500/20"
                >
                  {sendingReq ? 'Sending...' : 'Send Request'}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              {isFriend ? (
                <button
                  onClick={() => onOpenChat(profile.userId, profile.displayName)}
                  className="flex-1 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition-all"
                >
                  <MessageSquare className="w-4 h-4" /> Message Friend
                </button>
              ) : requestStatus === 'pending' ? (
                <div className="flex-1 py-3 rounded-2xl bg-neutral-800 text-neutral-400 text-xs font-semibold text-center border border-neutral-700 flex items-center justify-center gap-2">
                  <UserCheck className="w-4 h-4 text-emerald-400" /> Request Pending...
                </div>
              ) : (
                <>
                  <button
                    onClick={() => setShowMsgBox(true)}
                    className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-black font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition-all"
                  >
                    <UserPlus className="w-4.5 h-4.5" /> Connect & Add Friend
                  </button>
                  <button
                    onClick={() => onOpenChat(profile.userId, profile.displayName)}
                    className="py-3 px-5 rounded-2xl bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all"
                  >
                    <MessageSquare className="w-4.5 h-4.5" /> Chat
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Safety & Report Sub-Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-neutral-900 border border-neutral-800 rounded-3xl p-6 space-y-4">
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-red-400" /> Report or Block User
            </h3>
            <p className="text-xs text-neutral-400">
              We take community safety seriously. Blocking will hide this profile completely.
            </p>

            <div>
              <label className="block text-xs font-medium text-neutral-300 mb-2">Reason for report</label>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                className="w-full bg-neutral-800 border border-neutral-700 rounded-xl p-2.5 text-xs text-white"
              >
                <option value="Inappropriate content or spam">Inappropriate content or spam</option>
                <option value="Fake profile or impersonation">Fake profile or impersonation</option>
                <option value="Harassment or abusive behavior">Harassment or abusive behavior</option>
                <option value="Unwanted solicitations">Unwanted solicitations</option>
              </select>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                onClick={async () => {
                  await onBlockUser(profile.userId);
                  setShowReportModal(false);
                  onClose();
                }}
                className="flex-1 py-2.5 rounded-xl bg-red-600/20 border border-red-600/40 text-red-400 font-semibold text-xs hover:bg-red-600/30"
              >
                Block User
              </button>
              <button
                onClick={handleReportSubmit}
                className="flex-1 py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-white font-semibold text-xs border border-neutral-700"
              >
                Submit Report
              </button>
            </div>
            <button
              onClick={() => setShowReportModal(false)}
              className="w-full py-2 text-xs text-neutral-400 hover:text-white"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
