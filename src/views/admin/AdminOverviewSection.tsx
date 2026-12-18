import React, { useEffect, useState } from 'react';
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
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  DollarSign,
  HandCoins,
  Megaphone,
  RefreshCw,
  RotateCcw,
  Ticket,
  Users,
} from 'lucide-react';
import { AdminOverviewData, AdminTabId, TicketOrder, User } from '../../types';
import { api } from '../../services/api';
import { hasAdminPermission } from '../../lib/adminPermissions';
import { formatMoney, formatRelativeTime } from '../../lib/media';
import { AnimatedCounter, PageStage } from '../../components/MotionPrimitives';

interface AdminOverviewSectionProps {
  data: AdminOverviewData | null;
  currency: string;
  currentUser: User;
  onRefresh: () => void;
  onNavigateTab?: (tab: AdminTabId) => void;
  onInspectOrder?: (order: TicketOrder) => void;
  onInspectUser?: (userId: string) => void;
}

const DATE_RANGES: Array<{ label: string; days?: number }> = [
  { label: '7D', days: 7 },
  { label: '30D', days: 30 },
  { label: '90D', days: 90 },
  { label: 'All Time' },
];

export const AdminOverviewSection: React.FC<AdminOverviewSectionProps> = ({
  data,
  currency,
  currentUser,
  onRefresh,
  onNavigateTab,
  onInspectOrder,
  onInspectUser,
}) => {
  const [selectedDays, setSelectedDays] = useState<number | undefined>(30);
  const [scopedData, setScopedData] = useState<AdminOverviewData | null>(data);
  const [loadingRange, setLoadingRange] = useState(false);

  useEffect(() => {
    setScopedData(data);
  }, [data]);

  const handleRangeChange = async (days?: number) => {
    setSelectedDays(days);
    setLoadingRange(true);
    try {
      const next = await api.getAdminOverview(days);
      setScopedData(next);
    } catch {
      // fallback to parent refresh
    } finally {
      setLoadingRange(false);
    }
  };

  const view = scopedData || data;
  if (!view) {
    return (
      <div className="p-10 rounded-3xl border de-surface text-center text-sm text-[var(--text-muted)]">
        Loading command center telemetry...
      </div>
    );
  }

  const m = view.metrics;
  const stats: Array<{
    label: string;
    numericValue?: number;
    formattedValue?: string;
    sub: string;
    icon: React.ComponentType<{ className?: string }>;
    targetTab: AdminTabId;
    permitted: boolean;
  }> = [
    {
      label: 'Total Members',
      numericValue: m.totalUsers,
      sub: `${m.activeUsers} active accounts`,
      icon: Users,
      targetTab: 'users',
      permitted: hasAdminPermission(currentUser, 'users.view'),
    },
    {
      label: 'Published Events',
      numericValue: m.publishedEvents,
      sub: `${m.upcomingEvents} upcoming · ${m.totalEvents} total`,
      icon: Calendar,
      targetTab: 'events',
      permitted: hasAdminPermission(currentUser, 'events.view'),
    },
    {
      label: 'Tickets Issued',
      numericValue: m.totalTicketsSold,
      sub: `${m.totalCheckedInTickets ?? 0} checked in at gate`,
      icon: Ticket,
      targetTab: 'tickets',
      permitted: hasAdminPermission(currentUser, 'tickets.view'),
    },
    {
      label: 'Gross Revenue',
      formattedValue: formatMoney(m.totalRevenue, currency),
      sub: `${m.approvedPayments} approved orders`,
      icon: DollarSign,
      targetTab: 'payments',
      permitted: hasAdminPermission(currentUser, ['payments.view', 'analytics.view']),
    },
    {
      label: 'Pending Proofs',
      numericValue: m.pendingPayments,
      sub: 'Awaiting payment verification',
      icon: Clock,
      targetTab: 'payments',
      permitted: hasAdminPermission(currentUser, 'payments.view'),
    },
    {
      label: 'Refunded Volume',
      formattedValue: formatMoney(m.totalRefundedAmount ?? 0, currency),
      sub: `${m.rejectedPayments} rejected proofs`,
      icon: RotateCcw,
      targetTab: 'payments',
      permitted: hasAdminPermission(currentUser, 'payments.view'),
    },
    {
      label: 'Active Sponsors',
      numericValue: m.activeSponsorsCount ?? 0,
      sub: 'Live ticket & portal partners',
      icon: HandCoins,
      targetTab: 'sponsors',
      permitted: hasAdminPermission(currentUser, 'sponsors.view'),
    },
    {
      label: 'Active Ad Campaigns',
      numericValue: m.activeAdsCount ?? 0,
      sub: `${m.pendingAdReportsCount ?? 0} pending ad reports`,
      icon: Megaphone,
      targetTab: 'ads',
      permitted: hasAdminPermission(currentUser, 'ads.view'),
    },
    {
      label: 'Event Memories',
      numericValue: m.totalMemories,
      sub: `${m.reportedMemories} flagged posts`,
      icon: Activity,
      targetTab: 'memories',
      permitted: hasAdminPermission(currentUser, 'memories.view'),
    },
    {
      label: 'Password Resets',
      numericValue: m.pendingRecoveriesCount ?? 0,
      sub: 'Pending staff approval',
      icon: CheckCircle2,
      targetTab: 'users',
      permitted: hasAdminPermission(currentUser, 'users.manage'),
    },
  ];

  const actionQueue = [
    {
      label: 'Pending Payment Verifications',
      count: m.pendingPayments,
      tab: 'payments' as AdminTabId,
      show: m.pendingPayments > 0 && hasAdminPermission(currentUser, 'payments.view'),
    },
    {
      label: 'Password Recovery Requests',
      count: m.pendingRecoveriesCount ?? 0,
      tab: 'users' as AdminTabId,
      show: (m.pendingRecoveriesCount ?? 0) > 0 && hasAdminPermission(currentUser, 'users.manage'),
    },
    {
      label: 'Reported Community Memories',
      count: m.reportedMemories,
      tab: 'memories' as AdminTabId,
      show: m.reportedMemories > 0 && hasAdminPermission(currentUser, 'memories.manage'),
    },
    {
      label: 'Reported Advertisements',
      count: m.pendingAdReportsCount ?? 0,
      tab: 'ads' as AdminTabId,
      show: (m.pendingAdReportsCount ?? 0) > 0 && hasAdminPermission(currentUser, 'ads.moderate'),
    },
  ].filter((q) => q.show);

  return (
    <PageStage className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] de-text-accent font-semibold">
            EXECUTIVE COMMAND CENTER
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
            Platform Overview
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            Real-time operations across ticketing, payments, gate check-ins, community, and campaigns.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-[var(--surface-border)] de-surface p-1">
            {DATE_RANGES.map((r) => {
              const active = selectedDays === r.days;
              return (
                <button
                  key={r.label}
                  type="button"
                  onClick={() => handleRangeChange(r.days)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-colors ${
                    active
                      ? 'de-bg-accent'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {r.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => {
              onRefresh();
              handleRangeChange(selectedDays);
            }}
            className="min-h-[38px] px-3.5 rounded-xl border border-[var(--surface-border)] de-surface text-xs font-semibold hover:border-[var(--accent)] inline-flex items-center gap-2"
          >
            <RefreshCw className={`w-3.5 h-3.5 de-text-accent ${loadingRange ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Action Required Queue */}
      {actionQueue.length > 0 && (
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="font-bold text-[var(--text-primary)]">
              Pending Attention Queue:
            </span>
            <span className="text-[var(--text-secondary)]">
              {actionQueue.map((q) => `${q.count} ${q.label.toLowerCase()}`).join(' · ')}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {actionQueue.map((item) => (
              <button
                key={item.tab + item.label}
                type="button"
                onClick={() => onNavigateTab?.(item.tab)}
                className="px-3 py-1.5 rounded-xl de-surface border border-[var(--surface-border)] hover:border-[var(--accent)] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <span>{item.label}</span>
                <span className="font-mono font-bold de-text-accent tabular-nums">
                  ({item.count})
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3.5">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <button
              key={s.label}
              type="button"
              disabled={!s.permitted}
              onClick={() => s.permitted && onNavigateTab?.(s.targetTab)}
              className="text-left p-4 rounded-2xl border de-surface-specular de-card-lift space-y-1.5 group disabled:opacity-80 disabled:cursor-default"
            >
              <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] font-medium">
                <span className="truncate">{s.label}</span>
                <Icon className="w-4 h-4 de-text-accent shrink-0" />
              </div>
              <div className="font-display text-xl sm:text-2xl font-extrabold tabular-nums text-[var(--text-primary)] truncate">
                {s.numericValue !== undefined ? (
                  <AnimatedCounter value={s.numericValue} />
                ) : (
                  s.formattedValue
                )}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] flex items-center justify-between gap-1">
                <span className="truncate">{s.sub}</span>
                {s.permitted && (
                  <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 de-text-accent transition-opacity shrink-0" />
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="p-5 sm:p-6 rounded-3xl border de-surface-specular space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-extrabold tracking-tight">
              Approved Revenue Trend ({currency})
            </h3>
            <span className="font-mono text-[11px] text-[var(--text-muted)]">
              {selectedDays ? `Last ${selectedDays} days` : 'Full window'}
            </span>
          </div>
          <div className="h-64 xl:h-72 min-[2560px]:h-88">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={view.revenueByDay}>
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
                  strokeWidth={2.5}
                  fill="var(--accent)"
                  fillOpacity={0.2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 sm:p-6 rounded-3xl border de-surface-specular space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-extrabold tracking-tight">
              Ticket Sales by Event
            </h3>
            <span className="font-mono text-[11px] text-[var(--text-muted)]">Top events</span>
          </div>
          <div className="h-64 xl:h-72 min-[2560px]:h-88">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={view.revenueByEvent.slice(0, 6)}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--surface-border)" opacity={0.5} vertical={false} />
                <XAxis
                  dataKey="title"
                  tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                  tickFormatter={(v) => String(v).slice(0, 12)}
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
                <Bar dataKey="sold" fill="var(--accent-secondary)" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Payment Channels Breakdown */}
      {view.paymentMethodBreakdown.length > 0 && (
        <div className="p-5 rounded-3xl border de-surface de-surface-specular space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-extrabold flex items-center gap-2">
              <CreditCard className="w-4 h-4 de-text-accent" />
              Payment Channel Distribution
            </h3>
            {hasAdminPermission(currentUser, 'payments.view') && (
              <button
                type="button"
                onClick={() => onNavigateTab?.('payments')}
                className="text-xs font-semibold de-text-accent hover:underline"
              >
                Open Finance Ledger
              </button>
            )}
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {view.paymentMethodBreakdown.map((pm) => (
              <div
                key={pm.name}
                className="p-3.5 rounded-2xl border border-[var(--surface-border)] de-surface-subtle space-y-1"
              >
                <div className="text-xs font-semibold truncate">{pm.name}</div>
                <div className="font-mono text-base font-bold tabular-nums de-text-accent">
                  {formatMoney(pm.amount, currency)}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                  {pm.count} approved orders
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Registrations, Transactions & Audit Feed */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="p-5 rounded-3xl border de-surface de-surface-specular space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-extrabold">Recent Registrations</h3>
            {hasAdminPermission(currentUser, 'users.view') && (
              <button
                type="button"
                onClick={() => onNavigateTab?.('users')}
                className="text-xs font-semibold de-text-accent hover:underline"
              >
                All Users
              </button>
            )}
          </div>
          <div className="divide-y divide-[var(--surface-border)]">
            {view.recentRegistrations.slice(0, 6).map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => (onInspectUser ? onInspectUser(u.id) : onNavigateTab?.('users'))}
                className="w-full text-left py-2.5 px-2 -mx-2 rounded-xl flex items-center justify-between gap-2 text-xs hover:bg-[var(--surface-subtle)]"
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate">{u.fullName}</div>
                  <div className="text-[var(--text-muted)] truncate">{u.email}</div>
                </div>
                <span className="font-mono text-[11px] text-[var(--text-muted)] shrink-0">
                  {formatRelativeTime(u.createdAt)}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 rounded-3xl border de-surface de-surface-specular space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-extrabold">Recent Transactions</h3>
            {hasAdminPermission(currentUser, 'payments.view') && (
              <button
                type="button"
                onClick={() => onNavigateTab?.('payments')}
                className="text-xs font-semibold de-text-accent hover:underline"
              >
                Queue
              </button>
            )}
          </div>
          {view.recentTransactions.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-4">No ticket orders submitted yet.</p>
          ) : (
            <div className="divide-y divide-[var(--surface-border)]">
              {view.recentTransactions.slice(0, 6).map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => (onInspectOrder ? onInspectOrder(o) : onNavigateTab?.('payments'))}
                  className="w-full text-left py-2.5 px-2 -mx-2 rounded-xl flex items-center justify-between gap-2 text-xs hover:bg-[var(--surface-subtle)]"
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">
                      {o.userName} · {o.orderNumber}
                    </div>
                    <div className="text-[var(--text-muted)] truncate">
                      {o.paymentMethodName} · {o.status.toUpperCase()}
                    </div>
                  </div>
                  <span className="font-mono font-semibold tabular-nums shrink-0 de-text-accent">
                    {formatMoney(o.totalAmount, o.currency)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="p-5 rounded-3xl border de-surface de-surface-specular space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-extrabold">Recent Audit Activity</h3>
            {hasAdminPermission(currentUser, 'security.view') && (
              <button
                type="button"
                onClick={() => onNavigateTab?.('security')}
                className="text-xs font-semibold de-text-accent hover:underline"
              >
                Audit Log
              </button>
            )}
          </div>
          <div className="divide-y divide-[var(--surface-border)] max-h-72 overflow-y-auto pr-1">
            {view.activityFeed.slice(0, 8).map((log) => (
              <div key={log.id} className="py-2.5 space-y-0.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] de-text-accent font-semibold truncate">
                    {log.action}
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)] shrink-0">
                    {formatRelativeTime(log.createdAt)}
                  </span>
                </div>
                <div className="text-[var(--text-secondary)]">{log.details}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </PageStage>
  );
};
