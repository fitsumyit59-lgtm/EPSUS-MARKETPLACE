import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Check,
  Edit3,
  Eye,
  Film,
  Flag,
  Image as ImageIcon,
  Megaphone,
  Pause,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AdAnalyticsSummary,
  AdCampaignItem,
  AdFormat,
  AdLabelType,
  AdPlacement,
  AdReportItem,
  EventCategoryItem,
  EventItem,
  SponsorItem,
  SponsorPlacementMode,
  SponsorTargetMode,
  SponsorTier,
} from '../../types';
import { api } from '../../services/api';
import { formatMoney, formatRelativeTime, prepareMediaForUpload, resolveMediaUrl } from '../../lib/media';
import { getContrastForeground } from '../../lib/themes';
import { PageStage } from '../../components/MotionPrimitives';
import { UploadProgressBar, UploadProgressState } from '../../components/UploadProgressBar';

interface AdminAdsSectionProps {
  events: EventItem[];
  categories: EventCategoryItem[];
  currency: string;
  initialAds?: AdCampaignItem[];
  initialSponsors?: SponsorItem[];
  initialReports?: AdReportItem[];
  onChanged: () => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

const AD_FORMAT_OPTIONS: Array<{ id: AdFormat; label: string; desc: string }> = [
  { id: 'landscape', label: 'Landscape Image', desc: '16:9 showcase card' },
  { id: 'portrait', label: 'Portrait Image', desc: '4:5 tall card' },
  { id: 'square', label: 'Square Image', desc: '1:1 feed square' },
  { id: 'banner', label: 'Wide Banner', desc: 'Horizontal strip' },
  { id: 'video', label: 'Video Ad', desc: 'Muted autoplay + loop' },
  { id: 'sponsored_card', label: 'Sponsored Card', desc: 'Promoted highlight' },
];

const AD_PLACEMENT_OPTIONS: Array<{ id: AdPlacement; label: string }> = [
  { id: 'dashboard_hero', label: 'Dashboard Hero' },
  { id: 'dashboard_banner', label: 'Dashboard Banner' },
  { id: 'explore_feed', label: 'Explore Discovery Feed' },
  { id: 'explore_between', label: 'Between Event Cards' },
  { id: 'event_detail', label: 'Event Detail Info' },
  { id: 'memories_feed', label: 'Event Memories Feed' },
  { id: 'search_results', label: 'Search Results' },
  { id: 'category_page', label: 'Category Pages' },
  { id: 'notifications_area', label: 'Notifications & Alerts' },
  { id: 'offers_showcase', label: 'Promotional Offers' },
];

const AD_LABELS: AdLabelType[] = ['AD', 'SPONSORED', 'PROMOTED', 'SPONSORED BY'];

const SPONSOR_SWATCHES = ['#F59E0B', '#10B981', '#38BDF8', '#EC4899', '#A855F7', '#EF4444'];

function todayIsoDate(): string {
  return new Date().toISOString().split('T')[0];
}

function futureIsoDate(days: number): string {
  return new Date(Date.now() + days * 86400000).toISOString().split('T')[0];
}

export const AdminAdsSection: React.FC<AdminAdsSectionProps> = ({
  events,
  categories,
  currency,
  initialAds = [],
  initialSponsors = [],
  initialReports = [],
  onChanged,
  onToast,
}) => {
  const [subTab, setSubTab] = useState<'campaigns' | 'sponsors' | 'analytics' | 'reports'>('campaigns');

  const [ads, setAds] = useState<AdCampaignItem[]>(initialAds);
  const [sponsors, setSponsors] = useState<SponsorItem[]>(initialSponsors);
  const [reports, setReports] = useState<AdReportItem[]>(initialReports);
  const [analytics, setAnalytics] = useState<AdAnalyticsSummary | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  // Campaign form state
  const [editingAdId, setEditingAdId] = useState<string | null>(null);
  const [advertiserName, setAdvertiserName] = useState('');
  const [advertiserContact, setAdvertiserContact] = useState('');
  const [brandLogoUrl, setBrandLogoUrl] = useState('');
  const [adAccentColor, setAdAccentColor] = useState('#F59E0B');
  const [adTitle, setAdTitle] = useState('');
  const [adHeadline, setAdHeadline] = useState('');
  const [adDescription, setAdDescription] = useState('');
  const [adCtaLabel, setAdCtaLabel] = useState('Explore Offer');
  const [adDestinationUrl, setAdDestinationUrl] = useState('');
  const [adLinkedEventId, setAdLinkedEventId] = useState('');
  const [adFormat, setAdFormat] = useState<AdFormat>('landscape');
  const [adMediaType, setAdMediaType] = useState<'image' | 'video'>('image');
  const [adMediaUrl, setAdMediaUrl] = useState('');
  const [adPosterUrl, setAdPosterUrl] = useState('');
  const [adPlacements, setAdPlacements] = useState<AdPlacement[]>(['dashboard_banner', 'explore_between']);
  const [adLabelType, setAdLabelType] = useState<AdLabelType>('SPONSORED');
  const [adStartDate, setAdStartDate] = useState(todayIsoDate());
  const [adEndDate, setAdEndDate] = useState(futureIsoDate(30));
  const [adDailyStartHour, setAdDailyStartHour] = useState('');
  const [adDailyEndHour, setAdDailyEndHour] = useState('');
  const [adImpressionLimit, setAdImpressionLimit] = useState('');
  const [adClickLimit, setAdClickLimit] = useState('');
  const [adBudgetAmount, setAdBudgetAmount] = useState('');
  const [adStatus, setAdStatus] = useState<'active' | 'paused'>('active');
  const [savingAd, setSavingAd] = useState(false);

  const [adUploadProgress, setAdUploadProgress] = useState<UploadProgressState | null>(null);
  const adAbortRef = useRef<AbortController | null>(null);

  // Sponsor form state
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
  const [savingSponsor, setSavingSponsor] = useState(false);
  const [spUploadProgress, setSpUploadProgress] = useState<UploadProgressState | null>(null);
  const [confirmDeleteAdId, setConfirmDeleteAdId] = useState<string | null>(null);
  const [confirmDeleteSponsorId, setConfirmDeleteSponsorId] = useState<string | null>(null);

  const refreshAll = async () => {
    try {
      const [adsRes, spRes, repRes] = await Promise.all([
        api.getAdminAds(),
        api.getAdminSponsors(),
        api.getAdminAdReports(),
      ]);
      setAds(adsRes.ads);
      setSponsors(spRes.sponsors);
      setReports(repRes.reports);
    } catch {
      // ignore transient
    }
  };

  const refreshAnalytics = async () => {
    setLoadingAnalytics(true);
    try {
      const res = await api.getAdminAdAnalytics();
      setAnalytics(res);
    } catch (err: any) {
      onToast('error', err.message || 'Could not load ad analytics.');
    } finally {
      setLoadingAnalytics(false);
    }
  };

  useEffect(() => {
    refreshAll();
  }, []);

  useEffect(() => {
    if (subTab === 'analytics') {
      refreshAnalytics();
    }
  }, [subTab]);

  const resetAdForm = () => {
    setEditingAdId(null);
    setAdvertiserName('');
    setAdvertiserContact('');
    setBrandLogoUrl('');
    setAdAccentColor('#F59E0B');
    setAdTitle('');
    setAdHeadline('');
    setAdDescription('');
    setAdCtaLabel('Explore Offer');
    setAdDestinationUrl('');
    setAdLinkedEventId('');
    setAdFormat('landscape');
    setAdMediaType('image');
    setAdMediaUrl('');
    setAdPosterUrl('');
    setAdPlacements(['dashboard_banner', 'explore_between']);
    setAdLabelType('SPONSORED');
    setAdStartDate(todayIsoDate());
    setAdEndDate(futureIsoDate(30));
    setAdDailyStartHour('');
    setAdDailyEndHour('');
    setAdImpressionLimit('');
    setAdClickLimit('');
    setAdBudgetAmount('');
    setAdStatus('active');
  };

  const startEditAd = (ad: AdCampaignItem) => {
    setEditingAdId(ad.id);
    setAdvertiserName(ad.advertiserName);
    setAdvertiserContact(ad.advertiserContact || '');
    setBrandLogoUrl(ad.brandLogoUrl || '');
    setAdAccentColor(ad.accentColor || '#F59E0B');
    setAdTitle(ad.title);
    setAdHeadline(ad.headline);
    setAdDescription(ad.description || '');
    setAdCtaLabel(ad.ctaLabel || 'Explore Offer');
    setAdDestinationUrl(ad.destinationUrl || '');
    setAdLinkedEventId(ad.linkedEventId || '');
    setAdFormat(ad.format);
    setAdMediaType(ad.mediaType);
    setAdMediaUrl(ad.mediaUrl);
    setAdPosterUrl(ad.posterUrl || '');
    setAdPlacements(ad.placements || ['dashboard_banner']);
    setAdLabelType(ad.labelType || 'SPONSORED');
    setAdStartDate(ad.startDate || todayIsoDate());
    setAdEndDate(ad.endDate || futureIsoDate(30));
    setAdDailyStartHour(ad.dailyStartHour !== undefined ? String(ad.dailyStartHour) : '');
    setAdDailyEndHour(ad.dailyEndHour !== undefined ? String(ad.dailyEndHour) : '');
    setAdImpressionLimit(ad.impressionLimit ? String(ad.impressionLimit) : '');
    setAdClickLimit(ad.clickLimit ? String(ad.clickLimit) : '');
    setAdBudgetAmount(ad.budgetAmount ? String(ad.budgetAmount) : '');
    setAdStatus(ad.status === 'paused' ? 'paused' : 'active');
  };

  const handleUploadAdMedia = async (file: File, target: 'main' | 'logo' | 'poster') => {
    const controller = new AbortController();
    adAbortRef.current = controller;
    try {
      const isVid = file.type.startsWith('video/');
      if (target === 'main' && isVid) {
        const uploaded = await api.uploadBinaryMedia(file, 'ads', {
          signal: controller.signal,
          onProgress: (info) =>
            setAdUploadProgress({
              percent: info.percent,
              loaded: info.loaded,
              total: info.total,
              fileName: file.name,
              label: `Uploading ad video (${file.name})`,
            }),
        });
        setAdMediaUrl(uploaded.url);
        setAdMediaType('video');
        setAdFormat('video');
      } else {
        const prepared = await prepareMediaForUpload(
          file,
          target === 'logo' ? 'avatars' : 'posters'
        );
        const uploaded = await api.uploadMedia(prepared, 'ads', file.name, {
          signal: controller.signal,
          onProgress: (info) =>
            setAdUploadProgress({
              percent: info.percent,
              loaded: info.loaded,
              total: info.total,
              fileName: file.name,
              label: `Uploading ${target} asset (${file.name})`,
            }),
        });
        if (target === 'logo') setBrandLogoUrl(uploaded.url);
        else if (target === 'poster') setAdPosterUrl(uploaded.url);
        else {
          setAdMediaUrl(uploaded.url);
          setAdMediaType('image');
          if (adFormat === 'video') setAdFormat('landscape');
        }
      }
      onToast('success', 'Advertisement media uploaded.');
    } catch (err: any) {
      if (!String(err?.message || '').toLowerCase().includes('cancel')) {
        onToast('error', err.message || 'Upload failed.');
      }
    } finally {
      setAdUploadProgress(null);
      adAbortRef.current = null;
    }
  };

  const handleSubmitAd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAd(true);
    try {
      const payload: Partial<AdCampaignItem> = {
        advertiserName,
        advertiserContact,
        brandLogoUrl,
        accentColor: adAccentColor,
        title: adTitle,
        headline: adHeadline,
        description: adDescription,
        ctaLabel: adCtaLabel,
        destinationUrl:
          adDestinationUrl.trim() ||
          (adLinkedEventId ? `#/explore/event/${encodeURIComponent(adLinkedEventId)}` : ''),
        linkedEventId: adLinkedEventId,
        format: adFormat,
        mediaType: adFormat === 'video' ? 'video' : adMediaType,
        mediaUrl: adMediaUrl,
        posterUrl: adPosterUrl,
        placements: adPlacements,
        labelType: adLabelType,
        startDate: adStartDate,
        endDate: adEndDate,
        dailyStartHour: adDailyStartHour !== '' ? Number(adDailyStartHour) : undefined,
        dailyEndHour: adDailyEndHour !== '' ? Number(adDailyEndHour) : undefined,
        impressionLimit: adImpressionLimit ? Number(adImpressionLimit) : undefined,
        clickLimit: adClickLimit ? Number(adClickLimit) : undefined,
        budgetAmount: adBudgetAmount ? Number(adBudgetAmount) : 0,
        status: adStatus,
      };
      if (editingAdId) {
        await api.updateAdCampaign(editingAdId, payload);
        onToast('success', 'Ad campaign updated.');
      } else {
        await api.createAdCampaign(payload);
        onToast('success', 'Ad campaign published live.');
      }
      resetAdForm();
      await refreshAll();
      onChanged();
    } catch (err: any) {
      onToast('error', err.message || 'Could not save campaign.');
    } finally {
      setSavingAd(false);
    }
  };

