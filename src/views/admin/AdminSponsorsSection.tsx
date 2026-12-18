import React, { useMemo, useState } from 'react';
import {
  Award,
  Edit3,
  Globe,
  HandCoins,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  EventCategoryItem,
  EventItem,
  SponsorItem,
  SponsorPlacementMode,
  SponsorTargetMode,
  SponsorTier,
  User,
} from '../../types';
import { hasAdminPermission } from '../../lib/adminPermissions';
import { api } from '../../services/api';
import { formatMoney, prepareMediaForUpload, resolveMediaUrl } from '../../lib/media';
import { PageStage } from '../../components/MotionPrimitives';
import { UploadProgressBar, UploadProgressState } from '../../components/UploadProgressBar';
import { AdminConfirmModal } from '../../components/admin/AdminConfirmModal';
import {
  AdminDataToolbar,
  AdminPaginationBar,
  exportRowsToCsv,
} from '../../components/admin/AdminDataToolbar';

interface AdminSponsorsSectionProps {
  currentUser: User;
  events: EventItem[];
  categories: EventCategoryItem[];
  sponsors: SponsorItem[];
  currency: string;
  onChanged: () => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

const SPONSOR_SWATCHES = ['#F59E0B', '#10B981', '#38BDF8', '#EC4899', '#A855F7', '#EF4444'];

export const AdminSponsorsSection: React.FC<AdminSponsorsSectionProps> = ({
  currentUser,
  events,
  categories,
  sponsors,
  currency,
  onChanged,
  onToast,
}) => {
  const canManage = hasAdminPermission(currentUser, 'sponsors.manage');

  const [editingSponsorId, setEditingSponsorId] = useState<string | null>(null);
  const [spName, setSpName] = useState('');
  const [spLogoUrl, setSpLogoUrl] = useState('');
  const [spAccentColor, setSpAccentColor] = useState('#F59E0B');
  const [spTier, setSpTier] = useState<SponsorTier>('presenting');
  const [spPlacement, setSpPlacement] = useState<SponsorPlacementMode>('both');
  const [spTagline, setSpTagline] = useState('');
  const [spPromoOffer, setSpPromoOffer] = useState('');
  const [spWebsiteUrl, setSpWebsiteUrl] = useState('');
  const [spTargetMode, setSpTargetMode] = useState<SponsorTargetMode>('all');
  const [spTargetEventIds, setSpTargetEventIds] = useState<string[]>([]);
  const [spTargetCategories, setSpTargetCategories] = useState<string[]>([]);
  const [spIsActive, setSpIsActive] = useState(true);

  // Commercial agreement metadata
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contractValue, setContractValue] = useState('');
  const [contractStartDate, setContractStartDate] = useState('');
  const [contractEndDate, setContractEndDate] = useState('');
  const [agreementNotes, setAgreementNotes] = useState('');

  const [savingSponsor, setSavingSponsor] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgressState | null>(null);
  const [confirmDeleteSponsor, setConfirmDeleteSponsor] = useState<SponsorItem | null>(null);
  const [deletingSponsor, setDeletingSponsor] = useState(false);

  // Search, filter & pagination
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const resetForm = () => {
    setEditingSponsorId(null);
    setSpName('');
    setSpLogoUrl('');
    setSpAccentColor('#F59E0B');
    setSpTier('presenting');
    setSpPlacement('both');
    setSpTagline('');
    setSpPromoOffer('');
    setSpWebsiteUrl('');
    setSpTargetMode('all');
    setSpTargetEventIds([]);
    setSpTargetCategories([]);
    setSpIsActive(true);
    setContactName('');
    setContactEmail('');
    setContractValue('');
    setContractStartDate('');
    setContractEndDate('');
    setAgreementNotes('');
  };

  const startEdit = (sp: SponsorItem) => {
    setEditingSponsorId(sp.id);
    setSpName(sp.name);
    setSpLogoUrl(sp.logoUrl);
    setSpAccentColor(sp.accentColor || '#F59E0B');
    setSpTier(sp.tier);
    setSpPlacement(sp.placement);
    setSpTagline(sp.tagline || '');
    setSpPromoOffer(sp.promoOffer || '');
    setSpWebsiteUrl(sp.websiteUrl || '');
    setSpTargetMode(sp.targetMode);
    setSpTargetEventIds(sp.targetEventIds || []);
    setSpTargetCategories(sp.targetCategories || []);
    setSpIsActive(sp.isActive !== false);
    setContactName(sp.contactName || '');
    setContactEmail(sp.contactEmail || '');
    setContractValue(sp.contractValue !== undefined ? String(sp.contractValue) : '');
    setContractStartDate(sp.contractStartDate || '');
    setContractEndDate(sp.contractEndDate || '');
    setAgreementNotes(sp.agreementNotes || '');
  };

