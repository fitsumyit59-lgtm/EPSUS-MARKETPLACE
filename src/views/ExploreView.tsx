import React, { useState, useMemo, useEffect } from 'react';
import { useModalScrollLock } from '../hooks/useModalScrollLock';
import { useScrollRestoration } from '../hooks/useScrollRestoration';
import { saveViewState, getViewState } from '../services/navigationState';
import { Product, ProductCategory, SellerRankTier, User } from '../types';
import { ProductCard } from '../components/ProductCard';
import { VerifiedBadge } from '../components/VerifiedBadge';
import { ProductQuickViewModal } from '../components/ProductQuickViewModal';
import { ProductCompareModal } from '../components/ProductCompareModal';
import { api } from '../services/api';

interface ExploreViewProps {
  currentUser: User | null;
  products: Product[];
  onSelectProduct: (product: Product) => void;
  onNavigate: (view: string) => void;
  onQuickOrder: (product: Product) => void;
  onViewSellerProfile?: (sellerId: string) => void;
  onOpenAuth: () => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedCategory: string;
  setSelectedCategory: (category: any) => void;
}

const CATEGORIES: { name: ProductCategory | 'All'; icon: string }[] = [
  { name: 'All', icon: 'grid_view' },
  { name: 'Electronics', icon: 'laptop_mac' },
  { name: 'Education', icon: 'school' },
  { name: 'Fashion', icon: 'checkroom' },
  { name: 'Food & Drinks', icon: 'fastfood' },
  { name: 'Services', icon: 'handyman' },
  { name: 'Books', icon: 'menu_book' },
  { name: 'Stationery', icon: 'edit' },
  { name: 'Other', icon: 'category' },
];

const DORM_BLOCKS = ['All', 'Block A', 'Block B', 'Block C', 'Block D', 'Main HQ'];
const CONDITIONS = ['All', 'Brand New', 'Like New', 'Good', 'Fair'];
const POPULAR_SEARCH_TAGS = ['#Calculators', '#Textbooks', '#Laptops', '#DormFurniture', '#Nike', '#Headphones', '#Stationery'];

