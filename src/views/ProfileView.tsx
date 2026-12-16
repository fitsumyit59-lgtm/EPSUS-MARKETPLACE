import React, { useState } from 'react';
import {
  ArrowRight,
  Camera,
  KeyRound,
  LogOut,
  MapPin,
  Palette,
  Settings,
  User as UserIcon,
} from 'lucide-react';
import { User } from '../types';
import { api } from '../services/api';
import { prepareMediaForUpload, resolveMediaUrl } from '../lib/media';
import { SettingsSectionId } from '../lib/navigation';
import { PageStage } from '../components/MotionPrimitives';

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

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await prepareMediaForUpload(file, 'avatars');
      const uploaded = await api.uploadMedia(dataUrl, 'avatars', file.name);
      setAvatar(uploaded.url);
      const updated = await api.updateProfile({ avatar: uploaded.url });
      onUserUpdated(updated.user);
      onToast('success', 'Profile photo updated.');
    } catch (err: any) {
      onToast('error', err.message || 'Avatar upload failed.');
    } finally {
      e.target.value = '';
    }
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
      <div className="rounded-3xl border de-surface p-5 sm:p-7 space-y-5">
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
            <div className="font-display text-base font-extrabold">Interactive Theme Studio</div>
            <p className="text-xs text-[var(--text-secondary)]">
              Switch themes, light/dark modes, and custom accent highlights.
            </p>
          </button>
        </div>
      </div>
    </PageStage>
  );
};
