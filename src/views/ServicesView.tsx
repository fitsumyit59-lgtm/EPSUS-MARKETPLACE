import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useScrollRestoration } from '../hooks/useScrollRestoration';
import { saveViewState, getViewState } from '../services/navigationState';
import { User, ServiceProvider, ServiceRequest, ServiceProposal } from '../types';
import { api } from '../services/api';

interface ServicesViewProps {
  currentUser: User | null;
  onNavigate: (view: string) => void;
  onViewUserProfile: (userId: string) => void;
  onStartChatWithUser?: (target: any) => void;
}

export const ServicesView: React.FC<ServicesViewProps> = ({ currentUser, onNavigate, onViewUserProfile, onStartChatWithUser }) => {
  // Scroll restoration
  useScrollRestoration('services');

  const savedServicesState = useMemo(() => getViewState('services_view_state', {}), []);

  const [activeTab, setActiveTab] = useState<'discover' | 'my-requests' | 'my-provider'>(
    savedServicesState.activeTab || 'discover'
  );

  useEffect(() => {
    saveViewState('services_view_state', { activeTab });
  }, [activeTab]);
  const [providers, setProviders] = useState<ServiceProvider[]>([]);
  const [requests, setRequests] = useState<ServiceRequest[]>([]);
  const [commissionConfig, setCommissionConfig] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  // Modals
  const [showPostRequestModal, setShowPostRequestModal] = useState(false);
  const [selectedProviderForHire, setSelectedProviderForHire] = useState<ServiceProvider | null>(null);
  const [ratingModalRequestId, setRatingModalRequestId] = useState<string | null>(null);

  useEffect(() => {
    loadData();
    const interval = setInterval(() => {
      loadData(true);
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  const loadData = async (silent = false) => {
    if (!silent && providers.length === 0) setLoading(true);
    try {
      const [pRes, rRes, cRes] = await Promise.all([
        api.getServiceProviders(),
        api.getServiceRequests(),
        api.getCommissionConfig()
      ]);
      setProviders(pRes);
      setRequests(rRes);
      setCommissionConfig(cRes);
    } catch (err: any) {
      if (err?.message !== 'Failed to fetch') {
        console.error(err);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const submitRating = async (id: string, e: React.FormEvent) => {
    e.preventDefault();
    const fd = new FormData(e.target as HTMLFormElement);
    const val = (name: string) => Number(fd.get(name) || 5);

    try {
      await api.approveServiceCompletion(id, {
        overall: val('overall'),
        reliability: val('reliability'),
        communication: val('communication'),
        speed: val('speed'),
        quality: val('quality'),
        professionalism: val('professionalism'),
        comment: fd.get('comment') as string
      });
      setRatingModalRequestId(null);
      loadData();
      alert('Service completion approved! Funds have been released to the provider.');
    } catch (err: any) {
      alert(err?.message || 'Failed to approve completion');
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-24 md:pb-8">
      {/* Top Header & Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-zinc-950/90 p-3 rounded-2xl border border-zinc-800/80 backdrop-blur-md">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('discover')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 ${
              activeTab === 'discover'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-950/60 font-black'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">explore</span>
            <span>Discover Service Marketplace</span>
          </button>
          <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-xl">
             <span className="material-symbols-outlined text-[16px] text-amber-400">info</span>
             <span className="text-[10px] font-bold text-zinc-400">EUS NEXUS FEE: {commissionConfig?.defaultCommissionRate ?? 15}% Commission Applies (Escrow Protection)</span>
          </div>
          {currentUser && (
            <>
              <button
                onClick={() => setActiveTab('my-requests')}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 ${
                  activeTab === 'my-requests'
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-950/60 font-black'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">assignment</span>
                <span>My Service Requests ({requests.filter(r => r.customerId === currentUser.id).length})</span>
              </button>
              <button
                onClick={() => setActiveTab('my-provider')}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 shrink-0 ${
                  activeTab === 'my-provider'
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-950/60 font-black'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">work</span>
                <span>Provider Hub</span>
              </button>
            </>
          )}
        </div>

        {currentUser && (
          <div className="flex items-center gap-2 ml-auto">
            <button
              onClick={() => setShowPostRequestModal(true)}
              className="px-4 py-2 rounded-xl bg-emerald-500 text-black hover:bg-emerald-400 font-black text-xs flex items-center gap-1.5 transition-all shadow-lg"
            >
              <span className="material-symbols-outlined text-[18px]">add_task</span>
              <span>Post Service Request</span>
            </button>
          </div>
        )}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={activeTab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
          {activeTab === 'discover' && (
            <DiscoverTab
              providers={providers}
              requests={requests}
              currentUser={currentUser}
              commissionConfig={commissionConfig}
              onReload={loadData}
              onPostRequest={() => setShowPostRequestModal(true)}
              onNavigate={onNavigate}
              onStartChatWithUser={onStartChatWithUser}
              onHireProvider={(p) => {
                setSelectedProviderForHire(p);
                setShowPostRequestModal(true);
              }}
            />
          )}
          {activeTab === 'my-requests' && currentUser && (
            <MyRequestsTab
              currentUser={currentUser}
              requests={requests.filter(r => r.customerId === currentUser.id)}
              providers={providers}
              commissionConfig={commissionConfig}
              onReload={loadData}
              onRate={(id) => setRatingModalRequestId(id)}
              onNavigate={onNavigate}
              onStartChatWithUser={onStartChatWithUser}
            />
          )}
          {activeTab === 'my-provider' && currentUser && (
            <ProviderPortalTab
              currentUser={currentUser}
              requests={requests}
              commissionConfig={commissionConfig}
              onReload={loadData}
              onNavigate={onNavigate}
              onStartChatWithUser={onStartChatWithUser}
            />
          )}
        </motion.div>
      </AnimatePresence>

      {/* RATING MODAL */}
      {ratingModalRequestId && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <form onSubmit={(e) => submitRating(ratingModalRequestId, e)} className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-md p-6 space-y-4">
            <h3 className="font-bold text-xl text-white">Rate Provider & Confirm Payout</h3>
            <p className="text-xs text-zinc-400">Your multi-metric rating helps maintain EUS service standards on campus.</p>
            <div className="space-y-3">
              {['overall', 'reliability', 'communication', 'speed', 'quality', 'professionalism'].map(metric => (
                <div key={metric} className="flex justify-between items-center">
                  <label className="text-xs font-bold text-zinc-400 capitalize">{metric}</label>
                  <select name={metric} defaultValue="5" required className="bg-zinc-900 border border-zinc-800 text-white rounded-lg p-1.5 text-xs outline-none">
                    <option value="5">5 ⭐ - Exceptional</option>
                    <option value="4">4 ⭐ - Good Job</option>
                    <option value="3">3 ⭐ - Average</option>
                    <option value="2">2 ⭐ - Needs Work</option>
                    <option value="1">1 ⭐ - Unacceptable</option>
                  </select>
                </div>
              ))}
              <div>
                <label className="block text-xs font-bold text-zinc-400 mb-1">Feedback Comment</label>
                <textarea name="comment" className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-2.5 text-white text-xs outline-none" rows={2} placeholder="Write a brief review..." />
              </div>
            </div>
            
            <div className="flex gap-2 pt-4 border-t border-zinc-800">
              <button type="button" onClick={() => setRatingModalRequestId(null)} className="flex-1 py-2 bg-zinc-800 hover:bg-zinc-700 text-white font-bold rounded-xl transition-colors text-xs">Cancel</button>
              <button type="submit" className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-colors text-xs shadow-md">Submit Rating</button>
            </div>
          </form>
        </div>
      )}

      {/* CREATE SERVICE REQUEST MODAL */}
      {showPostRequestModal && currentUser && (
        <PostRequestModal
          currentUser={currentUser}
          targetProvider={selectedProviderForHire}
          onClose={() => {
            setShowPostRequestModal(false);
            setSelectedProviderForHire(null);
          }}
          onSuccess={() => {
            setShowPostRequestModal(false);
            setSelectedProviderForHire(null);
            loadData();
            setActiveTab('my-requests');
          }}
        />
      )}
    </div>
  );
};

// DISCOVER TAB
const DiscoverTab: React.FC<{
  providers: ServiceProvider[];
  requests: ServiceRequest[];
  currentUser: User | null;
  commissionConfig: any;
  onReload: () => void;
  onPostRequest: () => void;
  onNavigate: (view: string) => void;
  onStartChatWithUser?: (target: any) => void;
  onHireProvider?: (provider: ServiceProvider) => void;
}> = ({ providers, requests, currentUser, commissionConfig, onReload, onPostRequest, onNavigate, onStartChatWithUser, onHireProvider }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedProvider, setSelectedProvider] = useState<ServiceProvider | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<ServiceRequest | null>(null);
  const [viewMode, setViewMode] = useState<'providers' | 'requests'>('providers');

  const categories = [
    { id: 'All', label: 'All Categories', icon: 'apps' },
    { id: 'Academic', label: 'Academic & Tutoring', icon: 'school' },
    { id: 'Tech', label: 'Tech & Laptop Repair', icon: 'devices' },
    { id: 'Creative', label: 'Creative & Design', icon: 'palette' },
    { id: 'Delivery', label: 'Delivery & Errands', icon: 'local_shipping', hasCopy: true },
    { id: 'BringFood', label: 'Bring Food', icon: 'restaurant' },
    { id: 'Fitness', label: 'Fitness & Sports', icon: 'fitness_center' },
  ];

  const approvedProviders = providers.filter(p => p.status === 'approved');
  const openRequests = requests.filter(r => r.status === 'pending' || r.status === 'providers_notified' || r.status === 'proposals_received');

  const filteredProviders = approvedProviders.filter(p => {
    const matchesSearch = (p.user?.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.skills || []).some(s => s.category.toLowerCase().includes(searchTerm.toLowerCase()) || s.subSkills.some(sub => sub.toLowerCase().includes(searchTerm.toLowerCase())));
    if (selectedCategory === 'All') return matchesSearch;
    const matchesCat = (p.skills || []).some(s => s.category.toLowerCase().includes(selectedCategory.toLowerCase()) || s.subSkills.some(sub => sub.toLowerCase().includes(selectedCategory.toLowerCase())));
    return matchesSearch && matchesCat;
  });

  const filteredRequests = openRequests.filter(r => {
    const titleMatch = r.title.toLowerCase().includes(searchTerm.toLowerCase()) || r.description.toLowerCase().includes(searchTerm.toLowerCase());
    if (selectedCategory === 'All') return titleMatch;
    return titleMatch && r.serviceType.toLowerCase().includes(selectedCategory.toLowerCase());
  });

  return (
    <div className="space-y-8">
      {/* Hero Banner with Glowing Accent */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-zinc-950 via-zinc-900 to-emerald-950/60 p-6 md:p-8 border border-emerald-500/30 shadow-[0_0_30px_rgba(16,185,129,0.15)]">
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl -z-0 pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold uppercase tracking-wider">
              <span className="material-symbols-outlined text-[16px] animate-pulse">verified_user</span>
              <span>EUS Campus Service Marketplace</span>
            </div>
            <h2 className="text-2xl md:text-3xl font-black text-white tracking-tight leading-tight">
              Hire Verified Student Experts or Get Paid for Your Campus Skills
            </h2>
            <p className="text-zinc-300 text-sm leading-relaxed">
              Order dorm delivery, hire calculus tutors, get graphic design, or repair tech devices with EUS Escrow Protection.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                onClick={onPostRequest}
                className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs rounded-xl transition-all shadow-lg flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-[18px]">add_task</span>
                <span>Post a Request (Get Quotes)</span>
              </button>
            </div>
          </div>

          <div className="w-full lg:w-80 space-y-3 bg-zinc-900/90 p-4 rounded-2xl border border-zinc-800 backdrop-blur-md">
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]">search</span>
              <span>Search Services or Jobs</span>
            </div>
            <input 
              type="text" 
              placeholder="e.g. Tutoring, Delivery, Coding..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3.5 py-2.5 text-white text-sm focus:outline-none focus:border-emerald-500 transition-colors placeholder:text-zinc-500"
            />
          </div>
        </div>
      </div>

      {/* Switch View Mode & Category Pills */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-center">
        <div className="flex items-center gap-2 bg-zinc-950 p-1.5 rounded-2xl border border-zinc-800">
          <button
            onClick={() => setViewMode('providers')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              viewMode === 'providers' ? 'bg-emerald-500 text-black font-black shadow-md' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">badge</span>
            <span>Service Providers ({filteredProviders.length})</span>
          </button>
          <button
            onClick={() => setViewMode('requests')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              viewMode === 'requests' ? 'bg-emerald-500 text-black font-black shadow-md' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">work_history</span>
            <span>Open Job Requests ({filteredRequests.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar max-w-full">
          {categories.map((cat) => (
            <div key={cat.id} className="flex items-center gap-1">
              <button
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap border ${
                  selectedCategory === cat.id
                    ? 'bg-emerald-600 text-white border-emerald-400 shadow-md shadow-emerald-950/50'
                    : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:text-white'
                }`}
              >
                <span className="material-symbols-outlined text-[16px]">{cat.icon}</span>
                <span>{cat.label}</span>
              </button>
              {cat.hasCopy && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    navigator.clipboard.writeText('Delivery & Errands');
                    alert('📋 Copied "Delivery & Errands" to clipboard!');
                  }}
                  className="p-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl text-zinc-400 hover:text-emerald-400 transition-colors"
                  title="Copy Delivery & Errands text"
                >
                  <span className="material-symbols-outlined text-[14px]">content_copy</span>
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* VIEW MODE 1: PROVIDERS GRID */}
      {viewMode === 'providers' && (
        <>
          {filteredProviders.length === 0 ? (
            <div className="bg-zinc-950 rounded-3xl p-12 text-center border border-zinc-800 space-y-3">
              <span className="material-symbols-outlined text-[48px] text-zinc-600">person_search</span>
              <h3 className="font-bold text-lg text-white">No service providers found</h3>
              <p className="text-sm text-zinc-400 max-w-md mx-auto">Try clearing your search filters or post a request to notify interested campus talent.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filteredProviders.map(p => (
                <div 
                  key={p.id} 
                  className="bg-zinc-950 border border-zinc-800/90 rounded-3xl p-5 space-y-4 hover:border-emerald-500/50 transition-all hover:shadow-[0_0_20px_rgba(16,185,129,0.15)] group cursor-pointer flex flex-col justify-between" 
                  onClick={() => setSelectedProvider(p)}
                >
                  <div className="space-y-4">
                    <div className="flex items-start gap-3.5">
                      <div className="relative shrink-0">
                        <img 
                          src={p.user?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(p.user?.name || 'User')}&background=10b981&color=fff`} 
                          className="w-14 h-14 rounded-2xl object-cover border-2 border-zinc-800 group-hover:border-emerald-500 transition-colors" 
                          alt={p.user?.name} 
                        />
                        <span className="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-500 rounded-full border-2 border-zinc-950 flex items-center justify-center">
                          <span className="material-symbols-outlined text-[10px] text-white">check</span>
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-bold text-white text-sm flex items-center gap-1.5 truncate">
                          <span className="truncate">{p.user?.name || 'Provider'}</span>
                          <span className="material-symbols-outlined text-emerald-400 text-sm shrink-0" title="Verified Provider">verified</span>
                        </h3>
                        <p className="text-xs text-zinc-400 truncate">{p.personalInfo?.department}</p>
                        <div className="flex items-center gap-1.5 mt-1.5">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                            p.tier === 'Elite' ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30' :
                            p.tier === 'Gold' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' :
                            'bg-sky-500/20 text-sky-400 border border-sky-500/30'
                          }`}>
                            {p.tier || 'Verified Provider'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="text-[11px] font-extrabold text-zinc-500 uppercase tracking-widest">Specialized Skills</div>
                      <div className="flex flex-wrap gap-1.5">
                        {(p.skills || []).flatMap(s => s.subSkills || []).slice(0, 3).map((skill, i) => (
                          <span key={i} className="px-2.5 py-1 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-zinc-300 font-medium">{skill}</span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-between items-center pt-4 border-t border-zinc-800/80 mt-2">
                    <div className="flex flex-col">
                      <span className="flex items-center gap-1 text-xs font-bold text-white">
                        <span className="material-symbols-outlined text-amber-400 text-[16px]">star</span>
                        <span>{p.rating > 0 ? p.rating.toFixed(1) : '5.0'}</span>
                      </span>
                      <span className="text-[10px] text-zinc-500 font-semibold">{p.completedJobs || 0} tasks completed</span>
                    </div>
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onStartChatWithUser) {
                          onStartChatWithUser({ 
                            ...(p.user || { id: p.userId, name: p.user?.name || 'Provider' }),
                            serviceTitle: 'Direct Service Inquiry',
                            requestId: 'direct-' + p.id
                          });
                        } else {
                          onNavigate('chats');
                        }
                      }}
                      className="px-3.5 py-1.5 bg-zinc-800 group-hover:bg-emerald-600 text-zinc-200 group-hover:text-white text-xs font-bold rounded-xl transition-all shadow-sm flex items-center gap-1"
                    >
                      <span>Hire Talent</span>
                      <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* VIEW MODE 2: OPEN JOB REQUESTS */}
      {viewMode === 'requests' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredRequests.length === 0 ? (
            <div className="col-span-full bg-zinc-950 rounded-3xl p-12 text-center border border-zinc-800 text-zinc-500">
              No open job requests in this category.
            </div>
          ) : filteredRequests.map(r => (
            <div key={r.id} className="bg-zinc-950 border border-zinc-800 rounded-3xl p-5 space-y-4 hover:border-emerald-500/40 transition-all flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex justify-between items-start">
                  <span className="px-2.5 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 rounded-lg text-[10px] font-black uppercase">
                    {r.serviceType}
                  </span>
                  <span className="font-mono text-emerald-400 font-black text-sm">{r.budget}</span>
                </div>
                <h3 className="font-bold text-white text-sm">{r.title}</h3>
                <p className="text-xs text-zinc-400 line-clamp-3 bg-zinc-900/60 p-3 rounded-xl border border-zinc-800">{r.description}</p>
                <div className="flex flex-wrap gap-2 text-[11px] text-zinc-400">
                  <span>📍 {r.location}</span>
                  <span>⏱️ Due: {r.deadline}</span>
                  <span>💬 {r.proposals?.length || 0} Quotes</span>
                </div>
              </div>

              <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between">
                <span className="text-[10px] text-zinc-500">Posted by {r.customerName || 'Student'}</span>
                <button
                  onClick={() => setSelectedRequest(r)}
                  className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-md"
                >
                  View Details & Submit Quote
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* PROVIDER PROFILE MODAL */}
      {selectedProvider && (
        <ProviderProfileModal
          provider={selectedProvider}
          currentUser={currentUser}
          commissionConfig={commissionConfig}
          onClose={() => setSelectedProvider(null)}
          onRequested={() => { setSelectedProvider(null); onReload(); }}
          onStartChatWithUser={onStartChatWithUser}
          onHireDirectly={(p) => {
            if (onHireProvider) {
              onHireProvider(p);
            }
            setSelectedProvider(null);
          }}
        />
      )}

      {/* REQUEST DETAIL & PROPOSAL SUBMISSION MODAL */}
      {selectedRequest && (
        <RequestDetailModal
          request={selectedRequest}
          currentUser={currentUser}
          providers={providers}
          commissionConfig={commissionConfig}
          onClose={() => setSelectedRequest(null)}
          onReload={() => { setSelectedRequest(null); onReload(); }}
          onStartChatWithUser={onStartChatWithUser}
        />
      )}
    </div>
  );
};

// POST REQUEST MODAL
const PostRequestModal: React.FC<{ 
  currentUser: User; 
  targetProvider?: ServiceProvider | null;
  onClose: () => void; 
  onSuccess: () => void 
}> = ({ currentUser, targetProvider, onClose, onSuccess }) => {
  const [title, setTitle] = useState(targetProvider ? `Direct Hire: ${targetProvider.user?.name || 'Provider'}` : '');
  const [serviceType, setServiceType] = useState(targetProvider?.skills?.[0]?.category || 'Academic Tutoring');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('Campus Dorms / Library');
  const [deadline, setDeadline] = useState('Within 24 Hours');
  const [budget, setBudget] = useState('300 ETB');
  const [paymentMethod, setPaymentMethod] = useState('Escrow');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.createServiceRequest({
        title,
        serviceType,
        description,
        location,
        deadline,
        budget,
        paymentMethod,
        providerId: targetProvider?.id,
        providerUserId: targetProvider?.userId,
        providerName: targetProvider?.user?.name,
      });
      alert(targetProvider ? `Hire request sent to ${targetProvider.user?.name}!` : 'Service Request posted! Approved providers in this category have been notified.');
      onSuccess();
    } catch (err: any) {
      alert(err?.message || 'Error creating request');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-zinc-950 border border-zinc-800 rounded-3xl max-w-lg w-full p-6 space-y-5 relative max-h-[90vh] overflow-y-auto">
        <button onClick={onClose} className="absolute top-4 right-4 text-zinc-400 hover:text-white">
          <span className="material-symbols-outlined">close</span>
        </button>
        <div>
          <h3 className="text-xl font-black text-white">Post Service Request</h3>
          <p className="text-xs text-zinc-400">Describe what you need help with. Skilled providers will submit competitive quotes.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block text-zinc-400 font-bold mb-1">Request Title</label>
            <input
              type="text"
              required
              placeholder="e.g. Need Calculus 2 Tutoring for Midterms"
              value={title}
              onChange={e => setTitle(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-white outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-zinc-400 font-bold mb-1">Category</label>
              <select
                value={serviceType}
                onChange={e => setServiceType(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-white outline-none"
              >
                <option value="Academic Tutoring">Academic Tutoring</option>
                <option value="Tech & Laptop Repair">Tech & Laptop Repair</option>
                <option value="Creative & Design">Creative & Design</option>
                <option value="Delivery & Errands">Delivery & Errands</option>
                <option value="Bring Food">Bring Food / Meals Delivery</option>
                <option value="Fitness & Personal Training">Fitness & Personal Training</option>
              </select>
            </div>
            <div>
              <label className="block text-zinc-400 font-bold mb-1">Estimated Budget</label>
              <input
                type="text"
                required
                placeholder="e.g. 500 ETB or Negotiable"
                value={budget}
                onChange={e => setBudget(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-white outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-zinc-400 font-bold mb-1">Detailed Requirements</label>
            <textarea
              required
              rows={3}
              placeholder="Describe tasks, required skills, tools, or specific guidelines..."
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-white outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-zinc-400 font-bold mb-1">Location</label>
              <input
                type="text"
                required
                placeholder="e.g. Block B Room 304 or Online"
                value={location}
                onChange={e => setLocation(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-white outline-none focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="block text-zinc-400 font-bold mb-1">Deadline</label>
              <input
                type="text"
                required
                placeholder="e.g. Today 6 PM or Flexible"
                value={deadline}
                onChange={e => setDeadline(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-white outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-sm rounded-xl transition-all shadow-lg flex items-center justify-center gap-2"
          >
            <span className="material-symbols-outlined text-[18px]">send</span>
            {loading ? 'Posting...' : 'Broadcast Service Request'}
          </button>
        </form>
      </div>
    </div>
  );
};

// REQUEST DETAIL MODAL (PROPOSALS SUBMISSION & REVIEW)
const RequestDetailModal: React.FC<{
  request: ServiceRequest;
  currentUser: User | null;
  providers: ServiceProvider[];
  commissionConfig: any;
  onClose: () => void;
  onReload: () => void;
  onStartChatWithUser?: (target: any) => void;
}> = ({ request, currentUser, providers, commissionConfig, onClose, onReload, onStartChatWithUser }) => {
  const [quotedPrice, setQuotedPrice] = useState<number>(300);
  const [estimatedTime, setEstimatedTime] = useState('1 Day');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isApprovedProvider = currentUser && providers.some(p => p.userId === currentUser.id && p.status === 'approved');

  const handleProposalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return alert('Please sign in first');
    setSubmitting(true);
    try {
      await api.submitServiceProposal(request.id, {
        quotedPrice,
        estimatedTime,
        message
      });
      alert('Proposal submitted to client!');
      onReload();
    } catch (err: any) {
      alert(err?.message || 'Failed to submit proposal');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-zinc-950 border border-zinc-800 rounded-3xl max-w-xl w-full p-6 space-y-5 relative max-h-[90vh] overflow-y-auto">
        <button onClick={onClose} className="absolute top-4 right-4 text-zinc-400 hover:text-white">
          <span className="material-symbols-outlined">close</span>
        </button>
        
        <div>
          <span className="px-2.5 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 rounded-lg text-[10px] font-black uppercase">
            {request.serviceType}
          </span>
          <h3 className="text-xl font-black text-white mt-2">{request.title}</h3>
          <p className="text-xs text-zinc-400">Posted by {request.customerName || 'Student'} • {new Date(request.createdAt).toLocaleDateString()}</p>
        </div>

        <div className="bg-zinc-900/90 p-3.5 rounded-2xl border border-zinc-800 text-xs text-zinc-300 leading-relaxed">
          {request.description}
        </div>

        <div className="grid grid-cols-3 gap-2 text-xs">
          <div className="bg-zinc-900 p-3 rounded-xl border border-zinc-800">
            <span className="text-zinc-500 block text-[10px] font-bold uppercase">Budget</span>
            <span className="font-bold text-emerald-400">{request.budget}</span>
          </div>
          <div className="bg-zinc-900 p-3 rounded-xl border border-zinc-800">
            <span className="text-zinc-500 block text-[10px] font-bold uppercase">Location</span>
            <span className="font-bold text-zinc-200">{request.location}</span>
          </div>
          <div className="bg-zinc-900 p-3 rounded-xl border border-zinc-800">
            <span className="text-zinc-500 block text-[10px] font-bold uppercase">Deadline</span>
            <span className="font-bold text-zinc-200">{request.deadline}</span>
          </div>
        </div>

        {/* Existing Proposals */}
        {request.proposals && request.proposals.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-zinc-400 uppercase">Received Proposals ({request.proposals.length})</h4>
            <div className="space-y-2">
              {request.proposals.map(p => (
                <div key={p.id} className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800 text-xs space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-white">{p.providerName} (⭐ {p.providerRating})</span>
                    <span className="font-mono text-emerald-400 font-bold">{p.quotedPrice} ETB</span>
                  </div>
                  <p className="text-zinc-400 text-[11px]">{p.message}</p>
                  {onStartChatWithUser && currentUser && currentUser.id !== p.providerUserId && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await api.acceptServiceProposal(request.id, p.id);
                          onReload();
                          onStartChatWithUser({ id: p.providerUserId, name: p.providerName });
                          onClose();
                        } catch (err: any) {
                          alert(err?.message || 'Error accepting proposal');
                        }
                      }}
                      className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-[11px] flex items-center gap-1 transition-colors w-fit mt-1"
                    >
                      <span className="material-symbols-outlined text-[13px]">check_circle</span>
                      <span>Accept Proposal & Start Chat</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Proposal Submission Form for Providers */}
        {isApprovedProvider && request.status !== 'completed' && request.customerId !== currentUser?.id && (
          <form onSubmit={handleProposalSubmit} className="border-t border-zinc-800 pt-4 space-y-3 text-xs">
            <h4 className="font-bold text-emerald-400 flex items-center gap-1 text-sm">
              <span className="material-symbols-outlined text-[18px]">request_quote</span>
              Submit Proposal / Price Quote
            </h4>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-zinc-400 font-bold mb-1">Your Price Quote (ETB)</label>
                <input
                  type="number"
                  required
                  value={quotedPrice}
                  onChange={e => setQuotedPrice(Number(e.target.value))}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-2.5 text-white outline-none"
                />
              </div>
              <div>
                <label className="block text-zinc-400 font-bold mb-1">Estimated Completion</label>
                <input
                  type="text"
                  required
                  value={estimatedTime}
                  onChange={e => setEstimatedTime(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-2.5 text-white outline-none"
                />
              </div>
            </div>

            {/* EUS Commission Breakdown Box */}
            <div className="bg-emerald-950/60 border border-emerald-500/30 p-3 rounded-xl space-y-1 text-[11px]">
              <div className="flex justify-between items-center text-emerald-300 font-bold">
                <span className="flex items-center gap-1">
                  <span className="material-symbols-outlined text-[14px]">shield</span>
                  EUS NEXUS Platform Commission ({commissionConfig?.defaultCommissionRate ?? 15}%)
                </span>
                <span>-{(quotedPrice * ((commissionConfig?.defaultCommissionRate ?? 15) / 100)).toFixed(2)} ETB</span>
              </div>
              <div className="flex justify-between items-center text-white font-extrabold pt-1 border-t border-emerald-500/20">
                <span>Net Payout to Your Wallet Upon Completion:</span>
                <span className="text-emerald-400 font-mono">{(quotedPrice * (1 - (commissionConfig?.defaultCommissionRate ?? 15) / 100)).toFixed(2)} ETB</span>
              </div>
              <p className="text-[10px] text-zinc-400">
                100% Escrow Protection: Funds are safely held in escrow until the client approves task completion.
              </p>
            </div>

            <div>
              <label className="block text-zinc-400 font-bold mb-1">Proposal Pitch & Approach</label>
              <textarea
                required
                rows={2}
                placeholder="Explain why you are qualified to perform this task..."
                value={message}
                onChange={e => setMessage(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-2.5 text-white outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-all shadow-md"
            >
              {submitting ? 'Submitting...' : 'Send Proposal to Requester'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

// MY REQUESTS TAB
const MyRequestsTab: React.FC<{
  currentUser: User;
  requests: ServiceRequest[];
  providers: ServiceProvider[];
  onReload: () => void;
  onRate: (id: string) => void;
  onNavigate: (view: string) => void;
  onStartChatWithUser?: (target: any) => void;
  commissionConfig: any;
}> = ({ currentUser, requests, providers, onReload, onRate, onNavigate, onStartChatWithUser, commissionConfig }) => {
  const handleAcceptProposal = async (requestId: string, proposal: ServiceProposal) => {
    try {
      await api.acceptServiceProposal(requestId, proposal.id);
      onReload();
      if (onStartChatWithUser) {
        onStartChatWithUser({ id: proposal.providerUserId, name: proposal.providerName });
      } else {
        onNavigate('chats');
      }
    } catch (err: any) {
      alert(err?.message || 'Error accepting proposal');
    }
  };

  const handleRaiseDispute = async (requestId: string) => {
    const reason = prompt('Please specify the reason for raising a service dispute:');
    if (!reason) return;
    try {
      await api.raiseServiceDispute(requestId, reason);
      alert('Dispute logged! EUS Admin will arbitrate and contact both parties.');
      onReload();
    } catch (err: any) {
      alert(err?.message || 'Error raising dispute');
    }
  };

  const handlePayEscrow = async (requestId: string) => {
    try {
      await api.payForServiceRequest(requestId);
      alert('Payment successful! Funds are now securely held in EUS Escrow.');
      onReload();
    } catch (err: any) {
      alert(err?.message || 'Payment failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-black text-white">My Service Requests</h2>
          <p className="text-xs text-zinc-400">Track incoming quotes, milestone progress, and chat with providers.</p>
        </div>
      </div>

      {requests.length === 0 ? (
        <div className="text-zinc-500 bg-zinc-950 p-8 rounded-2xl border border-zinc-800 text-center text-sm">
          You haven't posted any service requests yet.
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((r) => (
            <div key={r.id} className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start gap-2">
                <div>
                  <span className="px-2.5 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 rounded text-[10px] font-black uppercase">
                    {r.serviceType}
                  </span>
                  <h3 className="text-lg font-bold text-white mt-1">{r.title}</h3>
                  <p className="text-xs text-zinc-400">
                    Budget: <span className="text-emerald-400 font-bold">{r.budget}</span> • 
                    Location: {r.location}
                  </p>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="flex items-center gap-1 px-2 py-0.5 bg-blue-500/10 text-blue-400 border border-blue-500/30 rounded text-[9px] font-bold">
                      <span className="material-symbols-outlined text-[12px]">shield</span>
                      Escrow Protected
                    </span>
                    {r.escrowStatus === 'funded' ? (
                      <span className="flex items-center gap-1 px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 rounded text-[9px] font-bold">
                        <span className="material-symbols-outlined text-[12px]">account_balance_wallet</span>
                        Funds in Escrow
                      </span>
                    ) : r.escrowStatus === 'released' ? (
                      <span className="flex items-center gap-1 px-2 py-0.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded text-[9px] font-bold">
                        <span className="material-symbols-outlined text-[12px]">payments</span>
                        Funds Released
                      </span>
                    ) : r.status === 'accepted' ? (
                      <span className="flex items-center gap-1 px-2 py-0.5 bg-amber-500/10 text-amber-400 border border-amber-500/30 rounded text-[9px] font-bold">
                        <span className="material-symbols-outlined text-[12px]">pending</span>
                        Awaiting Payment
                      </span>
                    ) : null}
                    <span className="text-[10px] text-zinc-500 font-bold">Incl. {commissionConfig?.defaultCommissionRate ?? 15}% EUS Platform Fee</span>
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                  r.status === 'completed' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' :
                  r.status === 'accepted' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' :
                  r.status === 'disputed' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' :
                  'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                }`}>
                  {r.status.replace('_', ' ')}
                </span>
              </div>

              {/* Milestones Stepper */}
              {r.milestones && (
                <div className="bg-zinc-900/60 p-4 rounded-2xl border border-zinc-800/80">
                  <div className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider mb-2">Milestone Progress</div>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-2 text-[10px]">
                    {r.milestones.map((m, i) => (
                      <div key={m.id} className={`p-2 rounded-xl border flex items-center gap-1.5 ${
                        m.status === 'completed' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' :
                        m.status === 'in_progress' ? 'bg-amber-500/10 border-amber-500/30 text-amber-400 font-bold' :
                        'bg-zinc-950 border-zinc-800 text-zinc-600'
                      }`}>
                        <span className="material-symbols-outlined text-[14px]">
                          {m.status === 'completed' ? 'check_circle' : m.status === 'in_progress' ? 'hourglass_top' : 'radio_button_unchecked'}
                        </span>
                        <span className="truncate">{m.title}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Payment & Commission Summary for Accepted/Completed Jobs */}
              {(r.status === 'accepted' || r.status === 'completed') && (
                <div className="bg-emerald-950/20 border border-emerald-500/20 p-4 rounded-2xl space-y-2">
                  <div className="flex justify-between items-center text-[11px]">
                    <span className="text-zinc-400 font-bold uppercase tracking-wider">Financial Breakdown</span>
                    <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 rounded text-[9px] font-black uppercase">EUS Escrow Protected</span>
                  </div>
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div className="p-2 bg-zinc-900/50 rounded-xl border border-zinc-800">
                      <span className="block text-[9px] text-zinc-500 font-bold uppercase">Total Budget</span>
                      <span className="text-sm font-black text-white">{r.proposals?.find(p => p.status === 'accepted')?.quotedPrice || r.budget} ETB</span>
                    </div>
                    <div className="p-2 bg-zinc-900/50 rounded-xl border border-zinc-800">
                      <span className="block text-[9px] text-zinc-500 font-bold uppercase">EUS Fee ({commissionConfig?.defaultCommissionRate ?? 15}%)</span>
                      <span className="text-sm font-black text-rose-400">-{((Number(r.proposals?.find(p => p.status === 'accepted')?.quotedPrice || r.budget)) * ((commissionConfig?.defaultCommissionRate ?? 15) / 100)).toFixed(0)} ETB</span>
                    </div>
                    <div className="p-2 bg-zinc-900/50 rounded-xl border border-zinc-800">
                      <span className="block text-[9px] text-zinc-500 font-bold uppercase">Provider Net</span>
                      <span className="text-sm font-black text-emerald-400">{((Number(r.proposals?.find(p => p.status === 'accepted')?.quotedPrice || r.budget)) * (1 - (commissionConfig?.defaultCommissionRate ?? 15) / 100)).toFixed(0)} ETB</span>
                    </div>
                  </div>
                  <p className="text-[10px] text-zinc-500 text-center italic">
                    Funds are held in EUS Escrow. {r.status === 'completed' ? 'Payout was transferred to provider wallet.' : 'Payout released upon task completion & your approval.'}
                  </p>
                </div>
              )}

              {/* Proposals Review Section */}
              {r.proposals && r.proposals.length > 0 && r.status !== 'completed' && (
                <div className="space-y-3 pt-2">
                  <h4 className="text-xs font-bold text-white uppercase flex items-center gap-1">
                    <span className="material-symbols-outlined text-emerald-400 text-[16px]">groups</span>
                    Received Provider Proposals ({r.proposals.length})
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {r.proposals.map(p => (
                      <div key={p.id} className="p-4 bg-zinc-900 rounded-2xl border border-zinc-800 text-xs space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="font-bold text-white">{p.providerName} (⭐ {p.providerRating})</span>
                          <div className="text-right">
                            <span className="font-mono text-emerald-400 font-bold text-sm block">{p.quotedPrice} ETB</span>
                            <span className="text-[9px] text-zinc-500 font-bold">Incl. {commissionConfig?.defaultCommissionRate ?? 15}% EUS Escrow Fee</span>
                          </div>
                        </div>
                        <p className="text-zinc-300 text-[11px]">{p.message}</p>
                        <div className="flex flex-wrap gap-2 pt-1">
                          {p.status === 'pending' && r.status !== 'accepted' && (
                            <button
                              onClick={() => handleAcceptProposal(r.id, p)}
                              className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-all shadow-md text-xs"
                            >
                              Accept Proposal & Start Chat
                            </button>
                          )}
                          {onStartChatWithUser && (
                            <button
                              onClick={() => onStartChatWithUser({ id: p.providerUserId, name: p.providerName })}
                              className="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold rounded-xl text-xs flex items-center gap-1 transition-colors shrink-0"
                            >
                              <span className="material-symbols-outlined text-[14px]">chat</span>
                              <span>Message</span>
                            </button>
                          )}
                        </div>
                        {p.status === 'accepted' && (
                          <span className="block text-center py-1 bg-emerald-500/20 text-emerald-400 font-bold rounded-lg text-[11px]">
                            Accepted Provider
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Actions Footer */}
              <div className="flex flex-wrap gap-2 pt-3 border-t border-zinc-800/80">
                {r.status === 'accepted' && r.escrowStatus !== 'funded' && r.escrowStatus !== 'released' && (
                  <button
                    onClick={() => handlePayEscrow(r.id)}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-xl text-xs transition-all shadow-lg flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined text-[16px]">account_balance_wallet</span>
                    <span>Pay to Escrow ({r.proposals?.find(p => p.status === 'accepted')?.quotedPrice || r.budget} ETB)</span>
                  </button>
                )}
                {r.status === 'accepted' && r.escrowStatus === 'funded' && (
                  <button
                    onClick={() => onRate(r.id)}
                    className="px-4 py-2 bg-emerald-500 text-black font-black rounded-xl text-xs transition-all shadow-md flex items-center gap-2"
                  >
                    <span className="material-symbols-outlined text-[16px]">verified</span>
                    <span>Approve Completion & Release Funds</span>
                  </button>
                )}
                {r.status === 'accepted' && r.escrowStatus !== 'funded' && r.escrowStatus !== 'released' && (
                  <div className="flex items-center gap-1.5 px-3 py-2 bg-amber-500/10 border border-amber-500/30 rounded-xl">
                    <span className="material-symbols-outlined text-amber-500 text-[16px]">warning</span>
                    <span className="text-[10px] text-amber-500 font-bold uppercase">Funding Required to start work</span>
                  </div>
                )}
                <button
                  onClick={() => {
                    const acceptedP = r.proposals?.find(p => p.status === 'accepted');
                    const targetUserId = r.providerUserId || acceptedP?.providerUserId;
                    const targetName = r.providerName || acceptedP?.providerName || 'Provider';
                    
                    if (targetUserId && onStartChatWithUser) {
                      onStartChatWithUser({ id: targetUserId, name: targetName, requestId: r.id, serviceTitle: r.title });
                    } else if (onStartChatWithUser && r.providerId) {
                      // Fallback: search in providers list if we have a providerId but no userId
                      const prov = providers.find(p => p.id === r.providerId);
                      if (prov && prov.userId) {
                        onStartChatWithUser({ id: prov.userId, name: targetName, requestId: r.id, serviceTitle: r.title });
                      } else {
                        onNavigate('chats');
                      }
                    } else {
                      onNavigate('chats');
                    }
                  }}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition-colors flex items-center gap-1.5 shadow-md"
                >
                  <span className="material-symbols-outlined text-[16px]">chat</span>
                  <span>Message Provider</span>
                </button>
                {r.status !== 'completed' && r.status !== 'disputed' && (
                  <button
                    onClick={() => handleRaiseDispute(r.id)}
                    className="px-4 py-2 bg-rose-600/20 hover:bg-rose-600 text-rose-400 hover:text-white font-bold rounded-xl text-xs transition-colors ml-auto"
                  >
                    Raise Dispute
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// PROVIDER PORTAL TAB
const ProviderPortalTab: React.FC<{
  currentUser: User;
  requests: ServiceRequest[];
  commissionConfig: any;
  onReload: () => void;
  onNavigate: (view: string) => void;
  onStartChatWithUser?: (target: any) => void;
}> = ({ currentUser, requests, commissionConfig, onReload, onNavigate, onStartChatWithUser }) => {
  const [provider, setProvider] = useState<ServiceProvider | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadProvider();
  }, []);

  const loadProvider = async () => {
    try {
      const res = await api.getServiceProviders();
      const me = res.find(p => p && p.userId === currentUser.id);
      if (me) setProvider(me);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="p-8 text-center text-zinc-500">Loading Provider Portal...</div>;

  if (provider) {
    const myAcceptedJobs = requests.filter(r => r.providerId === provider.id || r.proposals?.some(p => p.providerUserId === currentUser.id && p.status === 'accepted'));

    return (
      <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6 space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-black text-white">Provider Dashboard</h2>
            <p className="text-xs text-zinc-400">Manage ongoing tasks, view performance metrics, and submit quotes.</p>
          </div>
          <span className={`px-3 py-1 rounded-full text-xs font-black uppercase ${
            provider.status === 'approved' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-400'
          }`}>
            {provider.status.toUpperCase()}
          </span>
        </div>

        {/* Metrics Overview */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-zinc-900 p-4 rounded-2xl border border-zinc-800">
            <span className="text-[10px] font-bold text-zinc-500 uppercase block">Jobs Completed</span>
            <span className="text-2xl font-black text-white mt-1 block">{provider.completedJobs}</span>
          </div>
          <div className="bg-zinc-900 p-4 rounded-2xl border border-zinc-800">
            <span className="text-[10px] font-bold text-zinc-500 uppercase block">Avg. Net Earning</span>
            <span className="text-2xl font-black text-emerald-400 mt-1 block">{100 - (commissionConfig?.defaultCommissionRate ?? 15)}%</span>
          </div>
          <div className="bg-zinc-900 p-4 rounded-2xl border border-zinc-800">
            <span className="text-[10px] font-bold text-zinc-500 uppercase block">Platform Fee</span>
            <span className="text-2xl font-black text-rose-400 mt-1 block">{commissionConfig?.defaultCommissionRate ?? 15}%</span>
          </div>
          <div className="bg-zinc-900 p-4 rounded-2xl border border-zinc-800">
            <span className="text-[10px] font-bold text-zinc-500 uppercase block">Rating</span>
            <span className="text-2xl font-black text-amber-400 mt-1 block">⭐ {provider.rating > 0 ? provider.rating.toFixed(1) : '5.0'}</span>
          </div>
        </div>

        {/* Active Accepted Jobs */}
        <div>
          <h3 className="font-bold text-white text-sm mb-3">Active Contracted Jobs ({myAcceptedJobs.length})</h3>
          {myAcceptedJobs.length === 0 ? (
            <div className="p-6 bg-zinc-900/50 rounded-2xl border border-zinc-800 text-center text-zinc-500 text-xs">
              No active contracted jobs at the moment. Browse open requests on the Discover tab!
            </div>
          ) : (
            <div className="space-y-3">
              {myAcceptedJobs.map(j => (
                <div key={j.id} className="p-4 bg-zinc-900 rounded-2xl border border-zinc-800 text-xs space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-white">{j.title}</span>
                    <div className="flex flex-col items-end">
                      <span className="font-mono text-emerald-400 font-bold">{j.budget}</span>
                      {j.escrowStatus === 'funded' ? (
                        <span className="text-[9px] text-emerald-400 font-black uppercase flex items-center gap-1">
                          <span className="material-symbols-outlined text-[12px]">verified_user</span>
                          Secured in Escrow
                        </span>
                      ) : j.escrowStatus === 'released' ? (
                        <span className="text-[9px] text-zinc-500 font-black uppercase flex items-center gap-1">
                          <span className="material-symbols-outlined text-[12px]">payments</span>
                          Payment Released
                        </span>
                      ) : (
                        <span className="text-[9px] text-amber-500 font-black uppercase flex items-center gap-1 animate-pulse">
                          <span className="material-symbols-outlined text-[12px]">warning</span>
                          Awaiting Payment
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-zinc-400 text-[11px]">Requester: {j.customerName} • Due: {j.deadline}</p>
                  <button
                    onClick={() => {
                      if (onStartChatWithUser && j.customerId) {
                        onStartChatWithUser({ id: j.customerId, name: j.customerName });
                      } else {
                        onNavigate('chats');
                      }
                    }}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs transition-colors flex items-center gap-1 shadow-sm w-fit"
                  >
                    <span className="material-symbols-outlined text-[14px]">chat</span>
                    <span>Open Direct Chat with Requester</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return <ProviderApplicationForm onApplied={loadProvider} />;
};

// APPLICATION FORM FOR NEW PROVIDERS
const ProviderApplicationForm: React.FC<{ onApplied: () => void }> = ({ onApplied }) => {
  const [dept, setDept] = useState('');
  const [year, setYear] = useState('');
  const [loc, setLoc] = useState('');
  const [bio, setBio] = useState('');
  const [skills, setSkills] = useState<{ category: string, subSkills: string[] }[]>([
    { category: 'Academic Tutoring', subSkills: [] }
  ]);
  const [subSkillInput, setSubSkillInput] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.applyForService({
        personalInfo: { department: dept, yearLevel: year, location: loc },
        skills: skills.filter(s => s.subSkills.length > 0),
        bio,
      });
      alert('Application submitted! Pending admin review.');
      onApplied();
    } catch (err: any) {
      alert(err?.message || 'Error submitting application');
    }
  };

  const addSkill = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && subSkillInput?.trim()) {
      e.preventDefault();
      const newSkills = [...skills];
      newSkills[0].subSkills.push(subSkillInput.trim());
      setSkills(newSkills);
      setSubSkillInput('');
    }
  };

  return (
    <div className="max-w-2xl mx-auto bg-zinc-950 border border-zinc-800 rounded-3xl p-6 md:p-8 space-y-6">
      <div className="text-center space-y-2">
        <h2 className="text-3xl font-black text-white">Become an EUS Service Provider</h2>
        <p className="text-zinc-400 text-xs">Monetize your academic, technical, design, or delivery skills on campus securely.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 text-xs">
        <div className="space-y-3">
          <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-widest border-b border-zinc-800 pb-2">Academic & Campus Details</h3>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-zinc-400 font-bold mb-1">Department</label>
              <input type="text" required value={dept} onChange={e => setDept(e.target.value)} placeholder="e.g. Computer Science" className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-white outline-none" />
            </div>
            <div>
              <label className="block text-zinc-400 font-bold mb-1">Year / Academic Level</label>
              <input type="text" required value={year} onChange={e => setYear(e.target.value)} placeholder="e.g. 3rd Year" className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-white outline-none" />
            </div>
          </div>
          <div>
            <label className="block text-zinc-400 font-bold mb-1">Dorm Location</label>
            <input type="text" required value={loc} onChange={e => setLoc(e.target.value)} placeholder="e.g. Block B, Room 204" className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-white outline-none" />
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-widest border-b border-zinc-800 pb-2">Skills & Category</h3>
          <div>
            <label className="block text-zinc-400 font-bold mb-1">Main Category</label>
            <select value={skills[0].category} onChange={e => { const n = [...skills]; n[0].category = e.target.value; setSkills(n); }} className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-white outline-none">
              <option value="Academic Tutoring">Academic Tutoring</option>
              <option value="Tech & Laptop Repair">Tech & Laptop Repair</option>
              <option value="Creative & Design">Creative & Design</option>
              <option value="Delivery & Errands">Delivery & Errands</option>
              <option value="Fitness & Sports">Fitness & Sports</option>
            </select>
          </div>
          <div>
            <label className="block text-zinc-400 font-bold mb-1">Specific Skills (Type and press Enter)</label>
            <input type="text" value={subSkillInput} onChange={e => setSubSkillInput(e.target.value)} onKeyDown={addSkill} placeholder="e.g. Calculus, Python, Graphic Design..." className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-white outline-none" />
            <div className="flex flex-wrap gap-2 mt-2">
              {skills[0].subSkills.map((s, i) => (
                <span key={i} className="px-3 py-1 bg-zinc-800 text-zinc-300 rounded-lg text-xs flex items-center gap-2">
                  {s}
                  <button type="button" onClick={() => { const n = [...skills]; n[0].subSkills.splice(i, 1); setSkills(n); }}><span className="material-symbols-outlined text-[14px]">close</span></button>
                </span>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-zinc-400 font-bold mb-1">Bio & Experience</label>
            <textarea required rows={3} value={bio} onChange={e => setBio(e.target.value)} placeholder="Describe your experience, past work, or why students should choose you..." className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-3 text-white outline-none" />
          </div>
        </div>

        <button type="submit" className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-sm rounded-xl transition-all shadow-lg">
          Submit Provider Application
        </button>
      </form>
    </div>
  );
};

const ProviderProfileModal: React.FC<{
  provider: ServiceProvider;
  currentUser: User | null;
  onClose: () => void;
  onRequested: () => void;
  onStartChatWithUser?: (target: any) => void;
  onHireDirectly?: (provider: ServiceProvider) => void;
  commissionConfig: any;
}> = ({ provider, currentUser, onClose, onRequested, onStartChatWithUser, onHireDirectly, commissionConfig }) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-zinc-950 border border-zinc-800 rounded-3xl max-w-lg w-full p-6 space-y-4 relative max-h-[90vh] overflow-y-auto">
        <button onClick={onClose} className="absolute top-4 right-4 text-zinc-400 hover:text-white">
          <span className="material-symbols-outlined">close</span>
        </button>

        <div className="flex items-center gap-4">
          <img
            src={provider.user?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(provider.user?.name || 'User')}&background=10b981&color=fff`}
            className="w-16 h-16 rounded-2xl object-cover border-2 border-emerald-500/40"
            alt={provider.user?.name}
          />
          <div>
            <h3 className="text-lg font-black text-white flex items-center gap-1.5">
              <span>{provider.user?.name || 'Provider'}</span>
              <span className="material-symbols-outlined text-emerald-400 text-sm">verified</span>
            </h3>
            <p className="text-xs text-zinc-400">{provider.personalInfo?.department} • {provider.personalInfo?.yearLevel}</p>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs font-bold text-amber-400">⭐ {provider.rating > 0 ? provider.rating.toFixed(1) : '5.0'}</span>
              <span className="text-xs text-zinc-500">• {provider.completedJobs} completed jobs</span>
            </div>
          </div>
        </div>

        <div className="bg-zinc-900/90 p-4 rounded-2xl border border-zinc-800 text-xs text-zinc-300">
          <p className="font-bold text-zinc-400 mb-1">About Provider:</p>
          <p className="leading-relaxed">{provider.bio}</p>
        </div>

        {/* Badges & Stats */}
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Platform Badges</p>
            <div className="flex flex-wrap gap-2">
              {provider.stats?.badges?.length ? (
                provider.stats.badges.map((badge, idx) => (
                  <div key={idx} className="flex items-center gap-1 px-2 py-1 bg-amber-500/10 border border-amber-500/20 rounded-lg text-[9px] text-amber-400 font-bold">
                    <span className="material-symbols-outlined text-[12px]">workspace_premium</span>
                    {badge}
                  </div>
                ))
              ) : (
                <span className="text-[10px] text-zinc-600">No badges earned yet.</span>
              )}
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Performance Metrics</p>
            <div className="grid grid-cols-2 gap-2 text-[10px] font-bold">
              <div className="text-zinc-400">Reliability: <span className="text-white">{provider.metrics?.reliability || 100}%</span></div>
              <div className="text-zinc-400">Speed: <span className="text-white">{provider.metrics?.speed || 100}%</span></div>
              <div className="text-zinc-400">Quality: <span className="text-white">{provider.metrics?.quality || 100}%</span></div>
              <div className="text-zinc-400">Comm.: <span className="text-white">{provider.metrics?.communication || 100}%</span></div>
            </div>
          </div>
        </div>

        {/* Portfolio / Recent Projects */}
        {provider.portfolio && provider.portfolio.length > 0 && (
          <div>
            <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-2">Recent Completed Projects</p>
            <div className="space-y-2">
              {provider.portfolio.map((item, idx) => (
                <div key={idx} className="p-3 bg-zinc-950 border border-zinc-900 rounded-xl flex justify-between items-center group hover:border-emerald-500/30 transition-all">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{item.title}</p>
                    <p className="text-[10px] text-zinc-500">{new Date(item.date).toLocaleDateString()}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    {[...Array(5)].map((_, i) => (
                      <span key={i} className={`material-symbols-outlined text-[12px] ${i < item.rating ? 'text-amber-400' : 'text-zinc-800'}`}>star</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div>
          <p className="text-xs font-bold text-zinc-400 mb-2 uppercase">Skills & Competencies</p>
          <div className="flex flex-wrap gap-1.5">
            {(provider.skills || []).flatMap(s => s.subSkills || []).map((skill, i) => (
              <span key={i} className="px-3 py-1 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-emerald-400 font-medium">
                {skill}
              </span>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-zinc-800 flex flex-wrap gap-3">
          {currentUser && currentUser.id !== (provider.userId || provider.user?.id) && (
            <button
              onClick={() => {
                if (onHireDirectly) {
                  onHireDirectly(provider);
                }
              }}
              className="flex-1 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-black rounded-xl transition-all shadow-lg flex items-center justify-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[16px]">work</span>
              <span>Hire Directly</span>
            </button>
          )}
          {onStartChatWithUser && currentUser && currentUser.id !== (provider.userId || provider.user?.id) && (
            <button
              onClick={() => {
                onStartChatWithUser({ 
                  ...(provider.user || { id: provider.userId, name: provider.user?.name || 'Provider' }),
                  serviceTitle: 'Direct Service Inquiry',
                  requestId: 'direct-' + provider.id
                });
                onClose();
              }}
              className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-all shadow-md flex items-center justify-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[16px]">chat</span>
              <span>Message Provider</span>
            </button>
          )}
          <button onClick={onClose} className="px-5 py-3 bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold rounded-xl transition-colors">
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
