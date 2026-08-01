import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useScrollRestoration } from '../hooks/useScrollRestoration';
import { saveViewState, getViewState, syncUrlParams, parseUrlParams } from '../services/navigationState';
import { User, Product, AdminAnalytics, Order, CommunityGroup } from '../types';
import { api } from '../services/api';

// Existing Modules
import { AnalyticsDashboard } from './admin/AnalyticsDashboard';
import { UserManagement } from './admin/UserManagement';
import { PasswordManagement } from './admin/PasswordManagement';
import { MarketplaceManagement } from './admin/MarketplaceManagement';
import { CommunityManagement } from './admin/CommunityManagement';
import { ModerationCenter } from './admin/ModerationCenter';
import { RoleManagement } from './admin/RoleManagement';
import { SystemSettings } from './admin/SystemSettings';
import { AuditBroadcast } from './admin/AuditBroadcast';
import { ServiceProvidersAdmin } from './admin/ServiceProvidersAdmin';
import { AiCommandCenter } from './admin/AiCommandCenter';
import { FinancialControlCenter } from './admin/FinancialControlCenter';
import { ServicePaymentVerificationCenter } from './admin/ServicePaymentVerificationCenter';
import { ClipsAdminManagement } from './admin/ClipsAdminManagement';
import { UniversityManagement } from './admin/UniversityManagement';

interface AdminViewProps {
  currentUser: User | null;
  onProductUpdated?: () => void;
  onViewUserProfile?: (userId: string) => void;
}

type AdminTab = 'dashboard' | 'ai-command' | 'intelligence' | 'finance' | 'users' | 'universities' | 'passwords' | 'marketplace' | 'community' | 'reels' | 'services' | 'service-payments' | 'moderation' | 'roles' | 'settings' | 'audit-broadcast' | 'workflow' | 'timeline';

