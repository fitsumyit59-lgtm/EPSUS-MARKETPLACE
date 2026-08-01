import React, { useState, useEffect } from 'react';
import { ServiceProvider, ServiceRequest } from '../../types';
import { api } from '../../services/api';

type SubTab = 'overview' | 'requests' | 'providers' | 'announcements' | 'disputes';

export const ServiceProvidersAdmin: React.FC = () => {
  const [subTab, setSubTab] = useState<SubTab>('overview');
  const [providers, setProviders] = useState<ServiceProvider[]>([]);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  // Announcement state
  const [announcementCategory, setAnnouncementCategory] = useState('All');
  const [announcementTitle, setAnnouncementTitle] = useState('');
  const [announcementMessage, setAnnouncementMessage] = useState('');
  const [announcementSuccess, setAnnouncementSuccess] = useState<string | null>(null);

  // Modal / Detail state
  const [selectedRequest, setSelectedRequest] = useState<ServiceRequest | null>(null);
  const [selectedProvider, setSelectedProvider] = useState<ServiceProvider | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [pRes, rRes] = await Promise.all([
        api.getServiceProviders(),
        api.getServiceRequests()
      ]);
      setProviders(pRes);
      setRequests(rRes);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProviderStatus = async (id: string, status: string) => {
    await api.updateServiceProviderStatus(id, status);
    await loadData();
  };

  const handleToggleFeatured = async (id: string, current: boolean) => {
    await api.toggleServiceProviderFeatured(id, !current);
    await loadData();
  };

  const handleUpdateTier = async (id: string, tier: string) => {
    await api.updateServiceProviderTier(id, tier);
    await loadData();
  };

  const handleUpdateReqStatus = async (id: string, status: string) => {
    await api.updateServiceRequestStatus(id, status);
    if (selectedRequest && selectedRequest.id === id) {
      setSelectedRequest({ ...selectedRequest, status: status as any });
    }
    await loadData();
  };

  const handleSendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!announcementMessage.trim()) return;
    try {
      const res = await api.sendServiceAnnouncement({
        category: announcementCategory,
        title: announcementTitle,
        message: announcementMessage
      });
      setAnnouncementSuccess(`Broadcast delivered to ${res.count} provider(s)!`);
      setAnnouncementTitle('');
      setAnnouncementMessage('');
      setTimeout(() => setAnnouncementSuccess(null), 4000);
    } catch (err: any) {
      alert('Error sending announcement: ' + (err?.message || 'Unknown error'));
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-zinc-400 gap-3">
        <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm font-bold">Syncing Service Marketplace Engine...</p>
      </div>
    );
  }

  // Derived metrics
  const pendingProviders = providers.filter(p => p.status === 'pending');
  const approvedProviders = providers.filter(p => p.status === 'approved');
  const suspendedProviders = providers.filter(p => p.status === 'suspended');
  
  const pendingReqs = requests.filter(r => r.status === 'pending' || r.status === 'providers_notified' || r.status === 'proposals_received');
  const activeReqs = requests.filter(r => r.status === 'accepted' || r.status === 'in_progress' || r.status === 'waiting_customer');
  const completedReqs = requests.filter(r => r.status === 'completed');
  const disputedReqs = requests.filter(r => r.status === 'disputed');

  const filteredProviders = providers.filter(p => {
    const nameMatch = (p.user?.name || '').toLowerCase().includes(searchTerm.toLowerCase()) || p.bio.toLowerCase().includes(searchTerm.toLowerCase());
    const catMatch = categoryFilter === 'All' || p.skills.some(s => s.category.toLowerCase().includes(categoryFilter.toLowerCase()));
    const statusMatch = statusFilter === 'All' || p.status === statusFilter;
    return nameMatch && catMatch && statusMatch;
  });

  const filteredRequests = requests.filter(r => {
    const titleMatch = r.title.toLowerCase().includes(searchTerm.toLowerCase()) || r.description.toLowerCase().includes(searchTerm.toLowerCase()) || (r.customerName || '').toLowerCase().includes(searchTerm.toLowerCase());
    const catMatch = categoryFilter === 'All' || r.serviceType.toLowerCase().includes(categoryFilter.toLowerCase());
    const statusMatch = statusFilter === 'All' || r.status === statusFilter;
    return titleMatch && catMatch && statusMatch;
  });

  return (
    <div className="space-y-6 text-zinc-100">
      {/* Top Banner & KPI Overview */}
      <div className="bg-gradient-to-r from-zinc-950 via-zinc-900 to-emerald-950/60 border border-emerald-500/20 rounded-3xl p-6 shadow-xl">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold uppercase tracking-wider mb-1">
              <span className="material-symbols-outlined text-[16px]">verified</span>
              <span>Services Control Hub</span>
            </div>
            <h2 className="text-2xl font-black text-white">Service Marketplace Management</h2>
            <p className="text-xs text-zinc-400">Review provider credentials, resolve disputes, monitor real-time requests & broadcast updates.</p>
          </div>
          <button onClick={loadData} className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-emerald-400 border border-emerald-500/30 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors">
            <span className="material-symbols-outlined text-[16px]">refresh</span>
            Refresh Data
          </button>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-3.5 text-center">
            <span className="text-zinc-400 text-[11px] font-bold uppercase block">Total Requests</span>
            <span className="text-xl font-black text-white mt-1 block">{requests.length}</span>
          </div>
          <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-3.5 text-center">
            <span className="text-zinc-400 text-[11px] font-bold uppercase block">Pending Applicants</span>
            <span className="text-xl font-black text-amber-400 mt-1 block">{pendingProviders.length}</span>
          </div>
          <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-3.5 text-center">
            <span className="text-zinc-400 text-[11px] font-bold uppercase block">Approved Providers</span>
            <span className="text-xl font-black text-emerald-400 mt-1 block">{approvedProviders.length}</span>
          </div>
          <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-3.5 text-center">
            <span className="text-zinc-400 text-[11px] font-bold uppercase block">Active Jobs</span>
            <span className="text-xl font-black text-blue-400 mt-1 block">{activeReqs.length}</span>
          </div>
          <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-3.5 text-center">
            <span className="text-zinc-400 text-[11px] font-bold uppercase block">Completed Jobs</span>
            <span className="text-xl font-black text-teal-400 mt-1 block">{completedReqs.length}</span>
          </div>
          <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl p-3.5 text-center">
            <span className="text-zinc-400 text-[11px] font-bold uppercase block">Disputes</span>
            <span className="text-xl font-black text-rose-400 mt-1 block">{disputedReqs.length}</span>
          </div>
        </div>
      </div>

      {/* Sub Navigation */}
      <div className="flex border-b border-zinc-800 overflow-x-auto no-scrollbar gap-2 pb-2">
        {[
          { id: 'overview', label: 'Overview & Verification', icon: 'dashboard' },
          { id: 'requests', label: `Service Requests (${requests.length})`, icon: 'assignment' },
          { id: 'providers', label: `Providers Directory (${providers.length})`, icon: 'badge' },
          { id: 'announcements', label: 'Broadcasts & Notices', icon: 'campaign' },
          { id: 'disputes', label: `Dispute Center (${disputedReqs.length})`, icon: 'gavel' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setSubTab(tab.id as SubTab)}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 ${
              subTab === tab.id
                ? 'bg-emerald-500 text-black shadow-lg font-black'
                : 'bg-zinc-900 text-zinc-400 hover:bg-zinc-800 hover:text-white'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">{tab.icon}</span>
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* SUBTAB 1: OVERVIEW & PENDING APPLICATIONS */}
      {subTab === 'overview' && (
        <div className="space-y-6">
          {/* Pending Applications Section */}
          <div>
            <h3 className="font-bold text-white text-base mb-3 flex items-center gap-2">
              <span className="material-symbols-outlined text-amber-400">new_releases</span>
              Pending Provider Applications ({pendingProviders.length})
            </h3>
            {pendingProviders.length === 0 ? (
              <div className="bg-zinc-950 border border-zinc-800/80 rounded-2xl p-6 text-center text-zinc-500 text-sm">
                No pending service provider applications. All applications are up to date!
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {pendingProviders.map((p) => (
                  <div key={p.id} className="bg-zinc-950 border border-amber-500/30 rounded-2xl p-5 space-y-4 shadow-lg relative overflow-hidden">
                    <div className="absolute top-0 right-0 px-3 py-1 bg-amber-500/20 text-amber-400 text-[10px] font-black uppercase rounded-bl-xl border-l border-b border-amber-500/30">
                      Pending Review
                    </div>
                    <div className="flex items-center gap-3">
                      <img src={p.user?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'} className="w-12 h-12 rounded-full border-2 border-amber-500/40 object-cover" alt="avatar" />
                      <div>
                        <h4 className="font-bold text-zinc-100 text-sm">{p.user?.name || 'Applicant'}</h4>
                        <p className="text-xs text-zinc-400">{p.personalInfo.department} • {p.personalInfo.yearLevel}</p>
                        <p className="text-[10px] text-zinc-500 mt-0.5">📍 {p.personalInfo.location}</p>
                      </div>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Categorized Skills</p>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {p.skills.flatMap(s => s.subSkills).map((s, i) => (
                          <span key={i} className="text-[10px] bg-zinc-900 text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-500/20">{s}</span>
                        ))}
                      </div>
                    </div>
                    <div className="bg-zinc-900/90 p-3 rounded-xl border border-zinc-800 text-xs text-zinc-300">
                      <p className="font-semibold text-zinc-400 text-[11px] mb-1">Applicant Bio:</p>
                      <p className="line-clamp-3">{p.bio}</p>
                    </div>
                    {p.proofs && p.proofs.length > 0 && (
                      <div className="text-[11px] text-zinc-400">
                        <span className="font-bold text-zinc-300">Proofs attached: </span>
                        {p.proofs.map((pr, i) => (
                          <a key={i} href={pr.url} target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline mr-2 font-mono">
                            [Proof #{i + 1}]
                          </a>
                        ))}
                      </div>
                    )}
                    <div className="flex gap-2 pt-2 border-t border-zinc-800/80">
                      <button onClick={() => handleUpdateProviderStatus(p.id, 'approved')} className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-all shadow-md">
                        Approve Provider
                      </button>
                      <button onClick={() => handleUpdateProviderStatus(p.id, 'rejected')} className="flex-1 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl transition-all shadow-md">
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Recent Activity */}
          <div className="bg-zinc-950 border border-zinc-800/80 rounded-2xl p-5">
            <h3 className="font-bold text-white text-sm mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-emerald-400">history</span>
              Live Service Marketplace Activity Feed
            </h3>
            <div className="space-y-3">
              {requests.filter(r => r && r.id).slice(0, 5).map((r) => (
                <div key={r.id} className="flex items-center justify-between p-3 bg-zinc-900/60 rounded-xl border border-zinc-800 text-xs">
                  <div className="flex items-center gap-3">
                    <span className="material-symbols-outlined text-emerald-400 bg-emerald-500/10 p-2 rounded-lg">work</span>
                    <div>
                      <span className="font-bold text-white">{r.title}</span>
                      <p className="text-zinc-400 text-[11px]">{r.serviceType} • Requested by {r.customerName || 'Student'} • Budget: {r.budget}</p>
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                    r.status === 'completed' ? 'bg-emerald-500/20 text-emerald-400' :
                    r.status === 'disputed' ? 'bg-rose-500/20 text-rose-400' :
                    'bg-blue-500/20 text-blue-400'
                  }`}>
                    {r.status.replace('_', ' ')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: SERVICE REQUESTS MANAGEMENT */}
      {subTab === 'requests' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 justify-between items-center bg-zinc-950 p-4 rounded-2xl border border-zinc-800">
            <div className="relative w-full sm:w-80">
              <span className="material-symbols-outlined absolute left-3 top-2.5 text-zinc-500 text-[18px]">search</span>
              <input
                type="text"
                placeholder="Search requests by title, user..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl pl-9 pr-4 py-2 text-xs focus:border-emerald-500 outline-none"
              />
            </div>
            <div className="flex gap-2 w-full sm:w-auto">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 rounded-xl px-3 py-2 outline-none"
              >
                <option value="All">All Categories</option>
                <option value="Academic">Academic / Tutoring</option>
                <option value="Tech">Tech / Coding / Repairs</option>
                <option value="Creative">Creative / Media</option>
                <option value="Delivery">Delivery / Errands</option>
                <option value="Fitness">Fitness / Sports</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 rounded-xl px-3 py-2 outline-none"
              >
                <option value="All">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="providers_notified">Providers Notified</option>
                <option value="proposals_received">Proposals Received</option>
                <option value="accepted">Accepted / Active</option>
                <option value="completed">Completed</option>
                <option value="disputed">Disputed</option>
              </select>
            </div>
          </div>

          {/* Mobile Stacked Card View */}
          <div className="space-y-3 sm:hidden">
            {filteredRequests.length === 0 ? (
              <div className="p-8 text-center text-zinc-500 text-sm bg-zinc-950 border border-zinc-800 rounded-2xl">
                No matching service requests found.
              </div>
            ) : filteredRequests.map((r) => (
              <div key={r.id} className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-3 shadow-md">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-emerald-400 font-semibold">{r.serviceType} • {r.location}</span>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                    r.status === 'completed' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
                    r.status === 'disputed' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' :
                    'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                  }`}>
                    {r.status.replace('_', ' ')}
                  </span>
                </div>

                <div>
                  <h4 className="font-bold text-zinc-100 text-sm">{r.title}</h4>
                  <div className="flex justify-between items-center mt-2 text-xs">
                    <span className="text-zinc-400">By: <strong className="text-zinc-200">{r.customerName || r.customerId}</strong></span>
                    <span className="font-mono text-emerald-400 font-bold text-sm">{r.budget}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-zinc-850">
                  <span className="text-xs text-zinc-400">{r.proposals?.length || 0} Proposals</span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setSelectedRequest(r)}
                      className="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-xs font-bold transition-colors min-h-[44px]"
                    >
                      Details
                    </button>
                    <button
                      onClick={() => handleUpdateReqStatus(r.id, 'completed')}
                      className="px-3 py-2 bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white rounded-xl text-xs font-bold transition-colors min-h-[44px]"
                    >
                      Complete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table View */}
          <div className="hidden sm:block overflow-x-auto bg-zinc-950 rounded-2xl border border-zinc-800">
            <table className="w-full text-left border-collapse">
              <thead className="bg-zinc-900/90 text-[11px] font-bold text-zinc-400 uppercase tracking-wider border-b border-zinc-800">
                <tr>
                  <th className="px-5 py-3.5">Service Title & Category</th>
                  <th className="px-5 py-3.5">Requester</th>
                  <th className="px-5 py-3.5">Budget & Payment</th>
                  <th className="px-5 py-3.5">Proposals</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 text-xs">
                {filteredRequests.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-zinc-500">No matching service requests found.</td>
                  </tr>
                ) : filteredRequests.map((r) => (
                  <tr key={r.id} className="hover:bg-zinc-900/40 transition-colors">
                    <td className="px-5 py-4">
                      <div className="font-bold text-zinc-100">{r.title}</div>
                      <div className="text-[11px] text-emerald-400 font-semibold mt-0.5">{r.serviceType} • {r.location}</div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-semibold text-zinc-200">{r.customerName || r.customerId}</div>
                      <div className="text-[10px] text-zinc-500">{new Date(r.createdAt).toLocaleDateString()}</div>
                    </td>
                    <td className="px-5 py-4">
                      <div className="font-mono text-emerald-400 font-bold">{r.budget}</div>
                      <div className="text-[10px] text-zinc-400">{r.paymentMethod || 'Escrow'}</div>
                    </td>
                    <td className="px-5 py-4">
                      <span className="px-2 py-1 bg-zinc-900 text-zinc-300 rounded-lg font-bold border border-zinc-800">
                        {r.proposals?.length || 0} Proposals
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                        r.status === 'completed' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
                        r.status === 'disputed' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' :
                        'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                      }`}>
                        {r.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right space-x-2">
                      <button
                        onClick={() => setSelectedRequest(r)}
                        className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-xs font-bold transition-colors"
                      >
                        Details
                      </button>
                      <button
                        onClick={() => handleUpdateReqStatus(r.id, 'completed')}
                        className="px-3 py-1.5 bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white rounded-lg text-xs font-bold transition-colors"
                      >
                        Force Complete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBTAB 3: PROVIDERS DIRECTORY */}
      {subTab === 'providers' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 justify-between items-center bg-zinc-950 p-4 rounded-2xl border border-zinc-800">
            <div className="relative w-full sm:w-80">
              <span className="material-symbols-outlined absolute left-3 top-2.5 text-zinc-500 text-[18px]">search</span>
              <input
                type="text"
                placeholder="Search provider name, bio, skills..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl pl-9 pr-4 py-2 text-xs focus:border-emerald-500 outline-none"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 rounded-xl px-3 py-2 outline-none w-full sm:w-auto"
            >
              <option value="All">All Statuses</option>
              <option value="approved">Approved</option>
              <option value="pending">Pending</option>
              <option value="suspended">Suspended</option>
              <option value="rejected">Rejected</option>
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredProviders.map((p) => (
              <div key={p.id} className="bg-zinc-950 border border-zinc-800/80 hover:border-emerald-500/30 rounded-2xl p-5 space-y-4 transition-all">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <img src={p.user?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150'} className="w-11 h-11 rounded-full border border-zinc-700 object-cover" alt="avatar" />
                    <div>
                      <h4 className="font-bold text-zinc-100 text-sm flex items-center gap-1.5">
                        <span>{p.user?.name || 'Provider'}</span>
                        {p.isFeatured && <span className="material-symbols-outlined text-amber-400 text-[16px]" title="Featured Provider">star</span>}
                      </h4>
                      <p className="text-[11px] text-zinc-400">{p.personalInfo.department} • Jobs: <span className="text-emerald-400 font-bold">{p.completedJobs}</span></p>
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                    p.status === 'approved' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
                    p.status === 'suspended' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' :
                    'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                  }`}>
                    {p.status}
                  </span>
                </div>

                <div className="flex items-center justify-between bg-zinc-900/80 px-3 py-2 rounded-xl text-xs">
                  <div>
                    <span className="text-zinc-500 text-[10px] uppercase font-bold block">Tier</span>
                    <span className="font-bold text-amber-400">{p.tier}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500 text-[10px] uppercase font-bold block">Rating</span>
                    <span className="font-bold text-emerald-400">⭐ {p.rating > 0 ? p.rating.toFixed(1) : '5.0'}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500 text-[10px] uppercase font-bold block">Response</span>
                    <span className="font-bold text-zinc-300">{p.responseSpeed || '15 mins'}</span>
                  </div>
                </div>

                <div>
                  <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider mb-1">Categories</p>
                  <div className="flex flex-wrap gap-1">
                    {p.skills.flatMap(s => s.subSkills).slice(0, 4).map((sk, i) => (
                      <span key={i} className="text-[10px] bg-zinc-900 text-zinc-300 px-2 py-0.5 rounded-full border border-zinc-800">{sk}</span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-3 border-t border-zinc-800/80">
                  <button
                    onClick={() => handleToggleFeatured(p.id, !!p.isFeatured)}
                    className={`flex-1 py-1.5 rounded-xl text-xs font-bold border transition-colors ${
                      p.isFeatured ? 'bg-amber-500/20 text-amber-400 border-amber-500/30' : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-white'
                    }`}
                  >
                    {p.isFeatured ? 'Unfeature' : 'Promote / Feature'}
                  </button>
                  {p.status === 'approved' ? (
                    <button onClick={() => handleUpdateProviderStatus(p.id, 'suspended')} className="py-1.5 px-3 bg-rose-600/20 text-rose-400 hover:bg-rose-600 hover:text-white rounded-xl text-xs font-bold transition-colors">
                      Suspend
                    </button>
                  ) : (
                    <button onClick={() => handleUpdateProviderStatus(p.id, 'approved')} className="py-1.5 px-3 bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600 hover:text-white rounded-xl text-xs font-bold transition-colors">
                      Approve / Restore
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 4: ANNOUNCEMENTS & BROADCASTS */}
      {subTab === 'announcements' && (
        <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6 max-w-2xl mx-auto space-y-6">
          <div>
            <h3 className="text-lg font-black text-white flex items-center gap-2">
              <span className="material-symbols-outlined text-emerald-400">campaign</span>
              Broadcast Notice to Service Providers
            </h3>
            <p className="text-xs text-zinc-400 mt-1">Send real-time in-app announcements directly to all registered providers or specific skill categories.</p>
          </div>

          {announcementSuccess && (
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold rounded-2xl flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">check_circle</span>
              {announcementSuccess}
            </div>
          )}

          <form onSubmit={handleSendAnnouncement} className="space-y-4 text-xs">
            <div>
              <label className="block text-zinc-400 font-bold mb-1">Target Category</label>
              <select
                value={announcementCategory}
                onChange={(e) => setAnnouncementCategory(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl p-3 outline-none"
              >
                <option value="All">All Service Providers ({approvedProviders.length})</option>
                <option value="Academic">Academic & Tutoring Providers</option>
                <option value="Tech">Tech, Repair & Coding Providers</option>
                <option value="Creative">Creative, Media & Design Providers</option>
                <option value="Delivery">Delivery & Errands Providers</option>
              </select>
            </div>

            <div>
              <label className="block text-zinc-400 font-bold mb-1">Notice Title</label>
              <input
                type="text"
                placeholder="e.g. Campus Service Guidelines & Bonus Commission Event"
                value={announcementTitle}
                onChange={(e) => setAnnouncementTitle(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl p-3 outline-none"
                required
              />
            </div>

            <div>
              <label className="block text-zinc-400 font-bold mb-1">Notice Message</label>
              <textarea
                rows={4}
                placeholder="Enter detailed message for providers..."
                value={announcementMessage}
                onChange={(e) => setAnnouncementMessage(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 text-white rounded-xl p-3 outline-none"
                required
              />
            </div>

            <button type="submit" className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-sm rounded-xl transition-all shadow-lg flex items-center justify-center gap-2">
              <span className="material-symbols-outlined text-[18px]">send</span>
              Dispatch Announcement
            </button>
          </form>
        </div>
      )}

      {/* SUBTAB 5: DISPUTE CENTER */}
      {subTab === 'disputes' && (
        <div className="space-y-4">
          <h3 className="font-bold text-white text-base flex items-center gap-2">
            <span className="material-symbols-outlined text-rose-400">gavel</span>
            Service Disputes & Arbitration Center ({disputedReqs.length})
          </h3>

          {disputedReqs.length === 0 ? (
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-8 text-center text-zinc-500 text-sm">
              No open service disputes. EUS marketplace is running peacefully!
            </div>
          ) : (
            <div className="space-y-4">
              {disputedReqs.filter(r => r && r.id).map((r) => (
                <div key={r.id} className="bg-zinc-950 border border-rose-500/30 rounded-2xl p-5 space-y-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-rose-500/20 text-rose-400 border border-rose-500/30">
                        Dispute Open
                      </span>
                      <h4 className="text-base font-bold text-white mt-1">{r.title}</h4>
                      <p className="text-xs text-zinc-400">Requester: {r.customerName} • Provider: {r.providerName || 'Unassigned'}</p>
                    </div>
                    <span className="font-mono text-emerald-400 font-bold text-sm">{r.budget}</span>
                  </div>

                  <div className="bg-rose-950/20 border border-rose-500/20 p-3 rounded-xl text-xs text-rose-200">
                    <p className="font-bold text-rose-400 text-[11px] mb-1">Dispute Reason:</p>
                    <p>{r.disputeReason || 'Customer reported non-fulfillment or quality issue.'}</p>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button
                      onClick={() => handleUpdateReqStatus(r.id, 'completed')}
                      className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-all shadow-md"
                    >
                      Resolve: Release Payout to Provider
                    </button>
                    <button
                      onClick={() => handleUpdateReqStatus(r.id, 'cancelled')}
                      className="flex-1 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl transition-all shadow-md"
                    >
                      Resolve: Full Refund to Customer
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* REQUEST DETAIL MODAL */}
      {selectedRequest && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl max-w-lg w-full p-6 space-y-4 relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setSelectedRequest(null)}
              className="absolute top-4 right-4 text-zinc-400 hover:text-white"
            >
              <span className="material-symbols-outlined">close</span>
            </button>
            <h3 className="text-lg font-black text-white">{selectedRequest.title}</h3>
            <p className="text-xs text-emerald-400 font-bold">{selectedRequest.serviceType} • {selectedRequest.location}</p>
            <div className="bg-zinc-900 p-3 rounded-xl text-xs text-zinc-300">
              {selectedRequest.description}
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-zinc-900/60 p-2.5 rounded-xl">
                <span className="text-zinc-500 block text-[10px] font-bold">Budget</span>
                <span className="font-bold text-emerald-400">{selectedRequest.budget}</span>
              </div>
              <div className="bg-zinc-900/60 p-2.5 rounded-xl">
                <span className="text-zinc-500 block text-[10px] font-bold">Payment Method</span>
                <span className="font-bold text-zinc-200">{selectedRequest.paymentMethod}</span>
              </div>
            </div>

            {selectedRequest.proposals && selectedRequest.proposals.length > 0 && (
              <div>
                <h4 className="font-bold text-xs text-zinc-400 uppercase mb-2">Proposals ({selectedRequest.proposals.length})</h4>
                <div className="space-y-2">
                  {selectedRequest.proposals.filter(p => p && p.id).map(p => (
                    <div key={p.id} className="p-3 bg-zinc-900 rounded-xl border border-zinc-800 text-xs flex justify-between items-center">
                      <div>
                        <span className="font-bold text-white">{p.providerName}</span>
                        <p className="text-zinc-400 text-[11px]">{p.quotedPrice} ETB • {p.estimatedTime}</p>
                      </div>
                      <span className={`px-2 py-0.5 text-[10px] rounded font-bold uppercase ${p.status === 'accepted' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-zinc-800 text-zinc-400'}`}>
                        {p.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
