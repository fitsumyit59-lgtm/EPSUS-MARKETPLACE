import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  Ticket,
  X,
  XCircle,
} from 'lucide-react';
import {
  DigitalTicket,
  EventItem,
  PaymentMethod,
  RefundRecord,
  TicketOrder,
  TicketValidityStatus,
  TicketVerificationResponse,
  User,
} from '../../types';
import { hasAdminPermission } from '../../lib/adminPermissions';
import { api, createIdempotencyKey } from '../../services/api';
import {
  formatEventSchedule,
  formatMoney,
  formatRelativeTime,
  getInitials,
  resolveMediaUrl,
} from '../../lib/media';
import { useOverlayDismiss } from '../../lib/navigation';
import { PageStage } from '../../components/MotionPrimitives';
import {
  TicketVerificationTerminal,
  VerificationErrorState,
} from '../../components/TicketVerificationTerminal';
import { AdminConfirmModal } from '../../components/admin/AdminConfirmModal';
import {
  AdminDataToolbar,
  AdminPaginationBar,
  exportJsonFile,
  exportRowsToCsv,
} from '../../components/admin/AdminDataToolbar';
import { AdminPaymentSettingsSection } from './AdminPaymentSettingsSection';

interface AdminPaymentsSectionProps {
  mode: 'payments' | 'tickets' | 'gateways';
  currentUser: User;
  orders: TicketOrder[];
  tickets: DigitalTicket[];
  refunds: RefundRecord[];
  events: EventItem[];
  users: Array<User & { ordersCount: number; ticketsCount: number; totalSpent: number }>;
  paymentMethods: PaymentMethod[];
  currency: string;
  initialInspectOrderId?: string | null;
  onClearInspectOrder?: () => void;
  onRefresh: () => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

interface FinanceSummaryState {
  grossRevenue: number;
  totalRefunded: number;
  netRevenue: number;
  estimatedServiceFees: number;
  defaultServiceFeePercent: number;
  approvedCount: number;
  pendingCount: number;
  rejectedCount: number;
  byMethod: Array<{ name: string; count: number; amount: number }>;
}

function getTicketValidity(
  ticket: DigitalTicket,
  order?: TicketOrder | null
): TicketValidityStatus {
  if (ticket.status === 'cancelled') return 'CANCELLED';
  const qty = Math.max(1, Number(ticket.quantity || 1));
  const checkedIn = Number(ticket.checkedInCount ?? (ticket.status === 'used' ? qty : 0));
  if (order && order.status === 'pending') return 'PENDING';
  if (ticket.status === 'used' || checkedIn >= qty) return 'USED';
  if (checkedIn > 0 && checkedIn < qty) return 'PARTIALLY USED';
  if (ticket.status === 'valid') return 'VALID';
  return 'INVALID';
}

function validityTextClass(status: TicketValidityStatus): string {
  switch (status) {
    case 'VALID':
      return 'text-emerald-500';
    case 'PARTIALLY USED':
      return 'de-text-accent';
    case 'USED':
      return 'text-[var(--text-muted)]';
    case 'PENDING':
      return 'text-amber-500';
    case 'CANCELLED':
    case 'INVALID':
    default:
      return 'text-red-500';
  }
}

export const AdminPaymentsSection: React.FC<AdminPaymentsSectionProps> = ({
  mode,
  currentUser,
  orders,
  tickets,
  refunds,
  events,
  users,
  paymentMethods,
  currency,
  initialInspectOrderId,
  onClearInspectOrder,
  onRefresh,
  onToast,
}) => {
  const canViewPayments = hasAdminPermission(currentUser, 'payments.view');
  const canManagePayments = hasAdminPermission(currentUser, 'payments.manage');
  const canRefund = hasAdminPermission(currentUser, 'payments.refund');
  const canManageGateways = hasAdminPermission(currentUser, 'payment_settings.manage');
  const canCheckIn = hasAdminPermission(currentUser, 'tickets.checkin');
  const canManageTickets = hasAdminPermission(currentUser, 'tickets.manage');

  const [paymentView, setPaymentView] = useState<'queue' | 'finance' | 'gateways'>(() => {
    if (mode === 'gateways' && canManageGateways) return 'gateways';
    if (canViewPayments) return 'queue';
    return canManageGateways ? 'gateways' : 'queue';
  });

  useEffect(() => {
    if (mode === 'gateways' && canManageGateways) {
      setPaymentView('gateways');
    } else if (mode === 'payments' && paymentView === 'gateways' && canViewPayments) {
      setPaymentView('queue');
    }
  }, [mode, canManageGateways, canViewPayments]);

  // Shared table & filter state
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');
  const [eventFilter, setEventFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState('all');
  const [validityFilter, setValidityFilter] = useState<'all' | TicketValidityStatus>('all');
  const [sortBy, setSortBy] = useState('newest');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Proof Inspection & Refund State
  const [inspectOrder, setInspectOrder] = useState<TicketOrder | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [processing, setProcessing] = useState(false);
  const approveKeysRef = useRef<Map<string, string>>(new Map());

  const [refundOrderTarget, setRefundOrderTarget] = useState<TicketOrder | null>(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundMethod, setRefundMethod] = useState('Manual Transfer Reversal');
  const [refundReason, setRefundReason] = useState('');
  const [refundCancelTickets, setRefundCancelTickets] = useState(true);
  const [submittingRefund, setSubmittingRefund] = useState(false);

  const [financeSummary, setFinanceSummary] = useState<FinanceSummaryState | null>(null);
  const [financeRefunds, setFinanceRefunds] = useState<RefundRecord[]>(refunds);
  const [loadingFinance, setLoadingFinance] = useState(false);

  // QR Scanning & Ticketing Modals State
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [verifiedResult, setVerifiedResult] = useState<TicketVerificationResponse | null>(null);
  const [verificationError, setVerificationError] = useState<VerificationErrorState | null>(null);
  const [processingTicketId, setProcessingTicketId] = useState<string | null>(null);
  const [cancelReasonModalTicket, setCancelReasonModalTicket] = useState<DigitalTicket | null>(null);
  const [cancelReasonText, setCancelReasonText] = useState('Cancelled by administrator');

  // Issue Complimentary Pass Modal
  const [isIssueOpen, setIsIssueOpen] = useState(false);
  const [issueEventId, setIssueEventId] = useState(events[0]?.id || '');
  const [issueUserId, setIssueUserId] = useState('');
  const [issueHolderName, setIssueHolderName] = useState('');
  const [issueHolderEmail, setIssueHolderEmail] = useState('');
  const [issueHolderPhone, setIssueHolderPhone] = useState('');
  const [issueQty, setIssueQty] = useState('1');
  const [issueNote, setIssueNote] = useState('Complimentary VIP pass');
  const [issuingTicket, setIssuingTicket] = useState(false);

  // Transfer Pass Modal
  const [transferTicketTarget, setTransferTicketTarget] = useState<DigitalTicket | null>(null);
  const [transferTargetUserId, setTransferTargetUserId] = useState('');
  const [transferringTicket, setTransferringTicket] = useState(false);

  // Confirm Approve / Reject guard when high-value or explicit confirm
  const [confirmApproveTarget, setConfirmApproveTarget] = useState<TicketOrder | null>(null);

  useOverlayDismiss(Boolean(inspectOrder), () => setInspectOrder(null));
  useOverlayDismiss(Boolean(cancelReasonModalTicket), () => setCancelReasonModalTicket(null));
  useOverlayDismiss(Boolean(refundOrderTarget), () => setRefundOrderTarget(null));
  useOverlayDismiss(isIssueOpen, () => setIsIssueOpen(false));
  useOverlayDismiss(Boolean(transferTicketTarget), () => setTransferTicketTarget(null));

  useEffect(() => {
    setFinanceRefunds(refunds);
  }, [refunds]);

  useEffect(() => {
    if (!issueEventId && events.length > 0) {
      setIssueEventId(events[0].id);
    }
  }, [events, issueEventId]);

  const loadFinanceSummary = useCallback(async () => {
    if (!canViewPayments) return;
    setLoadingFinance(true);
    try {
      const res = await api.getFinanceSummary();
      setFinanceSummary(res.summary);
      setFinanceRefunds(res.refunds);
    } catch {
      // ignore fallback to computed props
    } finally {
      setLoadingFinance(false);
    }
  }, [canViewPayments]);

  useEffect(() => {
    if (mode !== 'tickets' && canViewPayments) {
      loadFinanceSummary();
    }
  }, [mode, canViewPayments, orders.length, refunds.length, loadFinanceSummary]);

  useEffect(() => {
    if (!initialInspectOrderId) return;
    const match = orders.find((o) => o.id === initialInspectOrderId);
    if (match) {
      setPaymentView('queue');
      setStatusFilter(match.status);
      setInspectOrder(match);
      setReviewNote(match.adminNotes || '');
      onClearInspectOrder?.();
    }
  }, [initialInspectOrderId, orders, onClearInspectOrder]);

  useEffect(() => {
    setPage(1);
  }, [mode, paymentView, statusFilter, eventFilter, methodFilter, validityFilter, sortBy, search]);

  // Keep verifiedResult synced with real-time ticket updates
  useEffect(() => {
    if (!verifiedResult || verifiedResult.isOrderPreview) return;
    const updated = tickets.find((t) => t.id === verifiedResult.ticket.id);
    if (updated) {
      const ord = orders.find((o) => o.id === updated.orderId) || verifiedResult.order || null;
      const qty = Math.max(1, Number(updated.quantity || 1));
      const checkedIn = Math.max(
        0,
        Math.min(qty, Number(updated.checkedInCount ?? (updated.status === 'used' ? qty : 0)))
      );
      setVerifiedResult({
        ticket: updated,
        validityStatus: getTicketValidity(updated, ord),
        order: ord,
        admissionSummary: {
          total: qty,
          checkedIn,
          remaining: Math.max(0, qty - checkedIn),
        },
      });
    }
  }, [tickets, orders, verifiedResult]);

  const computedFinance = useMemo<FinanceSummaryState>(() => {
    if (financeSummary) return financeSummary;
    const approved = orders.filter((o) => o.status === 'approved');
    const grossRevenue = approved.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
    const totalRefunded = financeRefunds.reduce((s, r) => s + Number(r.amount || 0), 0);
    const byMethodMap = new Map<string, { name: string; count: number; amount: number }>();
    for (const o of approved) {
      const name = o.paymentMethodName || 'Manual Transfer';
      const cur = byMethodMap.get(name) || { name, count: 0, amount: 0 };
      cur.count += 1;
      cur.amount += Number(o.totalAmount || 0);
      byMethodMap.set(name, cur);
    }
    return {
      grossRevenue,
      totalRefunded,
      netRevenue: Math.max(0, grossRevenue - totalRefunded),
      estimatedServiceFees: Number((grossRevenue * 0.05).toFixed(2)),
      defaultServiceFeePercent: 5,
      approvedCount: approved.length,
      pendingCount: orders.filter((o) => o.status === 'pending').length,
      rejectedCount: orders.filter((o) => o.status === 'rejected').length,
      byMethod: Array.from(byMethodMap.values()),
    };
  }, [financeSummary, orders, financeRefunds]);

  const methodNames = useMemo(() => {
    const s = new Set<string>();
    orders.forEach((o) => {
      if (o.paymentMethodName) s.add(o.paymentMethodName);
    });
    return Array.from(s);
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (eventFilter !== 'all' && o.eventId !== eventFilter) return false;
      if (methodFilter !== 'all' && o.paymentMethodName !== methodFilter) return false;
      if (!q) return true;
      return (
        (o.orderNumber || '').toLowerCase().includes(q) ||
        (o.userName || '').toLowerCase().includes(q) ||
        (o.userEmail || '').toLowerCase().includes(q) ||
        (o.payerPhone || '').toLowerCase().includes(q) ||
        (o.transactionReference || '').toLowerCase().includes(q) ||
        (o.eventTitle || '').toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'oldest') return Date.parse(a.createdAt || '') - Date.parse(b.createdAt || '');
      if (sortBy === 'highest') return Number(b.totalAmount || 0) - Number(a.totalAmount || 0);
      if (sortBy === 'lowest') return Number(a.totalAmount || 0) - Number(b.totalAmount || 0);
      return Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '');
    });
    return sorted;
  }, [orders, statusFilter, eventFilter, methodFilter, sortBy, search]);

  const pagedOrders = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredOrders.slice(start, start + pageSize);
  }, [filteredOrders, page, pageSize]);

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = tickets.filter((t) => {
      if (eventFilter !== 'all' && t.eventId !== eventFilter) return false;
      const ord = orders.find((o) => o.id === t.orderId) || null;
      const val = getTicketValidity(t, ord);
      if (validityFilter !== 'all' && val !== validityFilter) return false;
      if (!q) return true;
      return (
        (t.ticketCode || '').toLowerCase().includes(q) ||
        (t.holderName || '').toLowerCase().includes(q) ||
        (t.holderPhone || '').toLowerCase().includes(q) ||
        (t.orderNumber || '').toLowerCase().includes(q) ||
        (t.eventTitle || '').toLowerCase().includes(q)
      );
    });
    const sorted = [...list];
    sorted.sort((a, b) => {
      if (sortBy === 'oldest') return Date.parse(a.issuedAt || '') - Date.parse(b.issuedAt || '');
      if (sortBy === 'holder') return (a.holderName || '').localeCompare(b.holderName || '');
      if (sortBy === 'quantity') return Number(b.quantity || 1) - Number(a.quantity || 1);
      return Date.parse(b.issuedAt || '') - Date.parse(a.issuedAt || '');
    });
    return sorted;
  }, [tickets, orders, eventFilter, validityFilter, sortBy, search]);

  const pagedTickets = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredTickets.slice(start, start + pageSize);
  }, [filteredTickets, page, pageSize]);

  const handleApprove = async (ord: TicketOrder) => {
    if (processing) return;
    setProcessing(true);
    let key = approveKeysRef.current.get(ord.id);
    if (!key) {
      key = createIdempotencyKey(`approve-${ord.id}`);
      approveKeysRef.current.set(ord.id, key);
    }
    try {
      const res = await api.approveOrder(ord.id, reviewNote, key);
      approveKeysRef.current.delete(ord.id);
      const issued = res.tickets[0];
      onToast(
        'success',
        `Approved ${ord.orderNumber} and issued QR pass ${issued?.ticketCode || ''} (${ord.quantity}x).`
      );
      setInspectOrder(null);
      setConfirmApproveTarget(null);
      setReviewNote('');
      onRefresh();
      loadFinanceSummary();
    } catch (err: any) {
      onToast('error', err.message || 'Approval failed.');
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async (ord: TicketOrder) => {
    if (processing) return;
    if (!reviewNote.trim()) {
      onToast('error', 'Please enter a rejection note explaining the reason.');
      return;
    }
    setProcessing(true);
    try {
      await api.rejectOrder(ord.id, reviewNote);
      onToast('info', `Rejected order ${ord.orderNumber}.`);
      setInspectOrder(null);
      setReviewNote('');
      onRefresh();
      loadFinanceSummary();
    } catch (err: any) {
      onToast('error', err.message || 'Rejection failed.');
    } finally {
      setProcessing(false);
    }
  };

  const handleOpenRefundModal = (ord: TicketOrder) => {
    setRefundOrderTarget(ord);
    setRefundAmount(String(ord.totalAmount || 0));
    setRefundMethod(`${ord.paymentMethodName || 'Manual'} Reversal`);
    setRefundReason('');
    setRefundCancelTickets(true);
  };

  const handleSubmitRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundOrderTarget || submittingRefund) return;
    if (!refundReason.trim()) {
      onToast('error', 'Refund reason is required for audit records.');
      return;
    }
    setSubmittingRefund(true);
    try {
      await api.refundOrder(refundOrderTarget.id, {
        amount: refundAmount ? Number(refundAmount) : refundOrderTarget.totalAmount,
        reason: refundReason.trim(),
        method: refundMethod.trim() || 'Manual Transfer Reversal',
        cancelTickets: refundCancelTickets,
      });
      onToast('success', `Recorded refund for ${refundOrderTarget.orderNumber}.`);
      setRefundOrderTarget(null);
      onRefresh();
      loadFinanceSummary();
    } catch (err: any) {
      onToast('error', err.message || 'Could not record refund.');
    } finally {
      setSubmittingRefund(false);
    }
  };

  const runVerification = async (rawCode: string, markUsed = false, count: number | 'all' = 1) => {
    if (!rawCode.trim() || verifyingCode) return;
    setVerifyingCode(true);
    setVerificationError(null);
    try {
      const res = await api.verifyTicketCode(rawCode.trim(), markUsed, count);
      const qty = Math.max(1, Number(res.admissionSummary?.total ?? res.ticket.quantity ?? 1));
      const checkedIn = Math.max(
        0,
        Math.min(
          qty,
          Number(
            res.admissionSummary?.checkedIn ??
              res.ticket.checkedInCount ??
              (res.ticket.status === 'used' ? qty : 0)
          )
        )
      );
      setVerifiedResult({
        ticket: res.ticket,
        validityStatus: res.validityStatus || getTicketValidity(res.ticket, res.order),
        order: res.order || null,
        admissionSummary: res.admissionSummary || {
          total: qty,
          checkedIn,
          remaining: Math.max(0, qty - checkedIn),
        },
        isOrderPreview: res.isOrderPreview,
        reason: res.reason,
      });
      const isDeniedStatus =
        res.validityStatus === 'CANCELLED' ||
        res.validityStatus === 'PENDING' ||
        res.validityStatus === 'INVALID';
      onToast(
        isDeniedStatus ? 'error' : 'success',
        markUsed
          ? `Checked in ${res.ticket.holderName} (${checkedIn}/${qty})`
          : `Verified ${res.ticket.ticketCode} (${res.validityStatus})`
      );
      if (markUsed) onRefresh();
    } catch (err: any) {
      const payload = err?.data;
      if (payload?.ticket && payload?.validityStatus) {
        const qty = Math.max(1, Number(payload.admissionSummary?.total ?? payload.ticket.quantity ?? 1));
        const checkedIn = Math.max(
          0,
          Math.min(
            qty,
            Number(
              payload.admissionSummary?.checkedIn ??
                payload.ticket.checkedInCount ??
                (payload.ticket.status === 'used' ? qty : 0)
            )
          )
        );
        setVerifiedResult({
          ticket: payload.ticket,
          validityStatus: payload.validityStatus,
          order: payload.order || null,
          admissionSummary: payload.admissionSummary || {
            total: qty,
            checkedIn,
            remaining: Math.max(0, qty - checkedIn),
          },
          isOrderPreview: Boolean(payload.isOrderPreview),
          reason: err.message || payload.reason,
        });
        setVerificationError(null);
      } else {
        setVerifiedResult(null);
        setVerificationError({
          codeInput: rawCode.trim(),
          message: err.message || 'Verification failed. Ticket could not be recognized.',
          timestamp: new Date().toISOString(),
        });
      }
      onToast('error', err.message || 'Ticket verification failed.');
    } finally {
      setVerifyingCode(false);
    }
  };

  const handleCheckIn = async (tktId: string, count: number | 'all' = 1) => {
    if (processingTicketId) return;
    setProcessingTicketId(tktId);
    try {
      const res = await api.checkinTicket(tktId, count);
      if (verifiedResult?.ticket.id === tktId) {
        const qty = Math.max(1, Number(res.admissionSummary?.total ?? res.ticket.quantity ?? 1));
        const checkedIn = Math.max(
          0,
          Math.min(
            qty,
            Number(
              res.admissionSummary?.checkedIn ??
                res.ticket.checkedInCount ??
                (res.ticket.status === 'used' ? qty : 0)
            )
          )
        );
        setVerifiedResult({
          ticket: res.ticket,
          validityStatus: res.validityStatus || getTicketValidity(res.ticket, res.order),
          order: res.order || verifiedResult.order || null,
          admissionSummary: res.admissionSummary || {
            total: qty,
            checkedIn,
            remaining: Math.max(0, qty - checkedIn),
          },
        });
      }
      onToast(
        'success',
        `Checked in ${res.ticket.checkedInCount || 1} / ${res.ticket.quantity || 1} guest(s) for ${res.ticket.holderName}.`
      );
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Check-in failed.');
    } finally {
      setProcessingTicketId(null);
    }
  };

  const handleConfirmCancelTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelReasonModalTicket || processingTicketId) return;
    const targetId = cancelReasonModalTicket.id;
    setProcessingTicketId(targetId);
    try {
      const res = await api.cancelTicket(targetId, cancelReasonText);
      if (verifiedResult?.ticket.id === targetId) {
        setVerifiedResult({
          ticket: res.ticket,
          validityStatus: 'CANCELLED',
          order: verifiedResult.order || null,
        });
      }
      setCancelReasonModalTicket(null);
      setCancelReasonText('Cancelled by administrator');
      onToast('info', `Ticket ${res.ticket.ticketCode} marked as CANCELLED.`);
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Cancel failed.');
    } finally {
      setProcessingTicketId(null);
    }
  };

  const handleSubmitIssueTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueEventId || issuingTicket) return;
    setIssuingTicket(true);
    try {
      const res = await api.issueManualTicket({
        eventId: issueEventId,
        userId: issueUserId || undefined,
        holderName: issueUserId ? undefined : issueHolderName.trim() || undefined,
        holderEmail: issueUserId ? undefined : issueHolderEmail.trim() || undefined,
        holderPhone: issueUserId ? undefined : issueHolderPhone.trim() || undefined,
        quantity: Math.max(1, Number(issueQty || 1)),
        note: issueNote.trim() || 'Complimentary pass',
      });
      onToast('success', `Issued complimentary pass ${res.ticket.ticketCode}.`);
      setIsIssueOpen(false);
      setIssueUserId('');
      setIssueHolderName('');
      setIssueHolderEmail('');
      setIssueHolderPhone('');
      setIssueQty('1');
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Could not issue pass.');
    } finally {
      setIssuingTicket(false);
    }
  };

  const handleSubmitTransferTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferTicketTarget || !transferTargetUserId || transferringTicket) return;
    setTransferringTicket(true);
    try {
      const res = await api.transferTicket(transferTicketTarget.id, transferTargetUserId);
      onToast('success', `Transferred ${res.ticket.ticketCode} to ${res.ticket.holderName}.`);
      setTransferTicketTarget(null);
      setTransferTargetUserId('');
      onRefresh();
    } catch (err: any) {
      onToast('error', err.message || 'Transfer failed.');
    } finally {
      setTransferringTicket(false);
    }
  };

  const exportTicketsCsv = () => {
    exportRowsToCsv(
      `dynamic-tickets-${new Date().toISOString().split('T')[0]}.csv`,
      ['Ticket Code', 'Order Ref', 'Event', 'Holder', 'Phone', 'Quantity', 'Checked In', 'Validity', 'Issued At'],
      filteredTickets.map((t) => {
        const ord = orders.find((o) => o.id === t.orderId) || null;
        return [
          t.ticketCode,
          t.orderNumber,
          t.eventTitle,
          t.holderName,
          t.holderPhone,
          t.quantity || 1,
          t.checkedInCount || 0,
          getTicketValidity(t, ord),
          t.issuedAt,
        ];
      })
    );
    onToast('info', 'Exported filtered tickets to CSV.');
  };

  const exportOrdersCsv = () => {
    exportRowsToCsv(
      `dynamic-orders-${new Date().toISOString().split('T')[0]}.csv`,
      ['Order Ref', 'Customer', 'Phone', 'Event', 'Qty', 'Total', 'Currency', 'Method', 'Transaction Ref', 'Status', 'Created At'],
      filteredOrders.map((o) => [
        o.orderNumber,
        o.userName,
        o.payerPhone,
        o.eventTitle,
        o.quantity,
        o.totalAmount,
        o.currency,
        o.paymentMethodName,
        o.transactionReference,
        o.status,
        o.createdAt,
      ])
    );
    onToast('info', 'Exported filtered payment ledger to CSV.');
  };

  // =========================================================================
  // MODE: TICKETING & GATE VERIFICATION
  // =========================================================================
  if (mode === 'tickets') {
    const validCount = tickets.filter((t) => t.status === 'valid').length;
    const totalCheckedInGuests = tickets.reduce((s, t) => s + Number(t.checkedInCount || 0), 0);
    const totalIssuedGuests = tickets
      .filter((t) => t.status !== 'cancelled')
      .reduce((s, t) => s + Number(t.quantity || 1), 0);

    return (
      <PageStage className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.18em] de-text-accent font-semibold">
              Admission &amp; Gate Control
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)] mt-0.5">
              Ticketing &amp; QR Verification Terminal
            </h2>
            <p className="text-sm text-[var(--text-secondary)]">
              Scan passes at venue gates, issue complimentary VIP passes, transfer ownership, or cancel invalidated tickets.
            </p>
          </div>
          {canManageTickets && (
            <button
              type="button"
              onClick={() => setIsIssueOpen(true)}
              className="min-h-[42px] px-4 rounded-xl de-bg-accent text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              Issue Complimentary Pass
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="p-4 rounded-2xl border de-surface">
            <div className="text-[11px] font-mono uppercase text-[var(--text-muted)]">Issued Passes</div>
            <div className="font-display text-2xl font-extrabold tabular-nums mt-1">{tickets.length}</div>
            <div className="text-xs text-[var(--text-secondary)] mt-0.5 tabular-nums">
              {totalIssuedGuests} active seat entitlements
            </div>
          </div>
          <div className="p-4 rounded-2xl border de-surface">
            <div className="text-[11px] font-mono uppercase text-[var(--text-muted)]">Valid Unscanned</div>
            <div className="font-display text-2xl font-extrabold text-emerald-500 tabular-nums mt-1">
              {validCount}
            </div>
            <div className="text-xs text-[var(--text-secondary)] mt-0.5">Ready for admission</div>
          </div>
          <div className="p-4 rounded-2xl border de-surface">
            <div className="text-[11px] font-mono uppercase text-[var(--text-muted)]">Checked-In Guests</div>
            <div className="font-display text-2xl font-extrabold de-text-accent tabular-nums mt-1">
              {totalCheckedInGuests}
            </div>
            <div className="text-xs text-[var(--text-secondary)] mt-0.5 tabular-nums">
              {totalIssuedGuests > 0 ? `${Math.round((totalCheckedInGuests / totalIssuedGuests) * 100)}% attendance rate` : 'No active seats'}
            </div>
          </div>
          <div className="p-4 rounded-2xl border de-surface">
            <div className="text-[11px] font-mono uppercase text-[var(--text-muted)]">Cancelled Passes</div>
            <div className="font-display text-2xl font-extrabold text-red-500 tabular-nums mt-1">
              {tickets.filter((t) => t.status === 'cancelled').length}
            </div>
            <div className="text-xs text-[var(--text-secondary)] mt-0.5">Revoked or refunded</div>
          </div>
        </div>

        {/* Professional QR Gate Scanner & Boarding-Pass Verification Terminal */}
        <TicketVerificationTerminal
          verifyCode={verifyCode}
          onVerifyCodeChange={setVerifyCode}
          verifying={verifyingCode}
          processingTicketId={processingTicketId}
          verifiedResult={verifiedResult}
          verificationError={verificationError}
          onVerifySubmit={runVerification}
          onCheckIn={canCheckIn ? handleCheckIn : undefined}
          onRequestCancel={
            canManageTickets
              ? (ticket) => {
                  setCancelReasonModalTicket(ticket);
                  setCancelReasonText('Cancelled by administrator');
                }
              : undefined
          }
          onClearVerification={() => {
            setVerifiedResult(null);
            setVerificationError(null);
          }}
          onToast={onToast}
        />

        <AdminDataToolbar
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search ticket code, order ref, holder name or phone..."
          filters={[
            {
              id: 'event',
              label: 'Event',
              value: eventFilter,
              onChange: setEventFilter,
              options: [
                { value: 'all', label: 'All Events' },
                ...events.map((e) => ({ value: e.id, label: e.title })),
              ],
            },
            {
              id: 'validity',
              label: 'Status',
              value: validityFilter,
              onChange: (v) => setValidityFilter(v as 'all' | TicketValidityStatus),
              options: [
                { value: 'all', label: 'All Statuses' },
                { value: 'VALID', label: 'Valid' },
                { value: 'PARTIALLY USED', label: 'Partially Used' },
                { value: 'USED', label: 'Used' },
                { value: 'PENDING', label: 'Pending' },
                { value: 'CANCELLED', label: 'Cancelled' },
              ],
            },
          ]}
          sortValue={sortBy}
          onSortChange={setSortBy}
          sortOptions={[
            { value: 'newest', label: 'Newest Issued' },
            { value: 'oldest', label: 'Oldest Issued' },
            { value: 'holder', label: 'Holder A–Z' },
            { value: 'quantity', label: 'Group Size' },
          ]}
          onExportCsv={exportTicketsCsv}
        />

        <div className="rounded-3xl border de-surface overflow-x-auto">
          <table className="w-full text-left text-xs de-table">
            <thead className="border-b border-[var(--surface-border)] text-[var(--text-muted)] uppercase font-mono">
              <tr>
                <th className="p-3.5">Ticket Holder</th>
                <th className="p-3.5">Serial &amp; Ref</th>
                <th className="p-3.5">Event &amp; Schedule</th>
                <th className="p-3.5">Group &amp; Check-In</th>
                <th className="p-3.5">Validity</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--surface-border)]">
              {pagedTickets.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[var(--text-muted)]">
                    No issued tickets match your filters.
                  </td>
                </tr>
              ) : (
                pagedTickets.map((t) => {
                  const qty = Math.max(1, Number(t.quantity || 1));
                  const checkedInCount = Number(t.checkedInCount ?? (t.status === 'used' ? qty : 0));
                  const remaining = Math.max(0, qty - checkedInCount);
                  const ord = orders.find((o) => o.id === t.orderId) || null;
                  const validity = getTicketValidity(t, ord);
                  return (
                    <tr key={t.id} className="hover:bg-[var(--surface-subtle)] transition-colors">
                      <td className="p-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl overflow-hidden de-surface-subtle border border-[var(--surface-border)] flex items-center justify-center shrink-0">
                            {t.holderAvatar ? (
                              <img
                                src={resolveMediaUrl(t.holderAvatar)}
                                alt={t.holderName}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="font-bold text-[11px] de-text-accent">
                                {getInitials(t.holderName)}
                              </span>
                            )}
                          </div>
                          <div>
                            <div className="font-bold text-[var(--text-primary)]">
                              {t.holderName}
                            </div>
                            <div className="text-[11px] font-mono text-[var(--text-muted)]">{t.holderPhone}</div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        <div className="font-mono font-bold de-text-accent">{t.ticketCode}</div>
                        <div className="text-[11px] font-mono text-[var(--text-muted)]">{t.orderNumber}</div>
                      </td>
                      <td className="p-3.5">
                        <div className="font-medium text-[var(--text-primary)]">{t.eventTitle}</div>
                        <div className="text-[var(--text-muted)]">
                          {t.eventCategory || 'General'} ·{' '}
                          {formatEventSchedule(t.eventDate, t.eventTime, t.eventEndDate, t.eventEndTime).rangeLabel}
                        </div>
                      </td>
                      <td className="p-3.5 font-mono whitespace-nowrap tabular-nums">
                        <div className="font-bold text-[var(--text-primary)]">
                          {qty} {qty === 1 ? 'Ticket' : 'Tickets'}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {checkedInCount} / {qty} checked in
                        </div>
                      </td>
                      <td className={`p-3.5 font-mono font-bold uppercase whitespace-nowrap ${validityTextClass(validity)}`}>
                        {validity}
                      </td>
                      <td className="p-3.5 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setVerifyCode(t.ticketCode);
                            runVerification(t.ticketCode, false);
                          }}
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--surface-border)] de-surface-subtle font-semibold hover:border-[var(--accent)]"
                        >
                          Inspect QR
                        </button>
                        {canCheckIn && validity !== 'CANCELLED' && remaining > 0 && (
                          <button
                            type="button"
                            disabled={processingTicketId === t.id}
                            onClick={() => handleCheckIn(t.id, 1)}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold disabled:opacity-50"
                          >
                            {qty > 1 ? 'Check In +1' : 'Check In'}
                          </button>
                        )}
                        {canManageTickets && validity !== 'CANCELLED' && (
                          <button
                            type="button"
                            onClick={() => {
                              setTransferTicketTarget(t);
                              setTransferTargetUserId(users[0]?.id || '');
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-[var(--surface-border)] de-surface-subtle font-semibold hover:border-[var(--accent)] inline-flex items-center gap-1"
                          >
                            <ArrowLeftRight className="w-3 h-3" />
                            Transfer
                          </button>
                        )}
                        {canManageTickets && validity !== 'CANCELLED' && (
                          <button
                            type="button"
                            disabled={processingTicketId === t.id}
                            onClick={() => {
                              setCancelReasonModalTicket(t);
                              setCancelReasonText('Cancelled by administrator');
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-red-500/40 text-red-500 font-semibold disabled:opacity-50"
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
          <div className="px-4 pb-3">
            <AdminPaginationBar
              page={page}
              pageSize={pageSize}
              totalItems={filteredTickets.length}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </div>
        </div>

        {/* Issue Complimentary Pass Modal */}
        {isIssueOpen && (
          <div
            className="fixed inset-0 z-50 de-modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setIsIssueOpen(false)}
          >
            <form
              onSubmit={handleSubmitIssueTicket}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl border de-modal p-5 sm:p-6 pb-safe space-y-4 max-h-[92dvh] overflow-y-auto animate-modal-reveal"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display text-lg font-bold">Issue Complimentary Pass</h3>
                  <p className="text-xs text-[var(--text-muted)]">
                    Generates a verified digital QR pass immediately and deducts capacity safely.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsIssueOpen(false)}
                  className="w-9 h-9 rounded-xl hover:bg-[var(--surface-subtle)] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div className="sm:col-span-2">
                  <label className="block font-mono uppercase text-[10px] text-[var(--text-muted)] mb-1">
                    Event *
                  </label>
                  <select
                    required
                    value={issueEventId}
                    onChange={(e) => setIssueEventId(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl de-input text-xs"
                  >
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title} ({Math.max(0, ev.totalTickets - ev.soldTickets)} left)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-mono uppercase text-[10px] text-[var(--text-muted)] mb-1">
                    Existing Member Account (Optional)
                  </label>
                  <select
                    value={issueUserId}
                    onChange={(e) => setIssueUserId(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl de-input text-xs"
                  >
                    <option value="">External Guest (Enter holder details below)</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.fullName} (@{u.username}) · {u.email}
                      </option>
                    ))}
                  </select>
                </div>

                {!issueUserId && (
                  <>
                    <div>
                      <label className="block font-mono uppercase text-[10px] text-[var(--text-muted)] mb-1">
                        Guest Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={issueHolderName}
                        onChange={(e) => setIssueHolderName(e.target.value)}
                        placeholder="Abebe Bikila"
                        className="w-full h-10 px-3 rounded-xl de-input text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-mono uppercase text-[10px] text-[var(--text-muted)] mb-1">
                        Guest Phone
                      </label>
                      <input
                        type="text"
                        value={issueHolderPhone}
                        onChange={(e) => setIssueHolderPhone(e.target.value)}
                        placeholder="+251..."
                        className="w-full h-10 px-3 rounded-xl de-input text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-mono uppercase text-[10px] text-[var(--text-muted)] mb-1">
                        Guest Email
                      </label>
                      <input
                        type="email"
                        value={issueHolderEmail}
                        onChange={(e) => setIssueHolderEmail(e.target.value)}
                        placeholder="guest@example.com"
                        className="w-full h-10 px-3 rounded-xl de-input text-xs"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block font-mono uppercase text-[10px] text-[var(--text-muted)] mb-1">
                    Seat Count *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    required
                    value={issueQty}
                    onChange={(e) => setIssueQty(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl de-input font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block font-mono uppercase text-[10px] text-[var(--text-muted)] mb-1">
                    Internal Reason / Note
                  </label>
                  <input
                    type="text"
                    value={issueNote}
                    onChange={(e) => setIssueNote(e.target.value)}
                    placeholder="Sponsor VIP allocation"
                    className="w-full h-10 px-3 rounded-xl de-input text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsIssueOpen(false)}
                  className="min-h-[40px] px-4 rounded-xl border border-[var(--surface-border)] text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={issuingTicket}
                  className="min-h-[40px] px-5 rounded-xl de-bg-accent text-xs font-bold disabled:opacity-50"
                >
                  {issuingTicket ? 'Issuing...' : 'Issue QR Pass'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Transfer Ticket Modal */}
        {transferTicketTarget && (
          <div
            className="fixed inset-0 z-50 de-modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setTransferTicketTarget(null)}
          >
            <form
              onSubmit={handleSubmitTransferTicket}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border de-modal p-5 sm:p-6 pb-safe space-y-4 animate-modal-reveal"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold">Transfer Digital Pass</h3>
                <button
                  type="button"
                  onClick={() => setTransferTicketTarget(null)}
                  className="w-9 h-9 rounded-xl hover:bg-[var(--surface-subtle)] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Reassign pass <span className="font-mono font-bold text-[var(--text-primary)]">{transferTicketTarget.ticketCode}</span>{' '}
                (currently held by <strong>{transferTicketTarget.holderName}</strong>) to another registered member.
              </p>
              <div>
                <label className="block font-mono uppercase text-[10px] text-[var(--text-muted)] mb-1">
                  Recipient Member *
                </label>
                <select
                  required
                  value={transferTargetUserId}
                  onChange={(e) => setTransferTargetUserId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl de-input text-xs"
                >
                  <option value="">Select target account...</option>
                  {users
                    .filter((u) => u.id !== transferTicketTarget.userId)
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.fullName} (@{u.username}) · {u.email}
                      </option>
                    ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTransferTicketTarget(null)}
                  className="min-h-[40px] px-4 rounded-xl border border-[var(--surface-border)] text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={transferringTicket || !transferTargetUserId}
                  className="min-h-[40px] px-5 rounded-xl de-bg-accent text-xs font-bold disabled:opacity-50"
                >
                  {transferringTicket ? 'Transferring...' : 'Confirm Transfer'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Ticket Cancellation Reason Modal */}
        {cancelReasonModalTicket && (
          <div
            className="fixed inset-0 z-50 de-modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setCancelReasonModalTicket(null)}
          >
            <form
              onSubmit={handleConfirmCancelTicket}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border de-modal p-5 sm:p-6 pb-safe space-y-4 max-h-[92dvh] overflow-y-auto animate-modal-reveal"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-red-500">
                  Cancel Ticket Pass
                </h3>
                <button
                  type="button"
                  onClick={() => setCancelReasonModalTicket(null)}
                  className="w-9 h-9 rounded-xl hover:bg-[var(--surface-subtle)] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Cancelling <span className="font-mono text-[var(--text-primary)]">{cancelReasonModalTicket.ticketCode}</span> for{' '}
                <strong className="text-[var(--text-primary)]">{cancelReasonModalTicket.holderName}</strong> will immediately mark the QR code as{' '}
                <strong className="text-red-500">CANCELLED</strong> and release {cancelReasonModalTicket.quantity || 1} ticket(s) back to capacity.
              </p>
              <div>
                <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  Cancellation Reason
                </label>
                <input
                  type="text"
                  required
                  value={cancelReasonText}
                  onChange={(e) => setCancelReasonText(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl de-input text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCancelReasonModalTicket(null)}
                  className="min-h-[38px] px-4 rounded-xl border border-[var(--surface-border)] text-xs font-semibold"
                >
                  Keep Active
                </button>
                <button
                  type="submit"
                  disabled={processingTicketId === cancelReasonModalTicket.id}
                  className="min-h-[38px] px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold"
                >
                  Confirm Cancellation
                </button>
              </div>
            </form>
          </div>
        )}
      </PageStage>
    );
  }

  // =========================================================================
  // MODE: PAYMENTS, FINANCE RECONCILIATION & PAYMENT GATEWAYS
  // =========================================================================
  return (
    <PageStage className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.18em] de-text-accent font-semibold">
            Treasury &amp; Manual Verification
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--text-primary)] mt-0.5">
            Payments &amp; Financial Ledger
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Verify transfer proofs, reconcile net revenues and refunds, and configure manual payment channels.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-2xl border de-surface self-start lg:self-auto">
          {canViewPayments && (
            <button
              type="button"
              onClick={() => setPaymentView('queue')}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                paymentView === 'queue'
                  ? 'de-bg-accent'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              Payment Queue ({orders.filter((o) => o.status === 'pending').length})
            </button>
          )}
          {canViewPayments && (
            <button
              type="button"
              onClick={() => setPaymentView('finance')}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                paymentView === 'finance'
                  ? 'de-bg-accent'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reconciliation &amp; Refunds ({financeRefunds.length})
            </button>
          )}
          {canManageGateways && (
            <button
              type="button"
              onClick={() => setPaymentView('gateways')}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                paymentView === 'gateways'
                  ? 'de-bg-accent'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              Payment Gateways ({paymentMethods.length})
            </button>
          )}
        </div>
      </div>

      {paymentView === 'gateways' && canManageGateways ? (
        <AdminPaymentSettingsSection
          methods={paymentMethods}
          onChanged={onRefresh}
          onToast={onToast}
        />
      ) : paymentView === 'finance' ? (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-3">
            <div className="text-xs text-[var(--text-muted)]">
              Service fee model configured at {computedFinance.defaultServiceFeePercent}% across approved orders.
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadFinanceSummary}
                disabled={loadingFinance}
                className="min-h-[38px] px-3.5 rounded-xl border border-[var(--surface-border)] de-surface-subtle text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[var(--accent)]"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingFinance ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <button
                type="button"
                onClick={() => {
                  exportJsonFile(`dynamic-finance-summary-${new Date().toISOString().split('T')[0]}.json`, {
                    summary: computedFinance,
                    refunds: financeRefunds,
                  });
                  onToast('info', 'Exported financial reconciliation report.');
                }}
                className="min-h-[38px] px-3.5 rounded-xl de-bg-accent text-xs font-bold"
              >
                Export JSON
              </button>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-2xl border de-surface">
              <div className="text-[11px] font-mono uppercase text-[var(--text-muted)]">Gross Approved Revenue</div>
              <div className="font-display text-2xl font-extrabold tabular-nums mt-1">
                {formatMoney(computedFinance.grossRevenue, currency)}
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                {computedFinance.approvedCount} approved transactions
              </div>
            </div>
            <div className="p-4 rounded-2xl border de-surface">
              <div className="text-[11px] font-mono uppercase text-[var(--text-muted)]">Refunded Adjustments</div>
              <div className="font-display text-2xl font-extrabold text-red-500 tabular-nums mt-1">
                {formatMoney(computedFinance.totalRefunded, currency)}
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                {financeRefunds.length} refund record(s)
              </div>
            </div>
            <div className="p-4 rounded-2xl border de-surface">
              <div className="text-[11px] font-mono uppercase text-[var(--text-muted)]">Net Settled Revenue</div>
              <div className="font-display text-2xl font-extrabold text-emerald-500 tabular-nums mt-1">
                {formatMoney(computedFinance.netRevenue, currency)}
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">After documented refunds</div>
            </div>
            <div className="p-4 rounded-2xl border de-surface">
              <div className="text-[11px] font-mono uppercase text-[var(--text-muted)]">Est. Platform Fees</div>
              <div className="font-display text-2xl font-extrabold de-text-accent tabular-nums mt-1">
                {formatMoney(computedFinance.estimatedServiceFees, currency)}
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                At {computedFinance.defaultServiceFeePercent}% default fee rate
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 rounded-3xl border de-surface p-5 space-y-3">
              <h3 className="font-display text-base font-bold">Channel Settlement Breakdown</h3>
              {computedFinance.byMethod.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-6">No approved settlements recorded yet.</p>
              ) : (
                <div className="divide-y divide-[var(--surface-border)] text-xs">
                  {computedFinance.byMethod.map((m) => (
                    <div key={m.name} className="py-3 flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-[var(--text-primary)]">{m.name}</div>
                        <div className="text-[var(--text-muted)]">{m.count} verified orders</div>
                      </div>
                      <div className="font-mono font-bold tabular-nums de-text-accent">
                        {formatMoney(m.amount, currency)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-7 rounded-3xl border de-surface p-5 space-y-3 overflow-x-auto">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold">Refunds &amp; Adjustments Ledger</h3>
                {financeRefunds.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      exportRowsToCsv(
                        `dynamic-refunds-${new Date().toISOString().split('T')[0]}.csv`,
                        ['Order Ref', 'Event', 'Customer', 'Amount', 'Currency', 'Method', 'Reason', 'Processed By', 'Date'],
                        financeRefunds.map((r) => [
                          r.orderNumber,
                          r.eventTitle,
                          r.userName,
                          r.amount,
                          r.currency,
                          r.method,
                          r.reason,
                          r.processedByName,
                          r.createdAt,
                        ])
                      )
                    }
                    className="text-xs font-semibold de-text-accent hover:underline"
                  >
                    Export CSV
                  </button>
                )}
              </div>
              {financeRefunds.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)] py-6 text-center">
                  No refunds recorded. You can issue refunds on any approved order from the Payment Queue tab.
                </p>
              ) : (
                <table className="w-full text-left text-xs de-table">
                  <thead className="border-b border-[var(--surface-border)] font-mono uppercase text-[var(--text-muted)]">
                    <tr>
                      <th className="py-2 pr-3">Order &amp; Event</th>
                      <th className="py-2 px-2">Member</th>
                      <th className="py-2 px-2">Reason</th>
                      <th className="py-2 px-2 text-right">Amount</th>
                      <th className="py-2 pl-2 text-right">Processed By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--surface-border)]">
                    {financeRefunds.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 pr-3">
                          <div className="font-mono font-bold text-[var(--text-primary)]">{r.orderNumber}</div>
                          <div className="text-[11px] text-[var(--text-muted)] truncate max-w-[160px]">
                            {r.eventTitle}
                          </div>
                        </td>
                        <td className="py-2.5 px-2">{r.userName}</td>
                        <td className="py-2.5 px-2 text-[var(--text-secondary)] max-w-[200px]">
                          {r.reason}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-bold text-red-500 tabular-nums">
                          -{formatMoney(r.amount, r.currency)}
                        </td>
                        <td className="py-2.5 pl-2 text-right text-[var(--text-muted)]">
                          <div>{r.processedByName}</div>
                          <div className="text-[10px]">{formatRelativeTime(r.createdAt)}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Status segmented tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {(['pending', 'approved', 'rejected', 'all'] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold capitalize border whitespace-nowrap transition-colors ${
                  statusFilter === s
                    ? 'de-bg-accent border-transparent'
                    : 'border-[var(--surface-border)] de-surface text-[var(--text-secondary)] hover:border-[var(--accent)]'
                }`}
              >
                {s} ({s === 'all' ? orders.length : orders.filter((o) => o.status === s).length})
              </button>
            ))}
          </div>

          <AdminDataToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search order #, transaction ref, buyer name, phone..."
            filters={[
              {
                id: 'event',
                label: 'Event',
                value: eventFilter,
                onChange: setEventFilter,
                options: [
                  { value: 'all', label: 'All Events' },
                  ...events.map((e) => ({ value: e.id, label: e.title })),
                ],
              },
              {
                id: 'method',
                label: 'Channel',
                value: methodFilter,
                onChange: setMethodFilter,
                options: [
                  { value: 'all', label: 'All Channels' },
                  ...methodNames.map((m) => ({ value: m, label: m })),
                ],
              },
            ]}
            sortValue={sortBy}
            onSortChange={setSortBy}
            sortOptions={[
              { value: 'newest', label: 'Newest First' },
              { value: 'oldest', label: 'Oldest First' },
              { value: 'highest', label: 'Highest Amount' },
              { value: 'lowest', label: 'Lowest Amount' },
            ]}
            onExportCsv={exportOrdersCsv}
          />

          {pagedOrders.length === 0 ? (
            <div className="p-10 rounded-3xl border de-surface text-center text-sm text-[var(--text-muted)]">
              No payment submissions match this filter.
            </div>
          ) : (
            <div className="space-y-3">
              {pagedOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-4 sm:p-5 rounded-2xl border de-surface flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                      <span className="font-bold text-[var(--text-primary)]">{ord.orderNumber}</span>
                      <span className="text-[var(--text-muted)]">·</span>
                      <span
                        className={`font-bold uppercase ${
                          ord.status === 'approved'
                            ? 'text-emerald-500'
                            : ord.status === 'rejected'
                              ? 'text-red-500'
                              : 'de-text-accent'
                        }`}
                      >
                        {ord.status}
                      </span>
                      <span className="text-[var(--text-muted)]">·</span>
                      <span className="text-[var(--text-muted)]">{formatRelativeTime(ord.createdAt)}</span>
                    </div>
                    <div className="text-sm font-semibold text-[var(--text-primary)]">
                      {ord.userName} ({ord.userPhone}) — {ord.quantity}x {ord.eventTitle}
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">
                      {ord.paymentMethodName} · Ref:{' '}
                      <span className="font-mono text-[var(--text-primary)]">
                        {ord.transactionReference}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between md:justify-end gap-2.5">
                    <div className="font-mono text-base font-bold tabular-nums de-text-accent mr-2">
                      {formatMoney(ord.totalAmount, ord.currency)}
                    </div>
                    {canRefund && ord.status === 'approved' && (
                      <button
                        type="button"
                        onClick={() => handleOpenRefundModal(ord)}
                        className="min-h-[40px] px-3.5 rounded-xl border border-red-500/35 text-red-500 hover:bg-red-500/10 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Refund
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setInspectOrder(ord);
                        setReviewNote(ord.adminNotes || '');
                      }}
                      className="min-h-[40px] px-4 rounded-xl de-bg-accent text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      Inspect Proof
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              <AdminPaginationBar
                page={page}
                pageSize={pageSize}
                totalItems={filteredOrders.length}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
              />
            </div>
          )}
        </div>
      )}

      {/* Proof Review Modal */}
      {inspectOrder && (
        <div
          className="fixed inset-0 z-50 de-modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setInspectOrder(null)}
        >
          <div
            className="w-full max-w-3xl rounded-t-3xl sm:rounded-3xl border de-modal p-5 sm:p-6 pb-safe grid md:grid-cols-2 gap-6 max-h-[92dvh] overflow-y-auto animate-modal-reveal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-3">
              <div className="text-xs font-mono uppercase text-[var(--text-muted)]">
                Uploaded Receipt / Proof
              </div>
              {(inspectOrder.proofUrl || '').toLowerCase().endsWith('.pdf') ? (
                <iframe
                  src={resolveMediaUrl(inspectOrder.proofUrl)}
                  title="Proof PDF"
                  className="w-full h-80 rounded-xl bg-white"
                />
              ) : (
                <img
                  src={resolveMediaUrl(inspectOrder.proofUrl)}
                  alt="Payment proof screenshot"
                  decoding="async"
                  className="w-full max-h-96 object-contain rounded-xl bg-black border border-[var(--surface-border)]"
                />
              )}
            </div>

            <div className="space-y-4 flex flex-col justify-between">
              <div className="space-y-3 text-xs">
                <div>
                  <div className="font-mono de-text-accent font-bold">
                    {inspectOrder.orderNumber}
                  </div>
                  <h3 className="font-display text-xl font-bold mt-0.5 text-[var(--text-primary)]">
                    {inspectOrder.eventTitle}
                  </h3>
                </div>

                <div className="p-3.5 rounded-xl de-surface-subtle border border-[var(--surface-border)] space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Customer</span>
                    <span className="font-semibold text-[var(--text-primary)]">{inspectOrder.userName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Email</span>
                    <span className="font-mono">{inspectOrder.userEmail}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Payer Phone</span>
                    <span className="font-mono">{inspectOrder.payerPhone}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Method</span>
                    <span>{inspectOrder.paymentMethodName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--text-muted)]">Reference</span>
                    <span className="font-mono font-bold de-text-accent">
                      {inspectOrder.transactionReference}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-[var(--surface-border)]">
                    <span className="text-[var(--text-muted)]">
                      Consolidated Pass ({inspectOrder.quantity} ticket{inspectOrder.quantity > 1 ? 's' : ''})
                    </span>
                    <span className="font-mono font-bold text-sm text-[var(--text-primary)] tabular-nums">
                      {formatMoney(inspectOrder.totalAmount, inspectOrder.currency)}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                    Internal Admin Note / Rejection Reason
                  </label>
                  <textarea
                    rows={3}
                    value={reviewNote}
                    disabled={!canManagePayments}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder="Add verification remarks or explain rejection reason..."
                    className="w-full p-3 rounded-xl de-input text-xs"
                  />
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                {canManagePayments && inspectOrder.status === 'pending' && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={processing}
                      onClick={() => handleReject(inspectOrder)}
                      className="h-11 rounded-xl border border-red-500/40 bg-red-500/10 text-red-500 font-semibold text-xs inline-flex items-center justify-center gap-1.5"
                    >
                      <XCircle className="w-4 h-4" />
                      Reject Proof
                    </button>
                    <button
                      type="button"
                      disabled={processing}
                      onClick={() => setConfirmApproveTarget(inspectOrder)}
                      className="h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      Approve &amp; Issue QR
                    </button>
                  </div>
                )}
                {canRefund && inspectOrder.status === 'approved' && (
                  <button
                    type="button"
                    onClick={() => {
                      const ord = inspectOrder;
                      setInspectOrder(null);
                      handleOpenRefundModal(ord);
                    }}
                    className="w-full h-11 rounded-xl border border-red-500/40 bg-red-500/10 text-red-500 font-semibold text-xs inline-flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Record Refund for Order
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setInspectOrder(null)}
                  className="w-full h-10 rounded-xl border border-[var(--surface-border)] text-xs text-[var(--text-secondary)]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Refund Record Modal */}
      {refundOrderTarget && (
        <div
          className="fixed inset-0 z-50 de-modal-backdrop flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setRefundOrderTarget(null)}
        >
          <form
            onSubmit={handleSubmitRefund}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl border de-modal p-5 sm:p-6 pb-safe space-y-4 animate-modal-reveal"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-red-500">Record Refund</h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Order {refundOrderTarget.orderNumber} · {refundOrderTarget.userName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRefundOrderTarget(null)}
                className="w-9 h-9 rounded-xl hover:bg-[var(--surface-subtle)] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-mono uppercase text-[10px] text-[var(--text-muted)] mb-1">
                  Refund Amount ({refundOrderTarget.currency}) *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={refundOrderTarget.totalAmount}
                  step="0.01"
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl de-input font-mono text-xs"
                />
              </div>
              <div>
                <label className="block font-mono uppercase text-[10px] text-[var(--text-muted)] mb-1">
                  Settlement Method
                </label>
                <input
                  type="text"
                  value={refundMethod}
                  onChange={(e) => setRefundMethod(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl de-input text-xs"
                />
              </div>
            </div>

            <div className="text-xs">
              <label className="block font-mono uppercase text-[10px] text-[var(--text-muted)] mb-1">
                Audit Reason *
              </label>
              <textarea
                rows={2}
                required
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Customer requested refund prior to event..."
                className="w-full p-3 rounded-xl de-input text-xs"
              />
            </div>

            <label className="flex items-start gap-2.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={refundCancelTickets}
                onChange={(e) => setRefundCancelTickets(e.target.checked)}
                className="mt-0.5"
              />
              <span className="text-[var(--text-secondary)]">
                Cancel associated digital pass(es) and restore {refundOrderTarget.quantity} ticket(s) back to event capacity.
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRefundOrderTarget(null)}
                className="min-h-[40px] px-4 rounded-xl border border-[var(--surface-border)] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingRefund}
                className="min-h-[40px] px-5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold disabled:opacity-50"
              >
                {submittingRefund ? 'Recording...' : 'Record Refund'}
              </button>
            </div>
          </form>
        </div>
      )}

      <AdminConfirmModal
        open={Boolean(confirmApproveTarget)}
        title="Approve Payment & Issue QR Pass"
        description={
          confirmApproveTarget
            ? `Verify you received ${formatMoney(confirmApproveTarget.totalAmount, confirmApproveTarget.currency)} via ${confirmApproveTarget.paymentMethodName} (Ref: ${confirmApproveTarget.transactionReference}). This immediately issues a valid QR ticket pass to ${confirmApproveTarget.userName}.`
            : ''
        }
        confirmLabel="Approve & Issue QR"
        severity="warning"
        loading={processing}
        onCancel={() => setConfirmApproveTarget(null)}
        onConfirm={async () => {
          if (confirmApproveTarget) await handleApprove(confirmApproveTarget);
        }}
      />
    </PageStage>
  );
};