export const AdminView: React.FC<AdminViewProps> = ({ currentUser, onProductUpdated, onViewUserProfile }) => {
  // Scroll position restoration
  useScrollRestoration('admin');

  const savedAdminState = useMemo(() => getViewState('admin_view_state', {}), []);
  const urlTab = parseUrlParams().tab as AdminTab;

  const [activeTab, setActiveTab] = useState<AdminTab>(
    urlTab || savedAdminState.activeTab || 'dashboard'
  );

  useEffect(() => {
    saveViewState('admin_view_state', { activeTab });
    syncUrlParams({ tab: activeTab }, true);
  }, [activeTab]);
  const [loading, setLoading] = useState(true);
  
  // Data States
  const [stats, setStats] = useState<AdminAnalytics | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [communities, setCommunities] = useState<CommunityGroup[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [notificationCounts, setNotificationCounts] = useState<any>({});
  
  // Security
  const adminKey = currentUser ? `admin_verified_${currentUser.id}` : 'admin_verified';
  const [isSecurityVerified, setIsSecurityVerified] = useState(localStorage.getItem(adminKey) === 'true');
  const [securityPassword, setSecurityPassword] = useState('');
  const [securityError, setSecurityError] = useState('');

  // New Global Control Center States
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isAiAssistantOpen, setIsAiAssistantOpen] = useState(false);
  const [pinnedTabs, setPinnedTabs] = useState<AdminTab[]>(['dashboard', 'users', 'finance']);
  const [recentTabs, setRecentTabs] = useState<AdminTab[]>(['dashboard']);
  const [aiInput, setAiInput] = useState('');
  const [aiChat, setAiChat] = useState<{role: 'user' | 'assistant', text: string}[]>([
    { role: 'assistant', text: 'EUS Operational AI online. How can I assist you with platform leadership today?' }
  ]);
  
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const loadData = async () => {
    try {
      const [statsData, usersData, productsData, ordersData, commsData, logsData] = await Promise.all([
        api.getAdminStats(),
        api.getAllUsers(),
        api.getProducts({ adminMode: true }),
        api.getAdminOrders(),
        api.getCommunities(),
        api.getAuditLogs ? api.getAuditLogs() : Promise.resolve([])
      ]);
      setStats(statsData);
      setUsers(usersData);
      setProducts(productsData);
      setOrders(ordersData);
      setCommunities(commsData);
      setAuditLogs(logsData);
    } catch (err: any) {
      if (!err?.message?.includes('Rate exceeded')) {
        console.error('Failed to load admin data:', err);
      }
    } finally {
      setLoading(false);
    }
  };

  const loadNotificationCounts = async () => {
    try {
      if (api.getAdminNotificationCounts) {
        const counts = await api.getAdminNotificationCounts();
        setNotificationCounts(counts);
      }
    } catch (err) {
      console.error('Failed to load notification counts', err);
    }
  };

  useEffect(() => {
    if (isSecurityVerified) {
      loadData();
      loadNotificationCounts();
      const pollInterval = setInterval(() => {
        loadData();
        loadNotificationCounts();
      }, 30000); // 30s polling for real-time feel
      return () => clearInterval(pollInterval);
    }
  }, [isSecurityVerified]);

  useEffect(() => {
    if (isSecurityVerified) {
      setRecentTabs(prev => {
        const next = [activeTab, ...prev.filter(t => t !== activeTab)].slice(0, 5);
        return next;
      });
    }
  }, [activeTab, isSecurityVerified]);

  const handleVerifySecurity = (e: React.FormEvent) => {
    e.preventDefault();
    if (securityPassword === 'admin1234' || securityPassword === 'euss2026') {
      setIsSecurityVerified(true);
      localStorage.setItem(adminKey, 'true');
      setSecurityError('');
    } else {
      setSecurityError('Invalid master password. Access denied.');
    }
  };

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // CMD/CTRL + K for universal search
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen(true);
      }
      // CMD/CTRL + J for AI Assistant
      if ((e.metaKey || e.ctrlKey) && e.key === 'j') {
        e.preventDefault();
        setIsAiAssistantOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleAiSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiInput.trim()) return;
    setAiChat(prev => [...prev, { role: 'user', text: aiInput }]);
    const query = aiInput;
    setAiInput('');
    
    // Mock AI response
    setTimeout(() => {
      setAiChat(prev => [...prev, { 
        role: 'assistant', 
        text: `Analyzing request for "${query}"... I've scanned the platform metrics. System health is optimal. No critical anomalies detected.` 
      }]);
    }, 1000);
  };

  if (!currentUser || (currentUser.role !== 'admin' && currentUser.role !== 'owner')) {
    return <div className="p-8 text-center text-rose-500 font-bold uppercase tracking-widest">Unauthorized. Chief Owner access only.</div>;
  }

  if (!isSecurityVerified) {
    return (
      <div className="min-h-screen bg-[#0A0A0C] flex flex-col items-center justify-center p-4">
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="bg-zinc-950 border border-zinc-800 rounded-3xl p-8 max-w-md w-full shadow-2xl">
          <div className="w-16 h-16 bg-zinc-900 rounded-full flex items-center justify-center mx-auto mb-4 border border-zinc-800 shadow-inner">
            <span className="material-symbols-outlined text-amber-400 text-[32px]">admin_panel_settings</span>
          </div>
          <h2 className="text-xl font-black text-white text-center mb-2">Chief Owner Command Center</h2>
          <p className="text-zinc-500 text-sm text-center mb-6">Enter master password to access platform controls.</p>
          <form onSubmit={handleVerifySecurity} className="space-y-4">
            <input type="password" placeholder="Master Password" value={securityPassword} onChange={(e) => setSecurityPassword(e.target.value)} required className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-white text-center tracking-widest focus:border-amber-500 outline-none transition-colors" />
            {securityError && <p className="text-rose-400 text-xs text-center font-bold">{securityError}</p>}
            <button type="submit" className="w-full bg-zinc-100 hover:bg-white text-black font-black py-3 rounded-xl transition-all shadow-md">Authenticate</button>
          </form>
        </motion.div>
      </div>
    );
  }

  const allModules: { id: AdminTab; label: string; icon: string; category: string; desc: string }[] = [
    { id: 'dashboard', label: 'Real-Time Dashboard', icon: 'dashboard', category: 'Core', desc: 'Live operational data and system health.' },
    { id: 'intelligence', label: 'Intelligence', icon: 'monitoring', category: 'Core', desc: 'Advanced analytics and metrics.' },
    { id: 'users', label: 'User Directory', icon: 'group', category: 'Management', desc: 'Manage users, verification, and bans.' },
    { id: 'universities', label: 'Universities', icon: 'school', category: 'Management', desc: 'Manage registered university directory.' },
    { id: 'marketplace', label: 'Marketplace', icon: 'storefront', category: 'Management', desc: 'Manage products, orders, and stores.' },
    { id: 'finance', label: 'Financial Control', icon: 'payments', category: 'Finance', desc: 'Global platform revenue and payouts.' },
    { id: 'service-payments', label: 'Escrow Settlement', icon: 'account_balance_wallet', category: 'Finance', desc: 'Service escrows and dispute resolution.' },
    { id: 'community', label: 'Communities', icon: 'forum', category: 'Social', desc: 'Groups, posts, and social moderation.' },
    { id: 'reels', label: 'Clips System', icon: 'smart_display', category: 'Social', desc: 'Short videos moderation and analytics.' },
    { id: 'services', label: 'Services', icon: 'handshake', category: 'Social', desc: 'Service requests and provider verification.' },
    { id: 'moderation', label: 'Moderation', icon: 'gavel', category: 'Security', desc: 'Report handling and content moderation.' },
    { id: 'passwords', label: 'Credential Management', icon: 'key', category: 'Security', desc: 'Securely manage user credentials.' },
    { id: 'roles', label: 'Access Control', icon: 'manage_accounts', category: 'Security', desc: 'Platform permission levels.' },
    { id: 'workflow', label: 'HQ Workflow', icon: 'account_tree', category: 'System', desc: 'Rule-based automation.' },
    { id: 'timeline', label: 'HQ History', icon: 'history', category: 'System', desc: 'Permanent activity log.' },
    { id: 'audit-broadcast', label: 'HQ Comms', icon: 'campaign', category: 'System', desc: 'System broadcasts.' },
    { id: 'ai-command', label: 'Nexus HQ AI', icon: 'auto_awesome', category: 'System', desc: 'AI command interface.' },
    { id: 'settings', label: 'Settings', icon: 'settings', category: 'System', desc: 'Global platform configuration.' },
  ];

  const categories = Array.from(new Set(allModules.map(m => m.category)));

  const togglePin = (e: React.MouseEvent, id: AdminTab) => {
    e.stopPropagation();
    setPinnedTabs(prev => prev.includes(id) ? prev.filter(t => t !== id) : [...prev, id]);
  };

  const getBadgeCount = (id: AdminTab) => {
    if (id === 'passwords') return notificationCounts.passwords || 0;
    if (id === 'service-payments') return (notificationCounts.servicePayments || 0) + (notificationCounts.complaints || 0);
    if (id === 'moderation') return (notificationCounts.moderation || 0) + (notificationCounts.disputes || 0);
    return 0;
  };

  // --- Real-Time Dashboard View ---
  const RealTimeDashboard = () => (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Live Population', value: stats?.totalUsers || 0, trend: '+12%', color: 'text-sky-400', icon: 'groups' },
          { label: 'Operational Revenue', value: `${(stats?.monthlyRevenueEtb || 0).toLocaleString()} ETB`, trend: '+5.4%', color: 'text-emerald-400', icon: 'account_balance' },
          { label: 'Action Required', value: (stats?.pendingApprovalsCount || 0) + (notificationCounts.passwords || 0), alert: true, color: 'text-amber-400', icon: 'priority_high' },
          { label: 'Node Status', value: 'OPTIMAL', trend: '99.9% Uptime', color: 'text-emerald-400', icon: 'sensors' }
        ].map((stat, i) => (
          <div key={i} className="bg-zinc-900/40 border border-zinc-800/60 rounded-2xl p-5 flex flex-col justify-between hover:bg-zinc-900/60 transition-all group relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-white/5 blur-2xl rounded-full -mr-12 -mt-12 group-hover:bg-white/10 transition-colors" />
            <div className="flex justify-between items-start mb-4">
              <span className="text-zinc-500 text-[10px] font-black uppercase tracking-widest">{stat.label}</span>
              <span className={`material-symbols-outlined text-sm ${stat.color} opacity-50`}>{stat.icon}</span>
            </div>
            <div className="flex items-end justify-between">
              <span className={`text-2xl font-display font-black tracking-tight ${stat.color}`}>{stat.value}</span>
              <div className="flex flex-col items-end">
                <span className="text-[10px] text-zinc-400 font-bold">{stat.trend}</span>
                {stat.alert && stat.value > 0 && <span className="w-1.5 h-1.5 bg-rose-500 rounded-full animate-pulse mt-1 shadow-[0_0_8px_rgba(244,63,94,0.6)]" />}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6">
          <h3 className="text-lg font-black text-white mb-6">Platform Modules</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {allModules.filter(m => m.id !== 'dashboard').map(module => {
              const badge = getBadgeCount(module.id);
              return (
                <div 
                  key={module.id} 
                  onClick={() => setActiveTab(module.id)}
                  className="bg-zinc-950 border border-zinc-800/80 rounded-xl p-4 hover:border-zinc-700 cursor-pointer transition-all group flex flex-col justify-between h-32 relative overflow-hidden"
                >
                  <div className="flex justify-between items-start z-10 relative">
                    <div className="w-10 h-10 bg-zinc-900 rounded-lg flex items-center justify-center border border-zinc-800 group-hover:bg-zinc-800 transition-colors">
                      <span className="material-symbols-outlined text-zinc-300">{module.icon}</span>
                    </div>
                    <div className="flex gap-2 items-center">
                      {badge > 0 && (
                        <span className="bg-rose-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                          {badge}
                        </span>
                      )}
                      <button onClick={(e) => togglePin(e, module.id)} className="text-zinc-600 hover:text-amber-400">
                        <span className="material-symbols-outlined text-[18px]">
                          {pinnedTabs.includes(module.id) ? 'keep' : 'push_pin'}
                        </span>
                      </button>
                    </div>
                  </div>
                  <div className="z-10 relative">
                    <h4 className="font-bold text-sm text-zinc-100">{module.label}</h4>
                    <p className="text-[10px] text-zinc-500 mt-1 line-clamp-1">{module.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        
        <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-black text-white">Recent Activity</h3>
            <button onClick={() => setActiveTab('timeline')} className="text-xs text-sky-400 font-bold hover:underline">View All</button>
          </div>
          <div className="flex-1 space-y-4">
            {(auditLogs || []).slice(0, 6).map((log, i) => (
              <div key={log.id || i} className="flex gap-3 items-start">
                <div className="w-2 h-2 rounded-full bg-zinc-700 mt-1.5 shrink-0"></div>
                <div>
                  <p className="text-xs text-zinc-300"><span className="font-bold text-white">{log.adminName || 'Admin'}</span> {log.action}</p>
                  <p className="text-[10px] text-zinc-600 mt-0.5">{new Date(log.timestamp).toLocaleTimeString()}</p>
                </div>
              </div>
            ))}
            {(!auditLogs || auditLogs.length === 0) && (
              <p className="text-xs text-zinc-500 italic">No recent activity found.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  // --- Workflow Automation View (Mock) ---
  const WorkflowAutomation = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-black text-white">Workflow Automation</h2>
          <p className="text-sm text-zinc-400">Build no-code rules to automate platform operations.</p>
        </div>
        <button className="bg-white text-black px-4 py-2 rounded-xl font-bold text-sm flex items-center gap-2 hover:bg-zinc-200 transition-colors">
          <span className="material-symbols-outlined text-[18px]">add</span> New Rule
        </button>
      </div>

      <div className="grid gap-4">
        {[
          { id: 1, name: 'Auto-Verify Trusted Sellers', trigger: 'Seller Rating > 4.8 AND Sales > 50', action: 'Grant Verified Status', active: true },
          { id: 2, name: 'High-Value Escrow Alert', trigger: 'Escrow Amount > $1,000', action: 'Notify Admin Team', active: true },
          { id: 3, name: 'Spam Post Detection', trigger: 'Post contains 3+ flagged keywords', action: 'Auto-hide & Flag for Review', active: false },
          { id: 4, name: 'Inactive User Reminder', trigger: 'Last login > 30 days', action: 'Send Re-engagement Email', active: true }
        ].map(rule => (
          <div key={rule.id} className="bg-zinc-900/80 border border-zinc-800 p-5 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <h3 className="font-bold text-white text-sm">{rule.name}</h3>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${rule.active ? 'bg-emerald-500/20 text-emerald-400' : 'bg-zinc-800 text-zinc-500'}`}>
                  {rule.active ? 'ACTIVE' : 'INACTIVE'}
                </span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-xs text-zinc-400">
                <span className="flex items-center gap-1"><span className="material-symbols-outlined text-[14px]">bolt</span> {rule.trigger}</span>
                <span className="hidden sm:inline">→</span>
                <span className="flex items-center gap-1 text-sky-400"><span className="material-symbols-outlined text-[14px]">play_arrow</span> {rule.action}</span>
              </div>
            </div>
            <div className="flex gap-2">
              <button className="p-2 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg transition-colors"><span className="material-symbols-outlined text-[18px]">edit</span></button>
              <button className="p-2 bg-zinc-800 hover:bg-rose-900/50 text-rose-400 rounded-lg transition-colors"><span className="material-symbols-outlined text-[18px]">delete</span></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  // --- Activity Timeline View (Mock) ---
  const ActivityTimeline = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-black text-white">Activity Timeline</h2>
          <p className="text-sm text-zinc-400">Permanent, immutable history of all platform administrative actions.</p>
        </div>
        <div className="flex gap-2">
          <input type="text" placeholder="Filter logs..." className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-sm text-white focus:border-amber-500 outline-none" />
          <button className="bg-zinc-800 text-white px-4 py-2 rounded-xl font-bold text-sm flex items-center gap-2 hover:bg-zinc-700 transition-colors">
            <span className="material-symbols-outlined text-[18px]">filter_list</span>
          </button>
        </div>
      </div>
      
      <div className="bg-zinc-900/50 border border-zinc-800 rounded-3xl p-6 relative">
        <div className="absolute left-10 top-6 bottom-6 w-px bg-zinc-800"></div>
        <div className="space-y-8 relative z-10">
          {(auditLogs || []).map((log, i) => (
            <div key={log.id || i} className="flex gap-6 items-start">
              <div className="w-8 h-8 rounded-full bg-zinc-800 border-4 border-zinc-950 flex items-center justify-center shrink-0 mt-0.5">
                <span className="material-symbols-outlined text-[14px] text-zinc-400">commit</span>
              </div>
              <div className="bg-zinc-950 border border-zinc-800 p-4 rounded-2xl flex-1">
                <div className="flex justify-between items-start mb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white text-sm">{log.adminName || 'Admin'}</span>
                    <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500 bg-zinc-900 px-2 py-0.5 rounded-full border border-zinc-800">
                      {log.adminRole === 'owner' ? 'CHIEF OWNER' : (log.adminRole || 'Administrator')}
                    </span>
                  </div>
                  <span className="text-xs text-zinc-500 font-mono">{new Date(log.timestamp).toLocaleString()}</span>
                </div>
                <p className="text-sm text-zinc-300">{log.action}</p>
                {log.details && (
                  <pre className="mt-3 p-3 bg-zinc-900 rounded-xl text-[10px] text-zinc-400 font-mono overflow-x-auto border border-zinc-800/50">
                    {JSON.stringify(log.details, null, 2)}
                  </pre>
                )}
              </div>
            </div>
          ))}
          {(!auditLogs || auditLogs.length === 0) && (
            <div className="text-center text-zinc-500 py-10">No activity logs recorded yet.</div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#0A0A0C] flex flex-col md:flex-row overflow-hidden absolute inset-0 z-50">
      
      {/* Mobile Backdrop overlay */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 md:hidden transition-opacity"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Desktop Sidebar & Mobile Drawer */}
      <div className={`fixed md:static inset-y-0 left-0 z-50 w-72 max-w-[85vw] bg-zinc-950 border-r border-zinc-800 flex flex-col transition-transform duration-300 ease-in-out ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
        <div className="p-4 sm:p-5 flex items-center justify-between border-b border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-emerald-500/10 rounded-2xl flex items-center justify-center border border-emerald-500/30 shadow-[0_0_20px_rgba(16,185,129,0.2)]">
              <span className="material-symbols-outlined text-emerald-400 text-2xl">admin_panel_settings</span>
            </div>
            <div>
              <h1 className="text-display-sm text-white leading-tight font-display">NEXUS HQ</h1>
              <p className="text-[10px] font-black text-emerald-400 uppercase tracking-widest opacity-80">Command & Control</p>
            </div>
          </div>
          <button onClick={() => setIsMobileMenuOpen(false)} className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400 hover:text-white rounded-lg">
            <span className="material-symbols-outlined text-2xl">close</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar py-4 px-3 space-y-6">
          {/* Quick Actions */}
          <div className="space-y-2">
            <button onClick={() => { setIsSearchOpen(true); setIsMobileMenuOpen(false); }} className="w-full flex items-center gap-3 px-3.5 py-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-xl transition-colors text-sm font-bold border border-zinc-800/50 min-h-[44px]">
              <span className="material-symbols-outlined text-[20px]">search</span>
              Universal Search
              <span className="ml-auto text-[10px] font-mono text-zinc-500 bg-zinc-950 px-1.5 py-0.5 rounded border border-zinc-800">⌘K</span>
            </button>
            <button onClick={() => { setIsAiAssistantOpen(true); setIsMobileMenuOpen(false); }} className="w-full flex items-center gap-3 px-3.5 py-3 bg-sky-900/20 hover:bg-sky-900/40 text-sky-400 rounded-xl transition-colors text-sm font-bold border border-sky-500/20 min-h-[44px]">
              <span className="material-symbols-outlined text-[20px]">auto_awesome</span>
              AI Assistant
              <span className="ml-auto text-[10px] font-mono text-sky-600/50 bg-sky-950 px-1.5 py-0.5 rounded border border-sky-900/50">⌘J</span>
            </button>
          </div>

          {/* Pinned Modules */}
          <div>
            <h3 className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest px-3 mb-2 flex items-center justify-between">
              Pinned
            </h3>
            <div className="space-y-1">
              {pinnedTabs.map(tabId => {
                const module = allModules.find(m => m.id === tabId);
                if (!module) return null;
                const badge = getBadgeCount(module.id);
                return (
                  <button 
                    key={module.id} 
                    onClick={() => { setActiveTab(module.id); setIsMobileMenuOpen(false); }}
                    className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-bold transition-all min-h-[44px] ${activeTab === module.id ? 'bg-zinc-100 text-black shadow-md' : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'}`}
                  >
                    <span className="material-symbols-outlined text-[20px]">{module.icon}</span>
                    <span className="truncate">{module.label}</span>
                    {badge > 0 && <span className="ml-auto shrink-0 bg-rose-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">{badge}</span>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* All Modules grouped by Category */}
          {categories.map(category => (
            <div key={category}>
              <h3 className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest px-3 mb-2">{category}</h3>
              <div className="space-y-1">
                {allModules.filter(m => m.category === category && !pinnedTabs.includes(m.id)).map(module => {
                  const badge = getBadgeCount(module.id);
                  return (
                    <button 
                      key={module.id} 
                      onClick={() => { setActiveTab(module.id); setIsMobileMenuOpen(false); }}
                      className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm transition-all min-h-[44px] ${activeTab === module.id ? 'bg-zinc-100 text-black shadow-md font-bold' : 'text-zinc-400 hover:bg-zinc-900 hover:text-white font-medium'}`}
                    >
                      <span className="material-symbols-outlined text-[20px]">{module.icon}</span>
                      <span className="truncate">{module.label}</span>
                      {badge > 0 && <span className="ml-auto shrink-0 bg-rose-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">{badge}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="p-4 border-t border-zinc-800">
          <div className="flex items-center gap-3 mb-4 px-2">
            <div className="w-8 h-8 rounded-full bg-zinc-800 flex items-center justify-center border border-zinc-700 shrink-0 overflow-hidden">
              {currentUser.avatar ? (
                <img src={currentUser.avatar} alt={currentUser.name} className="w-full h-full object-cover" />
              ) : (
                <span className="font-bold text-xs text-white">{currentUser.name.charAt(0)}</span>
              )}
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-bold text-white truncate">{currentUser.name}</p>
              <p className="text-[10px] text-zinc-500 truncate">{currentUser.email}</p>
            </div>
          </div>
          <button onClick={() => { localStorage.removeItem(adminKey); setIsSecurityVerified(false); }} className="w-full py-3 bg-zinc-900 hover:bg-rose-900/30 text-zinc-400 hover:text-rose-400 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 border border-zinc-800/50 min-h-[44px]">
            <span className="material-symbols-outlined text-[18px]">logout</span> Lock Console
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#0A0A0C] relative pb-16 md:pb-0">
        
        {/* Mobile Top Header */}
        <div className="md:hidden flex items-center justify-between px-4 py-3 bg-zinc-950/90 backdrop-blur-md border-b border-zinc-800 sticky top-0 z-30">
          <div className="flex items-center gap-3 overflow-hidden">
            <button onClick={() => setIsMobileMenuOpen(true)} className="min-w-[40px] min-h-[40px] flex items-center justify-center bg-zinc-900 text-white rounded-xl border border-zinc-800">
              <span className="material-symbols-outlined">menu</span>
            </button>
            <div className="truncate">
              <h2 className="font-bold text-white text-sm truncate">{allModules.find(m => m.id === activeTab)?.label}</h2>
              <p className="text-[10px] text-zinc-500 font-mono uppercase tracking-wider">Admin Console</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button onClick={() => setIsSearchOpen(true)} className="p-2.5 text-zinc-400 hover:text-white min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-zinc-900/60 border border-zinc-800/50"><span className="material-symbols-outlined text-[18px]">search</span></button>
            <button onClick={() => setIsAiAssistantOpen(true)} className="p-2.5 text-sky-400 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-sky-950/40 border border-sky-500/30"><span className="material-symbols-outlined text-[18px]">auto_awesome</span></button>
          </div>
        </div>

        {/* Desktop Top Bar (Breadcrumbs & Tools) */}
        <div className="hidden md:flex items-center justify-between p-6 pb-2">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-zinc-500 font-bold">Command Center</span>
            <span className="material-symbols-outlined text-[14px] text-zinc-600">chevron_right</span>
            <span className="text-white font-bold">{allModules.find(m => m.id === activeTab)?.label}</span>
          </div>
          <div className="flex items-center gap-2">
            {recentTabs.filter(t => t !== activeTab).map(tabId => {
              const module = allModules.find(m => m.id === tabId);
              if (!module) return null;
              return (
                <button key={tabId} onClick={() => setActiveTab(tabId)} className="px-3 py-1.5 bg-zinc-900/50 hover:bg-zinc-800 text-zinc-400 rounded-lg text-xs font-bold transition-colors border border-zinc-800/50 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[14px]">{module.icon}</span> {module.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Workspace */}
        <div 
          className="flex-1 overflow-y-auto p-3 sm:p-4 md:p-6 no-scrollbar relative"
          style={{ paddingBottom: '1px', paddingTop: '13px' }}
        >
          {loading && activeTab !== 'service-payments' ? (
            <div className="flex flex-col items-center justify-center h-full min-h-[300px] gap-4">
              <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-zinc-500 font-bold text-sm">Syncing with datacenters...</p>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div key={activeTab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="h-full">
                {activeTab === 'dashboard' && <RealTimeDashboard />}
                {activeTab === 'workflow' && <WorkflowAutomation />}
                {activeTab === 'timeline' && <ActivityTimeline />}
                {activeTab === 'ai-command' && <AiCommandCenter />}
                {activeTab === 'intelligence' && stats && <AnalyticsDashboard stats={stats} />}
                {activeTab === 'finance' && <FinancialControlCenter />}
                {activeTab === 'users' && <UserManagement users={users} onRefresh={loadData} currentUser={currentUser} />}
                {activeTab === 'universities' && <UniversityManagement />}
                {activeTab === 'passwords' && <PasswordManagement users={users} onRefresh={loadData} />}
                {activeTab === 'service-payments' && <ServicePaymentVerificationCenter onRefresh={loadNotificationCounts} />}
                {activeTab === 'marketplace' && <MarketplaceManagement products={products} orders={orders} onRefresh={loadData} />}
                {activeTab === 'community' && <CommunityManagement communities={communities} onRefresh={loadData} />}
                {activeTab === 'reels' && <ClipsAdminManagement />}
                {activeTab === 'services' && <ServiceProvidersAdmin />}
                {activeTab === 'moderation' && <ModerationCenter />}
                {activeTab === 'roles' && <RoleManagement adminTeam={users.filter(u => u.role === 'admin' || u.role === 'owner')} onRefresh={loadData} />}
                {activeTab === 'audit-broadcast' && <AuditBroadcast auditLogs={auditLogs} adminUsers={users} />}
                {activeTab === 'settings' && <SystemSettings />}
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </div>

      {/* Universal Search Modal */}
      <AnimatePresence>
        {isSearchOpen && (
          <div className="fixed inset-0 z-[100] flex items-start justify-center pt-16 md:pt-32 px-4 bg-black/60 backdrop-blur-sm" onClick={() => setIsSearchOpen(false)}>
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: -20 }} 
              animate={{ opacity: 1, scale: 1, y: 0 }} 
              exit={{ opacity: 0, scale: 0.95, y: -20 }}
              onClick={e => e.stopPropagation()}
              className="w-full max-w-2xl bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col"
            >
              <div className="flex items-center gap-3 px-4 py-4 border-b border-zinc-800">
                <span className="material-symbols-outlined text-zinc-400">search</span>
                <input 
                  type="text" 
                  autoFocus 
                  placeholder="Search users, orders, modules, settings..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="flex-1 bg-transparent border-none outline-none text-white text-lg placeholder:text-zinc-600"
                />
                <div className="text-[10px] font-mono text-zinc-500 bg-zinc-900 px-2 py-1 rounded border border-zinc-800">ESC</div>
              </div>
              <div className="p-2 max-h-[60vh] overflow-y-auto no-scrollbar bg-zinc-900/20">
                {searchQuery.length < 2 ? (
                  <div className="p-8 text-center text-zinc-500 text-sm">
                    Type at least 2 characters to search across the entire platform.
                  </div>
                ) : (
                  <div className="space-y-4 p-2">
                    {/* Mock Search Results */}
                    <div>
                      <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-2 px-2">Modules</h4>
                      {allModules.filter(m => m.label.toLowerCase().includes(searchQuery.toLowerCase())).map(m => (
                        <button key={m.id} onClick={() => { setActiveTab(m.id); setIsSearchOpen(false); }} className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-zinc-800/50 text-left transition-colors">
                          <div className="w-8 h-8 bg-zinc-900 rounded-lg flex items-center justify-center text-zinc-400"><span className="material-symbols-outlined text-[18px]">{m.icon}</span></div>
                          <div>
                            <p className="text-sm font-bold text-white">{m.label}</p>
                            <p className="text-[10px] text-zinc-500">{m.desc}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* AI Operations Assistant Side Panel */}
      <AnimatePresence>
        {isAiAssistantOpen && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 md:hidden" onClick={() => setIsAiAssistantOpen(false)} />
            <motion.div 
              initial={{ x: '100%', opacity: 0.5 }} 
              animate={{ x: 0, opacity: 1 }} 
              exit={{ x: '100%', opacity: 0.5 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 right-0 z-50 w-full md:w-[400px] bg-zinc-950 border-l border-zinc-800 shadow-2xl flex flex-col"
            >
              <div className="p-4 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/50">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-sky-500/10 rounded-lg flex items-center justify-center border border-sky-500/30">
                    <span className="material-symbols-outlined text-sky-400 text-[18px]">auto_awesome</span>
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-white">AI Assistant</h3>
                    <p className="text-[10px] text-sky-400 font-bold uppercase tracking-widest">Operational Support</p>
                  </div>
                </div>
                <button onClick={() => setIsAiAssistantOpen(false)} className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-400 transition-colors">
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar">
                {aiChat.map((msg, i) => (
                  <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${msg.role === 'user' ? 'bg-zinc-800' : 'bg-sky-900/30 border border-sky-500/30'}`}>
                      <span className={`material-symbols-outlined text-[16px] ${msg.role === 'user' ? 'text-white' : 'text-sky-400'}`}>
                        {msg.role === 'user' ? 'person' : 'smart_toy'}
                      </span>
                    </div>
                    <div className={`p-3 rounded-2xl max-w-[80%] text-sm ${msg.role === 'user' ? 'bg-zinc-100 text-black rounded-tr-sm' : 'bg-zinc-900 text-zinc-200 rounded-tl-sm border border-zinc-800'}`}>
                      {msg.text}
                    </div>
                  </div>
                ))}
              </div>

              <div className="p-4 border-t border-zinc-800 bg-zinc-950">
                <form onSubmit={handleAiSubmit} className="relative">
                  <input 
                    type="text" 
                    placeholder="Ask AI for reports, actions..." 
                    value={aiInput}
                    onChange={(e) => setAiInput(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-4 pr-12 py-3 text-sm text-white focus:border-sky-500 outline-none transition-colors"
                  />
                  <button type="submit" disabled={!aiInput.trim()} className="absolute right-2 top-2 bottom-2 w-8 bg-sky-500 text-white rounded-lg flex items-center justify-center disabled:opacity-50 disabled:bg-zinc-800 disabled:text-zinc-500 transition-all">
                    <span className="material-symbols-outlined text-[16px]">send</span>
                  </button>
                </form>
                <div className="mt-2 flex gap-2 overflow-x-auto no-scrollbar pb-1">
                  {['Generate revenue report', 'Check system health', 'Find flagged users'].map((suggestion, i) => (
                    <button key={i} onClick={() => setAiInput(suggestion)} className="whitespace-nowrap px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 text-[10px] font-bold rounded-full border border-zinc-800 transition-colors">
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-zinc-950/95 border-t border-zinc-800 px-2 py-1 flex items-center justify-around backdrop-blur-xl pb-[calc(0.25rem+env(safe-area-inset-bottom))] shadow-2xl">
        <button 
          onClick={() => setActiveTab('dashboard')} 
          className={`flex flex-col items-center justify-center py-1.5 px-3 rounded-xl transition-all min-h-[48px] min-w-[56px] ${activeTab === 'dashboard' ? 'text-emerald-400 bg-emerald-500/10' : 'text-zinc-400'}`}
        >
          <span className="material-symbols-outlined text-xl">grid_view</span>
          <span className="text-[10px] font-bold mt-0.5">Overview</span>
        </button>

        <button 
          onClick={() => setActiveTab('users')} 
          className={`flex flex-col items-center justify-center py-1.5 px-3 rounded-xl transition-all min-h-[48px] min-w-[56px] ${activeTab === 'users' ? 'text-emerald-400 bg-emerald-500/10' : 'text-zinc-400'}`}
        >
          <span className="material-symbols-outlined text-xl">group</span>
          <span className="text-[10px] font-bold mt-0.5">Users</span>
        </button>

        <button 
          onClick={() => setActiveTab('marketplace')} 
          className={`flex flex-col items-center justify-center py-1.5 px-3 rounded-xl transition-all min-h-[48px] min-w-[56px] ${activeTab === 'marketplace' ? 'text-emerald-400 bg-emerald-500/10' : 'text-zinc-400'}`}
        >
          <span className="material-symbols-outlined text-xl">storefront</span>
          <span className="text-[10px] font-bold mt-0.5">Market</span>
        </button>

        <button 
          onClick={() => setActiveTab('finance')} 
          className={`flex flex-col items-center justify-center py-1.5 px-3 rounded-xl transition-all min-h-[48px] min-w-[56px] ${activeTab === 'finance' ? 'text-emerald-400 bg-emerald-500/10' : 'text-zinc-400'}`}
        >
          <span className="material-symbols-outlined text-xl">payments</span>
          <span className="text-[10px] font-bold mt-0.5">Finance</span>
        </button>

        <button 
          onClick={() => setIsMobileMenuOpen(true)} 
          className={`flex flex-col items-center justify-center py-1.5 px-3 rounded-xl transition-all min-h-[48px] min-w-[56px] ${isMobileMenuOpen ? 'text-white bg-zinc-800' : 'text-zinc-400'}`}
        >
          <span className="material-symbols-outlined text-xl">apps</span>
          <span className="text-[10px] font-bold mt-0.5">All ({allModules.length})</span>
        </button>
      </nav>

    </div>
  );
};
