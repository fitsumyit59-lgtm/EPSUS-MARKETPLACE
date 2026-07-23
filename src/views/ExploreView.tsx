import React, { useState, useMemo } from 'react';
import { Product, ProductCategory, SellerRankTier } from '../types';
import { ProductCard } from '../components/ProductCard';
import { VerifiedBadge } from '../components/VerifiedBadge';

interface ExploreViewProps {
  products: Product[];
  onSelectProduct: (product: Product) => void;
  onNavigate: (view: string) => void;
  onQuickOrder: (product: Product) => void;
  onViewSellerProfile?: (sellerId: string) => void;
}

const CATEGORIES: { name: ProductCategory | 'All'; icon: string; count?: number }[] = [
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

export const ExploreView: React.FC<ExploreViewProps> = ({
  products,
  onSelectProduct,
  onNavigate,
  onQuickOrder,
  onViewSellerProfile,
}) => {
  // Search & Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'All'>('All');
  const [selectedRank, setSelectedRank] = useState<SellerRankTier | 'All'>('All');
  const [selectedBlock, setSelectedBlock] = useState<string>('All');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [negotiableOnly, setNegotiableOnly] = useState(false);
  const [minPrice, setMinPrice] = useState<number | ''>('');
  const [maxPrice, setMaxPrice] = useState<number | ''>('');
  const [sortBy, setSortBy] = useState<'relevance' | 'price-asc' | 'price-desc' | 'newest'>('relevance');
  const [viewLayout, setViewLayout] = useState<'grid' | 'list'>('grid');
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Filtered and Sorted Products
  const filteredProducts = useMemo(() => {
    let result = products.filter((p) => {
      // Category match
      if (selectedCategory !== 'All' && p.category.toLowerCase() !== selectedCategory.toLowerCase()) {
        return false;
      }
      // Search query match
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const matchesName = p.name.toLowerCase().includes(q);
        const matchesDesc = p.description.toLowerCase().includes(q);
        const matchesSeller = p.sellerName.toLowerCase().includes(q);
        const matchesTags = p.tags.some((t) => t.toLowerCase().includes(q));
        if (!matchesName && !matchesDesc && !matchesSeller && !matchesTags) return false;
      }
      // Seller rank match
      if (selectedRank !== 'All' && p.sellerRank !== selectedRank) {
        return false;
      }
      // Dorm block match
      if (selectedBlock !== 'All' && !p.dormLocation.toLowerCase().includes(selectedBlock.toLowerCase())) {
        return false;
      }
      // Verified only
      if (verifiedOnly && !p.sellerVerified) {
        return false;
      }
      // Negotiable only
      if (negotiableOnly && !p.negotiable) {
        return false;
      }
      // Price range
      if (minPrice !== '' && p.price < Number(minPrice)) return false;
      if (maxPrice !== '' && p.price > Number(maxPrice)) return false;

      return true;
    });

    // Sorting
    return result.sort((a, b) => {
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'price-desc') return b.price - a.price;
      if (sortBy === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      return 0; // relevance / default order
    });
  }, [
    products,
    searchQuery,
    selectedCategory,
    selectedRank,
    selectedBlock,
    verifiedOnly,
    negotiableOnly,
    minPrice,
    maxPrice,
    sortBy,
  ]);

  const activeFilterCount =
    (selectedCategory !== 'All' ? 1 : 0) +
    (selectedRank !== 'All' ? 1 : 0) +
    (selectedBlock !== 'All' ? 1 : 0) +
    (verifiedOnly ? 1 : 0) +
    (negotiableOnly ? 1 : 0) +
    (minPrice !== '' ? 1 : 0) +
    (maxPrice !== '' ? 1 : 0);

  const clearAllFilters = () => {
    setSelectedCategory('All');
    setSelectedRank('All');
    setSelectedBlock('All');
    setVerifiedOnly(false);
    setNegotiableOnly(false);
    setMinPrice('');
    setMaxPrice('');
    setSearchQuery('');
  };

  return (
    <div className="space-y-6 pb-20 md:pb-8 animate-fade-in text-zinc-100">
      {/* Top Banner & Header */}
      <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6 md:p-8 space-y-4 shadow-level-1 relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 rounded-full text-[12px] font-bold mb-2">
              <span className="material-symbols-outlined text-[16px]">explore</span>
              <span>EPSUS Marketplace Explorer</span>
            </div>
            <h1 className="text-[26px] md:text-[32px] font-bold text-zinc-100">
              Explore & Filter Campus Listings
            </h1>
            <p className="text-[14px] text-zinc-400 max-w-xl">
              Browse through verified dorm items, textbooks, electronics, and services with multi-faceted search filters and dorm block locations.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onNavigate('sell')}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[14px] rounded-xl transition-all shadow-md flex items-center gap-2 shrink-0"
            >
              <span className="material-symbols-outlined text-[20px]">add_a_photo</span>
              <span>Post New Listing</span>
            </button>
          </div>
        </div>

        {/* Global Search Bar */}
        <div className="relative group w-full pt-2">
          <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 group-focus-within:text-emerald-400 text-[22px] transition-colors">
            search
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by keywords, model, seller name, or tags (e.g. iPhone, Calculator, Room 204)..."
            className="w-full h-14 pl-12 pr-10 bg-zinc-900/90 border border-zinc-700/80 rounded-2xl text-[16px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all shadow-inner"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Filter & Results Layout */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Desktop Filter Sidebar */}
        <aside className="hidden lg:block w-72 shrink-0 space-y-6 bg-zinc-950 border border-zinc-800 rounded-2xl p-5 shadow-level-1 sticky top-20">
          <div className="flex justify-between items-center pb-3 border-b border-zinc-800">
            <div className="flex items-center gap-2 font-bold text-[16px] text-zinc-100">
              <span className="material-symbols-outlined text-emerald-400 text-[20px]">filter_alt</span>
              <span>Filter Marketplace</span>
            </div>
            {activeFilterCount > 0 && (
              <button
                onClick={clearAllFilters}
                className="text-[12px] font-bold text-rose-400 hover:underline"
              >
                Reset ({activeFilterCount})
              </button>
            )}
          </div>

          {/* Category Filter */}
          <div className="space-y-2">
            <label className="text-[12px] uppercase font-extrabold text-zinc-400 tracking-wider">
              Category
            </label>
            <div className="space-y-1 max-h-48 overflow-y-auto hide-scrollbar pr-1">
              {CATEGORIES.map((cat) => {
                const count = products.filter(
                  (p) => cat.name === 'All' || p.category.toLowerCase() === cat.name.toLowerCase()
                ).length;

                const isSelected = selectedCategory === cat.name;

                return (
                  <button
                    key={cat.name}
                    onClick={() => setSelectedCategory(cat.name)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-semibold transition-all ${
                      isSelected
                        ? 'bg-emerald-600 text-white font-bold shadow-sm'
                        : 'text-zinc-400 hover:bg-zinc-800/80 hover:text-zinc-200'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[18px]">{cat.icon}</span>
                      <span>{cat.name}</span>
                    </div>
                    <span
                      className={`text-[11px] px-2 py-0.5 rounded-full ${
                        isSelected ? 'bg-emerald-800 text-emerald-100' : 'bg-zinc-800 text-zinc-400'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Seller Rank Filter */}
          <div className="space-y-2 pt-2 border-t border-zinc-800">
            <label className="text-[12px] uppercase font-extrabold text-zinc-400 tracking-wider">
              Seller Verified Rank
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {(['All', 'Diamond', 'Gold', 'Silver', 'Bronze'] as const).map((rank) => (
                <button
                  key={rank}
                  onClick={() => setSelectedRank(rank)}
                  className={`px-3 py-1.5 rounded-xl text-[12px] font-bold transition-all ${
                    selectedRank === rank
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {rank}
                </button>
              ))}
            </div>
          </div>

          {/* Dorm Location Filter */}
          <div className="space-y-2 pt-2 border-t border-zinc-800">
            <label className="text-[12px] uppercase font-extrabold text-zinc-400 tracking-wider">
              Dorm Location Block
            </label>
            <select
              value={selectedBlock}
              onChange={(e) => setSelectedBlock(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-[13px] text-zinc-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {DORM_BLOCKS.map((b) => (
                <option key={b} value={b}>
                  {b === 'All' ? 'All Campus Blocks' : b}
                </option>
              ))}
            </select>
          </div>

          {/* Price Range */}
          <div className="space-y-2 pt-2 border-t border-zinc-800">
            <label className="text-[12px] uppercase font-extrabold text-zinc-400 tracking-wider">
              Price Range (ETB)
            </label>
            <div className="flex gap-2 items-center">
              <input
                type="number"
                placeholder="Min"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value ? Number(e.target.value) : '')}
                className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-1.5 text-[13px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
              <span className="text-zinc-500 text-[12px]">-</span>
              <input
                type="number"
                placeholder="Max"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value ? Number(e.target.value) : '')}
                className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-1.5 text-[13px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Checkbox Toggles */}
          <div className="space-y-2 pt-2 border-t border-zinc-800">
            <label className="flex items-center gap-2 cursor-pointer text-[13px] text-zinc-300 font-semibold">
              <input
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => setVerifiedOnly(e.target.checked)}
                className="w-4 h-4 accent-emerald-500 rounded"
              />
              <span>Verified Sellers Only</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer text-[13px] text-zinc-300 font-semibold">
              <input
                type="checkbox"
                checked={negotiableOnly}
                onChange={(e) => setNegotiableOnly(e.target.checked)}
                className="w-4 h-4 accent-emerald-500 rounded"
              />
              <span>Price Negotiable Only</span>
            </label>
          </div>
        </aside>

        {/* Main Content & Results Panel */}
        <div className="flex-1 space-y-4 w-full">
          {/* Controls Bar: Sort, View Toggle, Mobile Filter Trigger */}
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-level-1">
            <div className="flex items-center gap-2">
              {/* Mobile Filter Button */}
              <button
                onClick={() => setShowMobileFilters(!showMobileFilters)}
                className="lg:hidden px-3.5 py-2 bg-zinc-800 border border-zinc-700 rounded-xl text-[13px] font-bold text-zinc-200 flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[18px] text-emerald-400">
                  filter_list
                </span>
                <span>Filters {activeFilterCount > 0 && `(${activeFilterCount})`}</span>
              </button>

              <span className="text-[14px] font-bold text-zinc-200">
                {filteredProducts.length} <span className="text-zinc-400 font-normal">items found</span>
              </span>
            </div>

            {/* Sort & Grid Controls */}
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-bold text-zinc-400 hidden sm:inline">Sort:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as any)}
                  className="bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-1.5 text-[13px] text-zinc-100 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="relevance">Recommended</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                  <option value="newest">Newest Listed</option>
                </select>
              </div>

              {/* View Layout Switcher */}
              <div className="flex gap-1 p-1 bg-zinc-900 border border-zinc-800 rounded-xl">
                <button
                  onClick={() => setViewLayout('grid')}
                  title="Grid View"
                  className={`p-1.5 rounded-lg transition-colors ${
                    viewLayout === 'grid'
                      ? 'bg-emerald-600 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">grid_view</span>
                </button>
                <button
                  onClick={() => setViewLayout('list')}
                  title="Compact List View"
                  className={`p-1.5 rounded-lg transition-colors ${
                    viewLayout === 'list'
                      ? 'bg-emerald-600 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">view_list</span>
                </button>
              </div>
            </div>
          </div>

          {/* Active Filter Badges */}
          {activeFilterCount > 0 && (
            <div className="flex flex-wrap items-center gap-2 pb-1">
              <span className="text-[12px] text-zinc-400 font-bold">Active Filters:</span>
              {selectedCategory !== 'All' && (
                <span className="px-3 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-full text-[12px] font-bold flex items-center gap-1">
                  Cat: {selectedCategory}
                  <button onClick={() => setSelectedCategory('All')}>
                    <span className="material-symbols-outlined text-[14px]">close</span>
                  </button>
                </span>
              )}
              {selectedRank !== 'All' && (
                <span className="px-3 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-full text-[12px] font-bold flex items-center gap-1">
                  Rank: {selectedRank}
                  <button onClick={() => setSelectedRank('All')}>
                    <span className="material-symbols-outlined text-[14px]">close</span>
                  </button>
                </span>
              )}
              {selectedBlock !== 'All' && (
                <span className="px-3 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-full text-[12px] font-bold flex items-center gap-1">
                  Block: {selectedBlock}
                  <button onClick={() => setSelectedBlock('All')}>
                    <span className="material-symbols-outlined text-[14px]">close</span>
                  </button>
                </span>
              )}
              {verifiedOnly && (
                <span className="px-3 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-full text-[12px] font-bold flex items-center gap-1">
                  Verified Only
                  <button onClick={() => setVerifiedOnly(false)}>
                    <span className="material-symbols-outlined text-[14px]">close</span>
                  </button>
                </span>
              )}
              <button
                onClick={clearAllFilters}
                className="text-[12px] font-bold text-rose-400 hover:underline ml-2"
              >
                Clear All
              </button>
            </div>
          )}

          {/* Mobile Filter Drawer Modal */}
          {showMobileFilters && (
            <div className="lg:hidden fixed inset-0 z-50 bg-black/80 backdrop-blur-sm p-4 flex flex-col justify-end">
              <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6 space-y-4 max-h-[85vh] overflow-y-auto">
                <div className="flex justify-between items-center pb-3 border-b border-zinc-800">
                  <h3 className="font-bold text-[18px] text-zinc-100 flex items-center gap-2">
                    <span className="material-symbols-outlined text-emerald-400">filter_alt</span>
                    Filter Marketplace
                  </h3>
                  <button
                    onClick={() => setShowMobileFilters(false)}
                    className="p-1 rounded-full bg-zinc-800 text-zinc-400"
                  >
                    <span className="material-symbols-outlined text-[20px]">close</span>
                  </button>
                </div>

                {/* Categories */}
                <div className="space-y-2">
                  <label className="text-[12px] uppercase font-extrabold text-zinc-400">Category</label>
                  <div className="flex flex-wrap gap-2">
                    {CATEGORIES.map((c) => (
                      <button
                        key={c.name}
                        onClick={() => setSelectedCategory(c.name)}
                        className={`px-3 py-1.5 rounded-xl text-[12px] font-bold ${
                          selectedCategory === c.name
                            ? 'bg-emerald-600 text-white'
                            : 'bg-zinc-800 text-zinc-300'
                        }`}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Dorm Block */}
                <div className="space-y-2">
                  <label className="text-[12px] uppercase font-extrabold text-zinc-400">Dorm Block</label>
                  <select
                    value={selectedBlock}
                    onChange={(e) => setSelectedBlock(e.target.value)}
                    className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-3 py-2 text-[13px] text-zinc-100"
                  >
                    {DORM_BLOCKS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="pt-4 flex gap-3">
                  <button
                    onClick={clearAllFilters}
                    className="w-1/3 py-3 bg-zinc-800 text-zinc-300 font-bold rounded-xl"
                  >
                    Reset
                  </button>
                  <button
                    onClick={() => setShowMobileFilters(false)}
                    className="w-2/3 py-3 bg-emerald-600 text-white font-bold rounded-xl shadow-md"
                  >
                    Apply Filters
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Results Display */}
          {filteredProducts.length === 0 ? (
            <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-12 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-zinc-900 text-zinc-500 border border-zinc-800 flex items-center justify-center mx-auto">
                <span className="material-symbols-outlined text-[32px]">search_off</span>
              </div>
              <h3 className="text-[20px] font-bold text-zinc-200">No Matching Listings Found</h3>
              <p className="text-[14px] text-zinc-400 max-w-md mx-auto">
                Try adjusting your search terms, expanding the price range, or clearing dorm location filters.
              </p>
              <button
                onClick={clearAllFilters}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl shadow-md transition-colors"
              >
                Reset All Filters
              </button>
            </div>
          ) : viewLayout === 'grid' ? (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredProducts.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  onClick={() => onSelectProduct(p)}
                  onQuickAction={() => onQuickOrder(p)}
                  onViewSellerProfile={onViewSellerProfile}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredProducts.map((p) => (
                <div
                  key={p.id}
                  onClick={() => onSelectProduct(p)}
                  className="bg-zinc-950 border border-zinc-800 hover:border-zinc-700 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 cursor-pointer transition-all hover:bg-zinc-800/40 shadow-level-1 group"
                >
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <img
                      src={p.photos[0]}
                      alt={p.name}
                      className="w-20 h-20 rounded-xl object-cover shrink-0 border border-zinc-800 group-hover:scale-105 transition-transform"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 text-[10px] font-bold rounded-full border border-emerald-500/20">
                          {p.category}
                        </span>
                        {p.sellerVerified && <VerifiedBadge rank={p.sellerRank} compact />}
                      </div>
                      <h4 className="font-bold text-[16px] text-zinc-100 truncate group-hover:text-emerald-400 transition-colors">
                        {p.name}
                      </h4>
                      <p className="text-[12px] text-zinc-400 line-clamp-1">{p.description}</p>
                      <div className="flex items-center gap-3 text-[12px] text-zinc-500">
                        <span>📍 {p.dormLocation}</span>
                        <span>•</span>
                        <span>Seller: {p.sellerName}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-end justify-between w-full sm:w-auto shrink-0 border-t sm:border-t-0 pt-2 sm:pt-0 border-zinc-800">
                    <div className="text-right">
                      <div className="font-bold text-[18px] text-emerald-400">{p.price} ETB</div>
                      {p.negotiable && (
                        <span className="text-[10px] font-bold text-amber-400">Negotiable</span>
                      )}
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onQuickOrder(p);
                      }}
                      className="mt-2 px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[12px] rounded-lg transition-colors shadow-sm"
                    >
                      Order Now
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
