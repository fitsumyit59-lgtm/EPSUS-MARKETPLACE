
import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BarChart, Bar, LineChart, Line, AreaChart, Area, 
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell 
} from 'recharts';
import { 
  Users, ShoppingBag, DollarSign, TrendingUp, 
  Activity, ArrowUpRight, ArrowDownRight, Package, 
  CheckCircle2, XCircle, Clock, Zap, Target, 
  ChevronRight, Download, Filter, Search, 
  BrainCircuit, ShieldAlert, BarChart3, PieChart as PieIcon,
  MousePointer2, UserMinus, Flame, Map as MapIcon,
  Laptop, Smartphone, Globe
} from 'lucide-react';
import { getMockAnalytics } from './mockData';
import { AnalyticsData } from './types';
import { api } from '../../services/api';

const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6'];

export const AnalyticsDashboard: React.FC<{stats?: any}> = ({stats}) => { 
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'sales' | 'sellers' | 'ai'>('overview');
  const [timeRange, setTimeRange] = useState('30d');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Simulate loading
    const timer = setTimeout(() => {
      setData(getMockAnalytics());
      setIsLoading(false);
    }, 800);
    return () => clearTimeout(timer);
  }, [timeRange]);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-ET', { style: 'currency', currency: 'ETB', maximumFractionDigits: 0 }).format(val);
  };

  const formatNumber = (val: number) => {
    return new Intl.NumberFormat('en-US', { notation: 'compact', compactDisplay: 'short' }).format(val);
  };

  if (isLoading || !data) {
    return (
      <div className="min-h-[600px] flex flex-col items-center justify-center space-y-4">
        <div className="w-12 h-12 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin" />
        <p className="text-zinc-400 font-medium animate-pulse">Computing real-time analytics...</p>
      </div>
    );
  }

  const handleExport = (format: 'pdf' | 'excel' | 'csv') => {
    const ov = (data as any).overview || {
      totalRevenue: data?.revenueMonth || 0,
      totalOrders: data?.ordersMonth || 0,
      activeUsers: data?.totalUsers || 0,
      activeSellers: data?.totalSellers || 0,
      conversionRate: data?.conversionRate || 0,
      platformGrowth: 18.5
    };
    const rows = [
      ['Metric', 'Value'],
      ['Total Revenue (ETB)', ov.totalRevenue],
      ['Total Orders', ov.totalOrders],
      ['Active Users', ov.activeUsers],
      ['Active Sellers', ov.activeSellers],
      ['Conversion Rate (%)', ov.conversionRate],
      ['Platform Growth Rate (%)', ov.platformGrowth]
    ];
    const csvContent = "data:text/csv;charset=utf-8," + rows.map(e => e.join(",")).join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `euss_analytics_export_${new Date().toISOString().slice(0, 10)}.${format === 'pdf' ? 'txt' : 'csv'}`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-8 animate-fade-in pb-10">
      {/* Header with Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-zinc-950/80 p-5 rounded-3xl border border-zinc-800/80 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center gap-4">
          <div className="p-3.5 bg-emerald-500/10 rounded-2xl border border-emerald-500/20">
            <BarChart3 className="text-emerald-400 w-7 h-7" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white tracking-tight flex items-center gap-2">
              EUS Intelligence
              <span className="text-[10px] bg-emerald-500 text-zinc-950 px-1.5 py-0.5 rounded font-black uppercase align-middle">Core</span>
            </h1>
            <p className="text-zinc-500 text-sm font-medium">Real-time marketplace velocity & user behavior metrics</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex bg-zinc-900/80 p-1 rounded-xl border border-zinc-800/50">
            {['7d', '30d', '90d', '1y'].map((range) => (
              <button
                key={range}
                onClick={() => setTimeRange(range)}
                className={`px-4 py-2 rounded-lg text-xs font-black transition-all ${
                  timeRange === range 
                    ? 'bg-emerald-600 text-white shadow-lg' 
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {range.toUpperCase()}
              </button>
            ))}
          </div>
          
          <div className="h-8 w-px bg-zinc-800 mx-1 hidden sm:block" />

          <div className="flex items-center gap-2">
            <button 
              onClick={() => handleExport('pdf')}
              className="p-2.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-xl transition-all border border-zinc-800/50 group"
              title="Export PDF"
            >
              <Download size={18} className="group-hover:scale-110 transition-transform" />
            </button>
            <button 
              onClick={() => handleExport('csv')}
              className="px-4 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-xl transition-all border border-zinc-800/50 text-xs font-bold"
            >
              CSV Report
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="overflow-x-auto no-scrollbar border-b border-zinc-800">
        <div className="flex items-center gap-2 min-w-max pb-px">
          {[
            { id: 'overview', label: 'Executive Overview', icon: Activity },
            { id: 'users', label: 'User Analytics', icon: Users },
            { id: 'sales', label: 'Marketplace & Revenue', icon: ShoppingBag },
            { id: 'sellers', label: 'Seller Performance', icon: Target },
            { id: 'ai', label: 'AI Insights', icon: BrainCircuit },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-4 sm:px-6 py-4 text-[12px] sm:text-sm font-bold transition-all relative flex items-center gap-2 whitespace-nowrap ${
                activeTab === tab.id 
                  ? 'text-emerald-400' 
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <tab.icon size={16} className="sm:w-[18px] sm:h-[18px]" />
              {tab.label}
              {activeTab === tab.id && (
                <motion.div 
                  layoutId="activeTab"
                  className="absolute bottom-0 left-0 w-full h-0.5 bg-emerald-500"
                />
              )}
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence >
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
        >
          {activeTab === 'overview' && <OverviewTab data={data} formatCurrency={formatCurrency} formatNumber={formatNumber} />}
          {activeTab === 'users' && <UsersTab data={data} />}
          {activeTab === 'sales' && <SalesTab data={data} formatCurrency={formatCurrency} formatNumber={formatNumber} />}
          {activeTab === 'sellers' && <SellersTab data={data} formatCurrency={formatCurrency} />}
          {activeTab === 'ai' && <AITab data={data} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

const KPICard: React.FC<{ 
  title: string; 
  value: string | number; 
  change?: string; 
  isUp?: boolean; 
  icon: any; 
  color: string;
}> = ({ title, value, change, isUp, icon: Icon, color }) => (
  <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl space-y-4 hover:border-zinc-700 transition-all group">
    <div className="flex justify-between items-start">
      <div className={`p-3 rounded-xl ${color} bg-opacity-10 group-hover:bg-opacity-20 transition-all`}>
        <Icon className={color.replace('bg-', 'text-')} size={24} />
      </div>
      {change && (
        <div className={`flex items-center gap-1 text-xs font-black ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
          {isUp ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
          {change}
        </div>
      )}
    </div>
    <div>
      <p className="text-zinc-500 text-xs font-bold uppercase tracking-widest">{title}</p>
      <h3 className="text-3xl font-black text-white mt-1">{value}</h3>
    </div>
  </div>
);

const OverviewTab: React.FC<{ data: AnalyticsData; formatCurrency: any; formatNumber: any }> = ({ data, formatCurrency, formatNumber }) => (
  <div className="space-y-8">
    {/* KPI Grid */}
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      <KPICard title="Total Revenue" value={formatCurrency(data.revenueMonth)} change="+12.4%" isUp={true} icon={DollarSign} color="bg-emerald-500" />
      <KPICard title="Active Users" value={formatNumber(data.dau)} change="+8.2%" isUp={true} icon={Users} color="bg-sky-500" />
      <KPICard title="Total Orders" value={formatNumber(data.ordersMonth)} change="-2.1%" isUp={false} icon={ShoppingBag} color="bg-amber-500" />
      <KPICard title="Conversion Rate" value={`${data.conversionRate}%`} change="+0.4%" isUp={true} icon={TrendingUp} color="bg-purple-500" />
    </div>

    {/* Main Charts */}
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="font-black text-lg text-white">Revenue Growth</h3>
          <TrendingUp className="text-emerald-400" size={20} />
        </div>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.charts.revenueOverTime}>
              <defs>
                <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
              <XAxis dataKey="date" stroke="#52525b" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#52525b" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `${v/1000}k`} />
              <Tooltip 
                contentStyle={{ backgroundColor: '#18181b', border: '1px solid #27272a', borderRadius: '12px' }}
                itemStyle={{ color: '#10b981', fontWeight: 'bold' }}
              />
              <Area type="monotone" dataKey="value" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorRev)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="font-black text-lg text-white">Active Users (DAU)</h3>
          <Activity className="text-sky-400" size={20} />
        </div>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.charts.dauOverTime}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
              <XAxis dataKey="date" stroke="#52525b" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#52525b" fontSize={12} tickLine={false} axisLine={false} />
              <Tooltip 
                contentStyle={{ backgroundColor: '#18181b', border: '1px solid #27272a', borderRadius: '12px' }}
                itemStyle={{ color: '#3b82f6', fontWeight: 'bold' }}
              />
              <Line type="monotone" dataKey="value" stroke="#3b82f6" strokeWidth={3} dot={false} activeDot={{ r: 6, fill: '#3b82f6' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>

    {/* Secondary Stats */}
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="bg-zinc-900/50 border border-zinc-800 p-6 rounded-2xl flex items-center gap-6">
        <div className="w-16 h-16 rounded-full border-4 border-emerald-500/10 border-t-emerald-500 flex items-center justify-center font-black text-emerald-400 text-xl">
          {data.businessHealthScore}%
        </div>
        <div>
          <h4 className="font-bold text-white">Business Health</h4>
          <p className="text-xs text-zinc-500 mt-1">Composite score based on growth, retention & satisfaction</p>
        </div>
      </div>
      
      <div className="bg-zinc-900/50 border border-zinc-800 p-6 rounded-2xl flex items-center gap-6">
        <div className="p-3 rounded-xl bg-amber-500/10 text-amber-500">
          <ShieldAlert size={28} />
        </div>
        <div>
          <h4 className="font-bold text-white">{data.pendingVerifications} Pending</h4>
          <p className="text-xs text-zinc-500 mt-1">Sellers waiting for verification review</p>
        </div>
      </div>

      <div className="bg-zinc-900/50 border border-zinc-800 p-6 rounded-2xl flex items-center gap-6">
        <div className="p-3 rounded-xl bg-purple-500/10 text-purple-500">
          <Clock size={28} />
        </div>
        <div>
          <h4 className="font-bold text-white">{data.avgSessionDuration}</h4>
          <p className="text-xs text-zinc-500 mt-1">Average user engagement time</p>
        </div>
      </div>
    </div>

    {/* Live Activity Feed */}
    <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="font-black text-lg text-white flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
          Live Event Stream
        </h3>
        <span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">Real-time</span>
      </div>
      <div className="space-y-4">
        {[
          { user: 'Fitsum Y.', action: 'listed a new product', target: 'iPhone 15 Pro', time: 'Just now', icon: Package, color: 'text-emerald-400' },
          { user: 'Kirubel T.', action: 'processed an order for', target: 'Laptop Repair', time: '2m ago', icon: CheckCircle2, color: 'text-sky-400' },
          { user: 'Anonymous', action: 'joined EUS via', target: 'Dorm C Referral', time: '5m ago', icon: Users, color: 'text-purple-400' },
          { user: 'System', action: 'blocked suspicious IP', target: '192.168.1.1', time: '12m ago', icon: ShieldAlert, color: 'text-rose-400' },
        ].map((event, i) => (
          <div key={i} className="flex items-center gap-4 group cursor-default">
            <div className={`p-2 rounded-lg bg-zinc-950 border border-zinc-800 ${event.color} group-hover:scale-110 transition-transform`}>
              <event.icon size={16} />
            </div>
            <div className="flex-1 text-sm">
              <span className="font-bold text-zinc-100">{event.user}</span>
              <span className="text-zinc-500 mx-1.5">{event.action}</span>
              <span className="font-bold text-zinc-300 underline decoration-zinc-800 decoration-2 underline-offset-4">{event.target}</span>
            </div>
            <span className="text-[10px] font-bold text-zinc-600">{event.time}</span>
          </div>
        ))}
      </div>
      <button className="w-full py-2 text-[11px] font-black text-zinc-500 hover:text-zinc-300 uppercase tracking-widest border-t border-zinc-800 pt-4 transition-colors">
        View Full Audit Trail
      </button>
    </div>
  </div>
);

const UsersTab: React.FC<{ data: AnalyticsData }> = ({ data }) => (
  <div className="space-y-8">
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl">
        <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-1">DAU / MAU Ratio</p>
        <h4 className="text-2xl font-black text-white">{Math.round((data.dau / data.mau) * 100)}%</h4>
        <div className="w-full h-1 bg-zinc-800 rounded-full mt-3">
          <div className="h-full bg-emerald-500" style={{ width: `${(data.dau/data.mau)*100}%` }} />
        </div>
        <p className="text-[10px] text-zinc-500 mt-2">Target: &gt;25% for high engagement</p>
      </div>
      <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl">
        <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-1">Weekly Churn Rate</p>
        <h4 className="text-2xl font-black text-rose-400">1.8%</h4>
        <div className="flex items-center gap-2 mt-3">
          <ArrowDownRight size={14} className="text-emerald-400" />
          <span className="text-[11px] font-bold text-emerald-400">-0.2% from last week</span>
        </div>
      </div>
      <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl">
        <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-1">Avg. Session Time</p>
        <h4 className="text-2xl font-black text-white">{data.avgSessionDuration}</h4>
        <div className="flex items-center gap-2 mt-3">
          <TrendingUp size={14} className="text-emerald-400" />
          <span className="text-[11px] font-bold text-emerald-400">+45s since update</span>
        </div>
      </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      <div className="lg:col-span-2 bg-zinc-900 border border-zinc-800 p-6 rounded-2xl space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="font-black text-lg text-white">Cohort Retention Analysis</h3>
          <UserMinus className="text-zinc-600" size={18} />
        </div>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.charts.retention}>
              <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
              <XAxis dataKey="day" stroke="#52525b" fontSize={12} tickLine={false} axisLine={false} />
              <YAxis stroke="#52525b" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
              <Tooltip 
                cursor={{ fill: '#ffffff05' }}
                contentStyle={{ backgroundColor: '#18181b', border: '1px solid #27272a', borderRadius: '12px' }}
              />
              <Bar dataKey="rate" fill="#8b5cf6" radius={[6, 6, 0, 0]} barSize={40} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl space-y-6">
        <h3 className="font-black text-lg text-white">Device Ecosystem</h3>
        <div className="h-[250px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={[
                  { name: 'Android', value: 65 },
                  { name: 'iOS', value: 25 },
                  { name: 'Web', value: 10 },
                ]}
                innerRadius={60}
                outerRadius={80}
                paddingAngle={5}
                dataKey="value"
              >
                {[
                  { name: 'Android', color: '#10b981' },
                  { name: 'iOS', color: '#3b82f6' },
                  { name: 'Web', color: '#f59e0b' },
                ].map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="space-y-3">
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2 text-zinc-400 font-medium">
              <Smartphone size={14} className="text-emerald-500" />
              <span>Android (v14.2)</span>
            </div>
            <span className="text-white font-black">65%</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2 text-zinc-400 font-medium">
              <Smartphone size={14} className="text-sky-500" />
              <span>iOS (v17.4)</span>
            </div>
            <span className="text-white font-black">25%</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2 text-zinc-400 font-medium">
              <Globe size={14} className="text-amber-500" />
              <span>Web (Chrome)</span>
            </div>
            <span className="text-white font-black">10%</span>
          </div>
        </div>
      </div>
    </div>
  </div>
);

