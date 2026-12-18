import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  KeyRound,
  LogOut,
  Palette,
  Settings as SettingsIcon,
  User as UserIcon,
} from 'lucide-react';
import { PlatformSettings, ThemePresetId, User } from '../types';
import { api } from '../services/api';
import { prepareMediaForUpload, resolveMediaUrl } from '../lib/media';
import { SettingsSectionId } from '../lib/navigation';
import { PageStage } from '../components/MotionPrimitives';
import { InteractiveThemeStudio } from '../components/InteractiveThemeStudio';
import { UploadProgressBar, UploadProgressState } from '../components/UploadProgressBar';

const INTEREST_OPTIONS = [
  'Music & Concerts',
  'Tech & Innovation',
  'Art & Culture',
  'Sports & Fitness',
  'Business & Gala',
  'Festivals & Nightlife',
  'Workshops',
];

interface SettingsViewProps {
  user: User;
  settings: PlatformSettings;
  activePreset: ThemePresetId;
  colorMode: 'dark' | 'light';
  activeAccent: string | null;
  activeSection?: SettingsSectionId;
  onSectionChange: (section: SettingsSectionId) => void;
  onUserUpdated: (user: User) => void;
  onPreviewTheme: (
    preset: ThemePresetId,
    mode: 'dark' | 'light',
    accent: string | null
  ) => void;
  onClearPreview: () => void;
  onSaveThemePreferences: (
    preset: ThemePresetId | null,
    mode: 'dark' | 'light',
    accent: string | null,
    opts?: { followPlatformDefault?: boolean }
  ) => Promise<void>;
  onOpenProfile: () => void;
  onLogout: () => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

const SECTION_TABS: Array<{
  id: SettingsSectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'all', label: 'All Settings', icon: SettingsIcon },
  { id: 'details', label: 'Personal Details', icon: UserIcon },
  { id: 'password', label: 'Update Password', icon: KeyRound },
  { id: 'theme', label: 'Interactive Theme Studio', icon: Palette },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  user,
  settings,
  activePreset,
  colorMode,
  activeAccent,
  activeSection = 'all',
  onSectionChange,
  onUserUpdated,
  onPreviewTheme,
  onClearPreview,
  onSaveThemePreferences,
  onOpenProfile,
  onLogout,
  onToast,
}) => {
  // Personal Details state
  const [fullName, setFullName] = useState(user.fullName);
  const [username, setUsername] = useState(user.username);
  const [phone, setPhone] = useState(user.phone);
  const [city, setCity] = useState(user.city || '');
  const [bio, setBio] = useState(user.bio || '');
  const [avatar, setAvatar] = useState(user.avatar || '');
  const [avatarProgress, setAvatarProgress] = useState<UploadProgressState | null>(null);
  const [interests, setInterests] = useState<string[]>(user.interests || []);
  const [savingProfile, setSavingProfile] = useState(false);

  // Update Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => {
    setFullName(user.fullName);
    setUsername(user.username);
    setPhone(user.phone);
    setCity(user.city || '');
    setBio(user.bio || '');
    setAvatar(user.avatar || '');
    setInterests(user.interests || []);
  }, [user.id, user.fullName, user.username, user.phone, user.city, user.bio, user.avatar, user.interests]);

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

  const toggleInterest = async (cat: string) => {
    const next = interests.includes(cat)
      ? interests.filter((c) => c !== cat)
      : [...interests, cat];
    setInterests(next);
    try {
      const res = await api.updateUserInterests(next);
      onUserUpdated(res.user);
    } catch (err: any) {
      onToast('error', err.message || 'Could not update interests.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.updateProfile({
        fullName,
        username,
        phone,
        city,
        bio,
        avatar,
      });
      onUserUpdated(res.user);
      onToast('success', 'Personal details saved.');
    } catch (err: any) {
      onToast('error', err.message || 'Failed to update personal details.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      onToast('error', 'New passwords do not match.');
      return;
    }
    setSavingPw(true);
    try {
      await api.changePassword({ currentPassword, newPassword, confirmPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onToast('success', 'Password updated.');
    } catch (err: any) {
      onToast('error', err.message || 'Password change failed.');
    } finally {
      setSavingPw(false);
    }
  };

  const showDetails = activeSection === 'all' || activeSection === 'details';
  const showPassword = activeSection === 'all' || activeSection === 'password';
  const showTheme = activeSection === 'all' || activeSection === 'theme';

  return (
    <PageStage className="space-y-7 max-w-5xl pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[var(--surface-border)] pb-6">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.22em] de-text-accent font-semibold">
            ACCOUNT PREFERENCES &amp; APPEARANCE
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight mt-1">
            Settings
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Manage your personal details, password security, and live interface theme in one place.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={onOpenProfile}
            className="min-h-[42px] px-4 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-2 hover:border-[var(--accent)] whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            View Profile
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="min-h-[42px] px-4 rounded-xl border border-red-500/30 bg-red-500/10 text-red-500 text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap hover:bg-red-500/15 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Section Navigation */}
      <div className="flex items-center gap-1.5 p-1.5 rounded-2xl border border-[var(--surface-border)] de-surface-subtle w-full sm:w-fit max-w-full overflow-x-auto no-scrollbar snap-x">
        {SECTION_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSectionChange(tab.id)}
              className={`min-h-[44px] sm:min-h-[38px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 snap-start transition-colors ${
                active
                  ? 'de-bg-accent shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 1. Interactive Theme Studio */}
      {showTheme && (
        <InteractiveThemeStudio
          settings={settings}
          activePreset={activePreset}
          colorMode={colorMode}
          activeAccent={activeAccent}
          onPreviewTheme={onPreviewTheme}
          onClearPreview={onClearPreview}
          onSaveThemePreferences={onSaveThemePreferences}
          onToast={onToast}
          title="Interactive Theme Studio"
          description="Pick any theme preset, toggle light or dark mode, or customize your accent highlight. Changes apply instantly across the app."
        />
      )}

      {/* 2. Personal Details */}
      {showDetails && (
        <form
          onSubmit={handleSaveProfile}
          className="rounded-3xl border de-surface de-surface-specular p-4 sm:p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--surface-border)]">
            <div className="flex items-center gap-3.5">
              <div className="relative shrink-0">
                {avatar ? (
                  <img
                    src={resolveMediaUrl(avatar)}
                    alt={user.fullName}
                    decoding="async"
                    className="w-16 h-16 rounded-2xl object-cover border border-[var(--surface-border)]"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl de-bg-accent-soft de-text-accent font-display text-xl font-bold flex items-center justify-center border border-[var(--surface-border)]">
                    {user.fullName.charAt(0).toUpperCase()}
                  </div>
                )}
                <label
                  className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-lg de-bg-accent flex items-center justify-center cursor-pointer shadow-md transition-transform hover:scale-105"
                  title="Upload profile photo"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                </label>
              </div>
              <div>
                <h2 className="font-display text-lg font-extrabold tracking-tight">
                  Personal Details
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Update your display name, username, contact phone, city, and bio shown on your digital passes and memories.
                </p>
              </div>
            </div>
          </div>
          {avatarProgress && <UploadProgressBar progress={avatarProgress} compact />}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Username
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Email Address
              </label>
              <input
                type="email"
                disabled
                value={user.email}
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm opacity-60"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Phone Number
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
              City
            </label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl de-input text-sm"
            />
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
              Bio
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Share a short bio for event memories..."
              className="w-full p-3.5 rounded-xl de-input text-sm"
            />
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-2">
              Discovery Interests (Personalizes Your Feed)
            </label>
            <div className="flex flex-wrap gap-2">
              {INTEREST_OPTIONS.map((cat) => {
                const selected = interests.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleInterest(cat)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                      selected
                        ? 'de-bg-accent border-transparent'
                        : 'de-surface-subtle border-[var(--surface-border)] text-[var(--text-secondary)] hover:border-[var(--accent)]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="min-h-[44px] px-6 rounded-xl de-bg-accent font-semibold text-sm whitespace-nowrap"
          >
            {savingProfile ? 'Saving...' : 'Save Personal Details'}
          </button>
        </form>
      )}

      {/* 3. Update Password */}
      {showPassword && (
        <form
          onSubmit={handlePasswordChange}
          className="rounded-3xl border de-surface de-surface-specular p-4 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 de-text-accent" />
            <h2 className="font-display text-lg font-extrabold tracking-tight">
              Update Password
            </h2>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            Change your account password. Updating your password signs out older active sessions automatically.
          </p>

          <div className="grid sm:grid-cols-3 gap-4">
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current password"
              className="h-11 px-3.5 rounded-xl de-input text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (8+ chars)"
              className="h-11 px-3.5 rounded-xl de-input text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
              className="h-11 px-3.5 rounded-xl de-input text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={savingPw}
            className="min-h-[44px] px-5 rounded-xl de-surface-subtle border border-[var(--surface-border)] hover:border-[var(--accent)] text-sm font-semibold whitespace-nowrap"
          >
            {savingPw ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      )}
    </PageStage>
  );
};