  const handleUploadLogo = async (file: File) => {
    try {
      const prepared = await prepareMediaForUpload(file, 'avatars');
      const uploaded = await api.uploadMedia(prepared, 'sponsors', file.name, {
        onProgress: (info) =>
          setUploadProgress({
            percent: info.percent,
            loaded: info.loaded,
            total: info.total,
            fileName: file.name,
            label: `Uploading sponsor logo (${file.name})`,
          }),
      });
      setSpLogoUrl(uploaded.url);
      onToast('success', 'Sponsor logo uploaded.');
    } catch (err: any) {
      onToast('error', err.message || 'Logo upload failed.');
    } finally {
      setUploadProgress(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    setSavingSponsor(true);
    try {
      const payload: Partial<SponsorItem> = {
        name: spName.trim(),
        logoUrl: spLogoUrl.trim(),
        accentColor: spAccentColor,
        tier: spTier,
        placement: spPlacement,
        tagline: spTagline.trim(),
        promoOffer: spPromoOffer.trim(),
        websiteUrl: spWebsiteUrl.trim(),
        targetMode: spTargetMode,
        targetEventIds: spTargetEventIds,
        targetCategories: spTargetCategories,
        isActive: spIsActive,
        contactName: contactName.trim() || undefined,
        contactEmail: contactEmail.trim() || undefined,
        contractValue: contractValue ? Number(contractValue) : 0,
        contractStartDate: contractStartDate || undefined,
        contractEndDate: contractEndDate || undefined,
        agreementNotes: agreementNotes.trim() || undefined,
      };
      if (editingSponsorId) {
        await api.updateSponsor(editingSponsorId, payload);
        onToast('success', 'Sponsor updated. Previously issued tickets keep their historical snapshots.');
      } else {
        await api.createSponsor(payload);
        onToast('success', 'Partner sponsor registered and live on qualifying passes.');
      }
      resetForm();
      onChanged();
    } catch (err: any) {
      onToast('error', err.message || 'Could not save sponsor.');
    } finally {
      setSavingSponsor(false);
    }
  };

  const toggleActive = async (sp: SponsorItem) => {
    if (!canManage) return;
    try {
      await api.updateSponsor(sp.id, { isActive: !sp.isActive });
      onChanged();
      onToast('info', `${sp.name} ${sp.isActive ? 'deactivated' : 'activated'}.`);
    } catch (err: any) {
      onToast('error', err.message || 'Could not toggle sponsor.');
    }
  };

  const handleDelete = async (sp: SponsorItem) => {
    setDeletingSponsor(true);
    try {
      await api.deleteSponsor(sp.id);
      setConfirmDeleteSponsor(null);
      if (editingSponsorId === sp.id) resetForm();
      onChanged();
      onToast('info', `Removed sponsor ${sp.name} (historical ticket snapshots preserved).`);
    } catch (err: any) {
      onToast('error', err.message || 'Could not remove sponsor.');
    } finally {
      setDeletingSponsor(false);
    }
  };

  const filteredSponsors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sponsors.filter((sp) => {
      if (tierFilter !== 'all' && sp.tier !== tierFilter) return false;
      if (statusFilter === 'active' && !sp.isActive) return false;
      if (statusFilter === 'inactive' && sp.isActive) return false;
      if (!q) return true;
      return (
        sp.name.toLowerCase().includes(q) ||
        (sp.promoOffer || '').toLowerCase().includes(q) ||
        (sp.contactName || '').toLowerCase().includes(q) ||
        (sp.contactEmail || '').toLowerCase().includes(q)
      );
    });
  }, [sponsors, tierFilter, statusFilter, search]);