const SalesTab: React.FC<{ data: AnalyticsData; formatCurrency: any; formatNumber: any }> = ({ data, formatCurrency, formatNumber }) => (
  <div className="space-y-8">
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      {/* Category Pie Chart */}
      <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl space-y-6">
        <h3 className="font-black text-lg text-white">Market Share by Category</h3>
        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data.charts.categoryPopularity}
                innerRadius={70}
                outerRadius={100}
                paddingAngle={5}
                dataKey="value"
              >
                {data.charts.categoryPopularity.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {data.charts.categoryPopularity.map((cat, i) => (
            <div key={cat.name} className="flex items-center gap-2 text-sm">
              <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
              <span className="text-zinc-400">{cat.name}</span>
              <span className="text-white font-bold ml-auto">{cat.value}%</span>
            </div>
          ))}
        </div>
      </div>

      {/* Search Trends & Keywords */}
      <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl space-y-6">
        <div className="flex items-center justify-between">
          <h3 className="font-black text-lg text-white">Search Velocity & Trends</h3>
          <Search className="text-zinc-500" size={18} />
        </div>
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            {[
              { tag: 'Calculus', vol: 'High' },
              { tag: 'iPhone 15', vol: 'High' },
              { tag: 'Dorm Fridge', vol: 'Rising' },
              { tag: 'Printing', vol: 'Rising' },
              { tag: 'Hoodies', vol: 'Steady' },
              { tag: 'Room Divider', vol: 'New' },
            ].map((t) => (
              <span key={t.tag} className="px-3 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg text-xs font-bold text-zinc-300 flex items-center gap-2">
                {t.tag}
                <span className={`text-[9px] font-black uppercase ${t.vol === 'Rising' ? 'text-emerald-400' : 'text-zinc-500'}`}>{t.vol}</span>
              </span>
            ))}
          </div>
          
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-widest text-zinc-500">
              <span>Keyword</span>
              <span>Success Rate</span>
            </div>
            {[
              { word: 'Engineering Books', rate: 94 },
              { word: 'Roommates', rate: 72 },
              { word: 'Gaming Console', rate: 45 },
            ].map((item) => (
              <div key={item.word} className="space-y-1.5">
                <div className="flex justify-between text-sm">
                  <span className="text-zinc-300 font-medium">{item.word}</span>
                  <span className="text-white font-black">{item.rate}%</span>
                </div>
                <div className="w-full h-1 bg-zinc-800 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-500" style={{ width: `${item.rate}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>

    {/* Top Products Table */}
    <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
      <div className="p-6 border-b border-zinc-800">
        <h3 className="font-black text-lg text-white">Product Performance Matrix</h3>
      </div>
      <div className="overflow-x-auto pb-4 scrollbar-thin scrollbar-thumb-zinc-800">
        <table className="w-full text-left min-w-[750px]">
          <thead className="bg-zinc-950/50 text-[11px] font-black text-zinc-500 uppercase tracking-widest">
            <tr>
              <th className="px-6 py-4">Product Asset</th>
              <th className="px-6 py-4">Total Views</th>
              <th className="px-6 py-4">Sales Vol.</th>
              <th className="px-6 py-4">Sell-through Rate</th>
              <th className="px-6 py-4">Revenue Gen.</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {data.topProducts.map((p) => (
              <tr key={p.id} className="hover:bg-zinc-800/30 transition-all group">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-zinc-950 rounded-lg flex items-center justify-center text-zinc-500 border border-zinc-800 group-hover:border-emerald-500/50 transition-colors">
                      <Laptop size={18} />
                    </div>
                    <span className="text-sm font-bold text-white">{p.name}</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-sm text-zinc-400">{formatNumber(p.views)}</td>
                <td className="px-6 py-4 text-sm text-zinc-400">{p.sales}</td>
                <td className="px-6 py-4 text-sm text-sky-400 font-bold">{Math.round((p.sales/p.views) * 1000) / 10}%</td>
                <td className="px-6 py-4 text-sm font-black text-emerald-400">{formatCurrency(p.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  </div>
);

const SellersTab: React.FC<{ data: AnalyticsData; formatCurrency: any }> = ({ data, formatCurrency }) => (
  <div className="space-y-8">
    <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
      <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl">
        <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-1">Seller Growth</p>
        <h4 className="text-xl font-black text-white">+124 / mo</h4>
        <div className="flex items-center gap-1 mt-2 text-emerald-400 text-[10px] font-bold">
          <TrendingUp size={12} />
          <span>8% increase</span>
        </div>
      </div>
      <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl">
        <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-1">Avg. Response Time</p>
        <h4 className="text-xl font-black text-white">42 mins</h4>
        <div className="flex items-center gap-1 mt-2 text-emerald-400 text-[10px] font-bold">
          <Clock size={12} />
          <span>-5m from last mo</span>
        </div>
      </div>
      <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl">
        <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-1">Verification Rate</p>
        <h4 className="text-xl font-black text-white">62.8%</h4>
        <div className="flex items-center gap-1 mt-2 text-zinc-500 text-[10px] font-bold">
          <span>{data.verifiedSellers} / {data.totalSellers}</span>
        </div>
      </div>
      <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-2xl">
        <p className="text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-1">Rev per Seller (Avg)</p>
        <h4 className="text-xl font-black text-white">{formatCurrency(data.revenueMonth / data.totalSellers)}</h4>
        <div className="flex items-center gap-1 mt-2 text-emerald-400 text-[10px] font-bold">
          <TrendingUp size={12} />
          <span>12% growth</span>
        </div>
      </div>
    </div>

    <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl">
      <div className="p-6 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/50">
        <div>
          <h3 className="font-black text-lg text-white">Elite Seller Leaderboard</h3>
          <p className="text-xs text-zinc-500 mt-1">Ranking by revenue and customer satisfaction score</p>
        </div>
        <button className="text-xs font-black text-emerald-400 hover:text-emerald-300 flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/10 rounded-lg border border-emerald-500/20 transition-all">
          Management Console <ChevronRight size={14} />
        </button>
      </div>
      <div className="overflow-x-auto pb-4 scrollbar-thin scrollbar-thumb-zinc-800">
        <table className="w-full text-left min-w-[750px]">
          <thead className="bg-zinc-950/80 text-[10px] font-black text-zinc-500 uppercase tracking-widest">
            <tr>
              <th className="px-6 py-4">Seller Identity</th>
              <th className="px-6 py-4">Financial Volume</th>
              <th className="px-6 py-4">Trust Score</th>
              <th className="px-6 py-4">Fulfillment</th>
              <th className="px-6 py-4">Credentials</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {data.topSellers.map((s, i) => (
              <tr key={s.id} className="hover:bg-zinc-800/30 transition-all group">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-4">
                    <div className="w-5 h-5 flex items-center justify-center font-black text-zinc-600 text-[10px]">
                      #{i + 1}
                    </div>
                    <div className="w-10 h-10 rounded-full bg-zinc-800 border border-zinc-700 overflow-hidden ring-2 ring-transparent group-hover:ring-emerald-500/20 transition-all">
                      <img src={`https://ui-avatars.com/api/?name=${s.name}&background=10b981&color=fff`} alt={s.name} />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-white">{s.name}</p>
                      <p className="text-[10px] text-zinc-500 font-medium">Joined {new Date().getFullYear() - 1}</p>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="text-sm font-black text-emerald-400">{formatCurrency(s.revenue)}</div>
                  <div className="text-[10px] text-zinc-500">Gross Vol.</div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-amber-400 text-[18px] fill-current">stars</span>
                    <span className="text-sm font-black text-white">{s.rating}</span>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="text-sm text-zinc-300 font-bold">{s.orders}</div>
                  <div className="text-[10px] text-zinc-500">Success Trans.</div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 text-[9px] font-black uppercase tracking-tighter border border-emerald-500/20">
                      Verified
                    </span>
                    {s.revenue > 100000 && (
                      <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 text-[9px] font-black uppercase tracking-tighter border border-amber-500/20">
                        Top Seller
                      </span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  </div>
);

const AITab: React.FC<{ data: AnalyticsData }> = ({ data }) => {
  const [analystQuery, setAnalystQuery] = useState('');
  const [analystResult, setAnalystResult] = useState<any>(null);
  const [analystLoading, setAnalystLoading] = useState(false);

  const handleAskAnalyst = async (queryText?: string) => {
    const q = queryText || analystQuery;
    if (!q?.trim() || analystLoading) return;
    setAnalystLoading(true);
    try {
      const res = await api.aiAdminAnalyst(q);
      setAnalystResult(res);
    } catch (err) {
      console.error('Analyst query error:', err);
    } finally {
      setAnalystLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="bg-gradient-to-br from-emerald-900/20 to-sky-900/20 border border-emerald-500/20 p-8 rounded-3xl relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 opacity-10">
          <BrainCircuit size={160} />
        </div>
        
        <div className="relative z-10 space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="p-3.5 bg-emerald-500 rounded-2xl shadow-xl shadow-emerald-900/40">
                <Zap className="text-white fill-current" size={32} />
              </div>
              <div>
                <h2 className="text-2xl font-black text-white">AI Strategy & Forecasting Engine</h2>
                <p className="text-emerald-400/80 font-bold text-sm tracking-wide">Connected platform intelligence layer</p>
              </div>
            </div>
            
            <div className="flex items-center gap-2 bg-zinc-950/50 p-2 rounded-2xl border border-white/5">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Model: EUS-NEXUS-GEMINI</span>
            </div>
          </div>

          {/* Ask AI Analyst Console */}
          <div className="bg-zinc-950/90 border border-emerald-500/30 p-6 rounded-2xl space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-emerald-400 uppercase tracking-widest flex items-center gap-2">
                <BrainCircuit className="w-4 h-4" /> Ask EUS AI Growth Analyst
              </h3>
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <span>Quick questions:</span>
                <button onClick={() => handleAskAnalyst('How to increase dorm delivery revenue?')} className="px-2 py-0.5 bg-zinc-800 hover:bg-emerald-500/20 rounded-md text-[11px] text-emerald-300">Deliveries</button>
                <button onClick={() => handleAskAnalyst('What are the top marketplace risks?')} className="px-2 py-0.5 bg-zinc-800 hover:bg-emerald-500/20 rounded-md text-[11px] text-emerald-300">Risks</button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={analystQuery}
                onChange={e => setAnalystQuery(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleAskAnalyst()}
                placeholder="Ask executive strategy questions (e.g. 'How to boost student seller verification?')..."
                className="flex-1 bg-zinc-900 border border-zinc-800 focus:border-emerald-500 px-4 py-3 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none"
              />
              <button
                onClick={() => handleAskAnalyst()}
                disabled={analystLoading || !analystQuery?.trim()}
                className="px-5 py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl font-bold text-xs flex items-center gap-2 transition-all"
              >
                {analystLoading ? (
                  <span>Analyzing...</span>
                ) : (
                  <>
                    <span>Execute</span>
                    <Zap className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>

            {analystResult && (
              <div className="mt-4 p-5 bg-zinc-900/90 border border-emerald-500/40 rounded-xl space-y-3 animate-fade-in">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                  <span className="text-xs font-black uppercase text-emerald-400">Executive Insight Summary</span>
                  {analystResult.confidenceScore && (
                    <span className="text-[10px] font-bold text-zinc-400">Confidence: {analystResult.confidenceScore}%</span>
                  )}
                </div>
                <p className="text-sm text-zinc-200 leading-relaxed">{analystResult.summary}</p>

                {analystResult.strategicActions && analystResult.strategicActions.length > 0 && (
                  <div className="space-y-1.5 pt-2">
                    <span className="text-[11px] font-extrabold uppercase text-amber-400">Recommended Growth Actions:</span>
                    <ul className="list-disc list-inside text-xs text-zinc-300 space-y-1">
                      {analystResult.strategicActions.map((act: string, idx: number) => (
                        <li key={idx}>{act}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="space-y-4">
              <h3 className="text-sm font-black text-zinc-500 uppercase tracking-widest">Growth Recommendations</h3>
              <div className="grid grid-cols-1 gap-4">
                {data.aiInsights.map((insight, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className="bg-zinc-950/80 backdrop-blur-xl border border-zinc-800 p-6 rounded-2xl space-y-4 hover:border-emerald-500/40 transition-all group"
                  >
                    <div className="flex justify-between items-center">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-tighter ${
                        insight.type === 'growth' ? 'bg-emerald-500/20 text-emerald-400' :
                        insight.type === 'risk' ? 'bg-rose-500/20 text-rose-400' : 'bg-sky-500/20 text-sky-400'
                      }`}>
                        {insight.type}
                      </span>
                      <span className={`text-[10px] font-black uppercase ${
                        insight.impact === 'high' ? 'text-amber-400' : 'text-zinc-500'
                      }`}>
                        {insight.impact} impact
                      </span>
                    </div>
                    <h4 className="font-bold text-white group-hover:text-emerald-400 transition-colors">{insight.title}</h4>
                    <p className="text-sm text-zinc-400 leading-relaxed">{insight.description}</p>
                  </motion.div>
                ))}
              </div>
            </div>

            <div className="bg-zinc-950/60 backdrop-blur-xl border border-zinc-800 p-6 rounded-2xl space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-zinc-500 uppercase tracking-widest">Predictive User Growth</h3>
                <div className="px-2 py-1 bg-emerald-500/10 text-emerald-400 rounded-lg text-[10px] font-black">
                  PROJECTED +15%
                </div>
              </div>
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={[...data.charts.userGrowth, { date: 'Next Wk', value: data.totalUsers * 1.05 }, { date: 'Next Mo', value: data.totalUsers * 1.15 }]}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} />
                    <XAxis dataKey="date" stroke="#52525b" fontSize={10} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={{ backgroundColor: '#09090b', border: '1px solid #27272a' }} />
                    <Area type="monotone" dataKey="value" stroke="#10b981" fill="#10b981" fillOpacity={0.1} strokeWidth={2} strokeDasharray="5 5" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="p-4 bg-emerald-500/5 rounded-xl border border-emerald-500/20">
                <p className="text-[12px] text-zinc-400 italic">
                  "Based on current velocity and seasonal dorm activity, we predict a surge in "Textbook" and "Furniture" categories in the next 14 days."
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
