import React, { useEffect, useState } from 'react';
import {
  Calendar,
  CreditCard,
  FileText,
  Globe,
  KeyRound,
  Plus,
  Shield,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { PlatformSettings, User } from '../../types';
import { hasAdminPermission } from '../../lib/adminPermissions';
import { api } from '../../services/api';
import { PageStage } from '../../components/MotionPrimitives';

interface AdminSettingsSectionProps {
  currentUser: User;
  settings: PlatformSettings;
  onSettingsUpdated: (next: PlatformSettings) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

type SettingsTab =
  | 'platform'
  | 'registration'
  | 'ticketing'
  | 'events'
  | 'moderation'
  | 'security'
  | 'legal';

export const AdminSettingsSection: React.FC<AdminSettingsSectionProps> = ({
  currentUser,
  settings,
  onSettingsUpdated,
  onToast,
}) => {
  const canManage = hasAdminPermission(currentUser, 'settings.manage');

  const [tab, setTab] = useState<SettingsTab>('platform');
  const [saving, setSaving] = useState(false);

  // Platform Info
  const [platformName, setPlatformName] = useState(settings.platformName);
  const [tagline, setTagline] = useState(settings.tagline);
  const [currency, setCurrency] = useState(settings.currency);
  const [supportEmail, setSupportEmail] = useState(settings.supportEmail);
  const [supportPhone, setSupportPhone] = useState(settings.supportPhone);

  // Registration & Verification
  const [requireVerificationToBuy, setRequireVerificationToBuy] = useState(
    Boolean(settings.requireVerificationToBuy)
  );

  // Ticketing & Fees
  const [maxTicketsPerOrder, setMaxTicketsPerOrder] = useState(String(settings.maxTicketsPerOrder || 10));
  const [defaultServiceFeePercent, setDefaultServiceFeePercent] = useState(
    String(settings.defaultServiceFeePercent ?? 0)
  );
  const [refundPolicyNote, setRefundPolicyNote] = useState(settings.refundPolicyNote || '');

  // Event Rules
  const [eventApprovalRequired, setEventApprovalRequired] = useState(
    Boolean(settings.eventApprovalRequired)
  );
  const [allowMemoriesUploads, setAllowMemoriesUploads] = useState(
    Boolean(settings.allowMemoriesUploads)
  );

  // Moderation Rules
  const [moderationRules, setModerationRules] = useState<string[]>(
    settings.communityModerationRules || []
  );
  const [newRuleText, setNewRuleText] = useState('');

  // Security Policy
  const [sessionTimeoutHours, setSessionTimeoutHours] = useState(
    String(settings.sessionTimeoutHours ?? 720)
  );
  const [requireStrongAdminPasswords, setRequireStrongAdminPasswords] = useState(
    settings.requireStrongAdminPasswords ?? true
  );

  // Data Retention & Legal
  const [dataRetentionDays, setDataRetentionDays] = useState(
    String(settings.dataRetentionDays ?? 365)
  );
  const [privacyPolicyText, setPrivacyPolicyText] = useState(settings.privacyPolicyText || '');
  const [termsOfServiceText, setTermsOfServiceText] = useState(settings.termsOfServiceText || '');
  const [maintenanceMode, setMaintenanceMode] = useState(Boolean(settings.maintenanceMode));

  // Self password change
  const [selfCurrentPw, setSelfCurrentPw] = useState('');
  const [selfNewPw, setSelfNewPw] = useState('');
  const [selfConfirmPw, setSelfConfirmPw] = useState('');
  const [updatingSelfPw, setUpdatingSelfPw] = useState(false);

  useEffect(() => {
    setPlatformName(settings.platformName);
    setTagline(settings.tagline);
    setCurrency(settings.currency);
    setSupportEmail(settings.supportEmail);
    setSupportPhone(settings.supportPhone);
    setRequireVerificationToBuy(Boolean(settings.requireVerificationToBuy));
    setMaxTicketsPerOrder(String(settings.maxTicketsPerOrder || 10));
    setDefaultServiceFeePercent(String(settings.defaultServiceFeePercent ?? 0));
    setRefundPolicyNote(settings.refundPolicyNote || '');
    setEventApprovalRequired(Boolean(settings.eventApprovalRequired));
    setAllowMemoriesUploads(Boolean(settings.allowMemoriesUploads));
    setModerationRules(settings.communityModerationRules || []);
    setSessionTimeoutHours(String(settings.sessionTimeoutHours ?? 720));
    setRequireStrongAdminPasswords(settings.requireStrongAdminPasswords ?? true);
    setDataRetentionDays(String(settings.dataRetentionDays ?? 365));
    setPrivacyPolicyText(settings.privacyPolicyText || '');
    setTermsOfServiceText(settings.termsOfServiceText || '');
    setMaintenanceMode(Boolean(settings.maintenanceMode));
  }, [settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    setSaving(true);
    try {
      const res = await api.updateSettings({
        platformName,
        tagline,
        currency,
        supportEmail,
        supportPhone,
        requireVerificationToBuy,
        maxTicketsPerOrder: Math.max(1, Math.min(50, Number(maxTicketsPerOrder) || 10)),
        defaultServiceFeePercent: Math.max(0, Math.min(50, Number(defaultServiceFeePercent) || 0)),
        refundPolicyNote,
        eventApprovalRequired,
        allowMemoriesUploads,
        communityModerationRules: moderationRules,
        sessionTimeoutHours: Math.max(1, Math.min(2160, Number(sessionTimeoutHours) || 720)),
        requireStrongAdminPasswords,
        dataRetentionDays: Math.max(30, Math.min(3650, Number(dataRetentionDays) || 365)),
        privacyPolicyText,
        termsOfServiceText,
        maintenanceMode,
      });
      onSettingsUpdated(res.settings);
      onToast('success', 'Platform policy settings updated.');
    } catch (err: any) {
      onToast('error', err.message || 'Could not update platform settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddRule = () => {
    const clean = newRuleText.trim();
    if (!clean || !canManage) return;
    setModerationRules((prev) => [...prev, clean]);
    setNewRuleText('');
  };

  const handleUpdateSelfPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selfNewPw !== selfConfirmPw) {
      onToast('error', 'New passwords do not match.');
      return;
    }
    setUpdatingSelfPw(true);
    try {
      await api.changePassword({
        currentPassword: selfCurrentPw,
        newPassword: selfNewPw,
        confirmPassword: selfConfirmPw,
      });
      setSelfCurrentPw('');
      setSelfNewPw('');
      setSelfConfirmPw('');
      onToast('success', 'Your administrator password has been updated.');
    } catch (err: any) {
      onToast('error', err.message || 'Failed to update password.');
    } finally {
      setUpdatingSelfPw(false);
    }
  };

  const tabs: Array<{ id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'platform', label: 'Platform Info', icon: Globe },
    { id: 'registration', label: 'Registration', icon: UserCheck },
    { id: 'ticketing', label: 'Ticketing & Fees', icon: CreditCard },
    { id: 'events', label: 'Event Rules', icon: Calendar },
    { id: 'moderation', label: 'Moderation Rules', icon: Shield },
    { id: 'security', label: 'Security Policy', icon: KeyRound },
    { id: 'legal', label: 'Retention & Legal', icon: FileText },
  ];

  return (
    <PageStage className="space-y-6 max-w-5xl">
      <div>
        <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
          Platform Settings &amp; Policies
        </h2>
        <p className="text-sm text-[var(--text-secondary)]">
          Configure global platform parameters, ticketing fees, verification rules, moderation guidelines, security policies, and legal notices.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 ${
                tab === t.id
                  ? 'de-bg-accent border-transparent'
                  : 'de-surface-subtle border-[var(--surface-border)] hover:border-[var(--accent)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSaveSettings} className="rounded-3xl border de-surface p-6 space-y-5">
        {tab === 'platform' && (
          <div className="space-y-4">
            <h3 className="font-display text-lg font-extrabold">Platform Identity &amp; Support Contacts</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Platform Name
                </label>
                <input
                  type="text"
                  required
                  disabled={!canManage}
                  value={platformName}
                  onChange={(e) => setPlatformName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl de-input text-sm disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Default Currency Code
                </label>
                <input
                  type="text"
                  required
                  disabled={!canManage}
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl de-input font-mono text-sm disabled:opacity-60"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Tagline
              </label>
              <input
                type="text"
                disabled={!canManage}
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl de-input text-sm disabled:opacity-60"
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Support Email
                </label>
                <input
                  type="email"
                  disabled={!canManage}
                  value={supportEmail}
                  onChange={(e) => setSupportEmail(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl de-input text-sm disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Support Phone
                </label>
                <input
                  type="text"
                  disabled={!canManage}
                  value={supportPhone}
                  onChange={(e) => setSupportPhone(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl de-input text-sm disabled:opacity-60"
                />
              </div>
            </div>
          </div>
        )}

        {tab === 'registration' && (
          <div className="space-y-4">
            <h3 className="font-display text-lg font-extrabold">Registration &amp; Verification Rules</h3>
            <label className="flex items-start gap-3 p-4 rounded-2xl border border-[var(--surface-border)] de-surface-subtle cursor-pointer text-xs">
              <input
                type="checkbox"
                disabled={!canManage}
                checked={requireVerificationToBuy}
                onChange={(e) => setRequireVerificationToBuy(e.target.checked)}
                className="mt-0.5"
              />
              <div>
                <div className="font-semibold text-sm text-[var(--text-primary)]">
                  Require Verified Account Status Before Ticket Checkout
                </div>
                <p className="text-[var(--text-secondary)] mt-0.5">
                  When enabled, newly registered members must be marked verified by an administrator before purchasing event passes.
                </p>
              </div>
            </label>
          </div>
        )}

        {tab === 'ticketing' && (
          <div className="space-y-4">
            <h3 className="font-display text-lg font-extrabold">Ticketing Limits, Fees &amp; Refunds</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Max Tickets Per Order
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  disabled={!canManage}
                  value={maxTicketsPerOrder}
                  onChange={(e) => setMaxTicketsPerOrder(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl de-input font-mono text-sm disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Default Service Fee (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step="0.5"
                  disabled={!canManage}
                  value={defaultServiceFeePercent}
                  onChange={(e) => setDefaultServiceFeePercent(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl de-input font-mono text-sm disabled:opacity-60"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Standard Refund Policy Note
              </label>
              <textarea
                rows={3}
                disabled={!canManage}
                value={refundPolicyNote}
                onChange={(e) => setRefundPolicyNote(e.target.value)}
                placeholder="Tickets may be refunded or transferred up to 24 hours prior to doors open..."
                className="w-full p-3.5 rounded-xl de-input text-sm disabled:opacity-60"
              />
            </div>
          </div>
        )}

        {tab === 'events' && (
          <div className="space-y-4">
            <h3 className="font-display text-lg font-extrabold">Event Publishing &amp; Community Uploads</h3>
            <label className="flex items-start gap-3 p-4 rounded-2xl border border-[var(--surface-border)] de-surface-subtle cursor-pointer text-xs">
              <input
                type="checkbox"
                disabled={!canManage}
                checked={eventApprovalRequired}
                onChange={(e) => setEventApprovalRequired(e.target.checked)}
                className="mt-0.5"
              />
              <div>
                <div className="font-semibold text-sm text-[var(--text-primary)]">
                  Require Editorial Review Before Event Publication
                </div>
                <p className="text-[var(--text-secondary)] mt-0.5">
                  Flags newly drafted events for final approval before going live across user feeds.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 p-4 rounded-2xl border border-[var(--surface-border)] de-surface-subtle cursor-pointer text-xs">
              <input
                type="checkbox"
                disabled={!canManage}
                checked={allowMemoriesUploads}
                onChange={(e) => setAllowMemoriesUploads(e.target.checked)}
                className="mt-0.5"
              />
              <div>
                <div className="font-semibold text-sm text-[var(--text-primary)]">
                  Allow Attendees to Upload Event Memories
                </div>
                <p className="text-[var(--text-secondary)] mt-0.5">
                  Controls whether verified ticket holders can post photos and videos to the community memories feed.
                </p>
              </div>
            </label>
          </div>
        )}

        {tab === 'moderation' && (
          <div className="space-y-4">
            <h3 className="font-display text-lg font-extrabold">Community Moderation Guidelines</h3>
            {canManage && (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newRuleText}
                  onChange={(e) => setNewRuleText(e.target.value)}
                  placeholder="Add a community guideline rule..."
                  className="flex-1 h-11 px-3.5 rounded-xl de-input text-sm"
                />
                <button
                  type="button"
                  onClick={handleAddRule}
                  className="min-h-[44px] px-4 rounded-xl de-bg-accent text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> Add Rule
                </button>
              </div>
            )}

            {moderationRules.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No custom moderation rules configured yet.</p>
            ) : (
              <div className="divide-y divide-[var(--surface-border)] rounded-2xl border border-[var(--surface-border)]">
                {moderationRules.map((rule, idx) => (
                  <div key={idx} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                    <span className="text-[var(--text-primary)]">
                      <span className="font-mono text-[var(--text-muted)] mr-2">{idx + 1}.</span>
                      {rule}
                    </span>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() =>
                          setModerationRules((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="w-8 h-8 rounded-lg border border-red-500/30 text-red-500 flex items-center justify-center shrink-0 hover:bg-red-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'security' && (
          <div className="space-y-4">
            <h3 className="font-display text-lg font-extrabold">Global Authentication &amp; Session Policy</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Session Lifetime (Hours · Default 720 = 30 Days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={2160}
                  disabled={!canManage}
                  value={sessionTimeoutHours}
                  onChange={(e) => setSessionTimeoutHours(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl de-input font-mono text-sm disabled:opacity-60"
                />
                <p className="text-[11px] text-[var(--text-muted)] mt-1">
                  Active user sessions remain valid across republishing, updates, and server restarts.
                </p>
              </div>
            </div>
            <label className="flex items-start gap-3 p-4 rounded-2xl border border-[var(--surface-border)] de-surface-subtle cursor-pointer text-xs">
              <input
                type="checkbox"
                disabled={!canManage}
                checked={requireStrongAdminPasswords}
                onChange={(e) => setRequireStrongAdminPasswords(e.target.checked)}
                className="mt-0.5"
              />
              <div>
                <div className="font-semibold text-sm text-[var(--text-primary)]">
                  Enforce Strong Admin Password Policy
                </div>
                <p className="text-[var(--text-secondary)] mt-0.5">
                  Requires minimum 8-character passwords with complexity validation for staff and admin credential updates.
                </p>
              </div>
            </label>
          </div>
        )}

        {tab === 'legal' && (
          <div className="space-y-4">
            <h3 className="font-display text-lg font-extrabold">Data Retention, Legal Notices &amp; Maintenance</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Telemetry &amp; Log Retention (Days)
                </label>
                <input
                  type="number"
                  min={30}
                  max={3650}
                  disabled={!canManage}
                  value={dataRetentionDays}
                  onChange={(e) => setDataRetentionDays(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl de-input font-mono text-sm disabled:opacity-60"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Privacy Policy Summary
              </label>
              <textarea
                rows={4}
                disabled={!canManage}
                value={privacyPolicyText}
                onChange={(e) => setPrivacyPolicyText(e.target.value)}
                placeholder="Platform privacy commitment and data handling terms..."
                className="w-full p-3.5 rounded-xl de-input text-sm disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--text-muted)] mb-1">
                Terms of Service Summary
              </label>
              <textarea
                rows={4}
                disabled={!canManage}
                value={termsOfServiceText}
                onChange={(e) => setTermsOfServiceText(e.target.value)}
                placeholder="Attendee ticketing and community participation terms..."
                className="w-full p-3.5 rounded-xl de-input text-sm disabled:opacity-60"
              />
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer de-text-accent text-xs font-semibold">
              <input
                type="checkbox"
                disabled={!canManage}
                checked={maintenanceMode}
                onChange={(e) => setMaintenanceMode(e.target.checked)}
              />
              Pause new ticket checkouts (Maintenance Mode)
            </label>
          </div>
        )}

        {canManage && (
          <div className="pt-3 border-t border-[var(--surface-border)] flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-6 rounded-xl de-bg-accent font-semibold text-sm disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Platform Policies'}
            </button>
          </div>
        )}
      </form>

      {/* Self Admin Password Update */}
      <form onSubmit={handleUpdateSelfPassword} className="rounded-3xl border de-surface p-6 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 de-text-accent" />
          <h3 className="font-display text-lg font-extrabold text-[var(--text-primary)]">
            Update Your Administrator Password
          </h3>
        </div>
        <p className="text-xs text-[var(--text-secondary)]">
          Change your signed-in password. Updating your password invalidates other active sessions on your account.
        </p>

        <div className="grid sm:grid-cols-3 gap-4">
          <input
            type="password"
            required
            value={selfCurrentPw}
            onChange={(e) => setSelfCurrentPw(e.target.value)}
            placeholder="Current password"
            className="h-11 px-3.5 rounded-xl de-input text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            value={selfNewPw}
            onChange={(e) => setSelfNewPw(e.target.value)}
            placeholder="New password (8+ chars)"
            className="h-11 px-3.5 rounded-xl de-input text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            value={selfConfirmPw}
            onChange={(e) => setSelfConfirmPw(e.target.value)}
            placeholder="Confirm new password"
            className="h-11 px-3.5 rounded-xl de-input text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={updatingSelfPw}
          className="min-h-[44px] px-5 rounded-xl de-surface-subtle border border-[var(--surface-border)] hover:border-[var(--accent)] text-sm font-semibold disabled:opacity-50"
        >
          {updatingSelfPw ? 'Updating...' : 'Update My Password'}
        </button>
      </form>
    </PageStage>
  );
};
