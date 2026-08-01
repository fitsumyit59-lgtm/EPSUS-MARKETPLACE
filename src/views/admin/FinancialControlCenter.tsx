import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { api } from '../../services/api';
import { 
  OwnerPaymentMethod, 
  ServiceFeeConfig, 
  FinancialAuditLog,
  PayoutRequest, 
  Transaction, 
  DisputeRecord, 
  EussRevenueWallet, 
  AdCampaign, 
  MonetizationPlan 
} from '../../types';

export const FinancialControlCenter: React.FC = () => {
  const [activeSubTab, setActiveSubTab] = useState<'overview' | 'accounts' | 'commission' | 'payouts' | 'ledger' | 'disputes' | 'monetization' | 'audit'>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Data States
  const [revenueWallet, setRevenueWallet] = useState<EussRevenueWallet | null>(null);
  const [ownerAccounts, setOwnerAccounts] = useState<OwnerPaymentMethod[]>([]);
  const [serviceFeeConfig, setServiceFeeConfig] = useState<ServiceFeeConfig | null>(null);
  const [financialAuditLogs, setFinancialAuditLogs] = useState<FinancialAuditLog[]>([]);
  const [payoutRequests, setPayoutRequests] = useState<PayoutRequest[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [disputes, setDisputes] = useState<DisputeRecord[]>([]);
  const [adCampaigns, setAdCampaigns] = useState<AdCampaign[]>([]);
  const [monetizationPlans, setMonetizationPlans] = useState<MonetizationPlan[]>([]);

  // Modals & Form States
  const [showAddAccountModal, setShowAddAccountModal] = useState(false);
  const [accountForm, setAccountForm] = useState<{
    providerName: string;
    accountHolder: string;
    accountNumber: string;
    instructions: string;
    isDefault: boolean;
    applicableFor: 'both' | 'services' | 'marketplace';
  }>({ providerName: '', accountHolder: '', accountNumber: '', instructions: '', isDefault: false, applicableFor: 'both' });

  const [selectedPayout, setSelectedPayout] = useState<PayoutRequest | null>(null);
  const [payoutNote, setPayoutNote] = useState('');
  const [payoutTxnRef, setPayoutTxnRef] = useState('');

  const [selectedDispute, setSelectedDispute] = useState<DisputeRecord | null>(null);
  const [disputeResolution, setDisputeResolution] = useState<'resolved_refund' | 'resolved_payout' | 'dismissed'>('resolved_refund');
  const [disputeAdminNotes, setDisputeAdminNotes] = useState('');

  const loadFinancialData = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getAdminWallet();
      setRevenueWallet(data.revenueWallet);
      setOwnerAccounts(data.ownerPaymentMethods || []);
      setPayoutRequests(data.payoutRequests || []);
      setTransactions(data.transactions || []);
      setDisputes(data.disputes || []);
      setAdCampaigns(data.adCampaigns || []);

      const feeRes = await api.getServiceFeeConfig();
      setServiceFeeConfig(feeRes.config);

      const auditRes = await api.getFinancialAuditLogs();
      setFinancialAuditLogs(auditRes.logs);

      const plans = await api.getMonetizationPlans();
      setMonetizationPlans(plans);
    } catch (err: any) {
      setError(err.message || 'Failed to load financial records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFinancialData();
  }, []);

  const handleAddOwnerAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createOwnerAccount(accountForm);
      setSuccessMsg('New EUS Owner Payment Account activated!');
      setShowAddAccountModal(false);
      setAccountForm({ providerName: '', accountHolder: '', accountNumber: '', instructions: '', isDefault: false, applicableFor: 'both' });
      loadFinancialData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleToggleAccountStatus = async (account: OwnerPaymentMethod) => {
    try {
      const newStatus = account.status === 'active' ? 'disabled' : 'active';
      await api.updateOwnerAccount(account.id, { status: newStatus });
      setSuccessMsg(`Account ${account.providerName} set to ${newStatus}`);
      loadFinancialData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleSaveCommissionConfig = async () => {
    if (!serviceFeeConfig) return;
    try {
      await api.updateServiceFeeConfig(serviceFeeConfig);
      setSuccessMsg('Platform Service Fee & Commission rates updated!');
      loadFinancialData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleProcessPayout = async (status: 'approved' | 'rejected') => {
    if (!selectedPayout) return;
    try {
      await api.processPayoutRequest(selectedPayout.id, status, payoutNote, payoutTxnRef);
      setSuccessMsg(`Payout #${selectedPayout.id} ${status.toUpperCase()} successfully.`);
      setSelectedPayout(null);
      setPayoutNote('');
      setPayoutTxnRef('');
      loadFinancialData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleResolveDispute = async () => {
    if (!selectedDispute) return;
    try {
      await api.resolveDispute(selectedDispute.id, disputeResolution, disputeAdminNotes);
      setSuccessMsg(`Dispute #${selectedDispute.id} resolved.`);
      setSelectedDispute(null);
      setDisputeAdminNotes('');
      loadFinancialData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-zinc-400 flex items-center justify-center gap-3">
        <span className="material-symbols-outlined animate-spin text-emerald-400">sync</span>
        <span>Loading EUS Financial HQ...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Alert Banners */}
      <AnimatePresence>
        {error && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="bg-rose-500/10 border border-rose-500/30 text-rose-400 p-4 rounded-2xl flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined">error</span>
              <span className="text-sm font-bold">{error}</span>
            </div>
            <button onClick={() => setError(null)} className="text-rose-400 hover:text-white"><span className="material-symbols-outlined text-[18px]">close</span></button>
          </motion.div>
        )}
        {successMsg && (
          <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 p-4 rounded-2xl flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined">check_circle</span>
              <span className="text-sm font-bold">{successMsg}</span>
            </div>
            <button onClick={() => setSuccessMsg(null)} className="text-emerald-400 hover:text-white"><span className="material-symbols-outlined text-[18px]">close</span></button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header Stat Overview Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-zinc-950 border border-zinc-800 p-5 rounded-2xl">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">EUS Total Revenue</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center border border-emerald-500/20">
              <span className="material-symbols-outlined text-[20px]">account_balance_wallet</span>
            </div>
          </div>
          <p className="text-2xl font-black text-white">{revenueWallet?.totalCommissions.toLocaleString() || 0} <span className="text-xs font-bold text-emerald-400">ETB</span></p>
          <p className="text-[11px] text-zinc-500 mt-1">Commissions & Promotions Collected</p>
        </div>

        <div className="bg-zinc-950 border border-zinc-800 p-5 rounded-2xl">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Held in Escrow</span>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center border border-amber-500/20">
              <span className="material-symbols-outlined text-[20px]">lock</span>
            </div>
          </div>
          <p className="text-2xl font-black text-amber-300">{revenueWallet?.heldInEscrow.toLocaleString() || 0} <span className="text-xs font-bold text-amber-400">ETB</span></p>
          <p className="text-[11px] text-zinc-500 mt-1">Pending order fulfillment</p>
        </div>

        <div className="bg-zinc-950 border border-zinc-800 p-5 rounded-2xl">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Pending Payouts</span>
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 text-blue-400 flex items-center justify-center border border-blue-500/20">
              <span className="material-symbols-outlined text-[20px]">payments</span>
            </div>
          </div>
          <p className="text-2xl font-black text-blue-400">{revenueWallet?.pendingPayoutsTotal.toLocaleString() || 0} <span className="text-xs font-bold text-blue-400">ETB</span></p>
          <p className="text-[11px] text-zinc-500 mt-1">{payoutRequests.filter(p => p.status === 'pending').length} Withdrawal requests</p>
        </div>

        <div className="bg-zinc-950 border border-zinc-800 p-5 rounded-2xl">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Disputes</span>
            <div className="w-8 h-8 rounded-lg bg-rose-500/10 text-rose-400 flex items-center justify-center border border-rose-500/20">
              <span className="material-symbols-outlined text-[20px]">gavel</span>
            </div>
          </div>
          <p className="text-2xl font-black text-rose-400">{revenueWallet?.disputesCount || 0}</p>
          <p className="text-[11px] text-zinc-500 mt-1">Requires admin review</p>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-zinc-800 pb-3 overflow-x-auto no-scrollbar">
        {[
          { id: 'overview', label: 'Financial Overview', icon: 'space_dashboard' },
          { id: 'accounts', label: 'Owner Accounts', icon: 'account_balance' },
          { id: 'commission', label: 'Commission Engine', icon: 'percent' },
          { id: 'payouts', label: 'Payout Requests', icon: 'payments' },
          { id: 'ledger', label: 'Transaction Ledger', icon: 'receipt_long' },
          { id: 'audit', label: 'Financial Audit Log', icon: 'history' },
          { id: 'disputes', label: 'Disputes Board', icon: 'gavel' },
          { id: 'monetization', label: 'Monetization & Ads', icon: 'campaign' }
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveSubTab(tab.id as any)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
              activeSubTab === tab.id
                ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20'
                : 'bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-white'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </div>

      {/* SUB-TAB 1: FINANCIAL OVERVIEW */}
      {activeSubTab === 'overview' && (
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6">
            <h3 className="text-base font-black text-white mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-emerald-400">pie_chart</span>
              Revenue Streams Breakdown
            </h3>
            <div className="space-y-4">
              <div className="flex justify-between items-center bg-zinc-900/60 p-4 rounded-2xl border border-zinc-800">
                <div>
                  <p className="text-sm font-bold text-white">Marketplace Commission</p>
                  <p className="text-xs text-zinc-500">Tier-based % on product sales</p>
                </div>
                <p className="text-lg font-black text-emerald-400">+{revenueWallet?.marketplaceRevenue.toLocaleString() || 0} ETB</p>
              </div>

              <div className="flex justify-between items-center bg-zinc-900/60 p-4 rounded-2xl border border-zinc-800">
                <div>
                  <p className="text-sm font-bold text-white">Student Service Commission</p>
                  <p className="text-xs text-zinc-500">Default 15% service fee</p>
                </div>
                <p className="text-lg font-black text-emerald-400">+{revenueWallet?.serviceRevenue.toLocaleString() || 0} ETB</p>
              </div>

              <div className="flex justify-between items-center bg-zinc-900/60 p-4 rounded-2xl border border-zinc-800">
                <div>
                  <p className="text-sm font-bold text-white">Featured Listings & Verification</p>
                  <p className="text-xs text-zinc-500">Paid seller badges & top slot placements</p>
                </div>
                <p className="text-lg font-black text-emerald-400">+{revenueWallet?.featuredListingsRevenue.toLocaleString() || 0} ETB</p>
              </div>

              <div className="flex justify-between items-center bg-zinc-900/60 p-4 rounded-2xl border border-zinc-800">
                <div>
                  <p className="text-sm font-bold text-white">Ad Campaigns & Subscriptions</p>
                  <p className="text-xs text-zinc-500">Campus sponsor banners</p>
                </div>
                <p className="text-lg font-black text-emerald-400">+{revenueWallet?.subscriptionRevenue.toLocaleString() || 0} ETB</p>
              </div>
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6">
            <h3 className="text-base font-black text-white mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-amber-400">account_balance</span>
              Active EUS Payment Accounts
            </h3>
            <div className="space-y-3">
              {ownerAccounts.map(account => (
                <div key={account.id} className="p-4 bg-zinc-900/80 border border-zinc-800 rounded-2xl flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white text-sm">{account.providerName}</span>
                      {account.isDefault && <span className="bg-emerald-500/20 text-emerald-400 text-[10px] font-bold px-2 py-0.5 rounded-md border border-emerald-500/30">DEFAULT</span>}
                    </div>
                    <p className="text-xs text-zinc-400 mt-0.5">Holder: {account.accountHolder} | Acc: <span className="font-mono text-white">{account.accountNumber}</span></p>
                  </div>
                  <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${account.status === 'active' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-zinc-800 text-zinc-500'}`}>
                    {account.status.toUpperCase()}
                  </span>
                </div>
              ))}
              <button onClick={() => setActiveSubTab('accounts')} className="w-full mt-2 py-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 font-bold rounded-xl text-xs transition-colors flex items-center justify-center gap-2">
                <span className="material-symbols-outlined text-[16px]">settings</span> Manage Accounts & Payout Accounts
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: OWNER PAYMENT ACCOUNTS */}
      {activeSubTab === 'accounts' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-white">EUS Owner Payment Accounts</h3>
              <p className="text-xs text-zinc-400">Manage owner bank and mobile money accounts for customer order payments.</p>
            </div>
            <button onClick={() => setShowAddAccountModal(true)} className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-black rounded-xl text-xs transition-colors flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">add</span> Add Payment Account
            </button>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {ownerAccounts.map((account) => (
              <div key={account.id} className="bg-zinc-950 border border-zinc-800 p-5 rounded-3xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-emerald-400 text-[24px]">account_balance</span>
                    <div>
                      <h4 className="font-bold text-white text-sm">{account.providerName}</h4>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        {account.isDefault && (
                          <span className="bg-emerald-500/20 text-emerald-400 text-[9px] font-bold px-1.5 py-0.5 rounded border border-emerald-500/30">
                            DEFAULT
                          </span>
                        )}
                        <span className={`text-[9px] font-black px-1.5 py-0.5 rounded border ${
                          account.applicableFor === 'services' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' :
                          account.applicableFor === 'marketplace' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                          'bg-zinc-800 text-zinc-400 border-zinc-700'
                        }`}>
                          {(account.applicableFor || 'both').toUpperCase()}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleToggleAccountStatus(account)}
                      className={`px-3 py-1 rounded-xl text-xs font-bold transition-colors ${
                        account.status === 'active'
                          ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-400'
                          : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400'
                      }`}
                    >
                      {account.status === 'active' ? 'Disable' : 'Activate'}
                    </button>
                  </div>
                </div>

                <div className="bg-zinc-900/60 p-4 rounded-2xl border border-zinc-800 space-y-1">
                  <p className="text-xs text-zinc-400">Account Holder: <span className="font-bold text-white">{account.accountHolder}</span></p>
                  <p className="text-xs text-zinc-400">Account Number: <span className="font-mono font-bold text-emerald-400">{account.accountNumber}</span></p>
                  <p className="text-xs text-zinc-400 mt-2">Instructions: <span className="text-zinc-300 italic">{account.instructions}</span></p>
                  
                  <div className="flex items-center gap-2 pt-2 border-t border-zinc-800 mt-2">
                    <span className="text-[10px] text-zinc-500 font-bold uppercase">Applicable For:</span>
                    <select
                      value={account.applicableFor || 'both'}
                      onChange={async (e) => {
                        try {
                          await api.updateOwnerAccount(account.id, { applicableFor: e.target.value });
                          setSuccessMsg(`Updated applicability of ${account.providerName} to ${e.target.value}`);
                          loadFinancialData();
                        } catch (err: any) {
                          setError(err.message || 'Error updating account');
                        }
                      }}
                      className="bg-zinc-900 border border-zinc-800 text-[10px] text-white rounded px-2 py-1 outline-none"
                    >
                      <option value="both">Both Services & Market</option>
                      <option value="services">Services Only</option>
                      <option value="marketplace">Marketplace Only</option>
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: COMMISSION ENGINE */}
      {activeSubTab === 'commission' && serviceFeeConfig && (
        <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6 space-y-6 max-w-4xl">
          <div>
            <h3 className="text-lg font-black text-white flex items-center gap-2">
              <span className="material-symbols-outlined text-emerald-400">percent</span>
              EUS Platform Fee & Commission Engine
            </h3>
            <p className="text-xs text-zinc-400 mt-1">Configure automated commission deduction rates for Marketplace sellers and Student service providers.</p>
          </div>

          <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl text-xs flex items-start gap-2 text-amber-300">
            <span className="material-symbols-outlined text-amber-500 text-[18px]">security</span>
            <div>
              <span className="font-bold">Security Mandate: Isolated Fee Controls Enabled</span>
              <p className="text-[10px] text-zinc-400 mt-1">
                To prevent fraud, payment scamming, and service-bypassing, service fee and payment accounts are maintained strictly isolated from standard marketplace products. Modifying the rates below immediately updates the EUS auto-fee calculator for active contract sessions.
              </p>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h4 className="text-sm font-black text-zinc-300 uppercase tracking-widest border-l-2 border-emerald-500 pl-3">Global Marketplace</h4>
              <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-2xl space-y-3">
                <h4 className="text-sm font-bold text-white">Default Rate (%)</h4>
                <input
                  type="number"
                  value={serviceFeeConfig.marketplaceDefaultRate}
                  onChange={(e) => setServiceFeeConfig({ ...serviceFeeConfig, marketplaceDefaultRate: Number(e.target.value) })}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:border-emerald-500 outline-none"
                />
              </div>

              <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-2xl space-y-3">
                <h4 className="text-sm font-bold text-white">Minimum Flat Fee (ETB)</h4>
                <input
                  type="number"
                  value={serviceFeeConfig.minimumFee}
                  onChange={(e) => setServiceFeeConfig({ ...serviceFeeConfig, minimumFee: Number(e.target.value) })}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:border-emerald-500 outline-none"
                />
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="text-sm font-black text-zinc-300 uppercase tracking-widest border-l-2 border-emerald-500 pl-3">Student Services</h4>
              <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-2xl space-y-3">
                <h4 className="text-sm font-bold text-white">Default Service Commission (%)</h4>
                <input
                  type="number"
                  value={serviceFeeConfig.defaultCommissionRate}
                  onChange={(e) => setServiceFeeConfig({ ...serviceFeeConfig, defaultCommissionRate: Number(e.target.value) })}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:border-emerald-500 outline-none"
                />
              </div>

              <div className="p-4 bg-zinc-900/60 border border-zinc-800 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-white">Commission Collection</h4>
                  <button 
                    onClick={() => setServiceFeeConfig({ ...serviceFeeConfig, isCommissionEnabled: !serviceFeeConfig.isCommissionEnabled })}
                    className={`w-12 h-6 rounded-full transition-colors relative ${serviceFeeConfig.isCommissionEnabled ? 'bg-emerald-500' : 'bg-zinc-800'}`}
                  >
                    <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${serviceFeeConfig.isCommissionEnabled ? 'right-1' : 'left-1'}`}></div>
                  </button>
                </div>
                <p className="text-[10px] text-zinc-500">Enable/Disable all platform commission deductions.</p>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <h4 className="text-sm font-black text-zinc-300 uppercase tracking-widest border-l-2 border-amber-500 pl-3">Category Overrides</h4>
            <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-4">
              <div className="grid grid-cols-2 gap-3">
                {Object.entries(serviceFeeConfig.categoryOverrides || {}).map(([cat, rate]) => (
                  <div key={cat} className="flex items-center justify-between bg-zinc-950 p-3 rounded-xl border border-zinc-800">
                    <span className="text-xs font-bold text-white">{cat}</span>
                    <div className="flex items-center gap-2">
                      <input 
                        type="number" 
                        value={rate} 
                        onChange={(e) => {
                          const newOverrides = { ...serviceFeeConfig.categoryOverrides };
                          newOverrides[cat] = Number(e.target.value);
                          setServiceFeeConfig({ ...serviceFeeConfig, categoryOverrides: newOverrides });
                        }}
                        className="w-12 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-xs text-white"
                      />
                      <span className="text-xs text-zinc-500">%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <button
            onClick={handleSaveCommissionConfig}
            className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black rounded-xl text-sm transition-all shadow-lg shadow-emerald-500/20"
          >
            Deploy Updated Fee Infrastructure
          </button>
        </div>
      )}

      {/* SUB-TAB: AUDIT LOG */}
      {activeSubTab === 'audit' && (
        <div className="space-y-4">
          <h3 className="text-lg font-black text-white">Financial Audit Log</h3>
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-zinc-900 text-zinc-400 text-[10px] uppercase font-black tracking-widest border-b border-zinc-800">
                <tr>
                  <th className="p-4">Timestamp</th>
                  <th className="p-4">Event Type</th>
                  <th className="p-4">Details</th>
                  <th className="p-4">Actor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-900">
                {financialAuditLogs.length === 0 ? (
                  <tr><td colSpan={4} className="p-8 text-center text-zinc-500">No logs found.</td></tr>
                ) : (
                  financialAuditLogs.filter(log => log && log.id).slice().reverse().map(log => (
                    <tr key={log.id} className="hover:bg-zinc-900/30">
                      <td className="p-4 text-xs text-zinc-500 font-mono">{new Date(log.timestamp).toLocaleString()}</td>
                      <td className="p-4">
                        <span className={`text-[10px] font-black px-2 py-1 rounded uppercase ${
                          log.type === 'commission_change' ? 'bg-blue-500/10 text-blue-400' :
                          log.type === 'escrow_fund' ? 'bg-amber-500/10 text-amber-400' :
                          log.type === 'escrow_release' ? 'bg-emerald-500/10 text-emerald-400' :
                          'bg-zinc-800 text-zinc-400'
                        }`}>
                          {log.type.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="p-4 text-xs text-zinc-300">{log.details}</td>
                      <td className="p-4 text-xs text-zinc-500 font-bold">{log.actorId}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: PAYOUT REQUESTS */}
      {activeSubTab === 'payouts' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-white">Seller & Employee Withdrawal Requests</h3>
              <p className="text-xs text-zinc-400">Review and authorize financial payouts to user bank accounts.</p>
            </div>
          </div>

          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-zinc-300">
                <thead className="bg-zinc-900 text-zinc-400 text-xs uppercase font-bold border-b border-zinc-800">
                  <tr>
                    <th className="p-4">Request ID</th>
                    <th className="p-4">User</th>
                    <th className="p-4">Role</th>
                    <th className="p-4">Amount</th>
                    <th className="p-4">Payment Method</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {payoutRequests.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-zinc-500">No payout requests recorded.</td>
                    </tr>
                  ) : (
                    payoutRequests.map((payout) => (
                      <tr key={payout.id} className="hover:bg-zinc-900/50 transition-colors">
                        <td className="p-4 font-mono font-bold text-white">{payout.id}</td>
                        <td className="p-4 font-bold text-white">{payout.userName}</td>
                        <td className="p-4"><span className="text-xs font-bold uppercase bg-zinc-900 px-2.5 py-1 rounded-lg text-zinc-300">{payout.userRole}</span></td>
                        <td className="p-4 font-black text-emerald-400">{payout.amount} ETB</td>
                        <td className="p-4 text-xs">
                          <p className="font-bold text-white">{payout.paymentMethod.bankName}</p>
                          <p className="font-mono text-zinc-400">{payout.paymentMethod.accountNumber}</p>
                        </td>
                        <td className="p-4">
                          <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full uppercase ${
                            payout.status === 'approved' ? 'bg-emerald-500/20 text-emerald-400' :
                            payout.status === 'rejected' ? 'bg-rose-500/20 text-rose-400' : 'bg-amber-500/20 text-amber-400'
                          }`}>
                            {payout.status}
                          </span>
                        </td>
                        <td className="p-4 text-right">
                          {payout.status === 'pending' ? (
                            <button
                              onClick={() => setSelectedPayout(payout)}
                              className="px-3 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 rounded-lg text-xs font-bold transition-colors"
                            >
                              Process
                            </button>
                          ) : (
                            <span className="text-xs text-zinc-500 font-bold">Processed</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 5: TRANSACTION LEDGER */}
      {activeSubTab === 'ledger' && (
        <div className="space-y-4">
          <h3 className="text-lg font-black text-white">Full Financial Transaction Audit Ledger</h3>
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-zinc-300">
                <thead className="bg-zinc-900 text-zinc-400 text-xs uppercase font-bold border-b border-zinc-800">
                  <tr>
                    <th className="p-4">Txn Ref</th>
                    <th className="p-4">Type</th>
                    <th className="p-4">Payer</th>
                    <th className="p-4">Payee</th>
                    <th className="p-4">Gross</th>
                    <th className="p-4">EUS Fee</th>
                    <th className="p-4">Net Payout</th>
                    <th className="p-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {transactions.map((txn) => (
                    <tr key={txn.id} className="hover:bg-zinc-900/50 transition-colors">
                      <td className="p-4 font-mono font-bold text-white text-xs">{txn.id}</td>
                      <td className="p-4 text-xs uppercase font-bold text-zinc-400">{txn.type.replace('_', ' ')}</td>
                      <td className="p-4 text-xs font-bold text-white">{txn.payerName}</td>
                      <td className="p-4 text-xs font-bold text-white">{txn.payeeName}</td>
                      <td className="p-4 font-bold text-white">{txn.grossAmount} ETB</td>
                      <td className="p-4 font-bold text-emerald-400">{txn.commissionAmount} ETB ({txn.commissionRate}%)</td>
                      <td className="p-4 font-black text-emerald-300">{txn.netAmount} ETB</td>
                      <td className="p-4">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                          txn.status === 'completed' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
                        }`}>
                          {txn.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 6: DISPUTES BOARD */}
      {activeSubTab === 'disputes' && (
        <div className="space-y-4">
          <h3 className="text-lg font-black text-white">Dispute & Refund Resolution Board</h3>
          <div className="grid md:grid-cols-2 gap-4">
            {disputes.map((dispute) => (
              <div key={dispute.id} className="bg-zinc-950 border border-zinc-800 p-5 rounded-3xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-rose-400 text-xs">{dispute.id}</span>
                  <span className="text-[10px] font-bold px-2.5 py-1 rounded-full uppercase bg-rose-500/20 text-rose-400">
                    {dispute.status}
                  </span>
                </div>
                <div>
                  <p className="text-sm font-bold text-white">Complainant: {dispute.complainantName}</p>
                  <p className="text-xs text-zinc-400">Reason: {dispute.reason}</p>
                  <p className="text-xs font-bold text-amber-400 mt-1">Disputed Amount: {dispute.amount} ETB</p>
                </div>
                {dispute.status === 'pending' && (
                  <button
                    onClick={() => setSelectedDispute(dispute)}
                    className="w-full py-2 bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 font-bold rounded-xl text-xs transition-colors"
                  >
                    Adjudicate Dispute
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-TAB 7: MONETIZATION & ADS */}
      {activeSubTab === 'monetization' && (
        <div className="space-y-6">
          <h3 className="text-lg font-black text-white">Monetization Features & Campus Banners</h3>
          
          <div className="grid md:grid-cols-3 gap-4">
            {monetizationPlans.map((plan) => (
              <div key={plan.id} className="bg-zinc-950 border border-zinc-800 p-5 rounded-3xl space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-white text-base">{plan.title}</h4>
                  <span className="text-xs font-black text-emerald-400">{plan.price} ETB</span>
                </div>
                <p className="text-xs text-zinc-400">{(plan as any).description || (plan as any).features?.join(', ') || 'Custom Plan'}</p>
                <div className="p-3 bg-zinc-900/60 rounded-xl border border-zinc-800">
                  <p className="text-[10px] text-zinc-500 uppercase font-bold">Duration: {plan.durationDays} Days</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Owner Account Modal */}
      {showAddAccountModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 p-6 rounded-3xl max-w-md w-full space-y-4">
            <h3 className="text-lg font-black text-white">Add EUS Owner Payment Account</h3>
            <form onSubmit={handleAddOwnerAccount} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-zinc-400">Provider / Bank Name</label>
                <input
                  type="text"
                  placeholder="e.g. CBE Bank / Telebirr"
                  value={accountForm.providerName}
                  onChange={(e) => setAccountForm({ ...accountForm, providerName: e.target.value })}
                  required
                  className="w-full mt-1 bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:border-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-400">Account Holder Name</label>
                <input
                  type="text"
                  placeholder="e.g. EUS Enterprise PLC"
                  value={accountForm.accountHolder}
                  onChange={(e) => setAccountForm({ ...accountForm, accountHolder: e.target.value })}
                  required
                  className="w-full mt-1 bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:border-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-400">Account Number / Phone</label>
                <input
                  type="text"
                  placeholder="e.g. 1000123456789"
                  value={accountForm.accountNumber}
                  onChange={(e) => setAccountForm({ ...accountForm, accountNumber: e.target.value })}
                  required
                  className="w-full mt-1 bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:border-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-400">Instructions for Customer</label>
                <textarea
                  placeholder="State your Order ID in transaction reference."
                  value={accountForm.instructions}
                  onChange={(e) => setAccountForm({ ...accountForm, instructions: e.target.value })}
                  className="w-full mt-1 bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:border-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-400 font-bold block mb-1">Applicable Module</label>
                <select
                  value={accountForm.applicableFor}
                  onChange={(e) => setAccountForm({ ...accountForm, applicableFor: e.target.value as any })}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:border-emerald-500 outline-none"
                >
                  <option value="both">Both Services & Marketplace</option>
                  <option value="services">Services Only</option>
                  <option value="marketplace">Marketplace Only</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="isDefault"
                  checked={accountForm.isDefault}
                  onChange={(e) => setAccountForm({ ...accountForm, isDefault: e.target.checked })}
                  className="accent-emerald-500"
                />
                <label htmlFor="isDefault" className="text-xs text-zinc-300 font-bold">Set as Default Payment Account</label>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button type="button" onClick={() => setShowAddAccountModal(false)} className="w-1/2 py-2.5 bg-zinc-900 text-zinc-400 font-bold rounded-xl text-xs">
                  Cancel
                </button>
                <button type="submit" className="w-1/2 py-2.5 bg-emerald-500 text-black font-black rounded-xl text-xs">
                  Save Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payout Modal */}
      {selectedPayout && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 p-6 rounded-3xl max-w-md w-full space-y-4">
            <h3 className="text-lg font-black text-white">Process Payout #{selectedPayout.id}</h3>
            <p className="text-xs text-zinc-400">User: <span className="text-white font-bold">{selectedPayout.userName}</span> | Amount: <span className="text-emerald-400 font-black">{selectedPayout.amount} ETB</span></p>

            <div className="bg-zinc-900 p-3 rounded-xl border border-zinc-800 text-xs text-zinc-300">
              <p>Bank: <span className="font-bold text-white">{selectedPayout.paymentMethod.bankName}</span></p>
              <p>Acc: <span className="font-mono text-emerald-400">{selectedPayout.paymentMethod.accountNumber}</span></p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-zinc-400">Transaction Ref / Reference ID</label>
                <input
                  type="text"
                  placeholder="e.g. CBE-TXN-99120"
                  value={payoutTxnRef}
                  onChange={(e) => setPayoutTxnRef(e.target.value)}
                  className="w-full mt-1 bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:border-emerald-500 outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-zinc-400">Admin Note for User</label>
                <textarea
                  placeholder="Funds transferred to your account."
                  value={payoutNote}
                  onChange={(e) => setPayoutNote(e.target.value)}
                  className="w-full mt-1 bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2.5 text-white text-sm focus:border-emerald-500 outline-none"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  onClick={() => handleProcessPayout('rejected')}
                  className="w-1/2 py-2.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-400 font-bold rounded-xl text-xs transition-colors"
                >
                  Reject Request
                </button>
                <button
                  onClick={() => handleProcessPayout('approved')}
                  className="w-1/2 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black rounded-xl text-xs transition-colors"
                >
                  Approve & Transfer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