  const pagedSponsors = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredSponsors.slice(start, start + pageSize);
  }, [filteredSponsors, page, pageSize]);

  const totalPortfolioValue = useMemo(
    () => sponsors.reduce((s, sp) => s + Number(sp.contractValue || 0), 0),
    [sponsors]
  );

  const exportCsv = () => {
    exportRowsToCsv(
      `dynamic-sponsors-${new Date().toISOString().split('T')[0]}.csv`,
      ['Name', 'Tier', 'Placement', 'Target Mode', 'Active', 'Contact', 'Email', 'Contract Value', 'Start Date', 'End Date'],
      filteredSponsors.map((sp) => [
        sp.name,
        sp.tier,
        sp.placement,
        sp.targetMode,
        sp.isActive ? 'Yes' : 'No',
        sp.contactName || '',
        sp.contactEmail || '',
        sp.contractValue ?? 0,
        sp.contractStartDate || '',
        sp.contractEndDate || '',
      ])
    );
    onToast('info', 'Exported sponsor directory to CSV.');
  };

  return (
    <PageStage className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.18em] de-text-accent font-semibold">
            Commercial Partnerships
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)] mt-0.5">
            Sponsors &amp; Partnerships
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Manage brand sponsors attached to digital collectible passes, commercial contract values, and placement rules.
          </p>
        </div>
        {canManage && editingSponsorId && (
          <button
            type="button"
            onClick={resetForm}
            className="min-h-[40px] px-4 rounded-xl border border-[var(--surface-border)] de-surface text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)]"
          >
            <Plus className="w-4 h-4" />
            New Sponsor
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl border de-surface">
          <div className="text-[11px] font-mono uppercase text-[var(--text-muted)]">Registered Partners</div>
          <div className="font-display text-2xl font-extrabold tabular-nums mt-1">{sponsors.length}</div>
          <div className="text-xs text-[var(--text-secondary)] mt-0.5">
            {sponsors.filter((s) => s.isActive).length} currently active
          </div>
        </div>
        <div className="p-4 rounded-2xl border de-surface">
          <div className="text-[11px] font-mono uppercase text-[var(--text-muted)]">Contract Portfolio</div>
          <div className="font-display text-2xl font-extrabold de-text-accent tabular-nums mt-1">
            {formatMoney(totalPortfolioValue, currency)}
          </div>
          <div className="text-xs text-[var(--text-secondary)] mt-0.5">Combined partnership value</div>
        </div>
        <div className="p-4 rounded-2xl border de-surface">
          <div className="text-[11px] font-mono uppercase text-[var(--text-muted)]">Title &amp; Presenting</div>
          <div className="font-display text-2xl font-extrabold tabular-nums mt-1">
            {sponsors.filter((s) => s.tier === 'title' || s.tier === 'presenting').length}
          </div>
          <div className="text-xs text-[var(--text-secondary)] mt-0.5">Tier-1 marquee placements</div>
        </div>
        <div className="p-4 rounded-2xl border de-surface">
          <div className="text-[11px] font-mono uppercase text-[var(--text-muted)]">Event-Targeted</div>
          <div className="font-display text-2xl font-extrabold tabular-nums mt-1">
            {sponsors.filter((s) => s.targetMode !== 'all').length}
          </div>
          <div className="text-xs text-[var(--text-secondary)] mt-0.5">Scoped to events or categories</div>
        </div>
      </div>

      <div className={`grid gap-6 items-start ${canManage ? 'xl:grid-cols-12' : ''}`}>
        {canManage && (
          <form
            onSubmit={handleSubmit}
            className="xl:col-span-6 rounded-3xl border de-surface p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <HandCoins className="w-4 h-4 de-text-accent" />
                <h3 className="font-display text-lg font-bold">
                  {editingSponsorId ? 'Edit Ticket Sponsor' : 'Register Partner Sponsor'}
                </h3>
              </div>
              {editingSponsorId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-semibold de-text-accent hover:underline"
                >
                  Clear Form
                </button>
              )}
            </div>

            {uploadProgress && <UploadProgressBar progress={uploadProgress} />}

            <div className="grid sm:grid-cols-2 gap-3.5 text-xs">
              <div>
                <label className="block font-mono uppercase text-[10px] text-[var(--text-muted)] mb-1">
                  Sponsor Name *
                </label>
                <input
                  type="text"
                  required
                  value={spName}
                  onChange={(e) => setSpName(e.target.value)}
                  placeholder="e.g. Zemen Reserve"
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                />
              </div>
              <div>
                <label className="block font-mono uppercase text-[10px] text-[var(--text-muted)] mb-1">
                  Sponsor Tier
                </label>
                <select
                  value={spTier}
                  onChange={(e) => setSpTier(e.target.value as SponsorTier)}
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                >
                  <option value="title">Title Sponsor</option>
                  <option value="presenting">Presenting Partner</option>
                  <option value="gold">Gold Partner</option>
                  <option value="partner">Official Partner</option>
                </select>
              </div>
              <div>
                <label className="block font-mono uppercase text-[10px] text-[var(--text-muted)] mb-1">
                  Pass Placement
                </label>
                <select
                  value={spPlacement}
                  onChange={(e) => setSpPlacement(e.target.value as SponsorPlacementMode)}
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                >
                  <option value="both">Header Seal + Footer Plate</option>
                  <option value="header_seal">Header Seal Only</option>
                  <option value="footer_plate">Footer Plate Only</option>
                </select>
              </div>
              <div>
                <label className="block font-mono uppercase text-[10px] text-[var(--text-muted)] mb-1">
                  Target Assignment
                </label>
                <select
                  value={spTargetMode}
                  onChange={(e) => setSpTargetMode(e.target.value as SponsorTargetMode)}
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                >
                  <option value="all">All Events &amp; Passes</option>
                  <option value="events">Specific Events</option>
                  <option value="categories">Specific Categories</option>
                </select>
              </div>

              {spTargetMode === 'events' && (
                <div className="sm:col-span-2 grid sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto p-2.5 rounded-xl border border-[var(--surface-border)] de-surface-subtle">
                  {events.map((ev) => (
                    <label key={ev.id} className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={spTargetEventIds.includes(ev.id)}
                        onChange={(e) =>
                          setSpTargetEventIds((prev) =>
                            e.target.checked ? [...prev, ev.id] : prev.filter((id) => id !== ev.id)
                          )
                        }
                      />
                      <span className="truncate">{ev.title}</span>
                    </label>
                  ))}
                </div>
              )}

              {spTargetMode === 'categories' && (
                <div className="sm:col-span-2 grid sm:grid-cols-2 gap-2 p-2.5 rounded-xl border border-[var(--surface-border)] de-surface-subtle">
                  {categories.map((cat) => (
                    <label key={cat.id} className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={spTargetCategories.includes(cat.name)}
                        onChange={(e) =>
                          setSpTargetCategories((prev) =>
                            e.target.checked
                              ? [...prev, cat.name]
                              : prev.filter((c) => c !== cat.name)
                          )
                        }
                      />
                      <span className="truncate">{cat.name}</span>
                    </label>
                  ))}
                </div>
              )}

              <div className="sm:col-span-2 space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-mono uppercase text-[10px] text-[var(--text-muted)]">
                    Sponsor Logo *
                  </label>
                  <label className="cursor-pointer min-h-[32px] px-3 rounded-xl border border-[var(--surface-border)] hover:border-[var(--accent)] text-xs font-semibold inline-flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5 de-text-accent" />
                    Upload Logo
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleUploadLogo(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                <input
                  type="text"
                  required
                  value={spLogoUrl}
                  onChange={(e) => setSpLogoUrl(e.target.value)}
                  placeholder="/uploads/sponsors/..."
                  className="w-full h-10 px-3 rounded-xl de-input text-xs font-mono"
                />
              </div>

              <div>
                <label className="block font-mono uppercase text-[10px] text-[var(--text-muted)] mb-1">
                  Tagline
                </label>
                <input
                  type="text"
                  value={spTagline}
                  onChange={(e) => setSpTagline(e.target.value)}
                  placeholder="Crafted for Live Sound"
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                />
              </div>
              <div>
                <label className="block font-mono uppercase text-[10px] text-[var(--text-muted)] mb-1">
                  Website URL
                </label>
                <input
                  type="text"
                  value={spWebsiteUrl}
                  onChange={(e) => setSpWebsiteUrl(e.target.value)}
                  placeholder="https://partner.example.com"
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-mono uppercase text-[10px] text-[var(--text-muted)] mb-1">
                  Ticket Holder Promo Offer
                </label>
                <input
                  type="text"
                  value={spPromoOffer}
                  onChange={(e) => setSpPromoOffer(e.target.value)}
                  placeholder="Present pass for complimentary VIP lounge drink"
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                />
              </div>

              {/* Contract & Agreement Metadata */}
              <div className="sm:col-span-2 pt-3 border-t border-[var(--surface-border)]">
                <div className="font-mono text-[10px] uppercase tracking-wider de-text-accent font-semibold mb-2">
                  Commercial Agreement Details (Internal)
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Account Contact Name"
                    className="h-10 px-3 rounded-xl de-input text-xs"
                  />
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="Contact Email"
                    className="h-10 px-3 rounded-xl de-input text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    value={contractValue}
                    onChange={(e) => setContractValue(e.target.value)}
                    placeholder={`Contract Value (${currency})`}
                    className="h-10 px-3 rounded-xl de-input font-mono text-xs"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      value={contractStartDate}
                      onChange={(e) => setContractStartDate(e.target.value)}
                      aria-label="Contract Start Date"
                      className="h-10 px-2.5 rounded-xl de-input text-xs"
                    />
                    <input
                      type="date"
                      value={contractEndDate}
                      onChange={(e) => setContractEndDate(e.target.value)}
                      aria-label="Contract End Date"
                      className="h-10 px-2.5 rounded-xl de-input text-xs"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={agreementNotes}
                    onChange={(e) => setAgreementNotes(e.target.value)}
                    placeholder="Deliverables, exclusivity terms, hospitality allocations..."
                    className="sm:col-span-2 p-3 rounded-xl de-input text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--surface-border)]">
              <div className="flex items-center gap-2">
                {SPONSOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setSpAccentColor(hex)}
                    className={`w-6 h-6 rounded-full border-2 ${
                      spAccentColor === hex ? 'border-white scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-label={`Select accent ${hex}`}
                  />
                ))}
                <label className="flex items-center gap-1.5 text-xs ml-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={spIsActive}
                    onChange={(e) => setSpIsActive(e.target.checked)}
                  />
                  Active
                </label>
              </div>
              <button
                type="submit"
                disabled={savingSponsor}
                className="min-h-[42px] px-6 rounded-xl de-bg-accent text-xs font-bold inline-flex items-center gap-2 disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                {savingSponsor ? 'Saving...' : editingSponsorId ? 'Update Sponsor' : 'Publish Sponsor'}
              </button>
            </div>
          </form>
        )}

        <div className={`${canManage ? 'xl:col-span-6' : ''} space-y-6`}>
          {/* Live Collectible Ticket Preview */}
          <div className="rounded-3xl border de-surface p-5 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono uppercase tracking-[0.18em] de-text-accent font-bold">
                Live Collectible Ticket Preview
              </span>
              <span className="text-[var(--text-muted)] font-mono uppercase">{spTier}</span>
            </div>
            <div className="rounded-3xl border border-[var(--surface-border)] de-surface-subtle overflow-hidden flex de-ticket-foil">
              <div
                className="w-2 shrink-0"
                style={{
                  background: `linear-gradient(180deg, ${spAccentColor} 0%, var(--accent) 100%)`,
                }}
              />
              <div className="flex-1 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">
                      Pass Holder
                    </div>
                    <div className="font-display text-base font-extrabold">Abebe Kebede</div>
                  </div>
                  {(spPlacement === 'header_seal' || spPlacement === 'both') && (
                    <div
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/70 border text-[10px] font-mono text-white"
                      style={{ borderColor: `${spAccentColor}80` }}
                    >
                      {spLogoUrl && (
                        <img
                          src={resolveMediaUrl(spLogoUrl)}
                          alt={spName || 'Sponsor'}
                          className="w-4 h-4 rounded object-cover"
                        />
                      )}
                      <span style={{ color: spAccentColor }}>SPONSORED BY</span>
                      <span className="font-bold">{spName || 'BRAND'}</span>
                    </div>
                  )}
                </div>
                {(spPlacement === 'footer_plate' || spPlacement === 'both') && (
                  <div
                    className="rounded-xl border p-2.5 flex items-center justify-between gap-2"
                    style={{
                      borderColor: `${spAccentColor}50`,
                      background: `linear-gradient(120deg, ${spAccentColor}14 0%, transparent 100%)`,
                    }}
                  >
                    <div className="text-[11px] truncate">
                      <span className="font-mono uppercase font-bold" style={{ color: spAccentColor }}>
                        {spTier} Sponsor
                      </span>
                      {(spPromoOffer || spTagline) && (
                        <div className="text-[var(--text-secondary)] truncate">
                          {spPromoOffer || spTagline}
                        </div>
                      )}
                    </div>
                    {spLogoUrl && (
                      <img
                        src={resolveMediaUrl(spLogoUrl)}
                        alt={spName || 'Sponsor'}
                        className="w-8 h-8 rounded-lg object-cover border border-white/15 shrink-0"
                      />
                    )}
                  </div>
                )}
              </div>
              <div className="w-20 border-l border-dashed border-[var(--accent)]/40 flex items-center justify-center p-2 bg-white">
                <div className="w-12 h-12 rounded bg-zinc-900/90 text-[8px] font-mono text-white flex items-center justify-center text-center">
                  QR GATE
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border de-surface p-5 space-y-4">
            <AdminDataToolbar
              search={search}
              onSearchChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              searchPlaceholder="Search sponsor, contact, offer..."
              filters={[
                {
                  id: 'tier',
                  label: 'Tier',
                  value: tierFilter,
                  onChange: (v) => {
                    setTierFilter(v);
                    setPage(1);
                  },
                  options: [
                    { value: 'all', label: 'All Tiers' },
                    { value: 'title', label: 'Title' },
                    { value: 'presenting', label: 'Presenting' },
                    { value: 'gold', label: 'Gold' },
                    { value: 'partner', label: 'Partner' },
                  ],
                },
                {
                  id: 'status',
                  label: 'State',
                  value: statusFilter,
                  onChange: (v) => {
                    setStatusFilter(v);
                    setPage(1);
                  },
                  options: [
                    { value: 'all', label: 'All' },
                    { value: 'active', label: 'Active' },
                    { value: 'inactive', label: 'Inactive' },
                  ],
                },
              ]}
              onExportCsv={exportCsv}
            />

            {pagedSponsors.length === 0 ? (
              <div className="py-10 text-center text-xs text-[var(--text-muted)] space-y-2">
                <Award className="w-8 h-8 mx-auto opacity-40" />
                <div>No sponsor agreements match your filters.</div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {pagedSponsors.map((sp) => (
                  <div
                    key={sp.id}
                    className="p-3.5 rounded-2xl border border-[var(--surface-border)] de-surface-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <img
                        src={resolveMediaUrl(sp.logoUrl)}
                        alt={sp.name}
                        className="w-11 h-11 rounded-xl object-cover border border-[var(--surface-border)] shrink-0"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-[var(--text-primary)] truncate">
                            {sp.name}
                          </span>
                          <span
                            className={`text-[10px] font-mono uppercase font-bold ${
                              sp.isActive ? 'text-emerald-500' : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {sp.isActive ? 'ACTIVE' : 'INACTIVE'}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                          {sp.tier} · {sp.targetMode} · {sp.placement}
                          {sp.contractValue ? ` · ${formatMoney(sp.contractValue, currency)}` : ''}
                        </div>
                        {(sp.contactName || sp.websiteUrl) && (
                          <div className="text-[11px] text-[var(--text-secondary)] flex flex-wrap items-center gap-2 truncate">
                            {sp.contactName && <span>Contact: {sp.contactName}</span>}
                            {sp.websiteUrl && (
                              <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                                <Globe className="w-3 h-3" />
                                {sp.websiteUrl.replace(/^https?:\/\//, '')}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {canManage && (
                      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                        <button
                          type="button"
                          onClick={() => toggleActive(sp)}
                          className="min-h-[34px] px-2.5 rounded-lg border border-[var(--surface-border)] text-xs font-semibold hover:border-[var(--accent)]"
                        >
                          {sp.isActive ? 'Disable' : 'Enable'}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(sp)}
                          className="w-9 h-9 rounded-lg border border-[var(--surface-border)] flex items-center justify-center hover:border-[var(--accent)]"
                          aria-label={`Edit ${sp.name}`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSponsor(sp)}
                          className="w-9 h-9 rounded-lg border border-red-500/35 text-red-500 flex items-center justify-center hover:bg-red-500/10"
                          aria-label={`Delete ${sp.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
                <AdminPaginationBar
                  page={page}
                  pageSize={pageSize}
                  totalItems={filteredSponsors.length}
                  onPageChange={setPage}
                  onPageSizeChange={setPageSize}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      <AdminConfirmModal
        open={Boolean(confirmDeleteSponsor)}
        title="Remove Sponsor Agreement"
        description={
          confirmDeleteSponsor
            ? `Removing "${confirmDeleteSponsor.name}" stops it from appearing on new ticket orders. Already issued digital tickets keep their historical sponsor seal and footer plate.`
            : ''
        }
        confirmLabel="Remove Sponsor"
        severity="danger"
        loading={deletingSponsor}
        onCancel={() => setConfirmDeleteSponsor(null)}
        onConfirm={async () => {
          if (confirmDeleteSponsor) await handleDelete(confirmDeleteSponsor);
        }}
      />
    </PageStage>
  );
};
