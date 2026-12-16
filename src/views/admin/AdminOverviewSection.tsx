import React from 'react';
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
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  DollarSign,
  RefreshCw,
  Ticket,
  Users,
  XCircle,
} from 'lucide-react';
import { AdminOverviewData, AdminTabId, TicketOrder } from '../../types';
import { formatMoney, formatRelativeTime } from '../../lib/media';
import { AnimatedCounter, PageStage } from '../../components/MotionPrimitives';

interface AdminOverviewSectionProps {
  data: AdminOverviewData | null;
  currency: string;
  onRefresh: () => void;
  onNavigateTab?: (tab: AdminTabId) => void;
  onInspectOrder?: (order: TicketOrder) => void;
  onInspectUser?: (userId: string) => void;
}

export const AdminOverviewSection: React.FC<AdminOverviewSectionProps> = ({
  data,
  currency,
  onRefresh,
  onNavigateTab,
  onInspectOrder,
  onInspectUser,
}) => {
  if (!data) {
    return (
      <div className="p-10 rounded-3xl border de-surface text-center text-sm text-[var(--text-muted)]">
        Loading platform analytics...
      </div>
    );
  }

  const m = data.metrics;
  const stats: Array<{
    label: string;
    numericValue?: number;
    formattedValue?: string;
    sub: string;
    icon: React.ComponentType<{ className?: string }>;
    targetTab: AdminTabId;
  }> = [
    { label: 'Total Users', numericValue: m.totalUsers, sub: `${m.activeUsers} active`, icon: Users, targetTab: 'users' },
    { label: 'Published Events', numericValue: m.publishedEvents, sub: `${m.upcomingEvents} upcoming`, icon: Calendar, targetTab: 'events' },
    { label: 'Tickets Sold', numericValue: m.totalTicketsSold, sub: 'Valid & checked-in', icon: Ticket, targetTab: 'tickets' },
    { label: 'Total Revenue', formattedValue: formatMoney(m.totalRevenue, currency), sub: 'Approved orders', icon: DollarSign, targetTab: 'analytics' },
    { label: 'Pending Payments', numericValue: m.pendingPayments, sub: 'Awaiting review', icon: Clock, targetTab: 'payments' },
    { label: 'Approved Payments', numericValue: m.approvedPayments, sub: 'Verified receipts', icon: CheckCircle2, targetTab: 'payments' },
    { label: 'Rejected Payments', numericValue: m.rejectedPayments, sub: 'Declined proofs', icon: XCircle, targetTab: 'payments' },
    { label: 'Event Memories', numericValue: m.totalMemories, sub: `${m.reportedMemories} reported`, icon: Activity, targetTab: 'memories' },
  ];

  return (
    <PageStage className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.2em] de-text-accent font-semibold">
            REAL-TIME OPERATIONS
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
            Platform Overview
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mt-0.5">
            Live ticketing, revenue, verification queue, and registration metrics. Click any card or row to inspect.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="min-h-[42px] px-4 rounded-xl border border-[var(--surface-border)] de-surface text-xs font-semibold hover:border-[var(--accent)] whitespace-nowrap inline-flex items-center gap-2 self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5 de-text-accent" />
          Refresh Metrics
        </button>
      </div>

      {/* Clickable KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <button
              key={s.label}
              type="button"
              onClick={() => onNavigateTab?.(s.targetTab)}
              className="text-left p-4 sm:p-5 rounded-2xl border de-surface de-card-lift space-y-2 group"
            >
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>{s.label}</span>
                <Icon className="w-4 h-4 de-text-accent shrink-0" />
              </div>
              <div className="font-display text-2xl font-extrabold tabular-nums text-[var(--text-primary)]">
                {s.numericValue !== undefined ? (
                  <AnimatedCounter value={s.numericValue} />
                ) : (
                  s.formattedValue
                )}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] flex items-center justify-between">
                <span>{s.sub}</span>
                <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 de-text-accent transition-opacity" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Theme-Reactive Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="p-5 sm:p-6 rounded-3xl border de-surface space-y-4">
          <h3 className="font-display text-base font-extrabold tracking-tight">
            10-Day Approved Revenue ({currency})
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.revenueByDay}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--surface-border)" opacity={0.6} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface-elevated)',
                    border: '1px solid var(--surface-border)',
                    borderRadius: '14px',
                    fontSize: '12px',
                    color: 'var(--text-primary)',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="var(--accent)"
                  strokeWidth={2.5}
                  fill="var(--accent)"
                  fillOpacity={0.22}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 sm:p-6 rounded-3xl border de-surface space-y-4">
          <h3 className="font-display text-base font-extrabold tracking-tight">
            Tickets Sold by Event
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.revenueByEvent.slice(0, 6)}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--surface-border)" opacity={0.6} />
                <XAxis
                  dataKey="title"
                  tick={{ fontSize: 10, fill: 'var(--text-muted)' }}
                  tickFormatter={(v) => String(v).slice(0, 12)}
                />
                <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--surface-elevated)',
                    border: '1px solid var(--surface-border)',
                    borderRadius: '14px',
                    fontSize: '12px',
                    color: 'var(--text-primary)',
                  }}
                />
                <Bar dataKey="sold" fill="var(--accent-secondary)" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Clickable Tables & Activity Feed */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="p-5 rounded-3xl border de-surface space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-extrabold">Recent Registrations</h3>
            <button
              type="button"
              onClick={() => onNavigateTab?.('users')}
              className="text-xs font-semibold de-text-accent hover:underline"
            >
              All Users
            </button>
          </div>
          <div className="divide-y divide-[var(--surface-border)]">
            {data.recentRegistrations.slice(0, 6).map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => (onInspectUser ? onInspectUser(u.id) : onNavigateTab?.('users'))}
                className="w-full text-left py-2.5 px-2 -mx-2 rounded-xl flex items-center justify-between gap-2 text-xs hover:bg-[var(--surface-subtle)] transition-colors"
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate text-[var(--text-primary)]">
                    {u.fullName}
                  </div>
                  <div className="text-[var(--text-muted)] truncate">{u.email}</div>
                </div>
                <span className="font-mono text-[11px] text-[var(--text-muted)] shrink-0">
                  {formatRelativeTime(u.createdAt)}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 rounded-3xl border de-surface space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-extrabold">Recent Transactions</h3>
            <button
              type="button"
              onClick={() => onNavigateTab?.('payments')}
              className="text-xs font-semibold de-text-accent hover:underline"
            >
              Queue
            </button>
          </div>
          {data.recentTransactions.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-4">No ticket orders submitted yet.</p>
          ) : (
            <div className="divide-y divide-[var(--surface-border)]">
              {data.recentTransactions.slice(0, 6).map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => (onInspectOrder ? onInspectOrder(o) : onNavigateTab?.('payments'))}
                  className="w-full text-left py-2.5 px-2 -mx-2 rounded-xl flex items-center justify-between gap-2 text-xs hover:bg-[var(--surface-subtle)] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate text-[var(--text-primary)]">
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

        <div className="p-5 rounded-3xl border de-surface space-y-3">
          <h3 className="font-display text-base font-extrabold">Activity Feed</h3>
          <div className="divide-y divide-[var(--surface-border)] max-h-72 overflow-y-auto">
            {data.activityFeed.slice(0, 8).map((log) => (
              <div key={log.id} className="py-2.5 space-y-0.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] de-text-accent font-semibold">
                    {log.action}
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">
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
