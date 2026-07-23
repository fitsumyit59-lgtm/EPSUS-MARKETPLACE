import React, { useState } from 'react';
import { Product } from '../types';
import { VerifiedBadge } from '../components/VerifiedBadge';

interface ProductDetailViewProps {
  product: Product;
  allProducts: Product[];
  onBack: () => void;
  onSelectProduct: (product: Product) => void;
  onStartChat: (product: Product) => void;
  onOrderNow: (product: Product) => void;
  onViewUserProfile?: (userId: string) => void;
}

export const ProductDetailView: React.FC<ProductDetailViewProps> = ({
  product,
  allProducts,
  onBack,
  onSelectProduct,
  onStartChat,
  onOrderNow,
  onViewUserProfile,
}) => {
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  const formattedPrice = new Intl.NumberFormat('en-US').format(product.price);

  const relatedProducts = allProducts
    .filter((p) => p.category === product.category && p.id !== product.id)
    .slice(0, 4);

  return (
    <div className="pb-24 md:pb-8 animate-fade-in">
      {/* Top Bar for Detail Screen */}
      <div className="flex justify-between items-center py-3 mb-2 border-b border-zinc-800">
        <button
          onClick={onBack}
          className="text-emerald-400 p-1.5 hover:bg-zinc-800 rounded-full transition-colors flex items-center gap-1 font-semibold text-[14px]"
        >
          <span className="material-symbols-outlined text-[22px]">arrow_back</span>
          <span>Back</span>
        </button>
        <div className="font-bold text-[18px] text-emerald-400">EPSUS<span className="text-white">MARKETPLACE</span></div>
        <button
          onClick={() => {
            if (navigator.share) {
              navigator.share({
                title: product.name,
                text: `${product.name} on EPSUS Marketplace for ${formattedPrice} ETB`,
                url: window.location.href,
              });
            } else {
              alert('Listing link copied to clipboard!');
            }
          }}
          className="text-emerald-400 p-1.5 hover:bg-zinc-800 rounded-full transition-colors"
          title="Share Listing"
        >
          <span className="material-symbols-outlined text-[22px]">ios_share</span>
        </button>
      </div>

      <main className="max-w-container-max mx-auto w-full grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8 pt-2">
        {/* Left Column: Image & Details */}
        <div className="md:col-span-7 lg:col-span-8 flex flex-col gap-4">
          {/* Admin Official Banner */}
          {product.isAdminOfficial && (
            <div className="bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-amber-600/20 border-2 border-amber-500/80 rounded-2xl p-4 text-zinc-100 flex items-start gap-3.5 shadow-[0_0_25px_rgba(245,158,11,0.2)]">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-zinc-950 font-black flex items-center justify-center shrink-0 shadow">
                <span className="material-symbols-outlined text-[24px]">workspace_premium</span>
              </div>
              <div className="flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="bg-amber-500 text-zinc-950 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider">
                    {product.officialBadgeText || '👑 OFFICIAL EPSUS ADMIN PROVIDER'}
                  </span>
                  <span className="text-amber-400 text-[11px] font-bold">PINNED TOP ITEM</span>
                </div>
                <h3 className="font-bold text-[15px] text-amber-200">
                  Verified Official Campus Direct Listing
                </h3>
                <p className="text-[12px] text-zinc-300 leading-snug">
                  Managed and fulfilled directly by EPSUS Campus Administrators. Enjoys 100% money-back guarantee, priority dorm-to-door delivery within 20 minutes, and dedicated admin support.
                </p>
              </div>
            </div>
          )}

          {/* Main Photo Carousel */}
          <div className="w-full bg-zinc-900 rounded-2xl overflow-hidden relative aspect-[4/3] md:aspect-[16/9] shadow-level-1 border border-zinc-800">
            <img
              src={product.photos[activePhotoIndex] || product.photos[0]}
              alt={product.name}
              className="w-full h-full object-cover"
            />

            {/* Carousel Indicators */}
            {product.photos.length > 1 && (
              <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-2 z-10">
                {product.photos.map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActivePhotoIndex(idx)}
                    className={`h-2 rounded-full transition-all ${
                      activePhotoIndex === idx ? 'w-6 bg-emerald-500' : 'w-2 bg-white/50'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Mobile Title & Price */}
          <div className="md:hidden flex flex-col gap-2 mt-2">
            <h1 className="font-bold text-[22px] text-zinc-100 leading-tight">
              {product.name}
            </h1>
            <div className="flex items-center gap-3">
              <span className="font-extrabold text-[26px] text-emerald-400">
                {formattedPrice} ETB
              </span>
              <VerifiedBadge
                rank={product.sellerRank}
                verified={product.sellerVerified}
              />
            </div>
          </div>

          {/* Description & Tags */}
          <div className="bg-zinc-950 p-6 rounded-2xl shadow-level-1 border border-zinc-800 space-y-4">
            <h2 className="font-bold text-[18px] text-zinc-100">Description</h2>
            <p className="text-[15px] text-zinc-300 whitespace-pre-line leading-relaxed">
              {product.description}
            </p>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-zinc-800">
              {product.tags.map((tag, idx) => (
                <span
                  key={idx}
                  className="px-3 py-1 bg-zinc-800/80 rounded-lg text-[12px] font-semibold text-zinc-300 border border-zinc-700/50"
                >
                  {tag}
                </span>
              ))}
              <span className="px-3 py-1 bg-zinc-800/80 rounded-lg text-[12px] font-semibold text-zinc-300 border border-zinc-700/50">
                {product.category}
              </span>
            </div>
          </div>

          {/* Related Products Section */}
          {relatedProducts.length > 0 && (
            <div className="mt-4">
              <h3 className="font-bold text-[18px] text-zinc-100 mb-3">
                More from {product.category}
              </h3>
              <div className="flex overflow-x-auto gap-4 pb-4 hide-scrollbar snap-x">
                {relatedProducts.map((rp) => (
                  <div
                    key={rp.id}
                    onClick={() => onSelectProduct(rp)}
                    className="min-w-[200px] w-[200px] bg-zinc-950 rounded-xl p-3 shadow-level-1 border border-zinc-800 shrink-0 snap-start cursor-pointer hover:border-emerald-500/40 transition-colors"
                  >
                    <div className="aspect-square bg-zinc-800 rounded-lg mb-2 overflow-hidden">
                      <img
                        src={rp.photos[0]}
                        alt={rp.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="font-semibold text-[13px] text-zinc-200 truncate">
                      {rp.name}
                    </div>
                    <div className="font-bold text-[14px] text-emerald-400 mt-0.5">
                      {new Intl.NumberFormat('en-US').format(rp.price)} ETB
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Seller Profile & Actions */}
        <div className="md:col-span-5 lg:col-span-4 flex flex-col gap-4">
          {/* Desktop Title & Price Card */}
          <div className="hidden md:flex flex-col gap-3 bg-zinc-950 p-6 rounded-2xl shadow-level-1 border border-zinc-800">
            <h1 className="font-bold text-[24px] text-zinc-100 leading-tight">
              {product.name}
            </h1>
            <div className="flex items-center gap-3">
              <span className="font-extrabold text-[28px] text-emerald-400">
                {formattedPrice} ETB
              </span>
            </div>
            <div className="inline-flex items-center w-fit px-3 py-1 bg-zinc-800 rounded-full text-[12px] font-semibold text-emerald-400 gap-1.5 border border-emerald-500/30">
              <span className="material-symbols-outlined text-[16px]">
                verified
              </span>
              <span>EPSUS Verified Listing</span>
            </div>
          </div>

          {/* Seller Profile Widget matching Stitch Design */}
          <div className="bg-zinc-950 p-6 rounded-2xl shadow-level-1 border border-zinc-800">
            <div className="flex items-start gap-4 mb-4">
              <img
                src={product.sellerAvatar}
                alt={product.sellerName}
                className="w-14 h-14 rounded-full object-cover border-2 border-emerald-500/40"
              />
              <div className="flex-1">
                <h3 className="font-bold text-[16px] text-zinc-100">
                  {product.sellerName}
                </h3>
                <p className="text-[12px] text-zinc-400 mt-0.5">Verified EPSU Seller</p>
                <div className="mt-2">
                  <VerifiedBadge
                    rank={product.sellerRank}
                    verified={product.sellerVerified}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 my-4 py-4 border-y border-zinc-800">
              <div className="text-center">
                <div className="font-bold text-[20px] text-emerald-400">4.9</div>
                <div className="text-[12px] text-zinc-400 flex items-center justify-center gap-1">
                  <span
                    className="material-symbols-outlined text-[14px] text-amber-400"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    star
                  </span>
                  <span>Reviews (34)</span>
                </div>
              </div>
              <div className="text-center border-l border-zinc-800">
                <div className="font-bold text-[20px] text-emerald-400">12</div>
                <div className="text-[12px] text-zinc-400">Active Listings</div>
              </div>
            </div>

            <p className="text-[12px] text-zinc-400 flex items-center gap-1.5 mb-3">
              <span className="material-symbols-outlined text-[16px] text-emerald-400">
                pin_drop
              </span>
              <span>Campus Location: {product.dormLocation}</span>
            </p>

            <button
              onClick={() => {
                if (onViewUserProfile) onViewUserProfile(product.sellerId);
              }}
              className="w-full py-2.5 bg-zinc-800 hover:bg-zinc-700 text-emerald-400 font-bold text-[13px] rounded-xl border border-emerald-500/30 flex items-center justify-center gap-2 transition-all"
            >
              <span className="material-symbols-outlined text-[18px]">account_box</span>
              <span>View Full Profile & Portfolio →</span>
            </button>
          </div>

          {/* Desktop Action Buttons */}
          <div className="hidden md:flex flex-col gap-3 sticky top-20">
            <button
              onClick={() => onOrderNow(product)}
              className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[16px] rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 emerald-glow"
            >
              <span className="material-symbols-outlined">shopping_cart</span>
              Buy Now & Dorm Delivery
            </button>
            <button
              onClick={() => onStartChat(product)}
              className="w-full py-4 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 border border-zinc-700 font-bold text-[16px] rounded-xl shadow-sm transition-colors flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined">chat_bubble</span>
              Contact Seller
            </button>
          </div>
        </div>
      </main>

      {/* Mobile Fixed Bottom Actions */}
      <div className="md:hidden fixed bottom-0 left-0 w-full bg-zinc-950/95 backdrop-blur-md p-4 border-t border-zinc-800 shadow-2xl z-40 flex gap-3">
        <button
          onClick={() => onStartChat(product)}
          className="flex-1 py-3.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-bold text-[15px] rounded-xl flex justify-center items-center gap-2 border border-zinc-700"
        >
          <span className="material-symbols-outlined text-[20px]">chat_bubble</span>
          Chat
        </button>
        <button
          onClick={() => onOrderNow(product)}
          className="flex-1 py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[15px] rounded-xl flex justify-center items-center gap-2 shadow-lg emerald-glow"
        >
          Buy Now
        </button>
      </div>
    </div>
  );
};