export const ExploreView: React.FC<ExploreViewProps> = ({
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
}) => {
  useScrollRestoration('search');

  const savedFilters = useMemo(() => getViewState('explore_filters', {}), []);

  const [selectedRank, setSelectedRank] = useState<SellerRankTier | 'All'>(savedFilters.selectedRank || 'All');
  const [selectedBlock, setSelectedBlock] = useState<string>(savedFilters.selectedBlock || 'All');
  const [selectedCondition, setSelectedCondition] = useState<string>(savedFilters.selectedCondition || 'All');
  const [selectedAvailability, setSelectedAvailability] = useState<string>(savedFilters.selectedAvailability || 'All');
  const [verifiedOnly, setVerifiedOnly] = useState<boolean>(savedFilters.verifiedOnly || false);
  const [negotiableOnly, setNegotiableOnly] = useState<boolean>(savedFilters.negotiableOnly || false);
  const [minPrice, setMinPrice] = useState<number | ''>(savedFilters.minPrice ?? '');
  const [maxPrice, setMaxPrice] = useState<number | ''>(savedFilters.maxPrice ?? '');
  const [sortBy, setSortBy] = useState<'relevance' | 'price-asc' | 'price-desc' | 'newest' | 'seller-rank'>(savedFilters.sortBy || 'relevance');
  const [viewLayout, setViewLayout] = useState<'grid' | 'dense' | 'list'>(savedFilters.viewLayout || 'grid');
  const [activeTab, setActiveTab] = useState<'all' | 'deals' | 'wishlist' | 'recent' | 'storefronts'>(savedFilters.activeTab || 'all');

  useEffect(() => {
    saveViewState('explore_filters', {
      selectedRank,
      selectedBlock,
      selectedCondition,
      selectedAvailability,
      verifiedOnly,
      negotiableOnly,
      minPrice,
      maxPrice,
      sortBy,
      viewLayout,
      activeTab,
    });
  }, [selectedRank, selectedBlock, selectedCondition, selectedAvailability, verifiedOnly, negotiableOnly, minPrice, maxPrice, sortBy, viewLayout, activeTab]);

  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [compareProductIds, setCompareProductIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [sellerStorefrontId, setSellerStorefrontId] = useState<string | null>(null);

  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('euss_wishlist_ids');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('euss_recently_viewed_ids');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useModalScrollLock(showMobileFilters || !!quickViewProduct || showCompareModal || !!sellerStorefrontId);

  const toggleWishlist = (e?: React.MouseEvent, productId?: string) => {
    if (e) e.stopPropagation();
    if (!productId) return;
    setWishlistIds((prev) => {
      const updated = prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId];
      localStorage.setItem('euss_wishlist_ids', JSON.stringify(updated));
      return updated;
    });
  };

  const toggleCompare = (e: React.MouseEvent, product: Product) => {
    e.stopPropagation();
    setCompareProductIds((prev) => {
      if (prev.includes(product.id)) {
        return prev.filter((id) => id !== product.id);
      } else {
        if (prev.length >= 4) {
          alert('You can compare up to 4 items at a time.');
          return prev;
        }
        return [...prev, product.id];
      }
    });
  };

  const handleSelectProductWithRecent = (product: Product) => {
    setRecentlyViewedIds((prev) => {
      const filtered = prev.filter((id) => id !== product.id);
      const updated = [product.id, ...filtered].slice(0, 10);
      localStorage.setItem('euss_recently_viewed_ids', JSON.stringify(updated));
      return updated;
    });
    onSelectProduct(product);
  };

  // Filter & Sort
  const filteredProducts = useMemo(() => {
    let result = products.filter((p) => {
      if (!p) return false;
      if (activeTab === 'wishlist' && !wishlistIds.includes(p.id)) return false;
      if (activeTab === 'recent' && !recentlyViewedIds.includes(p.id)) return false;
      if (activeTab === 'deals' && !p.negotiable && p.price > 1000) return false;

      if (selectedCategory !== 'All' && p.category.toLowerCase() !== selectedCategory.toLowerCase()) {
        return false;
      }
      if (selectedCondition !== 'All' && p.condition !== selectedCondition) {
        return false;
      }
      if (selectedAvailability !== 'All' && p.availability !== selectedAvailability) {
        return false;
      }
      if (searchQuery?.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const matchesName = p.name.toLowerCase().includes(q);
        const matchesDesc = p.description.toLowerCase().includes(q);
        const matchesSeller = p.sellerName.toLowerCase().includes(q);
        const matchesCategory = p.category.toLowerCase().includes(q);
        const matchesTags = p.tags ? p.tags.some((t) => t.toLowerCase().includes(q)) : false;
        if (!matchesName && !matchesDesc && !matchesSeller && !matchesCategory && !matchesTags) return false;
      }
      if (selectedRank !== 'All' && p.sellerRank !== selectedRank) return false;
      if (selectedBlock !== 'All' && !p.dormLocation.toLowerCase().includes(selectedBlock.toLowerCase())) return false;
      if (verifiedOnly && !p.sellerVerified) return false;
      if (negotiableOnly && !p.negotiable) return false;
      if (minPrice !== '' && p.price < Number(minPrice)) return false;
      if (maxPrice !== '' && p.price > Number(maxPrice)) return false;

      return true;
    });

    return result.sort((a, b) => {
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'price-desc') return b.price - a.price;
      if (sortBy === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sortBy === 'seller-rank') {
        const ranks: Record<string, number> = { Diamond: 5, Gold: 4, Silver: 3, Bronze: 2, 'EUS Member': 1 };
        return (ranks[b.sellerRank] || 0) - (ranks[a.sellerRank] || 0);
      }
      return 0;
    });
  }, [
    products,
    activeTab,
    wishlistIds,
    recentlyViewedIds,
    searchQuery,
    selectedCategory,
    selectedCondition,
    selectedAvailability,
    selectedRank,
    selectedBlock,
    verifiedOnly,
    negotiableOnly,
    minPrice,
    maxPrice,
    sortBy,
  ]);

  // Unique Sellers for Storefronts tab
  const uniqueSellers = useMemo(() => {
    const map = new Map<string, { id: string; name: string; avatar: string; rank: SellerRankTier; count: number }>();
    products.forEach((p) => {
      if (!p || !p.sellerId) return;
      if (!map.has(p.sellerId)) {
        map.set(p.sellerId, {
          id: p.sellerId,
          name: p.sellerName,
          avatar: p.sellerAvatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=100&q=80',
          rank: p.sellerRank || 'EUS Member',
          count: 1,
        });
      } else {
        const existing = map.get(p.sellerId)!;
        existing.count += 1;
      }
    });
    return Array.from(map.values());
  }, [products]);

  const compareProductsList = useMemo(() => {
    return products.filter((p) => p && compareProductIds.includes(p.id));
  }, [products, compareProductIds]);

  return (
    <div className="space-y-6 pb-24 md:pb-8 max-w-7xl mx-auto text-zinc-100 animate-fade-in">
      {/* FLAGSHIP HERO BANNER */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-zinc-950 via-emerald-950/60 to-zinc-950 p-6 sm:p-8 border border-emerald-500/30 shadow-2xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[11px] font-black uppercase tracking-widest">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Campus Trade Marketplace • 2026-2027 Flagship Edition</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
              Buy, Sell & Trade with Verified Campus Peers
            </h1>
            <p className="text-[13px] sm:text-[14px] text-zinc-300 leading-relaxed font-medium">
              Discover dorm items, textbooks, gadgets, services, and student deals with instant campus delivery and escrow verification.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={() => onNavigate('sell')}
              className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-2xl text-[14px] shadow-lg emerald-glow transition-all active-press flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[20px]">add_circle</span>
              <span>Post New Listing</span>
            </button>
          </div>
        </div>
      </div>

      {/* SMART SEARCH & POPULAR CHIPS */}
      <div className="space-y-3">
        <div className="relative flex items-center">
          <span className="material-symbols-outlined absolute left-4 text-emerald-400 text-[22px]">search</span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search calculators, laptops, textbooks, dorm furniture..."
            className="w-full bg-zinc-950 border border-zinc-800 focus:border-emerald-500 rounded-2xl pl-12 pr-12 py-3.5 text-[14px] text-white outline-none shadow-sm transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-4 text-zinc-400 hover:text-white p-1 rounded-full bg-zinc-900"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          )}
        </div>

        {/* Popular Tags */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
          <span className="text-[11px] font-black uppercase tracking-wider text-zinc-500 shrink-0">Popular:</span>
          {POPULAR_SEARCH_TAGS.map((tag) => (
            <button
              key={tag}
              onClick={() => setSearchQuery(tag.replace('#', ''))}
              className="px-3 py-1 bg-zinc-900/80 hover:bg-zinc-800 border border-zinc-800 hover:border-emerald-500/40 rounded-xl text-[12px] font-semibold text-zinc-300 shrink-0 transition-all"
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      {/* MULTI-TAB NAVIGATION */}
      <div className="flex border-b border-zinc-800 gap-2 sm:gap-4 overflow-x-auto no-scrollbar pt-2">
        {[
          { id: 'all', label: `All Campus Items (${products.length})`, icon: 'storefront' },
          { id: 'deals', label: 'Flash Deals', icon: 'bolt' },
          { id: 'wishlist', label: `Saved Wishlist (${wishlistIds.length})`, icon: 'favorite' },
          { id: 'recent', label: `Recently Viewed (${recentlyViewedIds.length})`, icon: 'history' },
          { id: 'storefronts', label: `Top Sellers (${uniqueSellers.length})`, icon: 'store' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`pb-3 font-extrabold text-[13px] sm:text-[14px] flex items-center gap-2 relative transition-all whitespace-nowrap px-1 ${
              activeTab === tab.id ? 'text-emerald-400 border-b-2 border-emerald-400' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">{tab.icon}</span>
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* CATEGORY SELECTOR SLIDER */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2 pt-1">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.name}
            onClick={() => setSelectedCategory(cat.name)}
            className={`px-4 py-2.5 rounded-2xl font-extrabold text-[13px] flex items-center gap-2 shrink-0 transition-all ${
              selectedCategory === cat.name
                ? 'bg-emerald-600 text-white shadow-md emerald-glow'
                : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:border-zinc-700 hover:text-zinc-200'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">{cat.icon}</span>
            <span>{cat.name}</span>
          </button>
        ))}
      </div>

      {/* TOOLBAR: VIEW LAYOUT, FILTERS & SORT */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4 bg-zinc-950 p-4 rounded-2xl border border-zinc-800">
        <div className="flex items-center gap-3">
          <p className="text-[13px] font-bold text-zinc-400">
            Showing <span className="text-white font-black">{filteredProducts.length}</span> campus listings
          </p>

          <button
            onClick={() => setShowMobileFilters(!showMobileFilters)}
            className="px-3 py-1.5 bg-zinc-900 border border-zinc-800 hover:border-emerald-500/40 text-zinc-300 rounded-xl text-[12px] font-bold flex items-center gap-1.5 transition-all"
          >
            <span className="material-symbols-outlined text-[16px] text-emerald-400">tune</span>
            <span>Filters</span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          {/* View Mode Toggle Buttons */}
          <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800">
            <button
              onClick={() => setViewLayout('grid')}
              className={`p-1.5 rounded-lg transition-colors ${viewLayout === 'grid' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-white'}`}
              title="Grid View"
            >
              <span className="material-symbols-outlined text-[18px]">grid_view</span>
            </button>
            <button
              onClick={() => setViewLayout('dense')}
              className={`p-1.5 rounded-lg transition-colors ${viewLayout === 'dense' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-white'}`}
              title="Dense Grid"
            >
              <span className="material-symbols-outlined text-[18px]">view_comfy</span>
            </button>
            <button
              onClick={() => setViewLayout('list')}
              className={`p-1.5 rounded-lg transition-colors ${viewLayout === 'list' ? 'bg-emerald-600 text-white' : 'text-zinc-400 hover:text-white'}`}
              title="List View"
            >
              <span className="material-symbols-outlined text-[18px]">view_list</span>
            </button>
          </div>

          {/* Sort By Select */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="bg-zinc-900 border border-zinc-800 text-zinc-200 text-[12px] font-bold rounded-xl px-3 py-2 outline-none focus:border-emerald-500"
          >
            <option value="relevance">Sort: Most Relevant</option>
            <option value="newest">Sort: Newly Listed</option>
            <option value="price-asc">Sort: Price Low to High</option>
            <option value="price-desc">Sort: Price High to Low</option>
            <option value="seller-rank">Sort: Top Seller Rank</option>
          </select>
        </div>
      </div>

      {/* FILTER PANEL (EXPANDABLE) */}
      {showMobileFilters && (
        <div className="bg-zinc-950 p-5 rounded-2xl border border-zinc-800 space-y-4 animate-fade-in">
          <div className="flex justify-between items-center pb-2 border-b border-zinc-800">
            <h3 className="font-extrabold text-[15px] text-white">Refine Campus Search</h3>
            <button onClick={() => setShowMobileFilters(false)} className="text-zinc-400 hover:text-white text-[12px] font-bold">
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-[13px]">
            <div>
              <label className="block text-zinc-400 font-bold mb-1">Dorm Location</label>
              <select
                value={selectedBlock}
                onChange={(e) => setSelectedBlock(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white outline-none"
              >
                {DORM_BLOCKS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-zinc-400 font-bold mb-1">Item Condition</label>
              <select
                value={selectedCondition}
                onChange={(e) => setSelectedCondition(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white outline-none"
              >
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-zinc-400 font-bold mb-1">Price Range (ETB)</label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value ? Number(e.target.value) : '')}
                  placeholder="Min"
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-2 text-white"
                />
                <span className="text-zinc-500">-</span>
                <input
                  type="number"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value ? Number(e.target.value) : '')}
                  placeholder="Max"
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-2 text-white"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STOREFRONTS TAB VIEW */}
      {activeTab === 'storefronts' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {uniqueSellers.map((seller) => (
            <div key={seller.id} className="bg-zinc-950 p-5 rounded-2xl border border-zinc-800 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <img src={seller.avatar} alt={seller.name} className="w-12 h-12 rounded-full object-cover border border-zinc-700" />
                <div>
                  <h4 className="font-extrabold text-white text-[15px]">{seller.name}</h4>
                  <VerifiedBadge rank={seller.rank} size="sm" />
                  <p className="text-[12px] text-zinc-400 font-medium mt-0.5">{seller.count} Active Listings</p>
                </div>
              </div>

              <button
                onClick={() => onViewSellerProfile?.(seller.id)}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[12px] rounded-xl transition-all shadow-sm"
              >
                Storefront
              </button>
            </div>
          ))}
        </div>
      ) : (
        /* PRODUCT LISTINGS GRID */
        <div>
          {filteredProducts.length === 0 ? (
            <div className="py-20 text-center bg-zinc-950 rounded-3xl border border-zinc-800 space-y-3 p-8">
              <span className="material-symbols-outlined text-[48px] text-zinc-600">search_off</span>
              <h3 className="font-extrabold text-xl text-white">No Matching Campus Items Found</h3>
              <p className="text-[13px] text-zinc-400 max-w-md mx-auto">
                Try clearing search filters or switching category to discover active items listed by students.
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                  setSelectedBlock('All');
                  setSelectedCondition('All');
                }}
                className="px-5 py-2.5 bg-emerald-600 text-white font-bold text-[13px] rounded-xl"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div
              className={
                viewLayout === 'list'
                  ? 'space-y-4'
                  : viewLayout === 'dense'
                  ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4'
                  : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5'
              }
            >
              {filteredProducts.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  viewLayout={viewLayout}
                  onClick={() => handleSelectProductWithRecent(p)}
                  onQuickAction={() => onQuickOrder(p)}
                  onViewSellerProfile={onViewSellerProfile}
                  isWishlisted={wishlistIds.includes(p.id)}
                  onWishlistToggle={toggleWishlist}
                  isCompared={compareProductIds.includes(p.id)}
                  onCompareToggle={toggleCompare}
                  onQuickView={(e, prod) => setQuickViewProduct(prod)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* FLOATING COMPARE BAR */}
      {compareProductIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-zinc-950/90 backdrop-blur-md border border-emerald-500/40 p-4 rounded-2xl shadow-2xl flex items-center gap-4">
          <span className="text-[13px] font-extrabold text-white">
            Comparing <span className="text-emerald-400 font-mono">{compareProductIds.length}</span> Items
          </span>
          <button
            onClick={() => setShowCompareModal(true)}
            className="px-4 py-2 bg-emerald-600 text-white font-extrabold text-[12px] rounded-xl shadow-md"
          >
            Compare Now →
          </button>
          <button onClick={() => setCompareProductIds([])} className="text-zinc-400 hover:text-white text-[12px] font-bold">
            Clear
          </button>
        </div>
      )}

      {/* QUICK VIEW MODAL */}
      <ProductQuickViewModal
        product={quickViewProduct}
        isOpen={!!quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onSelectFullProduct={handleSelectProductWithRecent}
        onStartChat={(p) => {
          setQuickViewProduct(null);
          onNavigate('chat');
        }}
        onOrderNow={(p) => {
          setQuickViewProduct(null);
          onQuickOrder(p);
        }}
        onViewSellerProfile={onViewSellerProfile}
        isWishlisted={quickViewProduct ? wishlistIds.includes(quickViewProduct.id) : false}
        onToggleWishlist={(id) => toggleWishlist(undefined, id)}
      />

      {/* COMPARE MODAL */}
      <ProductCompareModal
        products={compareProductsList}
        isOpen={showCompareModal}
        onClose={() => setShowCompareModal(false)}
        onRemoveItem={(id) => setCompareProductIds((prev) => prev.filter((i) => i !== id))}
        onClearAll={() => setCompareProductIds([])}
        onSelectProduct={handleSelectProductWithRecent}
        onOrderNow={onQuickOrder}
      />
    </div>
  );
};
