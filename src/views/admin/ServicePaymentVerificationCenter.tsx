import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';

export const ServicePaymentVerificationCenter: React.FC<{ onRefresh?: () => void }> = ({ onRefresh }) => {
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'preparing' | 'sent' | 'completed' | 'rejected'>('all');
  const [selectedRequest, setSelectedRequest] = useState<any | null>(null);
  
  // Modal/Inline Action States
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [payoutTxRef, setPayoutTxRef] = useState('');
  const [payoutAdminNote, setPayoutAdminNote] = useState('');
  const [selectedPayoutStatus, setSelectedPayoutStatus] = useState('preparing_transfer');
  
  // Complaint Reply state
  const [complaintReplies, setComplaintReplies] = useState<Record<string, string>>({});

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await api.getAdminServicePayments();
      setPayments(data || []);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Failed to load service payments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // Auto refresh every 7 seconds to keep badges and items synchronized
    const interval = setInterval(loadData, 7000);
    return () => clearInterval(interval);
  }, []);

  const handleVerify = async (id: string) => {
    if (!window.confirm('Are you sure you want to verify this payment? This will update the contract and notify the service provider that funds are secured.')) return;
    try {
      await api.verifyAdminServicePayment(id);
      alert('✅ Customer payment has been verified and marked as locked in Escrow.');
      if (selectedRequest?.id === id) {
        setSelectedRequest(null);
      }
      loadData();
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to verify payment.');
    }
  };

  const handleReject = async (id: string) => {
    if (!rejectReason.trim()) {
      alert('Please enter a rejection reason.');
      return;
    }
    try {
      await api.rejectAdminServicePayment(id, rejectReason);
      alert('❌ Customer payment has been rejected and the customer has been notified.');
      setShowRejectModal(false);
      setRejectReason('');
      if (selectedRequest?.id === id) {
        setSelectedRequest(null);
      }
      loadData();
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to reject payment.');
    }
  };

  const handleUpdatePayout = async (id: string) => {
    try {
      await api.updateAdminServicePayout(id, {
        payoutStatus: selectedPayoutStatus,
        payoutTxRef: payoutTxRef || undefined,
        payoutAdminNote: payoutAdminNote || undefined
      });
      alert(`📈 Payout status successfully updated to "${selectedPayoutStatus.replace(/_/g, ' ').toUpperCase()}".`);
      setPayoutTxRef('');
      setPayoutAdminNote('');
      if (selectedRequest?.id === id) {
        setSelectedRequest(null);
      }
      loadData();
      if (onRefresh) onRefresh();
    } catch (err: any) {
      alert(err.message || 'Failed to update payout status.');
    }
  };

  const handleReplyComplaint = async (requestId: string, complaintId: string) => {
    const replyText = complaintReplies[complaintId];
    if (!replyText || !replyText.trim()) {
      alert('Please enter a reply message.');
      return;
    }
    try {
      await api.replyServiceComplaint(requestId, complaintId, replyText);
      alert('💬 Reply sent successfully to the provider.');
      setComplaintReplies(prev => ({ ...prev, [complaintId]: '' }));
      // Reload details
      const updated = await api.getAdminServicePayments();
      setPayments(updated || []);
      const req = updated.find(r => r && r.id === requestId);
      if (req) {
        setSelectedRequest(req);
      }
    } catch (err: any) {
      alert(err.message || 'Failed to send reply.');
    }
  };

  const handleResolveComplaint = async (requestId: string, complaintId: string) => {
    if (!window.confirm('Mark this provider complaint as Resolved?')) return;
    try {
      await api.resolveServiceComplaint(requestId, complaintId);
      alert('✅ Complaint resolved successfully.');
      // Reload details
      const updated = await api.getAdminServicePayments();
      setPayments(updated || []);
      const req = updated.find(r => r && r.id === requestId);
      if (req) {
        setSelectedRequest(req);
      }
    } catch (err: any) {
      alert(err.message || 'Failed to resolve complaint.');
    }
  };

  // Filter list
  const filteredPayments = payments.filter(p => {
    // Search
    const searchString = `${p.title} ${p.customerName || ''} ${p.providerName || ''} ${p.transactionReference || ''} ${p.id}`.toLowerCase();
    const matchesSearch = searchString.includes(search.toLowerCase());

    // Status Filter
    if (statusFilter === 'all') return matchesSearch;
    if (statusFilter === 'pending') return matchesSearch && p.paymentStatus === 'pending_verification';
    if (statusFilter === 'preparing') return matchesSearch && (p.payoutStatus === 'preparing_transfer' || p.payoutStatus === 'transfer_in_progress');
    if (statusFilter === 'sent') return matchesSearch && (p.payoutStatus === 'sent' || p.payoutStatus === 'awaiting_confirmation');
    if (statusFilter === 'completed') return matchesSearch && p.payoutStatus === 'completed';
    if (statusFilter === 'rejected') return matchesSearch && p.paymentStatus === 'rejected';

    return matchesSearch;
  });

  // Calculate quick stats
  const pendingVerificationCount = payments.filter(p => p.paymentStatus === 'pending_verification').length;
  const activePayoutsCount = payments.filter(p => p.payoutStatus && p.payoutStatus !== 'none' && p.payoutStatus !== 'completed').length;
  const activeComplaintsCount = payments.reduce((sum, p) => sum + (p.complaints?.filter((c: any) => c.status === 'pending').length || 0), 0);

  return (
    <div className="space-y-8 animate-fade-in text-zinc-100">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-zinc-950 via-zinc-900 to-zinc-950 border border-zinc-800 rounded-3xl p-6 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-400 flex items-center justify-center shadow-lg">
            <span className="material-symbols-outlined text-[32px]">payments</span>
          </div>
          <div>
            <h2 className="text-xl font-black text-white tracking-wide">Campus Service & Escrow Settlement Center</h2>
            <p className="text-sm text-zinc-400 max-w-2xl mt-1">
              Verify customer deposits, oversee locked milestone funds, handle final service payouts to campus student providers, and resolve contract complaints safely.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 px-3.5 py-2 rounded-xl">
            <span className={`w-2.5 h-2.5 rounded-full ${pendingVerificationCount > 0 ? 'bg-amber-500 animate-pulse' : 'bg-zinc-600'}`}></span>
            <span className="text-xs font-bold text-zinc-300">{pendingVerificationCount} Deposit Reviews</span>
          </div>
          <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 px-3.5 py-2 rounded-xl">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-400"></span>
            <span className="text-xs font-bold text-zinc-300">{activePayoutsCount} Active Payouts</span>
          </div>
          <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 px-3.5 py-2 rounded-xl">
            <span className={`w-2.5 h-2.5 rounded-full ${activeComplaintsCount > 0 ? 'bg-rose-500 animate-pulse' : 'bg-zinc-600'}`}></span>
            <span className="text-xs font-bold text-rose-400 font-mono font-black">{activeComplaintsCount} Complaints</span>
          </div>
        </div>
      </div>

      {/* Grid Layout: Left column list of requests, Right column Details */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8">
        
        {/* Payments List Panel (5 cols) */}
        <div className="xl:col-span-5 space-y-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-5 space-y-4 shadow-xl">
            
            {/* Search and Filters */}
            <div className="space-y-3">
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3 top-2.5 text-zinc-500 text-[20px]">search</span>
                <input
                  type="text"
                  placeholder="Search contract, reference, students..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-10 pr-4 py-2 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-indigo-500 transition-colors"
                />
              </div>

              {/* Status Tabs */}
              <div className="flex flex-wrap gap-1 bg-zinc-900/60 p-1 rounded-xl border border-zinc-800">
                {(['all', 'pending', 'preparing', 'sent', 'completed', 'rejected'] as const).map((tab) => {
                  const isActive = statusFilter === tab;
                  const label = tab.charAt(0).toUpperCase() + tab.slice(1);
                  return (
                    <button
                      key={tab}
                      onClick={() => setStatusFilter(tab)}
                      className={`flex-1 text-center py-1.5 px-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                        isActive 
                          ? 'bg-zinc-800 text-white shadow-md border border-zinc-700/50' 
                          : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* List Body */}
            {loading && payments.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 space-y-3">
                <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-xs text-zinc-400 font-mono">Synchronizing contracts...</p>
              </div>
            ) : error ? (
              <div className="p-4 bg-rose-950/20 border border-rose-900/35 rounded-2xl text-center">
                <p className="text-xs text-rose-400">{error}</p>
                <button onClick={loadData} className="mt-2 text-xs font-black text-white underline">Retry Sync</button>
              </div>
            ) : filteredPayments.length === 0 ? (
              <div className="text-center py-16 bg-zinc-900/20 border border-dashed border-zinc-800 rounded-2xl">
                <span className="material-symbols-outlined text-[36px] text-zinc-600 block mb-2">receipt_long</span>
                <p className="text-sm text-zinc-500">No service payments match the filter.</p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[600px] overflow-y-auto pr-1">
                {filteredPayments.map((p) => {
                  const isSelected = selectedRequest?.id === p.id;
                  const pendingComplaints = p.complaints?.filter((c: any) => c.status === 'pending').length || 0;
                  
                  return (
                    <div
                      key={p.id}
                      onClick={() => {
                        setSelectedRequest(p);
                        setSelectedPayoutStatus(p.payoutStatus === 'none' ? 'preparing_transfer' : p.payoutStatus);
                      }}
                      className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                        isSelected 
                          ? 'bg-zinc-900 border-indigo-500 shadow-lg ring-1 ring-indigo-500/25' 
                          : 'bg-zinc-900/40 border-zinc-800/80 hover:bg-zinc-900/70 hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1">
                          <h4 className="font-black text-[14px] text-zinc-100 line-clamp-1">{p.title}</h4>
                          <p className="text-[11px] font-mono text-zinc-500">REF: {p.id}</p>
                        </div>
                        
                        {/* Tags */}
                        <div className="flex flex-col items-end gap-1">
                          {p.paymentStatus === 'pending_verification' && (
                            <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 text-[10px] font-bold border border-amber-500/20 uppercase tracking-wider">
                              Deposit Pending
                            </span>
                          )}
                          {p.paymentStatus === 'verified' && p.payoutStatus !== 'completed' && (
                            <span className="px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 text-[10px] font-bold border border-blue-500/20 uppercase tracking-wider">
                              In Transfer
                            </span>
                          )}
                          {p.payoutStatus === 'completed' && (
                            <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 text-[10px] font-bold border border-emerald-500/20 uppercase tracking-wider">
                              Settled
                            </span>
                          )}
                          {p.paymentStatus === 'rejected' && (
                            <span className="px-2 py-0.5 rounded bg-rose-500/10 text-rose-400 text-[10px] font-bold border border-rose-500/20 uppercase tracking-wider">
                              Rejected
                            </span>
                          )}
                          
                          {pendingComplaints > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[9px] font-black animate-pulse uppercase tracking-wider">
                              {pendingComplaints} Complaint{pendingComplaints > 1 ? 's' : ''}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-zinc-800/85 text-[12px] text-zinc-400">
                        <div>
                          <span className="text-[10px] text-zinc-500 uppercase block">Client</span>
                          <span className="font-bold text-zinc-300">{p.customerName || 'Anonymous'}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-zinc-500 uppercase block">Total Due</span>
                          <span className="font-extrabold text-indigo-400 font-mono">{p.totalAmountPaid || p.budget || 0} ETB</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Detailed Verification view (7 cols) */}
        <div className="xl:col-span-7">
          {selectedRequest ? (
            <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6 space-y-6 shadow-xl animate-fade-in">
              
              {/* Header Title & Breadcrumb */}
              <div className="flex flex-col md:flex-row justify-between items-start gap-4 border-b border-zinc-800 pb-5">
                <div>
                  <div className="flex items-center gap-2 text-xs text-zinc-500 mb-1">
                    <span>Contracts Queue</span>
                    <span>/</span>
                    <span className="font-mono text-zinc-400">{selectedRequest.id}</span>
                  </div>
                  <h3 className="text-lg font-black text-white tracking-tight">{selectedRequest.title}</h3>
                  <p className="text-xs text-zinc-400 mt-1">Service category: <span className="text-indigo-400 font-bold uppercase">{selectedRequest.serviceType}</span></p>
                </div>
                
                <button 
                  onClick={() => setSelectedRequest(null)}
                  className="text-xs font-bold text-zinc-400 hover:text-white bg-zinc-900 border border-zinc-800 px-3 py-1.5 rounded-xl flex items-center gap-1.5 self-end"
                >
                  <span className="material-symbols-outlined text-[16px]">close</span> Close
                </button>
              </div>

              {/* Dynamic Status Badges Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-zinc-900/30 p-4 rounded-2xl border border-zinc-800/80">
                <div className="space-y-1">
                  <span className="text-[10px] text-zinc-500 uppercase font-black tracking-wider block">Customer Deposit Status</span>
                  <div className="flex items-center gap-2">
                    <span className={`w-3 h-3 rounded-full ${
                      selectedRequest.paymentStatus === 'pending_verification' ? 'bg-amber-500 animate-pulse' :
                      selectedRequest.paymentStatus === 'verified' ? 'bg-emerald-400' :
                      selectedRequest.paymentStatus === 'rejected' ? 'bg-rose-500' : 'bg-zinc-600'
                    }`}></span>
                    <span className="text-sm font-bold capitalize text-zinc-200">
                      {selectedRequest.paymentStatus ? selectedRequest.paymentStatus.replace(/_/g, ' ') : 'None'}
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-[10px] text-zinc-500 uppercase font-black tracking-wider block">Provider Payout Stage</span>
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-indigo-400 text-[18px]">account_balance_wallet</span>
                    <span className="text-sm font-bold capitalize text-zinc-200">
                      {selectedRequest.payoutStatus ? selectedRequest.payoutStatus.replace(/_/g, ' ') : 'None'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Financial Breakdowns */}
              <div className="space-y-3">
                <h4 className="text-xs font-black text-zinc-400 uppercase tracking-widest">Commission & Escrow Breakdown</h4>
                <div className="bg-zinc-900/40 border border-zinc-800 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <span className="text-[10px] text-zinc-500 block uppercase">Student Provider Net (90%)</span>
                    <span className="text-lg font-black text-zinc-100 font-mono">{selectedRequest.providerNetAmount || selectedRequest.budget || 0} ETB</span>
                    <span className="text-[10px] text-emerald-400 block font-bold">100% Locked in Escrow</span>
                  </div>
                  
                  <div className="space-y-1 border-t sm:border-t-0 sm:border-l border-zinc-800/80 sm:pl-4">
                    <span className="text-[10px] text-zinc-500 block uppercase">Platform commission (15%)</span>
                    <span className="text-lg font-black text-amber-400 font-mono">{selectedRequest.platformFeeAmount || 0} ETB</span>
                    <span className="text-[10px] text-zinc-500 block">Eus operational fee</span>
                  </div>

                  <div className="space-y-1 border-t sm:border-t-0 sm:border-l border-zinc-800/80 sm:pl-4">
                    <span className="text-[10px] text-zinc-500 block uppercase">Total Client Paid</span>
                    <span className="text-lg font-black text-indigo-400 font-mono">{selectedRequest.totalAmountPaid || 0} ETB</span>
                    <span className="text-[10px] text-zinc-400 block font-semibold font-mono">Tx Ref: {selectedRequest.transactionReference || 'N/A'}</span>
                  </div>
                </div>
              </div>

              {/* User Profiles details (Side by Side) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* Customer (Sender) Info */}
                <div className="bg-zinc-900/30 border border-zinc-800 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <img 
                      src={selectedRequest.customerUser?.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=80&q=80'} 
                      alt="Customer" 
                      className="w-10 h-10 rounded-full object-cover border border-zinc-700"
                      referrerPolicy="no-referrer"
                    />
                    <div>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-400 uppercase font-black border border-zinc-700">Client</span>
                      <h5 className="text-sm font-black text-white mt-1">{selectedRequest.customerUser?.name || selectedRequest.customerName}</h5>
                    </div>
                  </div>

                  <div className="text-xs space-y-1.5 text-zinc-400 pt-2 border-t border-zinc-900">
                    <div><span className="text-zinc-500">Email:</span> {selectedRequest.customerUser?.email || 'N/A'}</div>
                    <div><span className="text-zinc-500">Phone:</span> {selectedRequest.customerUser?.phone || 'N/A'}</div>
                    <div>
                      <span className="text-zinc-500">Registered Payments:</span>
                      {selectedRequest.customerUser?.paymentMethods && selectedRequest.customerUser.paymentMethods.length > 0 ? (
                        <div className="mt-1 space-y-1">
                          {selectedRequest.customerUser.paymentMethods.map((pm: any) => (
                            <div key={pm.id} className="text-[11px] bg-zinc-900 px-2 py-1 rounded border border-zinc-800 flex justify-between">
                              <span className="text-zinc-300 font-bold">{pm.providerName || pm.type}</span>
                              <span className="font-mono text-zinc-400">{pm.accountNumber}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span className="text-zinc-500 italic block mt-1 text-[11px]">No registered methods. Defaults to cash.</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Service Provider (Payee) Info */}
                <div className="bg-zinc-900/30 border border-zinc-800 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <img 
                      src={selectedRequest.providerUser?.avatar || 'https://images.unsplash.com/photo-1570295999919-56ceb5ecca61?auto=format&fit=crop&w=80&q=80'} 
                      alt="Provider" 
                      className="w-10 h-10 rounded-full object-cover border border-zinc-700"
                      referrerPolicy="no-referrer"
                    />
                    <div>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-indigo-950 text-indigo-400 uppercase font-black border border-indigo-900/50">Provider</span>
                      <h5 className="text-sm font-black text-white mt-1">{selectedRequest.providerUser?.name || selectedRequest.providerName || 'Assigning...'}</h5>
                    </div>
                  </div>

                  {selectedRequest.providerUser ? (
                    <div className="text-xs space-y-1.5 text-zinc-400 pt-2 border-t border-zinc-900">
                      <div><span className="text-zinc-500">Email:</span> {selectedRequest.providerUser.email || 'N/A'}</div>
                      <div><span className="text-zinc-500">Phone:</span> {selectedRequest.providerUser.phone || 'N/A'}</div>
                      <div className="flex justify-between items-center bg-zinc-900/60 p-2 rounded-xl border border-zinc-800/80 mt-1">
                        <div>
                          <span className="text-[10px] text-zinc-500 block uppercase">Student Rating</span>
                          <span className="font-bold text-zinc-200">⭐ {selectedRequest.providerUser.rating || '5.0'}</span>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] text-zinc-500 block uppercase">Completed Jobs</span>
                          <span className="font-bold text-zinc-200">{selectedRequest.providerUser.completedJobs || 0} Contracts</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-500 italic pt-6">No provider is currently selected for this request.</p>
                  )}
                </div>

              </div>

              {/* ACTION CENTER FOR DEPOSIT VERIFICATION */}
              {selectedRequest.paymentStatus === 'pending_verification' && (
                <div className="bg-amber-950/20 border border-amber-500/30 rounded-2xl p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-amber-400 text-[22px]">gavel</span>
                    <h5 className="text-sm font-black text-amber-300">Escrow Verification Required</h5>
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    The customer has reported completion of the service and sent payment. Please check your CBE or Telebirr merchant/personal statement for the transaction reference <code className="font-mono bg-zinc-900 px-1.5 py-0.5 rounded text-amber-400 font-bold">{selectedRequest.transactionReference}</code>. 
                    Verify that <span className="font-bold text-white">{selectedRequest.totalAmountPaid} ETB</span> has landed on your account before clicking approve.
                  </p>
                  
                  <div className="flex gap-3 pt-1">
                    <button
                      onClick={() => handleVerify(selectedRequest.id)}
                      className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-all shadow-md flex items-center justify-center gap-1.5"
                    >
                      <span className="material-symbols-outlined text-[16px]">check_circle</span> Yes, Verify & Secure Deposit
                    </button>
                    
                    <button
                      onClick={() => {
                        setShowRejectModal(true);
                      }}
                      className="py-2.5 px-4 bg-rose-950 hover:bg-rose-900 text-rose-300 text-xs font-bold rounded-xl transition-all border border-rose-800/60 flex items-center gap-1"
                    >
                      <span className="material-symbols-outlined text-[16px]">cancel</span> Reject
                    </button>
                  </div>
                </div>
              )}

              {/* ACTION CENTER FOR FINAL STUDENT PAYOUT */}
              {selectedRequest.paymentStatus === 'verified' && selectedRequest.payoutStatus !== 'completed' && (
                <div className="bg-indigo-950/20 border border-indigo-500/30 rounded-2xl p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-indigo-400 text-[22px]">currency_exchange</span>
                    <h5 className="text-sm font-black text-indigo-300">Student Payout Control Panel</h5>
                  </div>
                  <p className="text-xs text-zinc-300">
                    The student has finished work, and the deposit is 100% verified. You must now disperse <span className="text-emerald-400 font-extrabold">{selectedRequest.providerNetAmount} ETB</span> (90% of contract) to the provider's registered payment profile. Update payout stages below during transfer.
                  </p>

                  <div className="space-y-3 bg-zinc-900/60 p-4 rounded-xl border border-zinc-800/80">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[10px] text-zinc-400 block mb-1 uppercase font-bold">Payout Status Stage</label>
                        <select
                          value={selectedPayoutStatus}
                          onChange={(e) => setSelectedPayoutStatus(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-200 outline-none focus:border-indigo-500"
                        >
                          <option value="preparing_transfer">Preparing Transfer (Locked)</option>
                          <option value="transfer_in_progress">Transfer in Progress</option>
                          <option value="awaiting_confirmation">Awaiting confirmation</option>
                          <option value="sent">Sent (Waiting Completion)</option>
                          <option value="completed">Completed (Release Contract & Portfolio update)</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-[10px] text-zinc-400 block mb-1 uppercase font-bold">Transfer Reference (TX Ref)</label>
                        <input
                          type="text"
                          placeholder="e.g. TXN-91283-CBE"
                          value={payoutTxRef}
                          onChange={(e) => setPayoutTxRef(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-200 placeholder-zinc-600 outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] text-zinc-400 block mb-1 uppercase font-bold">Admin Internal Notes / Instructions</label>
                      <input
                        type="text"
                        placeholder="e.g. Dispersed to Telebirr mobile number. Satisfied job."
                        value={payoutAdminNote}
                        onChange={(e) => setPayoutAdminNote(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-200 placeholder-zinc-600 outline-none focus:border-indigo-500"
                      />
                    </div>

                    <button
                      onClick={() => handleUpdatePayout(selectedRequest.id)}
                      className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5"
                    >
                      <span className="material-symbols-outlined text-[16px]">save</span> Save & Dispatch Payout Update
                    </button>
                  </div>
                </div>
              )}

              {/* COMPLAINTS LODGED ON THIS REQUEST */}
              <div className="space-y-3">
                <h4 className="text-xs font-black text-zinc-400 uppercase tracking-widest">Student Disputes & Complaints</h4>
                
                {!selectedRequest.complaints || selectedRequest.complaints.length === 0 ? (
                  <div className="p-4 bg-zinc-900/10 border border-dashed border-zinc-800 rounded-2xl text-center">
                    <p className="text-xs text-zinc-500">No student complaints filed for this contract.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {selectedRequest.complaints.map((c: any) => {
                      const replyText = complaintReplies[c.id] || '';
                      return (
                        <div key={c.id} className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-4 space-y-4">
                          <div className="flex justify-between items-start">
                            <div>
                              <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                                c.priority === 'high' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' :
                                c.priority === 'medium' ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' :
                                'bg-zinc-800 text-zinc-400 border border-zinc-700'
                              }`}>
                                {c.priority} priority
                              </span>
                              <h5 className="font-bold text-sm text-zinc-200 mt-2">{c.reason}</h5>
                              <p className="text-xs text-zinc-400 mt-1 leading-relaxed">{c.description}</p>
                              <span className="text-[10px] text-zinc-600 block mt-1 font-mono">Filed on {new Date(c.createdAt).toLocaleString()}</span>
                            </div>

                            <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                              c.status === 'pending' ? 'bg-rose-500/15 text-rose-400 border border-rose-500/20 animate-pulse' : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                            }`}>
                              {c.status.toUpperCase()}
                            </span>
                          </div>

                          {/* Replies */}
                          {c.replies && c.replies.length > 0 && (
                            <div className="space-y-2 bg-zinc-950 p-3 rounded-xl border border-zinc-900">
                              <span className="text-[10px] text-zinc-500 uppercase font-black tracking-wider block mb-1">Reply Log</span>
                              {c.replies.map((r: any, idx: number) => (
                                <div key={idx} className="text-xs">
                                  <span className={`font-bold ${r.sender === 'Admin' ? 'text-indigo-400' : 'text-emerald-400'}`}>{r.sender}: </span>
                                  <span className="text-zinc-300">{r.text}</span>
                                  <span className="text-[9px] text-zinc-600 font-mono ml-2">({new Date(r.timestamp).toLocaleTimeString()})</span>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Action Forms for Complaint */}
                          {c.status === 'pending' && (
                            <div className="space-y-2 pt-2 border-t border-zinc-850">
                              <textarea
                                value={replyText}
                                onChange={(e) => setComplaintReplies(prev => ({ ...prev, [c.id]: e.target.value }))}
                                placeholder="Type support reply here..."
                                rows={2}
                                className="w-full bg-zinc-950 border border-zinc-850 rounded-lg p-2 text-xs text-zinc-100 placeholder-zinc-600 outline-none focus:border-indigo-500"
                              />
                              <div className="flex gap-2 justify-end">
                                <button
                                  onClick={() => handleResolveComplaint(selectedRequest.id, c.id)}
                                  className="px-3 py-1.5 bg-emerald-950 border border-emerald-800/80 hover:bg-emerald-900 text-emerald-400 text-xs font-bold rounded-lg transition-colors flex items-center gap-1"
                                >
                                  <span className="material-symbols-outlined text-[15px]">check</span> Resolve Issue
                                </button>
                                <button
                                  onClick={() => handleReplyComplaint(selectedRequest.id, c.id)}
                                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1"
                                >
                                  <span className="material-symbols-outlined text-[15px]">send</span> Reply Support
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* AUDIT LOG TIMELINE */}
              <div className="space-y-3">
                <h4 className="text-xs font-black text-zinc-400 uppercase tracking-widest">Transaction Audit Trail</h4>
                
                {!selectedRequest.auditTrail || selectedRequest.auditTrail.length === 0 ? (
                  <div className="p-4 bg-zinc-900/10 border border-dashed border-zinc-800 rounded-2xl text-center">
                    <p className="text-xs text-zinc-500">No logs on this contract yet.</p>
                  </div>
                ) : (
                  <div className="relative pl-4 border-l border-zinc-800 space-y-4">
                    {selectedRequest.auditTrail.map((log: any, idx: number) => (
                      <div key={idx} className="relative text-xs">
                        {/* Bullet point */}
                        <span className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-zinc-700 border-2 border-zinc-950"></span>
                        <div className="flex justify-between">
                          <span className="font-extrabold text-zinc-200">{log.action}</span>
                          <span className="text-[10px] text-zinc-500 font-mono">{new Date(log.timestamp).toLocaleString()}</span>
                        </div>
                        <div className="text-zinc-400 mt-0.5">{log.details}</div>
                        <div className="text-[10px] text-indigo-400/80 font-bold mt-0.5">Actor: {log.actor}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          ) : (
            <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-12 text-center flex flex-col items-center justify-center space-y-4 shadow-xl min-h-[500px]">
              <div className="w-16 h-16 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-600">
                <span className="material-symbols-outlined text-[36px]">account_balance</span>
              </div>
              <div>
                <h3 className="font-black text-white text-[16px]">Select a Service Contract</h3>
                <p className="text-xs text-zinc-400 max-w-sm mt-1 mx-auto">
                  Click on any transaction record on the left sidebar to audit registered client info, verify Escrow payments, resolve complaints, and authorize dispersals.
                </p>
              </div>
            </div>
          )}
        </div>

      </div>

      {/* REJECTION MODAL */}
      {showRejectModal && selectedRequest && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6 w-full max-w-md space-y-4 shadow-2xl">
            <h4 className="text-md font-black text-rose-400 flex items-center gap-2">
              <span className="material-symbols-outlined">cancel</span> Reject Payment Verification
            </h4>
            
            <p className="text-xs text-zinc-400 leading-relaxed">
              Are you sure you want to reject the transaction deposit for contract <span className="text-white font-bold">"{selectedRequest.title}"</span>? The client will be notified to check details and re-upload reference.
            </p>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider block">Explain Rejection Reason</label>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. We have reviewed our bank statements and CBE reference ID does not exist or amount was incorrect. Please re-enter correct transaction ID."
                rows={4}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-xs text-white placeholder-zinc-600 outline-none focus:border-rose-500"
              />
            </div>

            <div className="flex gap-3 pt-2 justify-end">
              <button
                onClick={() => {
                  setShowRejectModal(false);
                  setRejectReason('');
                }}
                className="px-4 py-2 bg-zinc-900 border border-zinc-800 text-xs font-bold rounded-lg text-zinc-400 hover:text-white"
              >
                Cancel
              </button>
              
              <button
                onClick={() => handleReject(selectedRequest.id)}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg transition-colors"
              >
                Reject & Send Notification
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
