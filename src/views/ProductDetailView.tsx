import React, { useState } from 'react';
import { useScrollRestoration } from '../hooks/useScrollRestoration';
import { Product } from '../types';
import { VerifiedBadge } from '../components/VerifiedBadge';
import { useShare } from '../context/ShareContext';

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
  useScrollRestoration(`detail_${product?.id || 'default'}`);

  const { openShareModal } = useShare();
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [showLightbox, setShowLightbox] = useState(false);

  // Local Wishlist state
  const [isWishlisted, setIsWishlisted] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('euss_wishlist_ids');
      const ids: string[] = saved ? JSON.parse(saved) : [];
      return ids.includes(product.id);
    } catch {
      return false;
    }
  });

  const toggleWishlist = () => {
    try {
      const saved = localStorage.getItem('euss_wishlist_ids');
      let ids: string[] = saved ? JSON.parse(saved) : [];
      if (ids.includes(product.id)) {
        ids = ids.filter((id) => id !== product.id);
        setIsWishlisted(false);
      } else {
        ids.push(product.id);
        setIsWishlisted(true);
      }
      localStorage.setItem('euss_wishlist_ids', JSON.stringify(ids));
    } catch (e) {
      console.error('Error saving wishlist:', e);
    }
  };

  const formattedPrice = new Intl.NumberFormat('en-US').format(product.price);

  const relatedProducts = allProducts
    .filter((p) => p && p.category === product.category && p.id !== product.id)
    .slice(0, 6);

  return (
    <div className="pb-28 md:pb-8 animate-fade-in text-zinc-100">
      {/* Top Navigation Bar */}
      <div className="flex justify-between items-center py-3 mb-2 border-b border-zinc-800">
        <button
          onClick={onBack}
          className="text-emerald-400 p-2 hover:bg-zinc-800 rounded-xl transition-colors flex items-center gap-1 font-bold text-[14px]"
        >
          <span className="material-symbols-outlined text-[20px]">arrow_back</span>
          <span>Back to Marketplace</span>
        </button>

        <div className="font-bold text-[18px] text-zinc-100 flex items-center gap-1">
          <span>EPSU</span><span className="text-emerald-400">S</span> <span className="text-sky-400 font-extrabold text-[14px]">MARKET</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={toggleWishlist}
            className={`p-2 rounded-xl border transition-all ${
              isWishlisted
                ? 'bg-rose-500/20 text-rose-400 border-rose-500/40'
                : 'bg-zinc-900 text-zinc-400 hover:text-white border-zinc-800'
            }`}
            title={isWishlisted ? 'Remove from Wishlist' : 'Add to Wishlist'}
          >
            <span className={`material-symbols-outlined text-[20px] ${isWishlisted ? 'fill-current' : ''}`}>
              favorite
            </span>
          </button>

          <button
            onClick={() => {
              openShareModal({
                type: 'product',
                id: product.id,
                title: product.name,
                description: product.description,
                imageUrl: product.photos?.[0],
                price: product.price,
                authorName: product.sellerName,
                authorAvatar: product.sellerAvatar,
                category: product.category || 'Marketplace'
              });
            }}
            className="text-emerald-400 p-2 bg-zinc-900 hover:bg-zinc-800 rounded-xl border border-zinc-800 transition-colors"
            title="Share Listing"
          >
            <span className="material-symbols-outlined text-[20px]">ios_share</span>
          </button>
        </div>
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
                    {product.officialBadgeText || '👑 OFFICIAL EUS ADMIN PROVIDER'}
                  </span>
                  <span className="text-amber-400 text-[11px] font-bold">PINNED TOP ITEM</span>
                </div>
                <h3 className="font-bold text-[15px] text-amber-200">
                  Verified Official Campus Direct Listing
                </h3>
                <p className="text-[12px] text-zinc-300 leading-snug">
                  Managed and fulfilled directly by EUS Campus Administrators. Enjoys 100% money-back guarantee, priority dorm delivery, and dedicated support.
                </p>
              </div>
            </div>
          )}

          {/* Main Photo Gallery */}
          <div className="w-full bg-zinc-900 rounded-2xl overflow-hidden relative aspect-[4/3] md:aspect-[16/9] shadow-level-1 border border-zinc-800 group">
            <img
              src={product.photos[activePhotoIndex] || product.photos[0]}
              alt={product.name}
              className="w-full h-full object-cover cursor-zoom-in"
              onClick={() => setShowLightbox(true)}
            />

            <button
              onClick={() => setShowLightbox(true)}
              className="absolute top-3 right-3 px-3 py-1.5 bg-zinc-950/80 backdrop-blur-md text-zinc-200 font-bold text-[12px] rounded-xl border border-zinc-700/80 flex items-center gap-1 opacity-90 hover:opacity-100"
            >
              <span className="material-symbols-outlined text-[16px]">zoom_in</span>
              <span>Full Photo</span>
            </button>

            {/* Thumbnail Navigation */}
            {product.photos.length > 1 && (
              <div className="absolute bottom-3 left-3 right-3 flex justify-center gap-2 z-10 bg-zinc-950/60 backdrop-blur-md p-1.5 rounded-xl border border-zinc-800/80 w-fit mx-auto max-w-[90%] overflow-x-auto hide-scrollbar">
                {product.photos.map((photo, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActivePhotoIndex(idx)}
                    className={`w-12 h-12 rounded-lg overflow-hidden border-2 transition-all shrink-0 ${
                      activePhotoIndex === idx ? 'border-emerald-500 scale-105' : 'border-zinc-700 opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img src={photo} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Mobile Title & Price Card */}
          <div className="md:hidden bg-zinc-950 p-5 rounded-2xl border border-zinc-800 space-y-2">
            <div className="flex justify-between items-start gap-2">
              <span className="text-[11px] font-extrabold text-emerald-400 uppercase tracking-wider">
                {product.category}
              </span>
              {product.condition && (
                <span className="px-2 py-0.5 bg-zinc-900 text-amber-300 text-[10px] font-bold rounded-md border border-amber-500/30">
                  {product.condition}
                </span>
              )}
            </div>

            <h1 className="font-bold text-[22px] text-zinc-100 leading-tight">
              {product.name}
            </h1>

            <div className="flex items-center gap-3 pt-1">
              <span className="font-extrabold text-[26px] text-emerald-400">
                {formattedPrice} ETB
              </span>
              {product.negotiable && (
                <span className="text-[10px] font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                  Price Negotiable
                </span>
              )}
            </div>
          </div>

          {/* Specifications Matrix */}
          <div className="bg-zinc-950 p-5 sm:p-6 rounded-2xl shadow-level-1 border border-zinc-800 space-y-4">
            <h2 className="font-bold text-[16px] text-zinc-100 flex items-center gap-2">
              <span className="material-symbols-outlined text-emerald-400">fact_check</span>
              <span>Listing Specifications & Condition</span>
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-[13px]">
              <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80 space-y-1">
                <span className="text-[10px] uppercase font-extrabold text-zinc-500">Condition</span>
                <p className="font-bold text-emerald-400">{product.condition || 'Used - Good'}</p>
              </div>

              <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80 space-y-1">
                <span className="text-[10px] uppercase font-extrabold text-zinc-500">Dorm Location</span>
                <p className="font-bold text-zinc-200">📍 {product.dormLocation}</p>
              </div>

              <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80 space-y-1">
                <span className="text-[10px] uppercase font-extrabold text-zinc-500">Availability</span>
                <p className="font-bold text-zinc-200">{product.availability}</p>
              </div>

              <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80 space-y-1">
                <span className="text-[10px] uppercase font-extrabold text-zinc-500">Seller Rank</span>
                <div className="mt-0.5">
                  <VerifiedBadge rank={product.sellerRank} verified={product.sellerVerified} size="sm" />
                </div>
              </div>

              <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80 space-y-1">
                <span className="text-[10px] uppercase font-extrabold text-zinc-500">Price Negotiable</span>
                <p className="font-bold text-amber-400">{product.negotiable ? 'Yes (Open to offers)' : 'Fixed Price'}</p>
              </div>

              <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800/80 space-y-1">
                <span className="text-[10px] uppercase font-extrabold text-zinc-500">Fulfillment</span>
                <p className="font-bold text-sky-400">Campus Dorm Delivery</p>
              </div>
            </div>
          </div>

          {/* Full Description & Tags */}
          <div className="bg-zinc-950 p-5 sm:p-6 rounded-2xl shadow-level-1 border border-zinc-800 space-y-4">
            <h2 className="font-bold text-[16px] text-zinc-100 flex items-center gap-2">
              <span className="material-symbols-outlined text-emerald-400">description</span>
              <span>Product Description</span>
            </h2>
            <p className="text-[14px] sm:text-[15px] text-zinc-300 whitespace-pre-line leading-relaxed">
              {product.description}
            </p>

            <div className="flex flex-wrap gap-2 pt-3 border-t border-zinc-800">
              {product.tags.map((tag, idx) => (
                <span
                  key={idx}
                  className="px-3 py-1 bg-zinc-900 rounded-lg text-[12px] font-semibold text-zinc-300 border border-zinc-800"
                >
                  #{tag}
                </span>
              ))}
              <span className="px-3 py-1 bg-zinc-900 rounded-lg text-[12px] font-semibold text-emerald-400 border border-emerald-500/20">
                {product.category}
              </span>
            </div>
          </div>

          {/* Related Products Carousel */}
          {relatedProducts.length > 0 && (
            <div className="mt-2 space-y-3">
              <h3 className="font-bold text-[18px] text-zinc-100">
                More from {product.category}
              </h3>
              <div className="flex overflow-x-auto gap-3.5 pb-4 hide-scrollbar snap-x">
                {relatedProducts.map((rp) => (
                  <div
                    key={rp.id}
                    onClick={() => onSelectProduct(rp)}
                    className="min-w-[200px] w-[200px] bg-zinc-950 rounded-2xl p-3 shadow-level-1 border border-zinc-800 shrink-0 snap-start cursor-pointer hover:border-emerald-500/50 transition-colors group"
                  >
                    <div className="aspect-square bg-zinc-900 rounded-xl mb-2 overflow-hidden border border-zinc-800">
                      <img
                        src={rp.photos[0]}
                        alt={rp.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    </div>
                    <div className="font-semibold text-[13px] text-zinc-200 truncate group-hover:text-emerald-400">
                      {rp.name}
                    </div>
                    <div className="font-extrabold text-[14px] text-emerald-400 mt-0.5">
                      {new Intl.NumberFormat('en-US').format(rp.price)} ETB
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Seller Profile & Purchase Actions */}
        <div className="md:col-span-5 lg:col-span-4 flex flex-col gap-4">
          {/* Desktop Title & Price Card */}
          <div className="hidden md:flex flex-col gap-3 bg-zinc-950 p-6 rounded-2xl shadow-level-1 border border-zinc-800">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
              {product.category}
            </span>
            <h1 className="font-bold text-[22px] text-zinc-100 leading-tight">
              {product.name}
            </h1>
            <div className="flex items-center gap-3">
              <span className="font-extrabold text-[28px] text-emerald-400">
                {formattedPrice} ETB
              </span>
              {product.negotiable && (
                <span className="text-[11px] font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                  Negotiable
                </span>
              )}
            </div>
            <div className="inline-flex items-center w-fit px-3 py-1 bg-zinc-900 rounded-full text-[12px] font-semibold text-emerald-400 gap-1.5 border border-emerald-500/30">
              <span className="material-symbols-outlined text-[16px]">
                verified
              </span>
              <span>EUS Verified Listing</span>
            </div>
          </div>

          {/* Seller Profile Widget */}
          <div className="bg-zinc-950 p-6 rounded-2xl shadow-level-1 border border-zinc-800 space-y-4">
            <div className="flex items-start gap-3.5">
              <img
                src={product.sellerAvatar}
                alt={product.sellerName}
                className="w-14 h-14 rounded-full object-cover border-2 border-emerald-500/40"
              />
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-[16px] text-zinc-100 truncate">
                  {product.sellerName}
                </h3>
                <p className="text-[12px] text-zinc-400 mt-0.5">Verified Student Entrepreneur</p>
                <div className="mt-2">
                  <VerifiedBadge
                    rank={product.sellerRank}
                    verified={product.sellerVerified}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 py-3 border-y border-zinc-800 text-center">
              <div>
                <div className="font-extrabold text-[18px] text-emerald-400">4.9 ★</div>
                <div className="text-[11px] text-zinc-400">34 Campus Reviews</div>
              </div>
              <div className="border-l border-zinc-800">
                <div className="font-extrabold text-[18px] text-emerald-400">&lt; 15 min</div>
                <div className="text-[11px] text-zinc-400">Response Speed</div>
              </div>
            </div>

            <p className="text-[12px] text-zinc-300 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px] text-emerald-400">
                pin_drop
              </span>
              <span>Primary Location: {product.dormLocation}</span>
            </p>

            <button
              onClick={() => {
                if (onViewUserProfile) onViewUserProfile(product.sellerId);
              }}
              className="w-full py-2.5 bg-zinc-900 hover:bg-zinc-800 text-emerald-400 font-bold text-[13px] rounded-xl border border-emerald-500/30 flex items-center justify-center gap-2 transition-all"
            >
              <span className="material-symbols-outlined text-[18px]">account_box</span>
              <span>View Seller Profile & Catalog →</span>
            </button>
          </div>

          {/* Desktop Action Buttons */}
          <div className="hidden md:flex flex-col gap-3 sticky top-20">
            <button
              onClick={() => onOrderNow(product)}
              className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[16px] rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 emerald-glow active:scale-95"
            >
              <span className="material-symbols-outlined">shopping_cart</span>
              Buy Now & Dorm Delivery
            </button>
            <button
              onClick={() => onStartChat(product)}
              className="w-full py-3.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-100 border border-zinc-700 font-bold text-[15px] rounded-2xl shadow-sm transition-colors flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined">chat_bubble</span>
              Contact Seller Direct
            </button>
          </div>
        </div>
      </main>

      {/* Mobile Fixed Bottom Actions */}
      <div className="md:hidden fixed bottom-0 left-0 w-full bg-zinc-950/95 backdrop-blur-md p-3.5 border-t border-zinc-800 shadow-2xl z-40 flex gap-3">
        <button
          onClick={() => onStartChat(product)}
          className="flex-1 py-3.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-100 font-bold text-[14px] rounded-xl flex justify-center items-center gap-2 border border-zinc-700 active:scale-95"
        >
          <span className="material-symbols-outlined text-[18px]">chat_bubble</span>
          Chat
        </button>
        <button
          onClick={() => onOrderNow(product)}
          className="flex-1 py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[14px] rounded-xl flex justify-center items-center gap-2 shadow-lg emerald-glow active:scale-95"
        >
          <span className="material-symbols-outlined text-[18px]">shopping_cart</span>
          Buy ({formattedPrice} ETB)
        </button>
      </div>

      {/* Fullscreen Photo Lightbox Modal */}
      {showLightbox && (
        <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md p-4 flex flex-col items-center justify-between animate-fade-in">
          <div className="w-full flex justify-between items-center text-white pb-2">
            <span className="text-[14px] font-bold">
              Photo {activePhotoIndex + 1} of {product.photos.length}
            </span>
            <button
              onClick={() => setShowLightbox(false)}
              className="p-2 bg-zinc-900 rounded-full text-zinc-300 hover:text-white"
            >
              <span className="material-symbols-outlined text-[24px]">close</span>
            </button>
          </div>

          <div className="max-w-4xl max-h-[80vh] flex items-center justify-center my-auto">
            <img
              src={product.photos[activePhotoIndex] || product.photos[0]}
              alt={product.name}
              className="max-w-full max-h-[80vh] object-contain rounded-xl"
            />
          </div>

          {product.photos.length > 1 && (
            <div className="flex gap-2 overflow-x-auto py-2">
              {product.photos.map((photo, i) => (
                <button
                  key={i}
                  onClick={() => setActivePhotoIndex(i)}
                  className={`w-16 h-16 rounded-lg overflow-hidden border-2 shrink-0 ${
                    activePhotoIndex === i ? 'border-emerald-500' : 'border-zinc-800 opacity-60'
                  }`}
                >
                  <img src={photo} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
