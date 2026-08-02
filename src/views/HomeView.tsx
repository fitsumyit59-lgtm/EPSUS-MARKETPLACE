import React, { useState, useMemo, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useScrollRestoration } from '../hooks/useScrollRestoration';
import { saveViewState, getViewState } from '../services/navigationState';
import { Product, ProductCategory, User, Reel } from '../types';
import { ProductCard } from '../components/ProductCard';
import { Logo } from '../components/Logo';
import { VerifiedBadge } from '../components/VerifiedBadge';
import { api } from '../services/api';
import { ClipsFeed } from '../components/social/ClipsFeed';

interface HomeViewProps {
  currentUser?: User | null;
  products: Product[];
  onSelectProduct: (product: Product) => void;
  onNavigate: (view: string, data?: any) => void;
  onQuickOrder: (product: Product) => void;
  onViewSellerProfile?: (sellerId: string) => void;
  onOpenAuth?: () => void;
  searchQuery?: string;
  setSearchQuery?: (query: string) => void;
  selectedCategory?: string;
  setSelectedCategory?: (category: any) => void;
  accentColor?: string;
}

// Multi-token fuzzy scoring algorithm for Marketplace Products
function getProductSearchScore(product: Product, queryTokens: string[], rawQuery: string): number {
  const name = product.name.toLowerCase();
  const desc = (product.description || '').toLowerCase();
  const cat = (product.category || '').toLowerCase();
  const seller = (product.sellerName || '').toLowerCase();
  const location = (product.dormLocation || '').toLowerCase();
  const tags = (product.tags || []).map((t) => t.toLowerCase());
  const badge = (product.officialBadgeText || '').toLowerCase();
  const rawLower = rawQuery?.toLowerCase()?.trim();

  let score = 0;

  // Exact full query match in title gets highest priority
  if (name === rawLower) score += 200;
  else if (name.startsWith(rawLower)) score += 120;
  else if (name.includes(rawLower)) score += 80;

  // Match query tokens
  for (const token of queryTokens) {
    if (!token) continue;
    let tokenMatched = false;

    // Title match
    if (name.includes(token)) {
      score += 45;
      tokenMatched = true;
    }
    // Tags match
    if (tags.some((t) => t.includes(token))) {
      score += 35;
      tokenMatched = true;
    }
    // Category match
    if (cat.includes(token)) {
      score += 25;
      tokenMatched = true;
    }
    // Seller name match
    if (seller.includes(token)) {
      score += 20;
      tokenMatched = true;
    }
    // Dorm location match
    if (location.includes(token)) {
      score += 15;
      tokenMatched = true;
    }
    // Official badge text
    if (badge.includes(token)) {
      score += 15;
      tokenMatched = true;
    }
    // Description match
    if (desc.includes(token)) {
      score += 10;
      tokenMatched = true;
    }

    // Partial word / prefix fuzzy matching for minor typos if token length >= 3
    if (!tokenMatched && token.length >= 3) {
      const allWords = `${name} ${cat} ${tags.join(' ')} ${seller}`.split(/\s+/);
      for (const word of allWords) {
        if (word.length >= 3) {
          const subLen = Math.max(2, token.length - 1);
          if (word.startsWith(token.substring(0, subLen)) || token.startsWith(word.substring(0, subLen))) {
            score += 12;
            break;
          }
        }
      }
    }
  }

  // Boost official admin direct listings & featured items
  if (product.isAdminOfficial) score += 15;
  if (product.isFeatured) score += 10;

  return score;
}