  const toggleAdStatus = async (ad: AdCampaignItem) => {
    try {
      const next = ad.status === 'active' ? 'paused' : 'active';
      await api.setAdCampaignStatus(ad.id, next);
      onToast('info', `Campaign "${ad.title}" set to ${next}.`);
      await refreshAll();
      onChanged();
    } catch (err: any) {
      onToast('error', err.message || 'Could not update ad status.');
    }
  };

  const deleteAd = async (ad: AdCampaignItem) => {
    try {
      await api.deleteAdCampaign(ad.id);
      onToast('info', `Deleted campaign "${ad.title}".`);
      await refreshAll();
      onChanged();
    } catch (err: any) {
      onToast('error', err.message || 'Could not delete campaign.');
    }
  };

  // Sponsor Handlers
  const resetSponsorForm = () => {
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
  };

  const startEditSponsor = (sp: SponsorItem) => {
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
  };

  const handleUploadSponsorLogo = async (file: File) => {
    try {
      const prepared = await prepareMediaForUpload(file, 'avatars');
      const uploaded = await api.uploadMedia(prepared, 'sponsors', file.name, {
        onProgress: (info) =>
          setSpUploadProgress({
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
      setSpUploadProgress(null);
    }
  };

  const handleSubmitSponsor = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSponsor(true);
    try {
      const payload: Partial<SponsorItem> = {
        name: spName,
        logoUrl: spLogoUrl,
        accentColor: spAccentColor,
        tier: spTier,
        placement: spPlacement,
        tagline: spTagline,
        promoOffer: spPromoOffer,
        websiteUrl: spWebsiteUrl,
        targetMode: spTargetMode,
        targetEventIds: spTargetEventIds,
        targetCategories: spTargetCategories,
        isActive: spIsActive,
      };
      if (editingSponsorId) {
        await api.updateSponsor(editingSponsorId, payload);
        onToast('success', 'Sponsor updated. Previously issued tickets keep their historical snapshots.');
      } else {
        await api.createSponsor(payload);
        onToast('success', 'Ticket sponsor added live.');
      }
      resetSponsorForm();
      await refreshAll();
      onChanged();
    } catch (err: any) {
      onToast('error', err.message || 'Could not save sponsor.');
    } finally {
      setSavingSponsor(false);
    }
  };

  const toggleSponsorActive = async (sp: SponsorItem) => {
    try {
      await api.updateSponsor(sp.id, { isActive: !sp.isActive });
      await refreshAll();
      onChanged();
      onToast('info', `${sp.name} ${sp.isActive ? 'deactivated' : 'activated'}.`);
    } catch (err: any) {
      onToast('error', err.message || 'Could not toggle sponsor.');
    }
  };

  const deleteSponsor = async (sp: SponsorItem) => {
    try {
      await api.deleteSponsor(sp.id);
      await refreshAll();
      onChanged();
      onToast('info', `Removed sponsor ${sp.name} (historical passes preserved).`);
    } catch (err: any) {
      onToast('error', err.message || 'Could not remove sponsor.');
    }
  };

  const handleReportAction = async (report: AdReportItem, action: 'dismiss' | 'pause_ad' | 'review') => {
    try {
      await api.resolveAdReport(report.id, action);
      await refreshAll();
      onChanged();
      onToast('success', `Report updated (${action.replace('_', ' ')}).`);
    } catch (err: any) {
      onToast('error', err.message || 'Action failed.');
    }
  };

  const pendingReportsCount = reports.filter((r) => r.status === 'pending').length;

  return (
    <PageStage className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-[0.2em] de-text-accent">
            Commercial &amp; Partner Studio
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
            Advertising Center
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Manage transparent cross-app campaigns, collectible ticket sponsors, real telemetry, and report moderation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 p-1 rounded-2xl border de-surface">
          {(
            [
              { id: 'campaigns', label: 'Ad Campaigns', icon: Megaphone },
              { id: 'sponsors', label: 'Ticket Sponsors', icon: Award },
              { id: 'analytics', label: 'Ad Analytics', icon: BarChart3 },
              { id: 'reports', label: `Reports${pendingReportsCount > 0 ? ` (${pendingReportsCount})` : ''}`, icon: Flag },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  active
                    ? 'de-bg-accent'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: AD CAMPAIGNS */}
      {subTab === 'campaigns' && (
        <div className="grid xl:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSubmitAd}
            className="xl:col-span-7 rounded-3xl border de-surface p-5 sm:p-6 space-y-5"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold">
                {editingAdId ? 'Edit Ad Campaign' : 'Create Ad Campaign'}
              </h2>
              {editingAdId && (
                <button
                  type="button"
                  onClick={resetAdForm}
                  className="text-xs font-semibold de-text-accent hover:underline"
                >
                  New Campaign
                </button>
              )}
            </div>

            {adUploadProgress && (
              <UploadProgressBar
                progress={adUploadProgress}
                onCancel={() => adAbortRef.current?.abort()}
              />
            )}

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Advertiser / Brand Name *
                </label>
                <input
                  type="text"
                  required
                  value={advertiserName}
                  onChange={(e) => setAdvertiserName(e.target.value)}
                  placeholder="e.g. Abyssinia Roast Co."
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Campaign Title (Internal) *
                </label>
                <input
                  type="text"
                  required
                  value={adTitle}
                  onChange={(e) => setAdTitle(e.target.value)}
                  placeholder="Spring Concert Activation"
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Headline Shown to Users *
                </label>
                <input
                  type="text"
                  required
                  value={adHeadline}
                  onChange={(e) => setAdHeadline(e.target.value)}
                  placeholder="VIP Lounge Access + Complimentary Artisanal Coffee"
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={adDescription}
                  onChange={(e) => setAdDescription(e.target.value)}
                  placeholder="Present your pass or tap to claim exclusive member pricing."
                  className="w-full p-3 rounded-xl de-input text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Format
                </label>
                <select
                  value={adFormat}
                  onChange={(e) => {
                    const f = e.target.value as AdFormat;
                    setAdFormat(f);
                    setAdMediaType(f === 'video' ? 'video' : 'image');
                  }}
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                >
                  {AD_FORMAT_OPTIONS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label} — {f.desc}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Transparency Label
                </label>
                <select
                  value={adLabelType}
                  onChange={(e) => setAdLabelType(e.target.value as AdLabelType)}
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                >
                  {AD_LABELS.map((lbl) => (
                    <option key={lbl} value={lbl}>
                      {lbl === 'SPONSORED BY' ? 'SPONSORED BY [BRAND]' : lbl}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  CTA Button Label
                </label>
                <input
                  type="text"
                  value={adCtaLabel}
                  onChange={(e) => setAdCtaLabel(e.target.value)}
                  placeholder="Explore Offer"
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Promote Existing Event (Optional)
                </label>
                <select
                  value={adLinkedEventId}
                  onChange={(e) => setAdLinkedEventId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                >
                  <option value="">External URL / Custom link</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Destination URL {adLinkedEventId ? '(auto-links to event if empty)' : '*'}
                </label>
                <input
                  type="text"
                  value={adDestinationUrl}
                  onChange={(e) => setAdDestinationUrl(e.target.value)}
                  placeholder="https://partner.example.com or #/explore"
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                />
              </div>

              <div className="sm:col-span-2 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                    Creative Media (Image or Video) *
                  </label>
                  <div className="flex items-center gap-2">
                    <label className="cursor-pointer min-h-[34px] px-3 rounded-xl border border-[var(--surface-border)] hover:border-[var(--accent)] text-xs font-semibold inline-flex items-center gap-1.5">
                      <Upload className="w-3.5 h-3.5 de-text-accent" />
                      Upload Image/Video
                      <input
                        type="file"
                        accept="image/*,video/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadAdMedia(f, 'main');
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <label className="cursor-pointer min-h-[34px] px-3 rounded-xl border border-[var(--surface-border)] hover:border-[var(--accent)] text-xs font-semibold inline-flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 de-text-accent" />
                      Brand Logo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleUploadAdMedia(f, 'logo');
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </div>
                </div>
                <input
                  type="text"
                  required
                  value={adMediaUrl}
                  onChange={(e) => setAdMediaUrl(e.target.value)}
                  placeholder="/uploads/ads/... or https://..."
                  className="w-full h-10 px-3 rounded-xl de-input text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Start Date
                </label>
                <input
                  type="date"
                  value={adStartDate}
                  onChange={(e) => setAdStartDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  End Date
                </label>
                <input
                  type="date"
                  value={adEndDate}
                  onChange={(e) => setAdEndDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                />
              </div>

              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Budget ({currency})
                </label>
                <input
                  type="number"
                  min={0}
                  value={adBudgetAmount}
                  onChange={(e) => setAdBudgetAmount(e.target.value)}
                  placeholder="Optional"
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Imp. Cap
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={adImpressionLimit}
                    onChange={(e) => setAdImpressionLimit(e.target.value)}
                    placeholder="No cap"
                    className="w-full h-10 px-3 rounded-xl de-input text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Click Cap
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={adClickLimit}
                    onChange={(e) => setAdClickLimit(e.target.value)}
                    placeholder="No cap"
                    className="w-full h-10 px-3 rounded-xl de-input text-xs"
                  />
                </div>
              </div>

              <div className="sm:col-span-2 space-y-2">
                <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                  Target Placements ({adPlacements.length} selected — Safe non-blocking zones only)
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {AD_PLACEMENT_OPTIONS.map((p) => {
                    const checked = adPlacements.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                          checked
                            ? 'border-[var(--accent)] de-bg-accent-soft font-semibold'
                            : 'border-[var(--surface-border)] de-surface-subtle'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setAdPlacements((prev) =>
                              e.target.checked
                                ? [...prev, p.id]
                                : prev.filter((item) => item !== p.id)
                            )
                          }
                        />
                        <span className="truncate">{p.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 border-t border-[var(--surface-border)]">
              <div className="flex items-center gap-2">
                {SPONSOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setAdAccentColor(hex)}
                    className={`w-6 h-6 rounded-full border-2 ${
                      adAccentColor === hex ? 'border-white scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: hex }}
                    aria-label={`Select accent ${hex}`}
                  />
                ))}
              </div>
              <button
                type="submit"
                disabled={savingAd}
                className="min-h-[42px] px-6 rounded-xl de-bg-accent text-xs font-bold inline-flex items-center gap-2 disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                {savingAd ? 'Saving...' : editingAdId ? 'Save Changes' : 'Publish Campaign'}
              </button>
            </div>
          </form>

          {/* Right Column: Live Pre-Publish Preview + Existing Campaigns */}
          <div className="xl:col-span-5 space-y-6">
            <div className="rounded-3xl border de-surface p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-mono uppercase tracking-[0.18em] de-text-accent font-bold">
                  Live Pre-Publish Ad Preview
                </div>
                <span className="text-[11px] font-mono text-[var(--text-muted)] uppercase">
                  {adFormat}
                </span>
              </div>
              <div
                className="rounded-2xl border overflow-hidden de-surface-subtle"
                style={{ borderColor: `${adAccentColor}55` }}
              >
                <div className="aspect-[16/9] bg-black relative flex items-center justify-center">
                  {adMediaUrl ? (
                    adMediaType === 'video' ? (
                      <video
                        src={resolveMediaUrl(adMediaUrl)}
                        autoPlay
                        muted
                        loop
                        playsInline
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <img
                        src={resolveMediaUrl(adMediaUrl)}
                        alt="Preview"
                        className="w-full h-full object-cover"
                      />
                    )
                  ) : (
                    <div className="text-xs text-zinc-400 flex flex-col items-center gap-1.5">
                      <Film className="w-6 h-6 opacity-60" />
                      Upload image or video creative
                    </div>
                  )}
                  <span
                    className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/80 text-[10px] font-mono font-bold uppercase tracking-wider border"
                    style={{ color: adAccentColor, borderColor: `${adAccentColor}66` }}
                  >
                    {adLabelType === 'SPONSORED BY'
                      ? `SPONSORED BY ${(advertiserName || 'BRAND').toUpperCase()}`
                      : adLabelType}
                  </span>
                </div>
                <div className="p-4 space-y-1.5">
                  <div className="text-[11px] font-mono text-[var(--text-muted)] uppercase">
                    {advertiserName || 'Advertiser Brand'}
                  </div>
                  <div className="font-display text-base font-bold">
                    {adHeadline || 'Your promotional headline appears here'}
                  </div>
                  {adDescription && (
                    <p className="text-xs text-[var(--text-secondary)]">{adDescription}</p>
                  )}
                  <div className="pt-2">
                    <span
                      className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold"
                      style={{
                        backgroundColor: adAccentColor,
                        color: getContrastForeground(adAccentColor),
                      }}
                    >
                      {adCtaLabel || 'Explore Offer'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-3xl border de-surface p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold">
                  Campaign History &amp; Active ({ads.length})
                </h3>
                <button
                  type="button"
                  onClick={refreshAll}
                  className="text-xs de-text-accent inline-flex items-center gap-1"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Refresh
                </button>
              </div>
              {ads.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-6 text-center">
                  No advertising campaigns created yet.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                  {ads.map((ad) => (
                    <div
                      key={ad.id}
                      className="p-3.5 rounded-2xl border border-[var(--surface-border)] de-surface-subtle space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-sm truncate">{ad.title}</div>
                          <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                            {ad.advertiserName} · {ad.format} · {ad.startDate} → {ad.endDate}
                          </div>
                        </div>
                        <span
                          className={`text-[10px] font-mono uppercase font-bold px-2 py-0.5 rounded ${
                            ad.status === 'active'
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : ad.status === 'paused'
                                ? 'bg-amber-500/15 text-amber-400'
                                : 'bg-zinc-500/20 text-[var(--text-muted)]'
                          }`}
                        >
                          {ad.status}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--text-secondary)]">
                        <span className="tabular-nums">
                          {ad.impressions} imp · {ad.clicks} clicks · {ad.uniqueReach} reach
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => toggleAdStatus(ad)}
                            className="px-2 py-1 rounded-lg border border-[var(--surface-border)] hover:border-[var(--accent)] inline-flex items-center gap-1"
                          >
                            {ad.status === 'active' ? (
                              <>
                                <Pause className="w-3 h-3" /> Pause
                              </>
                            ) : (
                              <>
                                <Play className="w-3 h-3" /> Activate
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditAd(ad)}
                            className="px-2 py-1 rounded-lg border border-[var(--surface-border)] hover:border-[var(--accent)]"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>
                          {confirmDeleteAdId === ad.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={async () => {
                                  await deleteAd(ad);
                                  setConfirmDeleteAdId(null);
                                }}
                                className="px-2 py-1 rounded-lg bg-red-600 text-white text-[10px] font-bold"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteAdId(null)}
                                className="px-2 py-1 rounded-lg border border-[var(--surface-border)] text-[10px]"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteAdId(ad.id)}
                              className="px-2 py-1 rounded-lg border border-red-500/35 text-red-500 hover:bg-red-500/10"
                              aria-label="Delete ad campaign"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TICKET SPONSORS */}
      {subTab === 'sponsors' && (
        <div className="grid xl:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSubmitSponsor}
            className="xl:col-span-6 rounded-3xl border de-surface p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold">
                {editingSponsorId ? 'Edit Ticket Sponsor' : 'Add Digital Ticket Sponsor'}
              </h2>
              {editingSponsorId && (
                <button
                  type="button"
                  onClick={resetSponsorForm}
                  className="text-xs font-semibold de-text-accent hover:underline"
                >
                  New Sponsor
                </button>
              )}
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              Sponsors attach to newly issued digital passes automatically with immutable historical snapshots—existing user passes stay intact.
            </p>

            {spUploadProgress && <UploadProgressBar progress={spUploadProgress} />}

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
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
                <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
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
                <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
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
                <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Target Assignment
                </label>
                <select
                  value={spTargetMode}
                  onChange={(e) => setSpTargetMode(e.target.value as SponsorTargetMode)}
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                >
                  <option value="all">All Events &amp; Passes</option>
                  <option value="events">Specific Events</option>
                  <option value="categories">Specific Ticket Categories</option>
                </select>
              </div>

              {spTargetMode === 'events' && (
                <div className="sm:col-span-2 grid sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto p-2 rounded-xl border border-[var(--surface-border)]">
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
                <div className="sm:col-span-2 grid sm:grid-cols-2 gap-2 p-2 rounded-xl border border-[var(--surface-border)]">
                  {categories.map((cat) => (
                    <label key={cat.id} className="flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={spTargetCategories.includes(cat.name)}
                        onChange={(e) =>
                          setSpTargetCategories((prev) =>
                            e.target.checked ? [...prev, cat.name] : prev.filter((c) => c !== cat.name)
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
                  <label className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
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
                        if (f) handleUploadSponsorLogo(f);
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

              <div className="sm:col-span-2">
                <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Ticket Holder Promo Offer / Message (Optional)
                </label>
                <input
                  type="text"
                  value={spPromoOffer}
                  onChange={(e) => setSpPromoOffer(e.target.value)}
                  placeholder="e.g. Present pass for complimentary VIP lounge drink"
                  className="w-full h-10 px-3 rounded-xl de-input text-sm"
                />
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

          {/* Right: Live Ticket Pass Preview & Existing Sponsors */}
          <div className="xl:col-span-6 space-y-6">
            <div className="rounded-3xl border de-surface p-5 space-y-3">
              <div className="text-xs font-mono uppercase tracking-[0.18em] de-text-accent font-bold">
                Live Collectible Ticket Preview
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
                            alt={spName}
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
                        {spPromoOffer && (
                          <div className="text-[var(--text-secondary)] truncate">{spPromoOffer}</div>
                        )}
                      </div>
                      {spLogoUrl && (
                        <img
                          src={resolveMediaUrl(spLogoUrl)}
                          alt={spName}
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

            <div className="rounded-3xl border de-surface p-5 space-y-3">
              <h3 className="font-display text-base font-bold">Configured Sponsors ({sponsors.length})</h3>
              {sponsors.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-6 text-center">
                  No ticket sponsors configured yet.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                  {sponsors.map((sp) => (
                    <div
                      key={sp.id}
                      className="p-3.5 rounded-2xl border border-[var(--surface-border)] de-surface-subtle flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={resolveMediaUrl(sp.logoUrl)}
                          alt={sp.name}
                          className="w-10 h-10 rounded-xl object-cover border border-white/10 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="font-semibold text-sm truncate flex items-center gap-2">
                            <span>{sp.name}</span>
                            <span
                              className={`text-[10px] font-mono uppercase px-1.5 py-0.5 rounded ${
                                sp.isActive
                                  ? 'bg-emerald-500/15 text-emerald-500'
                                  : 'bg-zinc-500/20 text-[var(--text-muted)]'
                              }`}
                            >
                              {sp.isActive ? 'active' : 'inactive'}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-[var(--text-muted)] truncate">
                            {sp.tier} · {sp.targetMode} · {sp.placement}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleSponsorActive(sp)}
                          className="px-2.5 py-1 rounded-lg border border-[var(--surface-border)] text-xs font-semibold hover:border-[var(--accent)]"
                        >
                          {sp.isActive ? 'Disable' : 'Enable'}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditSponsor(sp)}
                          className="p-1.5 rounded-lg border border-[var(--surface-border)] hover:border-[var(--accent)]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {confirmDeleteSponsorId === sp.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteSponsor(sp);
                                setConfirmDeleteSponsorId(null);
                              }}
                              className="px-2 py-1 rounded-lg bg-red-600 text-white text-[10px] font-bold"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteSponsorId(null)}
                              className="px-2 py-1 rounded-lg border border-[var(--surface-border)] text-[10px]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSponsorId(sp.id)}
                            className="p-1.5 rounded-lg border border-red-500/35 text-red-500 hover:bg-red-500/10"
                            aria-label="Delete sponsor"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: REAL ADVERTISING ANALYTICS */}
      {subTab === 'analytics' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">Real-Time Campaign Telemetry</h2>
            <button
              type="button"
              onClick={refreshAnalytics}
              disabled={loadingAnalytics}
              className="min-h-[36px] px-3.5 rounded-xl border de-surface text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingAnalytics ? 'animate-spin' : ''}`} />
              Refresh Telemetry
            </button>
          </div>

          {analytics && (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
                {[
                  { label: 'Total Impressions', val: analytics.totals.impressions.toLocaleString() },
                  { label: 'Unique Reach', val: analytics.totals.uniqueReach.toLocaleString() },
                  { label: 'Total Clicks', val: analytics.totals.clicks.toLocaleString() },
                  { label: 'Overall CTR', val: `${analytics.totals.ctr}%` },
                  { label: 'Video Views', val: analytics.totals.videoViews.toLocaleString() },
                  { label: 'Video Completion', val: `${analytics.totals.videoCompletionRate}%` },
                ].map((k) => (
                  <div key={k.label} className="p-4 rounded-2xl border de-surface space-y-1">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
                      {k.label}
                    </div>
                    <div className="font-display text-2xl font-extrabold tabular-nums">{k.val}</div>
                  </div>
                ))}
              </div>

              <div className="grid lg:grid-cols-2 gap-6">
                <div className="p-5 rounded-3xl border de-surface space-y-3">
                  <h3 className="font-display text-base font-bold">Daily Impressions &amp; Clicks</h3>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={analytics.byDay}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--surface-border)" opacity={0.5} />
                        <XAxis dataKey="date" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} />
                        <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'var(--surface-elevated)',
                            border: '1px solid var(--surface-border)',
                            borderRadius: '12px',
                            fontSize: '12px',
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="impressions"
                          stroke="var(--accent)"
                          fill="var(--accent)"
                          fillOpacity={0.22}
                        />
                        <Area
                          type="monotone"
                          dataKey="clicks"
                          stroke="#10B981"
                          fill="#10B981"
                          fillOpacity={0.2}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="p-5 rounded-3xl border de-surface space-y-3">
                  <h3 className="font-display text-base font-bold">Placement Performance</h3>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.byPlacement}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--surface-border)" opacity={0.5} />
                        <XAxis dataKey="placement" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} />
                        <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'var(--surface-elevated)',
                            border: '1px solid var(--surface-border)',
                            borderRadius: '12px',
                            fontSize: '12px',
                          }}
                        />
                        <Bar dataKey="impressions" fill="var(--accent)" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="clicks" fill="#10B981" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="grid lg:grid-cols-2 gap-6">
                <div className="rounded-3xl border de-surface p-5 space-y-3 overflow-x-auto">
                  <h3 className="font-display text-base font-bold">Campaign Breakdown</h3>
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--surface-border)] font-mono uppercase text-[var(--text-muted)]">
                      <tr>
                        <th className="py-2 pr-2">Campaign</th>
                        <th className="py-2 px-2">Status</th>
                        <th className="py-2 px-2">Imp.</th>
                        <th className="py-2 px-2">Clicks</th>
                        <th className="py-2 pl-2 text-right">CTR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--surface-border)]">
                      {analytics.byCampaign.map((c) => (
                        <tr key={c.id}>
                          <td className="py-2.5 pr-2 font-semibold truncate max-w-[160px]">{c.title}</td>
                          <td className="py-2.5 px-2 font-mono uppercase text-[10px]">{c.status}</td>
                          <td className="py-2.5 px-2 font-mono tabular-nums">{c.impressions}</td>
                          <td className="py-2.5 px-2 font-mono tabular-nums">{c.clicks}</td>
                          <td className="py-2.5 pl-2 text-right font-mono font-bold de-text-accent tabular-nums">
                            {c.ctr}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="rounded-3xl border de-surface p-5 space-y-3 overflow-x-auto">
                  <h3 className="font-display text-base font-bold">Advertiser Performance</h3>
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--surface-border)] font-mono uppercase text-[var(--text-muted)]">
                      <tr>
                        <th className="py-2 pr-2">Advertiser</th>
                        <th className="py-2 px-2">Ads</th>
                        <th className="py-2 px-2">Reach</th>
                        <th className="py-2 px-2">CTR</th>
                        <th className="py-2 pl-2 text-right">Budget</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--surface-border)]">
                      {analytics.byAdvertiser.map((a) => (
                        <tr key={a.advertiserName}>
                          <td className="py-2.5 pr-2 font-semibold truncate max-w-[160px]">
                            {a.advertiserName}
                          </td>
                          <td className="py-2.5 px-2 font-mono tabular-nums">{a.campaignsCount}</td>
                          <td className="py-2.5 px-2 font-mono tabular-nums">{a.uniqueReach}</td>
                          <td className="py-2.5 px-2 font-mono tabular-nums">{a.ctr}%</td>
                          <td className="py-2.5 pl-2 text-right font-mono font-bold tabular-nums">
                            {formatMoney(a.totalBudget, currency)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 4: AD REPORTS */}
      {subTab === 'reports' && (
        <div className="rounded-3xl border de-surface p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">User Ad Reports Moderation</h2>
            <span className="text-xs font-mono text-[var(--text-muted)]">
              {pendingReportsCount} pending review
            </span>
          </div>
          {reports.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--text-muted)] space-y-2">
              <ShieldCheck className="w-8 h-8 de-text-accent mx-auto" />
              <div>No advertisements have been reported by users.</div>
            </div>
          ) : (
            <div className="space-y-3">
              {reports.map((r) => (
                <div
                  key={r.id}
                  className="p-4 rounded-2xl border border-[var(--surface-border)] de-surface-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-mono">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                      <span className="font-bold text-[var(--text-primary)]">{r.adTitle}</span>
                      <span className="text-[var(--text-muted)]">· {r.advertiserName}</span>
                      <span className="px-1.5 py-0.5 rounded bg-black/25 uppercase text-[10px]">
                        {r.status}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Reason: “{r.reason}” — reported by {r.userName} on{' '}
                      <span className="font-mono">{r.placement}</span> ({formatRelativeTime(r.createdAt)})
                    </p>
                  </div>
                  {r.status === 'pending' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleReportAction(r, 'pause_ad')}
                        className="min-h-[34px] px-3 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold"
                      >
                        Pause Ad
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReportAction(r, 'dismiss')}
                        className="min-h-[34px] px-3 rounded-lg border border-[var(--surface-border)] text-xs font-semibold"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </PageStage>
  );
};
