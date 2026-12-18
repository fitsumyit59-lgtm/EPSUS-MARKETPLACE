import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Download,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import {
  AdAnalyticsSummary,
  AdminGrowthAnalytics,
  AdminOverviewData,
  DigitalTicket,
  EventItem,
  SponsorItem,
  TicketOrder,
} from '../../types';
import { api } from '../../services/api';
import { formatMoney } from '../../lib/media';
import { PageStage } from '../../components/MotionPrimitives';
import { exportJsonFile, exportRowsToCsv } from '../../components/admin/AdminDataToolbar';

interface AdminAnalyticsSectionProps {
  overview: AdminOverviewData | null;
  events: EventItem[];
  orders: TicketOrder[];
  tickets: DigitalTicket[];
  sponsors: SponsorItem[];
  currency: string;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

const CHART_COLORS = ['#F59E0B', '#10B981', '#38BDF8', '#A855F7', '#F43F5E'];

export const AdminAnalyticsSection: React.FC<AdminAnalyticsSectionProps> = ({
  overview,
  events,
  orders,
  tickets,
  sponsors,
  currency,
  onToast,
}) => {
  const [growth, setGrowth] = useState<AdminGrowthAnalytics | null>(null);
  const [adAnalytics, setAdAnalytics] = useState<AdAnalyticsSummary | null>(null);
  const [serviceFeesTotal, setServiceFeesTotal] = useState<number>(0);
  const [netRevenue, setNetRevenue] = useState<number>(0);
  const [totalRefunded, setTotalRefunded] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const [gRes, adRes, finRes] = await Promise.all([
        api.getAdminGrowthAnalytics().catch(() => null),
        api.getAdminAdAnalytics().catch(() => null),
        api.getFinanceSummary().catch(() => null),
      ]);
      if (gRes) setGrowth(gRes);
      if (adRes) setAdAnalytics(adRes);
      if (finRes) {
        setServiceFeesTotal(Number(finRes.estimatedServiceFees || 0));
        setNetRevenue(Number(finRes.netRevenue || 0));
        setTotalRefunded(Number(finRes.totalRefunded || 0));
      }
    } catch (err: any) {
      onToast('error', err.message || 'Could not refresh BI telemetry.');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const gateStats = useMemo(() => {
    const activePasses = tickets.filter((t) => t.status !== 'cancelled');
    const totalEntitled = activePasses.reduce((s, t) => s + Math.max(1, Number(t.quantity || 1)), 0);
    const totalChecked = activePasses.reduce(
      (s, t) => s + Number(t.checkedInCount ?? (t.status === 'used' ? Math.max(1, Number(t.quantity || 1)) : 0)),
      0
    );
    const rate = totalEntitled > 0 ? Math.round((totalChecked / totalEntitled) * 1000) / 10 : 0;
    return { totalEntitled, totalChecked, rate };
  }, [tickets]);

  const sponsorPortfolioValue = useMemo(
    () => sponsors.reduce((sum, s) => sum + Number(s.contractValue || 0), 0),
    [sponsors]
  );

  const orderStatusData = useMemo(() => {
    const approved = orders.filter((o) => o.status === 'approved').length;
    const pending = orders.filter((o) => o.status === 'pending').length;
    const rejected = orders.filter((o) => o.status === 'rejected').length;
    return [
      { name: 'Approved', value: approved },
      { name: 'Pending', value: pending },
      { name: 'Rejected', value: rejected },
    ].filter((d) => d.value > 0);
  }, [orders]);

  const handleExportReportCsv = () => {
    exportRowsToCsv(
      'dynamic-events-analytics-events.csv',
      ['Event', 'Category', 'Views', 'Saves', 'Shares', 'Sold', 'Conversion %'],
      (growth?.topEvents || []).map((e) => [
        e.title,
        e.category,
        e.views,
        e.saves,
        e.shares,
        e.sold,
        e.conversionRate,
      ])
    );
    onToast('success', 'Exported event conversion analytics CSV.');
  };

  const handleExportBiJson = () => {
    exportJsonFile('dynamic-events-bi-snapshot.json', {
      exportedAt: new Date().toISOString(),
      currency,
      gateStats,
      sponsorPortfolioValue,
      netRevenue,
      totalRefunded,
      serviceFeesTotal,
      overview,
      growth,
      adAnalytics,
      eventsCount: events.length,
    });
    onToast('success', 'Exported complete BI telemetry snapshot JSON.');
  };

  return (
    <PageStage className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Analytics &amp; Business Intelligence
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Live conversion telemetry, attendee retention cohorts, sponsor portfolio performance, and ad delivery attribution.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadAnalytics}
            className="min-h-[38px] px-3.5 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleExportReportCsv}
            className="min-h-[38px] px-3.5 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)]"
          >
            <Download className="w-3.5 h-3.5" />
            Export Events CSV
          </button>
          <button
            type="button"
            onClick={handleExportBiJson}
            className="min-h-[38px] px-3.5 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)]"
          >
            <Download className="w-3.5 h-3.5" />
            BI JSON
          </button>
        </div>
      </div>

      {/* Executive BI KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl border de-surface-specular">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            DAU / WAU / MAU
          </div>
          <div className="text-xl font-display font-extrabold tabular-nums mt-1">
            {growth ? `${growth.dau} / ${growth.wau} / ${growth.mau}` : '—'}
          </div>
          <div className="text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5">
            {growth?.totalRegistrations ?? 0} total members
          </div>
        </div>

        <div className="p-4 rounded-2xl border de-surface-specular">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            Net Ticket Revenue
          </div>
          <div className="text-xl font-display font-extrabold tabular-nums de-text-accent mt-1">
            {formatMoney(netRevenue || overview?.metrics.totalRevenue || 0, currency)}
          </div>
          <div className="text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5">
            Fees: {formatMoney(serviceFeesTotal, currency)} · Refunds: {formatMoney(totalRefunded, currency)}
          </div>
        </div>

        <div className="p-4 rounded-2xl border de-surface-specular">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            Conversion &amp; Repeat Rate
          </div>
          <div className="text-xl font-display font-extrabold tabular-nums mt-1">
            {growth ? `${growth.viewToOrderConversionRate}%` : '—'}
          </div>
          <div className="text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5">
            Repeat buyers: {growth?.repeatBuyerRate ?? 0}%
          </div>
        </div>

        <div className="p-4 rounded-2xl border de-surface-specular">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            Gate Attendance &amp; Sponsors
          </div>
          <div className="text-xl font-display font-extrabold tabular-nums mt-1">
            {gateStats.rate}% ({gateStats.totalChecked}/{gateStats.totalEntitled})
          </div>
          <div className="text-[11px] text-[var(--text-muted)] tabular-nums mt-0.5">
            Sponsors: {formatMoney(sponsorPortfolioValue, currency)}
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 rounded-3xl border de-surface-specular p-5 sm:p-6 space-y-4">
          <h3 className="font-display text-base font-extrabold flex items-center gap-2">
            <TrendingUp className="w-4 h-4 de-text-accent" />
            Daily Revenue Trend ({currency})
          </h3>
          <div className="h-64 xl:h-72 min-[2560px]:h-88">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={overview?.revenueByDay || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--surface-border)" opacity={0.5} vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface-elevated)',
                    border: '1px solid var(--surface-border)',
                    borderRadius: '14px',
                    fontSize: '12px',
                    color: 'var(--text-primary)',
                    boxShadow: 'var(--shadow-elevated)',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="var(--accent)"
                  fill="var(--accent)"
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 rounded-3xl border de-surface-specular p-5 sm:p-6 space-y-4">
          <h3 className="font-display text-base font-extrabold">Revenue by Event ({currency})</h3>
          <div className="h-64 xl:h-72 min-[2560px]:h-88">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={(overview?.revenueByEvent || []).slice(0, 6)}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--surface-border)" opacity={0.5} vertical={false} />
                <XAxis
                  dataKey="title"
                  tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                  tickFormatter={(v) => String(v).slice(0, 10)}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface-elevated)',
                    border: '1px solid var(--surface-border)',
                    borderRadius: '14px',
                    fontSize: '12px',
                    color: 'var(--text-primary)',
                    boxShadow: 'var(--shadow-elevated)',
                  }}
                />
                <Bar dataKey="revenue" fill="var(--accent)" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-3 rounded-3xl border de-surface de-surface-specular p-5 sm:p-6 space-y-4">
          <h3 className="font-display text-base font-extrabold">Order Verification Mix</h3>
          {orderStatusData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-[var(--text-muted)]">
              No ticket orders recorded yet.
            </div>
          ) : (
            <div className="h-64 xl:h-72 min-[2560px]:h-88 flex flex-col">
              <div className="flex-1 min-h-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={orderStatusData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={42}
                      outerRadius={68}
                      paddingAngle={3}
                    >
                      {orderStatusData.map((_, idx) => (
                        <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--surface-elevated)',
                        border: '1px solid var(--surface-border)',
                        borderRadius: '14px',
                        fontSize: '12px',
                        color: 'var(--text-primary)',
                        boxShadow: 'var(--shadow-elevated)',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap justify-center gap-3 text-[11px] font-mono">
                {orderStatusData.map((d, idx) => (
                  <span key={d.name} className="inline-flex items-center gap-1.5 tabular-nums">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                    />
                    {d.name}: {d.value}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Top Events, Top Organizers, Ad Performance */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="rounded-3xl border de-surface de-surface-specular p-5 space-y-3">
          <h3 className="font-display text-base font-extrabold">Top Converting Events</h3>
          {!(growth?.topEvents?.length) ? (
            <p className="text-xs text-[var(--text-muted)] py-6">No event traffic data yet.</p>
          ) : (
            <div className="divide-y divide-[var(--surface-border)]">
              {growth.topEvents.map((e) => (
                <div key={e.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--text-primary)] truncate">{e.title}</div>
                    <div className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                      {e.views} views · {e.saves} saves · {e.sold} sold
                    </div>
                  </div>
                  <span className="font-mono font-bold tabular-nums de-text-accent shrink-0">
                    {e.conversionRate}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-3xl border de-surface de-surface-specular p-5 space-y-3">
          <h3 className="font-display text-base font-extrabold">Organizer Performance</h3>
          {!(growth?.topOrganizers?.length) ? (
            <p className="text-xs text-[var(--text-muted)] py-6">Organizer breakdown populates as events sell.</p>
          ) : (
            <div className="divide-y divide-[var(--surface-border)]">
              {growth.topOrganizers.map((o) => (
                <div key={o.organizerName} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-[var(--text-primary)] truncate">{o.organizerName}</div>
                    <div className="text-[11px] font-mono text-[var(--text-muted)] tabular-nums">
                      {o.eventsCount} event(s) · {o.ticketsSold} tickets · {o.followers} followers
                    </div>
                  </div>
                  <span className="font-mono font-bold tabular-nums de-text-accent shrink-0">
                    {formatMoney(o.revenue, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-3xl border de-surface de-surface-specular p-5 space-y-3">
          <h3 className="font-display text-base font-extrabold">Advertising Attribution</h3>
          {!adAnalytics ? (
            <p className="text-xs text-[var(--text-muted)] py-6">No advertising metrics available.</p>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl border border-[var(--surface-border)] de-surface-subtle">
                  <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">Impressions</div>
                  <div className="text-base font-bold font-mono tabular-nums mt-0.5">
                    {adAnalytics.totals.impressions}
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-[var(--surface-border)] de-surface-subtle">
                  <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">Avg CTR</div>
                  <div className="text-base font-bold font-mono tabular-nums de-text-accent mt-0.5">
                    {adAnalytics.totals.ctr}%
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-[var(--surface-border)] de-surface-subtle">
                  <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">Video Views</div>
                  <div className="text-base font-bold font-mono tabular-nums mt-0.5">
                    {adAnalytics.totals.videoViews}
                  </div>
                </div>
                <div className="p-3 rounded-xl border border-[var(--surface-border)] de-surface-subtle">
                  <div className="text-[10px] font-mono uppercase text-[var(--text-muted)]">Video Completion</div>
                  <div className="text-base font-bold font-mono tabular-nums text-emerald-500 mt-0.5">
                    {adAnalytics.totals.videoCompletionRate}%
                  </div>
                </div>
              </div>
              <div className="divide-y divide-[var(--surface-border)]">
                {(overview?.paymentMethodBreakdown || []).map((pm) => (
                  <div key={pm.name} className="py-2 flex items-center justify-between">
                    <span className="font-medium truncate">{pm.name} ({pm.count})</span>
                    <span className="font-mono font-bold tabular-nums de-text-accent">
                      {formatMoney(pm.amount, currency)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </PageStage>
  );
};