export const HomeView: React.FC<HomeViewProps> = ({
  currentUser,
  products,
  onSelectProduct,
  onNavigate,
  onQuickOrder,
  onViewSellerProfile,
  onOpenAuth,
  searchQuery,
  setSearchQuery,
  selectedCategory,
  setSelectedCategory,
  accentColor = '#10b981',
}) => {
  // Scroll position restoration
  useScrollRestoration('home');

  const savedHomeState = useMemo(() => getViewState('home_view_state', {}), []);

  const [overlayCategory, setOverlayCategory] = useState<string>(savedHomeState.overlayCategory || 'All');
  const [sortBy, setSortBy] = useState<'relevance' | 'price_low' | 'price_high' | 'newest'>(savedHomeState.sortBy || 'relevance');
  const [priceFilter, setPriceFilter] = useState<'all' | 'under500' | '500to2000' | 'over2000'>(savedHomeState.priceFilter || 'all');
  const [isSearchFocused, setIsSearchFocused] = useState<boolean>(false);
  const [homeReels, setHomeReels] = useState<Reel[]>([]);
  const [isReelsOpen, setIsReelsOpen] = useState(false);
  const [activeReelIndex, setActiveReelIndex] = useState(0);

  // New Interactive Home Page Filters & Tabs
  const [activeDiscoveryPillar, setActiveDiscoveryPillar] = useState<'all' | 'learn' | 'connect' | 'discover' | 'grow'>('all');
  const [activeFeedTab, setActiveFeedTab] = useState<'all' | 'announcements' | 'marketplace' | 'academic' | 'guilds'>('all');
  const [visibleProductCount, setVisibleProductCount] = useState<number>(12);

  useEffect(() => {
    api.getReels().then((data) => {
      if (Array.isArray(data)) setHomeReels(data as Reel[]);
    }).catch((err) => console.error('Error fetching home reels:', err));
  }, []);

  useEffect(() => {
    saveViewState('home_view_state', { overlayCategory, sortBy, priceFilter });
  }, [overlayCategory, sortBy, priceFilter]);

  const searchContainerRef = useRef<HTMLDivElement | null>(null);

  // Close search on ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && searchQuery) {
        setSearchQuery?.('');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [searchQuery, setSearchQuery]);

  // Real-Time Global Search Results over the entire Marketplace dataset
  const searchResults = useMemo(() => {
    const trimmed = searchQuery?.trim();
    if (!trimmed) return [];

    const tokens = trimmed.toLowerCase().split(/\s+/).filter(Boolean);

    const scoredProducts = products.filter(p => p)
      .map((product) => ({
        product,
        score: getProductSearchScore(product, tokens, trimmed),
      }))
      .filter((item) => item.score > 0);

    let filtered = scoredProducts.filter(({ product }) => {
      if (overlayCategory !== 'All' && product.category !== overlayCategory) {
        return false;
      }
      if (priceFilter === 'under500' && product.price > 500) return false;
      if (priceFilter === '500to2000' && (product.price < 500 || product.price > 2000)) return false;
      if (priceFilter === 'over2000' && product.price < 2000) return false;
      return true;
    });

    filtered.sort((a, b) => {
      if (sortBy === 'price_low') return a.product.price - b.product.price;
      if (sortBy === 'price_high') return b.product.price - a.product.price;
      if (sortBy === 'newest') return new Date(b.product.createdAt).getTime() - new Date(a.product.createdAt).getTime();
      return b.score - a.score;
    });

    return filtered.map((item) => item.product);
  }, [products, searchQuery, overlayCategory, priceFilter, sortBy]);

  const trendingProducts = products.filter((p) => p && (p.isFeatured || p.sellerRank === 'Diamond' || p.sellerRank === 'Gold'));
  const newArrivals = products.filter(p => p).slice(0, 8);

  const popularKeywords = [
    { label: '💻 Laptops & PCs', query: 'laptop' },
    { label: '📚 Textbooks & Prep', query: 'textbook' },
    { label: '⚡ Power Banks', query: 'power bank' },
    { label: '🎧 Headphones', query: 'headphone' },
    { label: '👕 Jackets & Hoodies', query: 'jacket' },
    { label: '📐 Scientific Calculators', query: 'calculator' },
    { label: '🛠️ Dorm Repair Gigs', query: 'repair' },
  ];

  const campusCelebritySellers = [
    { sellerId: 'u-1', sellerName: 'Yosef Kebede', sellerRank: 'Diamond', listingsCount: 12, rating: 5.0, avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=120&q=80', specialization: 'Tech Hacks & Repair' },
    { sellerId: 'u-2', sellerName: 'Selam Hailu', sellerRank: 'Gold', listingsCount: 8, rating: 4.8, avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=120&q=80', specialization: 'Textbooks & Prep Papers' },
    { sellerId: 'u-3', sellerName: 'Abdi Mohammed', sellerRank: 'Gold', listingsCount: 6, rating: 4.7, avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=120&q=80', specialization: 'Dorm Services & Gigs' },
    { sellerId: 'u-4', sellerName: 'Tigist Assefa', sellerRank: 'Silver', listingsCount: 5, rating: 4.5, avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=120&q=80', specialization: 'Fashion & Handcrafts' },
  ];

  // Dynamic Time Greeting
  const currentHour = new Date().getHours();
  const timeGreeting = currentHour < 12 ? 'Good morning' : currentHour < 18 ? 'Good afternoon' : 'Good evening';
  const userName = currentUser?.name ? currentUser.name.split(' ')[0] : 'Student Scholar';

  // Smart Quick Actions List
  const quickActions = [
    { id: 'workspace', label: 'Workspace HQ', icon: 'school', color: 'from-emerald-500/20 to-teal-500/20 text-emerald-400 border-emerald-500/30', onClick: () => onNavigate('workspace'), badge: 'Core' },
    { id: 'ai', label: 'AI Assistant', icon: 'smart_toy', color: 'from-purple-500/20 to-indigo-500/20 text-purple-400 border-purple-500/30', onClick: () => onNavigate('workspace', { tab: 'ai' }), badge: 'Smart' },
    { id: 'chats', label: 'Messages', icon: 'chat_bubble', color: 'from-blue-500/20 to-cyan-500/20 text-blue-400 border-blue-500/30', onClick: () => onNavigate('chats'), badge: 'Live' },
    { id: 'marketplace', label: 'Marketplace', icon: 'storefront', color: 'from-amber-500/20 to-orange-500/20 text-amber-400 border-amber-500/30', onClick: () => onNavigate('search') },
    { id: 'community', label: 'Community', icon: 'groups', color: 'from-pink-500/20 to-rose-500/20 text-pink-400 border-pink-500/30', onClick: () => onNavigate('community') },
    { id: 'courses', label: 'My Courses', icon: 'library_books', color: 'from-cyan-500/20 to-sky-500/20 text-cyan-400 border-cyan-500/30', onClick: () => onNavigate('workspace', { tab: 'courses' }) },
    { id: 'notes', label: 'Smart Notes', icon: 'description', color: 'from-emerald-500/20 to-green-500/20 text-emerald-300 border-emerald-500/30', onClick: () => onNavigate('workspace', { tab: 'notes' }) },
    { id: 'events', label: 'Schedule', icon: 'event', color: 'from-violet-500/20 to-purple-500/20 text-violet-400 border-violet-500/30', onClick: () => onNavigate('workspace', { tab: 'productivity' }) },
    { id: 'opportunities', label: 'Opportunities', icon: 'work_outline', color: 'from-amber-500/20 to-yellow-500/20 text-amber-300 border-amber-500/30', onClick: () => onNavigate('workspace', { tab: 'research_career' }), badge: 'New' },
    { id: 'services', label: 'Dorm Services', icon: 'handshake', color: 'from-teal-500/20 to-emerald-500/20 text-teal-300 border-teal-500/30', onClick: () => onNavigate('services') },
  ];

  // Feature Discovery Pillars Data
  const discoveryPillars = [
    {
      category: 'learn',
      title: 'Learn & Excel',
      tagline: 'AI Study Assistant, Courses, Notes & Flashcards',
      icon: 'auto_stories',
      color: 'emerald',
      items: [
        { name: 'Workspace HQ', desc: 'Central academic hub & coursework manager', action: () => onNavigate('workspace'), icon: 'school' },
        { name: 'AI Academic Tutor', desc: 'Instant problem solving & exam prep assistant', action: () => onNavigate('workspace', { tab: 'ai' }), icon: 'smart_toy' },
        { name: 'Coursework & Notes', desc: 'Organized course materials & peer notes', action: () => onNavigate('workspace', { tab: 'notes' }), icon: 'folder_open' },
        { name: 'Smart Flashcard Decks', desc: 'Spaced repetition memorization engine', action: () => onNavigate('workspace', { tab: 'courses' }), icon: 'style' },
      ],
    },
    {
      category: 'connect',
      title: 'Connect & Network',
      tagline: 'Campus Community, Student Guilds & Direct Messages',
      icon: 'diversity_3',
      color: 'purple',
      items: [
        { name: 'Community Square', desc: 'University forums, polls, and announcements', action: () => onNavigate('community'), icon: 'forum' },
        { name: 'Student Guilds', desc: 'Tech, science, & creative campus clubs', action: () => onNavigate('community'), icon: 'groups' },
        { name: 'Direct Campus Messaging', desc: 'Peer-to-peer real-time end-to-end chat', action: () => onNavigate('chats'), icon: 'chat' },
        { name: 'Peer Mentorship', desc: 'Connect with senior scholars & graduates', action: () => onNavigate('workspace', { tab: 'study_partners' }), icon: 'handshake' },
      ],
    },
    {
      category: 'discover',
      title: 'Discover & Trade',
      tagline: 'Student Marketplace, Dorm Delivery & Gigs',
      icon: 'explore',
      color: 'amber',
      items: [
        { name: 'Campus Marketplace', desc: 'Buy & sell laptops, books, gear with verified peers', action: () => onNavigate('search'), icon: 'storefront' },
        { name: 'Dorm Gigs & Services', desc: 'Tutoring, repair, delivery, and creative services', action: () => onNavigate('services'), icon: 'home_repair_service' },
        { name: 'Research & Papers', desc: 'Access Ethiopian academic papers & thesis archives', action: () => onNavigate('workspace', { tab: 'research_career' }), icon: 'article' },
        { name: 'Trending Video Clips', desc: 'Short vertical videos & campus student life clips', action: () => setIsReelsOpen(true), icon: 'play_circle' },
      ],
    },
    {
      category: 'grow',
      title: 'Grow & Succeed',
      tagline: 'Career Opportunities, Skills & Academic Portfolio',
      icon: 'trending_up',
      color: 'cyan',
      items: [
        { name: 'Career Opportunities', desc: 'Internships, campus jobs, and research grants', action: () => onNavigate('workspace', { tab: 'research_career' }), icon: 'work' },
        { name: 'Academic Goals Tracker', desc: 'Semester CGPA calculator & habit monitor', action: () => onNavigate('workspace', { tab: 'productivity' }), icon: 'equalizer' },
        { name: 'Student Seller Badges', desc: 'Earn Gold & Diamond trust rank badges', action: () => onNavigate('profile'), icon: 'verified' },
        { name: 'Verified Scholar Profile', desc: 'Showcase achievements, projects, and products', action: () => onNavigate('profile'), icon: 'person' },
      ],
    },
  ];

  const filteredDiscoveryPillars = activeDiscoveryPillar === 'all' 
    ? discoveryPillars 
    : discoveryPillars.filter(p => p.category === activeDiscoveryPillar);

  // Personalized Intelligent Feed Items
  const feedItems = [
    {
      id: 'f1',
      category: 'announcements',
      title: '🚀 EUS National Campus Hackathon 2026 Announced!',
      subtitle: 'Official University Tech Guild',
      date: '10 mins ago',
      badge: 'Announcement',
      badgeColor: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
      description: 'Build cutting-edge digital tools for Ethiopian higher education. 50,000 ETB grand prize pool + verified developer badges.',
      actionLabel: 'Register Team',
      action: () => onNavigate('community'),
    },
    {
      id: 'f2',
      category: 'academic',
      title: '📚 Final Examination Schedule & 24/7 Library Hours',
      subtitle: 'Academic Affairs Council',
      date: '1 hour ago',
      badge: 'Academic',
      badgeColor: 'bg-purple-500/10 text-purple-400 border-purple-500/30',
      description: 'Main Campus library reading halls will remain open 24/7 starting next Monday. AI Tutor quiet zones available in Block B.',
      actionLabel: 'View Schedule',
      action: () => onNavigate('workspace', { tab: 'productivity' }),
    },
    {
      id: 'f3',
      category: 'marketplace',
      title: '💻 HP Spectre x360 Core i7 (16GB RAM, 512GB SSD) Listed',
      subtitle: 'Listed by Yosef Kebede (Diamond Seller)',
      date: '2 hours ago',
      badge: 'Marketplace',
      badgeColor: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
      description: 'Pristine condition laptop with original charger and battery backup. Dorm delivery available inside Main Campus.',
      actionLabel: 'View Listing',
      action: () => onNavigate('search', { query: 'HP Spectre' }),
    },
    {
      id: 'f4',
      category: 'guilds',
      title: '🤖 Machine Learning & Data Science Study Group Meetup',
      subtitle: 'CS Student Guild',
      date: '3 hours ago',
      badge: 'Guild Event',
      badgeColor: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30',
      description: 'Join senior scholars this Thursday at 4:00 PM in Computer Lab 3 for a hands-on session on neural network architectures.',
      actionLabel: 'Join Group',
      action: () => onNavigate('community'),
    },
  ];

  const filteredFeedItems = activeFeedTab === 'all'
    ? feedItems
    : feedItems.filter(item => item.category === activeFeedTab);

  return (
    <div className="space-y-10 pb-24 md:pb-12 animate-fadeIn max-w-[1400px] mx-auto px-4 md:px-0 text-zinc-100">

      {/* 1. DYNAMIC 2026 FLAGSHIP HERO SECTION */}
      <section className="relative w-full rounded-[36px] overflow-hidden shadow-2xl bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950 border border-zinc-800/80 group mt-3">
        {/* Animated 2026 Background Ambient Lighting */}
        <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
          <motion.div 
            animate={{ 
              scale: [1, 1.15, 1],
              opacity: [0.15, 0.3, 0.15],
              rotate: [0, 8, 0]
            }}
            transition={{ duration: 16, repeat: Infinity, ease: "linear" }}
            className="absolute -top-1/3 -right-1/4 w-[80%] h-[140%] bg-emerald-500/25 blur-[130px] rounded-full"
          />
          <motion.div 
            animate={{ 
              scale: [1, 1.25, 1],
              opacity: [0.1, 0.25, 0.1],
              rotate: [0, -8, 0]
            }}
            transition={{ duration: 14, repeat: Infinity, ease: "linear" }}
            className="absolute -bottom-1/3 -left-1/4 w-[80%] h-[140%] bg-purple-600/20 blur-[130px] rounded-full"
          />
          <div
            className="absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage: 'radial-gradient(circle at 2px 2px, rgba(255,255,255,0.3) 1px, transparent 0)',
              backgroundSize: '36px 36px',
            }}
          />
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row items-stretch p-6 sm:p-10 md:p-12 gap-8 lg:gap-12">
          {/* Main Hero Content */}
          <motion.div 
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="flex-1 flex flex-col justify-between space-y-6 text-center lg:text-left"
          >
            {/* Top Greeting Badge & Avatar Line */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3">
              <div className="flex items-center gap-2.5 bg-zinc-900/80 backdrop-blur-md px-4 py-2 rounded-full border border-zinc-800 shadow-sm">
                <div className="relative">
                  <img
                    src={currentUser?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80'}
                    alt={userName}
                    className="w-7 h-7 rounded-full object-cover border border-emerald-500/50"
                  />
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full ring-2 ring-zinc-950" />
                </div>
                <span className="text-xs font-bold text-zinc-300">
                  {timeGreeting}, <span className="text-white font-extrabold">{userName}</span> 👋
                </span>
              </div>

              <div className="inline-flex items-center gap-1.5 bg-emerald-500/10 text-emerald-400 px-3.5 py-1.5 rounded-full text-xs font-black backdrop-blur-md border border-emerald-500/30 uppercase tracking-wider">
                <span className="material-symbols-outlined text-[16px]">verified</span>
                <span>AAU Computer Science</span>
              </div>
            </div>

            {/* Platform Branding Title */}
            <div className="space-y-3">
              <div className="flex justify-center lg:justify-start">
                <Logo size="xl" showSlogan={false} showSubtitle={false} accentColor={accentColor} />
              </div>
              
              <motion.h1 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
                className="text-display-md sm:text-display-lg text-white tracking-tight leading-[1.08] font-black"
              >
                The Flagship Ecosystem for <span className="text-emerald-400 underline decoration-emerald-500/30 decoration-wavy">University Students</span>
              </motion.h1>

              <p className="text-zinc-300 font-medium text-base sm:text-lg max-w-2xl mx-auto lg:mx-0 leading-relaxed opacity-95">
                Learn with AI, collaborate in Workspace HQ, trade in the peer marketplace, and connect with verified student creators across Ethiopia.
              </p>
            </div>

            {/* AI Assistant Banner Recommendation Notice */}
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              className="bg-zinc-900/90 border border-purple-500/30 rounded-2xl p-4 flex flex-col sm:flex-row items-center gap-3 text-left backdrop-blur-xl shadow-lg"
            >
              <div className="w-10 h-10 rounded-xl bg-purple-500/20 flex items-center justify-center shrink-0 text-purple-400">
                <span className="material-symbols-outlined text-2xl">auto_awesome</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-black text-purple-300 uppercase tracking-wider">AI Study Assistant Notice</span>
                  <span className="text-[10px] bg-purple-500/20 text-purple-300 px-2 py-0.5 rounded-full font-bold">Active</span>
                </div>
                <p className="text-xs font-semibold text-zinc-200 mt-0.5 truncate">
                  3 assignments due this week in CS301 & Math202 • 1 flashcard deck pending review
                </p>
              </div>
              <button
                onClick={() => onNavigate('workspace', { tab: 'ai' })}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs rounded-xl transition-all whitespace-nowrap shrink-0 shadow-md flex items-center gap-1"
              >
                <span>Launch Assistant</span>
                <span className="material-symbols-outlined text-sm">arrow_forward</span>
              </button>
            </motion.div>

            {/* Primary Action Buttons */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3.5 pt-1">
              <button
                onClick={() => onNavigate('workspace')}
                className="px-7 py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-sm sm:text-base rounded-2xl transition-all shadow-[0_10px_30px_-10px_rgba(16,185,129,0.5)] hover:scale-105 active:scale-95 flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-xl">school</span>
                <span>Open Workspace HQ</span>
              </button>
              <button
                onClick={() => onNavigate('search')}
                className="px-7 py-3.5 bg-zinc-800 hover:bg-zinc-700 text-white font-black text-sm sm:text-base rounded-2xl transition-all border border-zinc-700 hover:border-zinc-600 active:scale-95 flex items-center gap-2"
              >
                <span className="material-symbols-outlined text-xl">storefront</span>
                <span>Explore Marketplace</span>
              </button>
            </div>
          </motion.div>

          {/* Right Hero Interactive Ecosystem Stat Cards */}
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="w-full lg:w-[380px] shrink-0 grid grid-cols-2 gap-3.5"
          >
            <div 
              onClick={() => onNavigate('workspace')}
              className="group/c p-5 rounded-3xl bg-zinc-900/70 hover:bg-zinc-850 border border-emerald-500/30 backdrop-blur-xl transition-all cursor-pointer flex flex-col justify-between space-y-4 hover:border-emerald-500/60 hover:-translate-y-1 shadow-lg"
            >
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 flex items-center justify-center text-emerald-400 group-hover/c:scale-110 transition-transform">
                <span className="material-symbols-outlined text-2xl">school</span>
              </div>
              <div>
                <p className="text-[11px] font-extrabold text-emerald-400 uppercase tracking-wider">Workspace HQ</p>
                <p className="text-base font-black text-zinc-100 mt-0.5">Academic Suite</p>
                <p className="text-[11px] text-zinc-400 font-medium mt-1">GPA, Notes, Courses</p>
              </div>
            </div>

            <div 
              onClick={() => onNavigate('workspace', { tab: 'ai' })}
              className="group/c p-5 rounded-3xl bg-zinc-900/70 hover:bg-zinc-850 border border-purple-500/30 backdrop-blur-xl transition-all cursor-pointer flex flex-col justify-between space-y-4 hover:border-purple-500/60 hover:-translate-y-1 shadow-lg"
            >
              <div className="w-12 h-12 rounded-2xl bg-purple-500/15 flex items-center justify-center text-purple-400 group-hover/c:scale-110 transition-transform">
                <span className="material-symbols-outlined text-2xl">smart_toy</span>
              </div>
              <div>
                <p className="text-[11px] font-extrabold text-purple-400 uppercase tracking-wider">AI Assistant</p>
                <p className="text-base font-black text-zinc-100 mt-0.5">Gemini 2.5</p>
                <p className="text-[11px] text-zinc-400 font-medium mt-1">24/7 Smart Tutor</p>
              </div>
            </div>

            <div 
              onClick={() => onNavigate('community')}
              className="group/c p-5 rounded-3xl bg-zinc-900/70 hover:bg-zinc-850 border border-cyan-500/30 backdrop-blur-xl transition-all cursor-pointer flex flex-col justify-between space-y-4 hover:border-cyan-500/60 hover:-translate-y-1 shadow-lg"
            >
              <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 flex items-center justify-center text-cyan-400 group-hover/c:scale-110 transition-transform">
                <span className="material-symbols-outlined text-2xl">groups</span>
              </div>
              <div>
                <p className="text-[11px] font-extrabold text-cyan-400 uppercase tracking-wider">Community</p>
                <p className="text-base font-black text-zinc-100 mt-0.5">7 Campus Guilds</p>
                <p className="text-[11px] text-zinc-400 font-medium mt-1">Forums & Tech Clubs</p>
              </div>
            </div>

            <div 
              onClick={() => onNavigate('search')}
              className="group/c p-5 rounded-3xl bg-zinc-900/70 hover:bg-zinc-850 border border-amber-500/30 backdrop-blur-xl transition-all cursor-pointer flex flex-col justify-between space-y-4 hover:border-amber-500/60 hover:-translate-y-1 shadow-lg"
            >
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 flex items-center justify-center text-amber-400 group-hover/c:scale-110 transition-transform">
                <span className="material-symbols-outlined text-2xl">storefront</span>
              </div>
              <div>
                <p className="text-[11px] font-extrabold text-amber-400 uppercase tracking-wider">Marketplace</p>
                <p className="text-base font-black text-zinc-100 mt-0.5">Peer Trading</p>
                <p className="text-[11px] text-zinc-400 font-medium mt-1">{products.length} Active Items</p>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. SMART QUICK ACTIONS GRID (EASY ACCESS TO ALL MAJOR PLATFORM HUBS) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <div className="space-y-0.5">
            <h3 className="text-lg font-black text-zinc-100 flex items-center gap-2">
              <span className="material-symbols-outlined text-emerald-400 text-xl">grid_view</span>
              <span>Platform Quick Actions</span>
            </h3>
            <p className="text-xs text-zinc-400 font-medium">Instant 1-click access to all core EUS NEXUS modules</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
          {quickActions.map((qa) => (
            <motion.button
              key={qa.id}
              whileHover={{ scale: 1.03, y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={qa.onClick}
              className="relative p-4 rounded-2xl bg-zinc-950/80 border border-zinc-850 hover:border-zinc-700 hover:bg-zinc-900/90 text-left transition-all group flex flex-col justify-between gap-3 shadow-md"
            >
              {qa.badge && (
                <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md text-[9px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  {qa.badge}
                </span>
              )}

              <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${qa.color} border flex items-center justify-center group-hover:scale-110 transition-transform`}>
                <span className="material-symbols-outlined text-2xl">{qa.icon}</span>
              </div>

              <div>
                <p className="font-bold text-sm text-zinc-200 group-hover:text-white transition-colors">
                  {qa.label}
                </p>
                <span className="text-[11px] font-medium text-zinc-500 flex items-center gap-0.5 mt-0.5 group-hover:text-emerald-400 transition-colors">
                  <span>Open Hub</span>
                  <span className="material-symbols-outlined text-[13px]">chevron_right</span>
                </span>
              </div>
            </motion.button>
          ))}
        </div>
      </section>

      {/* 3. GLOBAL NEXUS LIVE SEARCH & MARKETPLACE DISCOVERY SYSTEM */}
      <section className="space-y-4 relative" ref={searchContainerRef}>
        <div className="relative w-full max-w-4xl mx-auto z-30">
          <div
            className={`relative rounded-2xl transition-all duration-300 ${
              searchQuery?.trim().length > 0 || isSearchFocused
                ? 'ring-2 ring-emerald-500/50 border-emerald-500/80 shadow-[0_0_30px_rgba(16,185,129,0.18)] bg-zinc-950'
                : 'border-zinc-800 bg-zinc-950/90 hover:border-zinc-700'
            } border shadow-inner`}
          >
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setIsSearchFocused(true)}
              onBlur={() => setTimeout(() => setIsSearchFocused(false), 200)}
              onChange={(e) => setSearchQuery?.(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  onNavigate('search', { query: searchQuery });
                }
              }}
              placeholder="Search complete platform: laptops, textbooks, dorm gigs, notes, sellers..."
              className="w-full bg-transparent text-zinc-100 px-5 py-4 pl-12 pr-28 text-sm sm:text-base focus:outline-none placeholder:text-zinc-500 font-medium"
            />

            <div className="absolute left-4 top-1/2 -translate-y-1/2 flex items-center gap-1 text-zinc-400">
              <span className={`material-symbols-outlined text-xl transition-colors ${searchQuery ? 'text-emerald-400' : 'text-zinc-400'}`}>
                search
              </span>
            </div>

            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-2">
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery?.('')}
                  className="p-1.5 text-zinc-400 hover:text-white bg-zinc-900 hover:bg-zinc-800 rounded-full transition-colors"
                  title="Clear search"
                >
                  <span className="material-symbols-outlined text-base">close</span>
                </button>
              )}

              <button
                onClick={() => onNavigate('search', { query: searchQuery })}
                className="bg-emerald-600 hover:bg-emerald-500 text-white px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all shadow-md flex items-center gap-1.5"
              >
                <span>Search</span>
                <span className="material-symbols-outlined text-sm hidden sm:inline">arrow_forward</span>
              </button>
            </div>
          </div>

          {!searchQuery && (
            <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto hide-scrollbar text-xs touch-pan-y">
              <span className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider shrink-0 mr-1">Trending Searches:</span>
              {popularKeywords.map((kw) => (
                <button
                  key={kw.query}
                  onClick={() => setSearchQuery?.(kw.query)}
                  className="px-3 py-1 bg-zinc-900/90 hover:bg-emerald-950/60 text-zinc-400 hover:text-emerald-300 border border-zinc-800/80 hover:border-emerald-500/40 rounded-lg whitespace-nowrap transition-all text-[11px] font-semibold"
                >
                  {kw.label}
                </button>
              ))}
            </div>
          )}

          {/* REAL-TIME EXPANDABLE LIVE SEARCH OVERLAY PANEL */}
          <AnimatePresence>
            {searchQuery?.trim().length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -10, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.99 }}
                transition={{ duration: 0.2 }}
                className="absolute left-0 right-0 top-full mt-3 z-50 bg-zinc-950/95 border border-emerald-500/40 rounded-2xl shadow-2xl backdrop-blur-xl overflow-hidden text-zinc-100 flex flex-col max-h-[75vh] md:max-h-[80vh] ring-1 ring-emerald-500/20"
              >
                <div className="p-4 border-b border-zinc-800 bg-gradient-to-r from-zinc-900 via-zinc-950 to-zinc-900 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-2.5 w-2.5 relative">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                    </span>
                    <p className="text-xs sm:text-sm font-bold text-zinc-200">
                      {searchResults.length === 0 ? (
                        <span className="text-amber-400">No marketplace items match &quot;{searchQuery}&quot;</span>
                      ) : (
                        <span>
                          Found <span className="text-emerald-400 font-extrabold">{searchResults.length}</span> {searchResults.length === 1 ? 'item' : 'items'} in Campus Marketplace for &quot;<span className="text-white">{searchQuery}</span>&quot;
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as any)}
                      className="bg-zinc-900 border border-zinc-800 text-zinc-300 text-xs rounded-xl px-2.5 py-1.5 font-bold focus:outline-none focus:border-emerald-500 cursor-pointer"
                    >
                      <option value="relevance">Sort: Most Relevant</option>
                      <option value="price_low">Price: Low to High</option>
                      <option value="price_high">Price: High to Low</option>
                      <option value="newest">Newest Listed</option>
                    </select>

                    <button
                      onClick={() => setSearchQuery?.('')}
                      className="p-1.5 text-zinc-400 hover:text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg text-xs transition-colors flex items-center gap-1 border border-zinc-800"
                    >
                      <span className="material-symbols-outlined text-sm">close</span>
                      <span className="hidden sm:inline font-bold">Clear</span>
                    </button>
                  </div>
                </div>

                <div className="px-4 py-2.5 bg-zinc-900/70 border-b border-zinc-850 flex items-center gap-2 overflow-x-auto hide-scrollbar text-xs font-semibold touch-pan-y">
                  <span className="text-zinc-500 font-bold uppercase tracking-wider text-[10px] shrink-0">Category:</span>
                  {['All', 'Electronics', 'Textbooks', 'Dorm & Home', 'Fashion', 'Services', 'Handcrafts', 'Other'].map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setOverlayCategory(cat)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                        overlayCategory === cat
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200 hover:bg-zinc-800'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}

                  <div className="h-4 w-[1px] bg-zinc-800 shrink-0 mx-1" />

                  <span className="text-zinc-500 font-bold uppercase tracking-wider text-[10px] shrink-0">Price:</span>
                  {[
                    { id: 'all', label: 'Any Price' },
                    { id: 'under500', label: '< 500 ETB' },
                    { id: '500to2000', label: '500-2,000 ETB' },
                    { id: 'over2000', label: '2,000+ ETB' },
                  ].map((pr) => (
                    <button
                      key={pr.id}
                      onClick={() => setPriceFilter(pr.id as any)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-all ${
                        priceFilter === pr.id
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200'
                      }`}
                    >
                      {pr.label}
                    </button>
                  ))}
                </div>

                <div className="p-4 overflow-y-auto max-h-[55vh] space-y-3">
                  {searchResults.length === 0 ? (
                    <div className="py-10 px-4 text-center space-y-4">
                      <div className="w-14 h-14 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center mx-auto text-amber-400 shadow-inner">
                        <span className="material-symbols-outlined text-3xl">search_off</span>
                      </div>
                      <div className="space-y-1">
                        <h4 className="text-base font-bold text-zinc-200">No matching marketplace products found</h4>
                        <p className="text-xs text-zinc-400 max-w-md mx-auto leading-relaxed">
                          We searched product titles, descriptions, categories, seller names, and tags across the entire campus marketplace database.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                      {searchResults.slice(0, visibleProductCount).map((product) => {
                        const formattedPrice = new Intl.NumberFormat('en-US').format(product.price);
                        const isOfficial = Boolean(product.isAdminOfficial);

                        return (
                          <div
                            key={product.id}
                            onClick={() => onSelectProduct(product)}
                            className={`p-3 rounded-xl bg-zinc-900/90 border transition-all cursor-pointer group flex flex-col justify-between hover:scale-[1.01] ${
                              isOfficial
                                ? 'border-amber-500/60 hover:border-amber-400 bg-gradient-to-b from-amber-950/20 to-zinc-900 shadow-md'
                                : 'border-zinc-800 hover:border-emerald-500/50 hover:bg-zinc-850'
                            }`}
                          >
                            <div className="flex gap-3">
                              <div className="w-20 h-20 rounded-lg overflow-hidden bg-zinc-800 shrink-0 relative">
                                <img
                                  src={product.photos[0] || 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=400&q=80'}
                                  alt={product.name}
                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                />
                                {isOfficial && (
                                  <div className="absolute top-1 left-1 bg-amber-500 text-zinc-950 px-1 py-0.2 rounded text-[8px] font-black uppercase">
                                    Official
                                  </div>
                                )}
                              </div>

                              <div className="flex-1 min-w-0 space-y-1">
                                <div className="flex items-center justify-between">
                                  <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider truncate">
                                    {product.category}
                                  </span>
                                  <span className="text-[10px] text-zinc-500 flex items-center gap-0.5 shrink-0">
                                    <span className="material-symbols-outlined text-[12px]">location_on</span>
                                    {product.dormLocation}
                                  </span>
                                </div>

                                <h4 className={`text-xs sm:text-sm font-bold line-clamp-1 transition-colors ${
                                  isOfficial ? 'text-amber-200 group-hover:text-amber-400' : 'text-zinc-100 group-hover:text-emerald-400'
                                }`}>
                                  {product.name}
                                </h4>

                                <p className="text-[11px] text-zinc-400 line-clamp-1">
                                  {product.description}
                                </p>

                                <div className="flex items-center justify-between pt-1">
                                  <span className="text-xs sm:text-sm font-black text-emerald-400">
                                    {formattedPrice} <span className="text-[10px] font-bold text-zinc-400">ETB</span>
                                  </span>

                                  <div className="flex items-center gap-1 text-[11px] text-zinc-300">
                                    <span className="font-semibold text-zinc-400 truncate max-w-[80px]">{product.sellerName}</span>
                                    <VerifiedBadge rank={product.sellerRank} verified={product.sellerVerified} showLabel={false} size="sm" />
                                  </div>
                                </div>
                              </div>
                            </div>

                            <div className="mt-2.5 pt-2 border-t border-zinc-800/80 flex items-center justify-between gap-2">
                              <span className="text-[10px] font-semibold text-zinc-500 flex items-center gap-1">
                                <span className="material-symbols-outlined text-[12px] text-emerald-400">check_circle</span>
                                {product.availability}
                              </span>

                              <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                                <button
                                  onClick={() => onSelectProduct(product)}
                                  className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px] font-bold rounded-lg transition-colors"
                                >
                                  Details
                                </button>
                                <button
                                  onClick={() => onQuickOrder(product)}
                                  className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold rounded-lg transition-colors flex items-center gap-1 shadow-sm"
                                >
                                  <span className="material-symbols-outlined text-[13px]">shopping_cart</span>
                                  <span>Order</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {visibleProductCount < searchResults.length && (
                      <div className="pt-3 pb-6 text-center">
                        <button
                          onClick={() => setVisibleProductCount(prev => prev + 12)}
                          className="px-6 py-3 bg-zinc-900 hover:bg-zinc-800 text-emerald-400 font-bold text-xs rounded-2xl border border-emerald-500/30 shadow-lg transition-all active:scale-95"
                        >
                          Load More Products
                        </button>
                      </div>
                      )}
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Categories Bar */}
        <div className="flex gap-3 overflow-x-auto hide-scrollbar pb-2 pt-1 px-1 touch-pan-y">
          {['All', 'Electronics', 'Textbooks', 'Dorm & Home', 'Fashion', 'Services', 'Handcrafts', 'Other'].map((category) => (
            <button
              key={category}
              onClick={() => {
                setSelectedCategory?.(category === 'All' ? 'All' : category);
                onNavigate('search', { category: category === 'All' ? 'All' : category });
              }}
              className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all shadow-sm ${
                (selectedCategory === category || (selectedCategory === 'All' && category === 'All'))
                  ? 'bg-emerald-600 text-white shadow-emerald-500/20'
                  : 'bg-zinc-900 text-zinc-300 border border-zinc-800 hover:bg-zinc-800 hover:text-zinc-100'
              }`}
            >
              {category}
            </button>
          ))}
        </div>
      </section>

      {/* 4. FEATURE DISCOVERY SYSTEM (EUS ECOSYSTEM EXPLORER) */}
      <section className="bg-zinc-950/70 border border-zinc-850 rounded-[30px] p-6 sm:p-8 space-y-6 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-850 pb-5">
          <div>
            <div className="inline-flex items-center gap-1.5 bg-emerald-500/10 text-emerald-400 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider mb-2 border border-emerald-500/20">
              <span className="material-symbols-outlined text-sm">explore</span>
              <span>EUS Feature Discovery Hub</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-white">Explore Everything in EUS NEXUS</h3>
            <p className="text-xs sm:text-sm text-zinc-400 font-medium mt-1">
              Categorized modules designed for university learning, community connection, and career growth.
            </p>
          </div>

          {/* Pillar Selector Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar bg-zinc-900/90 p-1.5 rounded-2xl border border-zinc-800 self-start sm:self-auto">
            {[
              { id: 'all', label: 'All Pillars' },
              { id: 'learn', label: '📚 Learn' },
              { id: 'connect', label: '💬 Connect' },
              { id: 'discover', label: '🛍️ Discover' },
              { id: 'grow', label: '🚀 Grow' },
            ].map((pillar) => (
              <button
                key={pillar.id}
                onClick={() => setActiveDiscoveryPillar(pillar.id as any)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                  activeDiscoveryPillar === pillar.id
                    ? 'bg-emerald-600 text-white shadow-md'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                }`}
              >
                {pillar.label}
              </button>
            ))}
          </div>
        </div>

        {/* Pillars Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredDiscoveryPillars.map((pillar) => (
            <div 
              key={pillar.category}
              className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-5 space-y-4 hover:border-zinc-700 transition-all flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center`}>
                    <span className="material-symbols-outlined text-xl">{pillar.icon}</span>
                  </div>
                  <div>
                    <h4 className="font-extrabold text-base text-zinc-100">{pillar.title}</h4>
                    <p className="text-[11px] text-zinc-400 font-medium">{pillar.tagline}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {pillar.items.map((item, idx) => (
                  <button
                    key={idx}
                    onClick={item.action}
                    className="p-3 rounded-xl bg-zinc-950/80 hover:bg-zinc-850 border border-zinc-800 hover:border-emerald-500/40 text-left transition-all group flex items-start gap-2.5"
                  >
                    <span className="material-symbols-outlined text-emerald-400 text-lg group-hover:scale-110 transition-transform mt-0.5">
                      {item.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-xs text-zinc-200 group-hover:text-white truncate">
                        {item.name}
                      </p>
                      <p className="text-[10px] text-zinc-400 line-clamp-1 mt-0.5">
                        {item.desc}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 5. AI-POWERED PERSONAL DASHBOARD & INTELLIGENCE WIDGETS */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Widget 1: Academic Progress */}
        <div className="bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950 border border-zinc-800 rounded-3xl p-6 space-y-4 shadow-xl flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-zinc-850 pb-3">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-emerald-400 text-xl">insights</span>
              <h4 className="font-extrabold text-base text-white">Academic Progress</h4>
            </div>
            <span className="text-[11px] font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
              Top 5%
            </span>
          </div>

          <div className="space-y-3">
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-zinc-400 font-medium">Semester CGPA Goal</span>
              <span className="text-2xl font-black text-white">3.85 <span className="text-xs font-normal text-zinc-500">/ 4.0</span></span>
            </div>
            
            <div className="w-full bg-zinc-800 h-2.5 rounded-full overflow-hidden p-0.5">
              <div className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full w-[88%] transition-all duration-1000" />
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
              <div className="bg-zinc-900 p-2.5 rounded-xl border border-zinc-800">
                <p className="text-[10px] text-zinc-500 font-bold uppercase">Enrolled Credits</p>
                <p className="font-extrabold text-zinc-200 text-sm mt-0.5">18 Credits</p>
              </div>
              <div className="bg-zinc-900 p-2.5 rounded-xl border border-zinc-800">
                <p className="text-[10px] text-zinc-500 font-bold uppercase">Coursework Done</p>
                <p className="font-extrabold text-emerald-400 text-sm mt-0.5">85% Complete</p>
              </div>
            </div>
          </div>

          <button 
            onClick={() => onNavigate('workspace')}
            className="w-full py-2.5 bg-zinc-900 hover:bg-zinc-800 text-emerald-400 border border-zinc-800 hover:border-emerald-500/30 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5"
          >
            <span>Open Academic Dashboard</span>
            <span className="material-symbols-outlined text-sm">arrow_forward</span>
          </button>
        </div>

        {/* Widget 2: Upcoming Deadlines & Schedule */}
        <div className="bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950 border border-zinc-800 rounded-3xl p-6 space-y-4 shadow-xl flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-zinc-850 pb-3">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-purple-400 text-xl">event_upcoming</span>
              <h4 className="font-extrabold text-base text-white">Upcoming Deadlines</h4>
            </div>
            <span className="text-[11px] font-bold text-purple-400 bg-purple-500/10 px-2.5 py-1 rounded-full border border-purple-500/20">
              3 Pending
            </span>
          </div>

          <div className="space-y-2.5">
            <div className="bg-zinc-900/80 p-3 rounded-xl border border-zinc-800 flex items-center justify-between">
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-zinc-200">CS301 Algorithm Report</p>
                <p className="text-[10px] text-purple-400 font-semibold">Due in 2 days • Block B Lab</p>
              </div>
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
            </div>

            <div className="bg-zinc-900/80 p-3 rounded-xl border border-zinc-800 flex items-center justify-between">
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-zinc-200">Math202 Midterm Exam</p>
                <p className="text-[10px] text-zinc-400">Next Mon 9:00 AM • Main Hall</p>
              </div>
              <span className="text-[10px] bg-purple-500/20 text-purple-300 px-2 py-0.5 rounded font-bold">Exam</span>
            </div>

            <div className="bg-zinc-900/80 p-3 rounded-xl border border-zinc-800 flex items-center justify-between">
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-zinc-200">Tech Guild Hackathon Demo</p>
                <p className="text-[10px] text-emerald-400">Friday 4:00 PM</p>
              </div>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded font-bold">Event</span>
            </div>
          </div>

          <button 
            onClick={() => onNavigate('workspace', { tab: 'productivity' })}
            className="w-full py-2.5 bg-zinc-900 hover:bg-zinc-800 text-purple-400 border border-zinc-800 hover:border-purple-500/30 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5"
          >
            <span>View Full Schedule</span>
            <span className="material-symbols-outlined text-sm">calendar_month</span>
          </button>
        </div>

        {/* Widget 3: AI Smart Suggestions & Mentor Match */}
        <div className="bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950 border border-zinc-800 rounded-3xl p-6 space-y-4 shadow-xl flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-zinc-850 pb-3">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-cyan-400 text-xl">auto_awesome</span>
              <h4 className="font-extrabold text-base text-white">Smart Recommendations</h4>
            </div>
            <span className="text-[11px] font-bold text-cyan-400 bg-cyan-500/10 px-2.5 py-1 rounded-full border border-cyan-500/20">
              Personalized
            </span>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="p-3 bg-zinc-900/80 border border-zinc-800 rounded-xl space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-cyan-300 flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">person_search</span>
                  Peer Mentor Match
                </span>
                <span className="text-[10px] text-zinc-500">Match 98%</span>
              </div>
              <p className="text-zinc-300 text-[11px]">Connect with Yosef Kebede for CS301 project guidance.</p>
            </div>

            <div className="p-3 bg-zinc-900/80 border border-zinc-800 rounded-xl space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-300 flex items-center gap-1">
                  <span className="material-symbols-outlined text-sm">local_mall</span>
                  Market Wishlist Deal
                </span>
                <span className="text-[10px] text-emerald-400 font-bold">-15% ETB</span>
              </div>
              <p className="text-zinc-300 text-[11px]">HP Spectre laptop price updated in campus market.</p>
            </div>
          </div>

          <button 
            onClick={() => onNavigate('workspace', { tab: 'study_partners' })}
            className="w-full py-2.5 bg-zinc-900 hover:bg-zinc-800 text-cyan-400 border border-zinc-800 hover:border-cyan-500/30 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5"
          >
            <span>Explore Peer Mentors</span>
            <span className="material-symbols-outlined text-sm">group</span>
          </button>
        </div>
      </section>

      {/* 6. CAMPUS PULSE STATS BAR */}
      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-zinc-950/60 border border-zinc-800 p-4.5 rounded-2xl flex items-center gap-3.5 shadow-sm">
          <span className="material-symbols-outlined text-emerald-400 bg-emerald-500/10 p-3 rounded-xl text-2xl">
            local_mall
          </span>
          <div>
            <p className="text-[11px] text-zinc-500 font-bold uppercase tracking-wider">Active Listings</p>
            <p className="text-xl font-black text-zinc-100">{products.length + 18}</p>
          </div>
        </div>

        <div className="bg-zinc-950/60 border border-zinc-800 p-4.5 rounded-2xl flex items-center gap-3.5 shadow-sm">
          <span className="material-symbols-outlined text-amber-400 bg-amber-500/10 p-3 rounded-xl text-2xl">
            workspace_premium
          </span>
          <div>
            <p className="text-[11px] text-zinc-500 font-bold uppercase tracking-wider">Top Tier Sellers</p>
            <p className="text-xl font-black text-zinc-100">14 Verified</p>
          </div>
        </div>

        <div className="bg-zinc-950/60 border border-zinc-800 p-4.5 rounded-2xl flex items-center gap-3.5 shadow-sm">
          <span className="material-symbols-outlined text-purple-400 bg-purple-500/10 p-3 rounded-xl text-2xl">
            groups_3
          </span>
          <div>
            <p className="text-[11px] text-zinc-500 font-bold uppercase tracking-wider">Student Guilds</p>
            <p className="text-xl font-black text-zinc-100">7 Active</p>
          </div>
        </div>

        <div className="bg-zinc-950/60 border border-zinc-800 p-4.5 rounded-2xl flex items-center gap-3.5 shadow-sm">
          <span className="material-symbols-outlined text-cyan-400 bg-cyan-500/10 p-3 rounded-xl text-2xl">
            handshake
          </span>
          <div>
            <p className="text-[11px] text-zinc-500 font-bold uppercase tracking-wider">Successful Trades</p>
            <p className="text-xl font-black text-zinc-100">430+ Handled</p>
          </div>
        </div>
      </section>

      {/* 7. PERSONALIZED FEED & CAMPUS UPDATES HUB */}
      <section className="bg-gradient-to-r from-emerald-950/30 via-zinc-950 to-teal-950/30 border border-emerald-500/30 rounded-3xl p-6 space-y-4 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-850 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-emerald-400 text-2xl">dynamic_feed</span>
            <div>
              <h3 className="font-extrabold text-lg sm:text-xl text-white">Live Campus Feed & Updates</h3>
              <p className="text-xs text-zinc-400 font-medium">Real-time university announcements, marketplace listings, and guild events</p>
            </div>
          </div>

          {/* Feed Filter Buttons */}
          <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar bg-zinc-900/90 p-1.5 rounded-2xl border border-zinc-800 self-start sm:self-auto">
            {[
              { id: 'all', label: 'All Updates' },
              { id: 'announcements', label: '📢 News' },
              { id: 'marketplace', label: '🛍️ Market' },
              { id: 'academic', label: '🎓 Academic' },
              { id: 'guilds', label: '🏆 Guilds' },
            ].map((ft) => (
              <button
                key={ft.id}
                onClick={() => setActiveFeedTab(ft.id as any)}
                className={`px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                  activeFeedTab === ft.id
                    ? 'bg-emerald-600 text-white shadow'
                    : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
                }`}
              >
                {ft.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          {filteredFeedItems.map((item) => (
            <div
              key={item.id}
              onClick={item.action}
              className="bg-zinc-950/90 hover:bg-zinc-900 border border-zinc-800 p-4 rounded-2xl cursor-pointer transition-all group space-y-2 flex flex-col justify-between"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${item.badgeColor}`}>
                    {item.badge}
                  </span>
                  <span className="text-[11px] text-zinc-400 font-medium">{item.date}</span>
                </div>

                <h4 className="text-sm font-bold text-zinc-100 group-hover:text-emerald-400 transition-colors line-clamp-1">
                  {item.title}
                </h4>

                <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                  {item.description}
                </p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-zinc-850 text-xs">
                <span className="text-[11px] font-semibold text-zinc-400">{item.subtitle}</span>
                <span className="text-emerald-400 font-bold flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                  <span>{item.actionLabel}</span>
                  <span className="material-symbols-outlined text-sm">arrow_forward</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 8. TRENDING SHORT CLIPS SECTION */}
      {homeReels.length > 0 && (
        <section className="section-spacing animate-slide-up">
          <div className="flex items-center justify-between px-1 mb-4">
            <div className="space-y-1">
              <h3 className="text-display-md text-white tracking-tight flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
                <span className="material-symbols-outlined text-rose-500 text-2xl">play_circle</span>
                Trending Short Clips
              </h3>
              <p className="text-[13px] text-zinc-500 font-medium tracking-wide uppercase">Vertical short video feed • Verified student creators</p>
            </div>

            <button
              onClick={() => {
                setActiveReelIndex(0);
                setIsReelsOpen(true);
              }}
              className="px-4 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 font-bold text-[11px] rounded-xl border border-rose-500/30 transition-all uppercase tracking-widest flex items-center gap-1.5"
            >
              <span>Watch All Clips</span>
              <span className="material-symbols-outlined text-[18px]">play_arrow</span>
            </button>
          </div>

          <div className="flex gap-4 overflow-x-auto pb-4 hide-scrollbar touch-pan-y">
            {homeReels.map((reel, idx) => (
              <div
                key={reel.id}
                onClick={() => {
                  setActiveReelIndex(idx);
                  setIsReelsOpen(true);
                }}
                className="w-36 sm:w-44 h-64 rounded-2xl bg-zinc-900 overflow-hidden shrink-0 cursor-pointer relative group border border-zinc-800 hover:border-emerald-500/50 transition-all shadow-xl hover:scale-[1.03]"
              >
                <img src={reel.thumbnailUrl} alt={reel.caption} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent flex flex-col justify-between p-3">
                  <span className="self-start px-2 py-0.5 rounded-md bg-black/60 text-white text-[10px] font-bold backdrop-blur-md">
                    {reel.category || 'Clip'}
                  </span>

                  <div>
                    <p className="text-white text-[12px] font-bold line-clamp-2 leading-tight group-hover:text-emerald-300 transition-colors">
                      {reel.caption}
                    </p>
                    <div className="flex items-center justify-between text-[11px] text-zinc-300 mt-1.5 font-mono">
                      <span>❤️ {reel.likesCount || 0}</span>
                      <span>👁️ {reel.viewsCount || 0}</span>
                    </div>
                  </div>
                </div>

                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40 backdrop-blur-[2px]">
                  <span className="w-12 h-12 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-lg text-2xl">
                    play_arrow
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 9. CAMPUS TRENDING MARKETPLACE PRODUCTS */}
      <section className="section-spacing animate-slide-up">
        <div className="flex justify-between items-end px-1 mb-6">
          <div className="space-y-1">
            <h3 className="text-display-md text-white tracking-tight flex items-center gap-3">
              <span className="w-3 h-3 rounded-full bg-emerald-500 shadow-[0_0_15px_rgba(16,185,129,0.6)]" />
              Campus Trending Items
            </h3>
            <p className="text-[13px] text-zinc-500 font-medium tracking-wide uppercase">Top student picks • Live Feed</p>
          </div>
          <button
            onClick={() => onNavigate('search')}
            className="group flex items-center gap-1.5 px-4 py-2 bg-zinc-900 hover:bg-emerald-500/10 text-emerald-400 hover:text-emerald-300 font-bold text-[11px] rounded-xl border border-zinc-800 hover:border-emerald-500/30 transition-all uppercase tracking-widest"
          >
            <span>Explore All</span>
            <span className="material-symbols-outlined text-[18px] group-hover:translate-x-0.5 transition-transform">arrow_forward</span>
          </button>
        </div>

        <div 
          className="flex overflow-x-auto hide-scrollbar gap-5 pb-6 -mx-4 px-4 md:mx-0 md:px-0 snap-x scroll-smooth touch-pan-y"
        >
          {trendingProducts.map((p, idx) => (
            <motion.div 
              key={p.id} 
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: idx * 0.1 }}
              className="min-w-[280px] md:min-w-[320px] snap-center"
            >
              <div className="relative group/card hover:-translate-y-1 transition-transform duration-300">
                <div className="absolute -top-2 -left-2 z-20 bg-amber-500 text-black font-black text-[10px] px-2 py-0.5 rounded-lg shadow-lg rotate-[-5deg] flex items-center gap-1 border border-amber-300">
                  <span className="material-symbols-outlined text-[12px]">local_fire_department</span>
                  #{idx + 1}
                </div>

                <ProductCard
                  product={p}
                  onClick={() => onSelectProduct(p)}
                  onQuickAction={() => onQuickOrder(p)}
                  onViewSellerProfile={onViewSellerProfile}
                />
              </div>
            </motion.div>
          ))}
          
          <div className="min-w-[180px] flex items-center justify-center snap-center pr-4">
             <button
               onClick={() => onNavigate('search')}
               className="w-full aspect-[3/4] flex flex-col items-center justify-center gap-3 bg-zinc-900/40 hover:bg-emerald-950/20 border-2 border-dashed border-zinc-800 hover:border-emerald-500/40 rounded-3xl transition-all group"
             >
               <div className="w-12 h-12 rounded-full bg-zinc-800 group-hover:bg-emerald-500 text-zinc-400 group-hover:text-black flex items-center justify-center transition-all">
                 <span className="material-symbols-outlined text-2xl">arrow_forward</span>
               </div>
               <span className="text-sm font-black text-zinc-500 group-hover:text-emerald-400">View More</span>
             </button>
          </div>
        </div>
      </section>

      {/* 10. ELITE STUDENT SELLERS LEADERBOARD */}
      <section className="bg-zinc-950/60 rounded-3xl border border-zinc-850 p-6 space-y-4 shadow-xl">
        <div className="flex justify-between items-center pb-2 border-b border-zinc-850">
          <div>
            <h3 className="font-extrabold text-base sm:text-lg text-zinc-100 flex items-center gap-2">
              <span className="material-symbols-outlined text-amber-400">workspace_premium</span>
              <span>Elite Campus Sellers & Creators</span>
            </h3>
            <p className="text-[12px] text-zinc-400 font-medium">Verified student entrepreneurs earning trust on campus</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {campusCelebritySellers.map((seller, index) => (
            <div 
              key={seller.sellerId}
              onClick={() => onViewSellerProfile?.(seller.sellerId)}
              className="flex items-center justify-between p-3.5 rounded-2xl bg-zinc-900/40 hover:bg-zinc-900 border border-zinc-800 hover:border-zinc-700 cursor-pointer transition-all group"
            >
              <div className="flex items-center gap-3.5">
                <span className={`text-[13px] font-extrabold w-5 text-center ${
                  index === 0 ? 'text-amber-400' : index === 1 ? 'text-zinc-300' : index === 2 ? 'text-amber-600' : 'text-zinc-500'
                }`}>
                  #{index + 1}
                </span>

                <img
                  src={seller.avatar}
                  alt={seller.sellerName}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 object-cover rounded-full border border-zinc-700 group-hover:scale-105 transition-transform"
                />

                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="font-bold text-zinc-200 text-[14px] group-hover:text-emerald-400 transition-colors">
                      {seller.sellerName}
                    </p>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                      seller.sellerRank === 'Diamond' 
                        ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/20' 
                        : seller.sellerRank === 'Gold' 
                        ? 'bg-amber-500/15 text-amber-300 border border-amber-500/20' 
                        : 'bg-zinc-800 text-zinc-300 border border-zinc-700'
                    }`}>
                      {seller.sellerRank}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 font-medium">{seller.specialization}</p>
                </div>
              </div>

              <div className="text-right">
                <div className="flex items-center justify-end text-amber-400 text-xs font-bold gap-0.5">
                  <span className="material-symbols-outlined text-[13px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                  <span>{seller.rating.toFixed(1)}</span>
                </div>
                <p className="text-[10px] text-zinc-500 font-semibold">{seller.listingsCount} active listings</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 11. DORM GIGS & STUDENT-TO-STUDENT SERVICES */}
      <section className="space-y-4">
        <div className="flex justify-between items-center">
          <div>
            <h3 className="font-extrabold text-[20px] text-zinc-100">Student Services & Gigs</h3>
            <p className="text-[13px] text-zinc-400 font-medium">Academic, delivery, and daily convenience services provided by peer students.</p>
          </div>
          <button 
            onClick={() => onNavigate('services')}
            className="text-[12px] font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 bg-emerald-500/10 px-3 py-1.5 rounded-lg border border-emerald-500/20"
          >
            Explore Services <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
          </button>
        </div>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-zinc-950/60 border border-zinc-800 rounded-2xl p-5 space-y-4 hover:border-zinc-700 transition-colors">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center">
              <span className="material-symbols-outlined text-purple-400">school</span>
            </div>
            <div>
              <h4 className="font-bold text-zinc-200">Academic Tutoring</h4>
              <p className="text-[11px] text-zinc-400 mt-1">Get help with Calculus, Programming, Physics, and more from top seniors.</p>
            </div>
          </div>
          
          <div className="bg-zinc-950/60 border border-zinc-800 rounded-2xl p-5 space-y-4 hover:border-zinc-700 transition-colors">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
              <span className="material-symbols-outlined text-amber-400">local_shipping</span>
            </div>
            <div>
              <h4 className="font-bold text-zinc-200">Campus Delivery</h4>
              <p className="text-[11px] text-zinc-400 mt-1">Food, groceries, or packages delivered straight to your dorm room.</p>
            </div>
          </div>
          
          <div className="bg-zinc-950/60 border border-zinc-800 rounded-2xl p-5 space-y-4 hover:border-zinc-700 transition-colors">
            <div className="w-10 h-10 rounded-xl bg-sky-500/10 flex items-center justify-center">
              <span className="material-symbols-outlined text-sky-400">design_services</span>
            </div>
            <div>
              <h4 className="font-bold text-zinc-200">Digital & Creative</h4>
              <p className="text-[11px] text-zinc-400 mt-1">Logo design, essay typing, video editing, and technical support.</p>
            </div>
          </div>
          
          <div className="bg-emerald-900/20 border border-emerald-500/30 rounded-2xl p-5 space-y-4 flex flex-col justify-center items-center text-center">
             <h4 className="font-black text-emerald-400 text-lg">Earn With Nexus</h4>
             <p className="text-[11px] text-emerald-400/80">Apply as a provider and start earning.</p>
             <button onClick={() => onNavigate('services')} className="mt-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition-all">Become Provider</button>
          </div>
        </div>
      </section>

      {/* 12. NEW ARRIVALS GRID */}
      <section className="space-y-4 pb-10">
        <div className="flex justify-between items-center">
          <h3 className="font-bold text-[22px] text-zinc-100">New Marketplace Arrivals</h3>
          <span className="text-[12px] text-zinc-400">{newArrivals.length} items available</span>
        </div>

        {newArrivals.length === 0 ? (
          <div className="bg-zinc-950 rounded-xl p-8 text-center text-zinc-400 border border-zinc-800">
            <p>No products found.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {newArrivals.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                onClick={() => onSelectProduct(p)}
                onQuickAction={() => onQuickOrder(p)}
                onViewSellerProfile={onViewSellerProfile}
              />
            ))}
          </div>
        )}
      </section>

      {/* 13. FLOATING CAMERA ACTION BUTTON (FAB) */}
      <button
        onClick={() => {
          if (currentUser) onNavigate('sell');
          else onOpenAuth?.();
        }}
        className="fixed bottom-20 right-4 md:bottom-8 md:right-8 w-14 h-14 bg-emerald-600 hover:bg-emerald-500 text-white rounded-full shadow-2xl flex items-center justify-center hover:scale-105 transition-transform z-40 emerald-glow"
        title="Snap Product Image & List"
      >
        <span
          className="material-symbols-outlined text-[28px]"
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          photo_camera
        </span>
      </button>

      {/* Clips Player Modal */}
      {isReelsOpen && (
        <ClipsFeed
          reels={homeReels}
          initialIndex={activeReelIndex}
          currentUser={currentUser}
          onClose={() => setIsReelsOpen(false)}
          onOpenAuth={onOpenAuth}
          onViewProfile={(userId) => {
            setIsReelsOpen(false);
            onViewSellerProfile?.(userId);
          }}
          onReelsUpdate={() => {
            api.getReels().then((data) => {
              if (Array.isArray(data)) setHomeReels(data as Reel[]);
            });
          }}
        />
      )}
    </div>
  );
};
