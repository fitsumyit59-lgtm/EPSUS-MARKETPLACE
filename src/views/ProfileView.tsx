import React, { useState } from 'react';
import {
  ArrowRight,
  Award,
  Camera,
  Check,
  Copy,
  Gift,
  KeyRound,
  LogOut,
  MapPin,
  Palette,
  Settings,
  Share2,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { User } from '../types';
import { api } from '../services/api';
import { prepareMediaForUpload, resolveMediaUrl } from '../lib/media';
import { SettingsSectionId } from '../lib/navigation';
import { PageStage } from '../components/MotionPrimitives';
import { UploadProgressBar, UploadProgressState } from '../components/UploadProgressBar';

interface ProfileViewProps {
  user: User;
  onUserUpdated: (user: User) => void;
  onOpenSettings: (section?: SettingsSectionId) => void;
  onLogout: () => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  onUserUpdated,
  onOpenSettings,
  onLogout,
  onToast,
}) => {
  const [avatar, setAvatar] = useState(user.avatar || '');
  const [avatarProgress, setAvatarProgress] = useState<UploadProgressState | null>(null);
  const [copiedRef, setCopiedRef] = useState(false);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarProgress({ percent: 0, loaded: 0, total: file.size, fileName: file.name, label: 'Uploading profile photo' });
    try {
      const dataUrl = await prepareMediaForUpload(file, 'avatars');
      const uploaded = await api.uploadMedia(dataUrl, 'avatars', file.name, {
        onProgress: (info) =>
          setAvatarProgress({ ...info, fileName: file.name, label: 'Uploading profile photo' }),
      });
      setAvatar(uploaded.url);
      const updated = await api.updateProfile({ avatar: uploaded.url });
      onUserUpdated(updated.user);
      onToast('success', 'Profile photo updated.');
    } catch (err: any) {
      onToast('error', err.message || 'Avatar upload failed.');
    } finally {
      setAvatarProgress(null);
      e.target.value = '';
    }
  };

  const loyaltyPoints = Number(user.loyaltyPoints || 0);
  const loyaltyTier =
    loyaltyPoints >= 1000
      ? 'VIP Patron'
      : loyaltyPoints >= 500
        ? 'Gold Circle'
        : loyaltyPoints >= 150
          ? 'Insider'
          : 'Member';
  const nextTierTarget =
    loyaltyPoints >= 1000 ? 1000 : loyaltyPoints >= 500 ? 1000 : loyaltyPoints >= 150 ? 500 : 150;
  const tierPct = Math.min(100, Math.round((loyaltyPoints / nextTierTarget) * 100));
  const referralUrl =
    typeof window !== 'undefined' && user.referralCode
      ? `${window.location.origin}/?ref=${encodeURIComponent(user.referralCode)}`
      : '';

  const copyReferralLink = () => {
    if (!referralUrl) return;
    navigator.clipboard?.writeText(referralUrl).catch(() => {});
    setCopiedRef(true);
    onToast('success', 'Personal referral invite link copied!');
    setTimeout(() => setCopiedRef(false), 2000);
  };

  return (
    <PageStage className="space-y-6 sm:space-y-8 max-w-5xl pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--surface-border)] pb-5 sm:pb-6">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.22em] de-text-accent font-semibold">
            MEMBER IDENTITY
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight mt-1">
            My Profile
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            View your pass identity and jump into Settings to customize details, password, or theme.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex items-center gap-2.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => onOpenSettings('all')}
            className="min-h-[44px] px-4 rounded-xl de-bg-accent text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Settings className="w-4 h-4" />
            Open Settings
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="min-h-[44px] px-4 rounded-xl border border-red-500/30 bg-red-500/10 text-red-500 text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap hover:bg-red-500/15 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Identity Card */}
      <div className="rounded-3xl border de-surface-specular p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <div className="relative shrink-0">
              {avatar || user.avatar ? (
                <img
                  src={resolveMediaUrl(avatar || user.avatar)}
                  alt={user.fullName}
                  decoding="async"
                  className="w-20 h-20 rounded-2xl object-cover border border-[var(--surface-border)]"
                />
              ) : (
                <div className="w-20 h-20 rounded-2xl de-bg-accent-soft de-text-accent font-display text-2xl font-bold flex items-center justify-center border border-[var(--surface-border)]">
                  {user.fullName.charAt(0).toUpperCase()}
                </div>
              )}
              <label
                className="absolute -bottom-2 -right-2 w-9 h-9 rounded-xl de-bg-accent flex items-center justify-center cursor-pointer shadow-lg transition-transform hover:scale-105"
                title="Upload profile photo"
              >
                <Camera className="w-4 h-4" />
                <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
              </label>
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight truncate">
                {user.fullName}
              </h2>
              <div className="text-xs font-mono text-[var(--text-muted)] mt-0.5 truncate">
                @{user.username} · {user.role.toUpperCase()}
              </div>
              {user.city && (
                <div className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] mt-2">
                  <MapPin className="w-3.5 h-3.5 de-text-accent shrink-0" />
                  <span>{user.city}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {user.bio && (
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed pt-4 border-t border-[var(--surface-border)]">
            {user.bio}
          </p>
        )}

        <div className="grid sm:grid-cols-3 gap-4 pt-4 border-t border-[var(--surface-border)] text-xs">
          <div>
            <div className="text-[var(--text-muted)] uppercase tracking-wider mb-0.5">Email</div>
            <div className="font-medium text-[var(--text-primary)] truncate">{user.email}</div>
          </div>
          <div>
            <div className="text-[var(--text-muted)] uppercase tracking-wider mb-0.5">Phone</div>
            <div className="font-mono text-[var(--text-primary)]">{user.phone || 'Not provided'}</div>
          </div>
          <div>
            <div className="text-[var(--text-muted)] uppercase tracking-wider mb-0.5">City</div>
            <div className="text-[var(--text-primary)]">{user.city || 'Not specified'}</div>
          </div>
        </div>
        {avatarProgress && <UploadProgressBar progress={avatarProgress} compact />}
      </div>

      {/* Loyalty Tier & Referral Growth Program */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="rounded-3xl border de-surface p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl de-bg-accent-soft de-text-accent flex items-center justify-center">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  Loyalty &amp; Achievement Tier
                </div>
                <div className="font-display text-lg font-extrabold text-[var(--text-primary)]">
                  {loyaltyTier}
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="font-mono text-xl font-extrabold de-text-accent tabular-nums">
                {loyaltyPoints} pts
              </div>
              <div className="text-[10px] text-[var(--text-muted)]">
                Earned via bookings, referrals &amp; memories
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] font-mono">
              <span>Progress toward {nextTierTarget} pts</span>
              <span>{tierPct}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-[var(--surface-border)]/70 overflow-hidden">
              <div className="h-full de-bg-accent rounded-full transition-all" style={{ width: `${tierPct}%` }} />
            </div>
          </div>

          {(user.earnedBadges || []).length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-1">
              {(user.earnedBadges || []).map((badge) => (
                <span
                  key={badge}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--surface-border)] de-surface-subtle text-[11px] font-semibold capitalize"
                >
                  <Sparkles className="w-3 h-3 de-text-accent" />
                  {badge.replace(/-/g, ' ')}
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-3xl border de-surface p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl de-bg-accent-soft de-text-accent flex items-center justify-center">
                <Gift className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                  Invite Friends · +75 pts Each
                </div>
                <div className="font-display text-lg font-extrabold text-[var(--text-primary)]">
                  Referral Program
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="font-mono text-xl font-extrabold text-[var(--text-primary)] tabular-nums">
                {user.referralCount || 0}
              </div>
              <div className="text-[10px] text-[var(--text-muted)]">Friends joined</div>
            </div>
          </div>

          <div className="p-3 rounded-xl border border-[var(--surface-border)] de-surface-subtle flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">Your Invite Code</div>
              <div className="font-mono text-xs font-bold text-[var(--text-primary)] truncate">
                {user.referralCode || 'Generating...'}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={copyReferralLink}
                className="min-h-[38px] px-3 rounded-xl de-bg-accent text-xs font-semibold inline-flex items-center gap-1.5"
              >
                {copiedRef ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedRef ? 'Copied' : 'Copy Link'}
              </button>
              {typeof navigator !== 'undefined' && navigator.share && (
                <button
                  type="button"
                  onClick={() =>
                    navigator.share({
                      title: 'Join me on DYNAMIC EVENTS',
                      text: `Join DYNAMIC EVENTS with my invite code ${user.referralCode} for +50 welcome points!`,
                      url: referralUrl,
                    }).catch(() => {})
                  }
                  className="w-9 h-9 rounded-xl border border-[var(--surface-border)] de-surface flex items-center justify-center"
                  aria-label="Share invite link"
                >
                  <Share2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Navigation Links into Settings */}
      <div className="space-y-3">
        <div className="text-xs font-mono uppercase tracking-[0.2em] text-[var(--text-muted)]">
          Manage in Settings
        </div>
        <div className="grid sm:grid-cols-3 gap-3.5 sm:gap-4">
          <button
            type="button"
            onClick={() => onOpenSettings('details')}
            className="min-h-[64px] p-4 sm:p-5 rounded-2xl sm:rounded-3xl border de-surface text-left space-y-2 de-card-lift active:scale-[0.99]"
          >
            <div className="flex items-center justify-between">
              <UserIcon className="w-5 h-5 de-text-accent" />
              <ArrowRight className="w-4 h-4 text-[var(--text-muted)]" />
            </div>
            <div className="font-display text-base font-extrabold">Personal Details</div>
            <p className="text-xs text-[var(--text-secondary)]">
              Edit your full name, username, phone number, city, and profile bio.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onOpenSettings('password')}
            className="min-h-[64px] p-4 sm:p-5 rounded-2xl sm:rounded-3xl border de-surface text-left space-y-2 de-card-lift active:scale-[0.99]"
          >
            <div className="flex items-center justify-between">
              <KeyRound className="w-5 h-5 de-text-accent" />
              <ArrowRight className="w-4 h-4 text-[var(--text-muted)]" />
            </div>
            <div className="font-display text-base font-extrabold">Update Password</div>
            <p className="text-xs text-[var(--text-secondary)]">
              Update your account password and refresh active security sessions.
            </p>
          </button>


          <button
            type="button"
            onClick={() => onOpenSettings('theme')}
            className="min-h-[64px] p-4 sm:p-5 rounded-2xl sm:rounded-3xl border de-surface text-left space-y-2 de-card-lift active:scale-[0.99]"
          >
            <div className="flex items-center justify-between">
              <Palette className="w-5 h-5 de-text-accent" />
              <ArrowRight className="w-4 h-4 text-[var(--text-muted)]" />
            </div>
            <div className="font-display text-base font-extrabold">Theme &amp; Appearance</div>
            <p className="text-xs text-[var(--text-secondary)]">
              Customize dark/light mode, preset palette, and accent highlight color.
            </p>
          </button>
        </div>
      </div>
    </PageStage>
  );
};
