import React, { useState } from 'react';
import { Product, ProductCategory } from '../types';
import { ProductCard } from '../components/ProductCard';
import { Logo } from '../components/Logo';

interface HomeViewProps {
  products: Product[];
  onSelectProduct: (product: Product) => void;
  onNavigate: (view: string) => void;
  onQuickOrder: (product: Product) => void;
  onViewSellerProfile?: (sellerId: string) => void;
}

const CATEGORIES: (ProductCategory | 'All')[] = [
  'All',
  'Electronics',
  'Education',
  'Fashion',
  'Food & Drinks',
  'Services',
  'Books',
  'Stationery',
  'Other',
];

export const HomeView: React.FC<HomeViewProps> = ({
  products,
  onSelectProduct,
  onNavigate,
  onQuickOrder,
  onViewSellerProfile,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredProducts = products.filter((p) => {
    const matchesCat =
      selectedCategory === 'All' ||
      p.category.toLowerCase() === selectedCategory.toLowerCase();
    const matchesSearch =
      searchQuery.trim() === '' ||
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.sellerName.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const trendingProducts = products.filter((p) => p.isFeatured || p.sellerRank === 'Diamond' || p.sellerRank === 'Gold');
  const newArrivals = filteredProducts.slice(0, 8);

  return (
    <div className="space-y-6 pb-20 md:pb-8 animate-fade-in">
      {/* Search Bar & Category Horizontal Filter Pills */}
      <section className="space-y-4 pt-2">
        <div className="relative group w-full md:w-3/4 mx-auto">
          <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500 group-focus-within:text-emerald-400 transition-colors">
            search
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search marketplace (e.g. MacBook, Headphones, Textbooks)..."
            className="w-full h-14 pl-12 pr-4 bg-zinc-950 border border-zinc-800 rounded-xl text-[16px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all shadow-level-1"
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

        {/* Category Pills */}
        <div className="flex overflow-x-auto hide-scrollbar gap-2.5 pb-2 md:justify-center">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`flex-shrink-0 px-4 py-2 rounded-full text-[13px] font-semibold transition-all ${
                selectedCategory === cat
                  ? 'bg-emerald-600 text-white shadow-level-1'
                  : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800/80 hover:text-zinc-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {/* Hero Banner: EPSUS MARKET — Where smart students trade */}
      <section className="relative w-full rounded-2xl overflow-hidden shadow-level-2 bg-gradient-to-r from-zinc-900 via-[#0F0F12] to-zinc-900 border border-zinc-800">
        <div className="absolute inset-0 z-0 opacity-15">
          <div
            className="w-full h-full"
            style={{
              backgroundImage:
                'radial-gradient(circle at 2px 2px, rgba(255,255,255,0.4) 1px, transparent 0)',
              backgroundSize: '24px 24px',
            }}
          />
        </div>

        <div className="relative z-10 flex flex-col md:flex-row items-center p-6 md:p-10 gap-6">
          <div className="flex-1 space-y-4 text-center md:text-left text-zinc-100">
            <div className="inline-flex items-center gap-1.5 bg-sky-500/10 text-sky-400 px-3 py-1 rounded-full text-[12px] font-bold backdrop-blur-sm border border-sky-500/30">
              <span className="material-symbols-outlined text-[15px]">school</span>
              <span>EPSU Official Campus Marketplace</span>
            </div>

            <div className="flex justify-center md:justify-start">
              <Logo size="lg" showSlogan={true} />
            </div>

            <p className="text-[15px] text-zinc-400 max-w-lg mx-auto md:mx-0 pt-1">
              Connect with verified student sellers, buy books, electronics & dorm services, and earn rank recognition as a top student entrepreneur.
            </p>

            <button
              onClick={() => onNavigate('search')}
              className="mt-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[14px] rounded-xl transition-all shadow-lg emerald-glow"
            >
              Explore Market Listings
            </button>
          </div>

          {/* Badges Showcase */}
          <div className="hidden md:flex gap-4">
            <div className="flex flex-col items-center gap-2 bg-zinc-900/90 p-4 rounded-xl backdrop-blur-md border border-amber-500/30 gold-glow">
              <span
                className="material-symbols-outlined text-amber-400 text-[36px]"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                stars
              </span>
              <span className="text-amber-300 font-bold text-[12px]">Gold</span>
            </div>

            <div className="flex flex-col items-center gap-2 bg-zinc-900/90 p-4 rounded-xl backdrop-blur-md border border-cyan-500/40 diamond-badge">
              <span
                className="material-symbols-outlined text-cyan-400 text-[36px]"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                diamond
              </span>
              <span className="text-cyan-300 font-bold text-[12px]">Diamond</span>
            </div>
          </div>
        </div>
      </section>

      {/* Trending on Campus Horizontal Scroll */}
      <section className="space-y-4">
        <div className="flex justify-between items-end">
          <div>
            <h3 className="font-bold text-[22px] text-zinc-100">Trending on Campus</h3>
            <p className="text-[13px] text-zinc-400">Top student picks in Ethiopia</p>
          </div>
          <button
            onClick={() => onNavigate('search')}
            className="text-[13px] font-bold text-emerald-400 hover:underline flex items-center gap-1"
          >
            View All <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
          </button>
        </div>

        <div className="flex overflow-x-auto hide-scrollbar gap-4 pb-4 -mx-4 px-4 md:mx-0 md:px-0 snap-x">
          {trendingProducts.map((p) => (
            <div key={p.id} className="min-w-[240px] md:min-w-[270px] snap-center">
              <ProductCard
                product={p}
                onClick={() => onSelectProduct(p)}
                onQuickAction={() => onQuickOrder(p)}
                onViewSellerProfile={onViewSellerProfile}
              />
            </div>
          ))}
        </div>
      </section>

      {/* New Arrivals Grid */}
      <section className="space-y-4 pb-10">
        <div className="flex justify-between items-center">
          <h3 className="font-bold text-[22px] text-zinc-100">New Arrivals</h3>
          <span className="text-[12px] text-zinc-400">{filteredProducts.length} items available</span>
        </div>

        {newArrivals.length === 0 ? (
          <div className="bg-zinc-950 rounded-xl p-8 text-center text-zinc-400 border border-zinc-800">
            <p>No products found matching "{searchQuery}".</p>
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

      {/* Floating Camera Action Button (FAB) matching Stitch Design */}
      <button
        onClick={() => onNavigate('sell')}
        className="fixed bottom-20 right-4 md:bottom-8 md:right-8 w-14 h-14 bg-emerald-600 hover:bg-emerald-500 text-white rounded-full shadow-level-2 flex items-center justify-center hover:scale-105 transition-transform z-40 emerald-glow"
        title="Snap Product Image & List"
      >
        <span
          className="material-symbols-outlined text-[28px]"
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          photo_camera
        </span>
      </button>
    </div>
  );
};
