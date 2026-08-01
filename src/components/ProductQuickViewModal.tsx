import React, { useState } from 'react';
import { Product } from '../types';
import { VerifiedBadge } from './VerifiedBadge';
import { useModalScrollLock } from '../hooks/useModalScrollLock';

interface ProductQuickViewModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
  onSelectFullProduct: (product: Product) => void;
  onStartChat: (product: Product) => void;
  onOrderNow: (product: Product) => void;
  onViewSellerProfile?: (sellerId: string) => void;
  isWishlisted?: boolean;
  onToggleWishlist?: (productId: string) => void;
}

export const ProductQuickViewModal: React.FC<ProductQuickViewModalProps> = ({
  product,
  isOpen,
  onClose,
  onSelectFullProduct,
  onStartChat,
  onOrderNow,
  onViewSellerProfile,
  isWishlisted = false,
  onToggleWishlist,
}) => {
  useModalScrollLock(isOpen);

  const [activePhotoIdx, setActivePhotoIdx] = useState(0);

  if (!isOpen || !product) return null;

  const formattedPrice = new Intl.NumberFormat('en-US').format(product.price);
  const isOfficial = Boolean(product.isAdminOfficial);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md overflow-y-auto overscroll-contain p-3 sm:p-4 md:p-6 flex items-center justify-center animate-fade-in">
      <div className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl relative my-auto space-y-0">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-20 w-10 h-10 rounded-full bg-zinc-900/90 text-zinc-300 hover:text-white border border-zinc-700/80 flex items-center justify-center transition-all shadow-md active:scale-90"
        >
          <span className="material-symbols-outlined text-[20px]">close</span>
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Left: Photo Gallery */}
          <div className="p-4 sm:p-6 bg-zinc-900/60 flex flex-col justify-between space-y-3">
            <div className="relative aspect-square rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-800">
              <img
                src={product.photos[activePhotoIdx] || product.photos[0]}
                alt={product.name}
                className="w-full h-full object-cover"
              />
              <div className="absolute top-3 left-3 flex gap-1.5 flex-wrap">
                <span className="px-2.5 py-1 bg-zinc-950/80 backdrop-blur-md text-emerald-400 font-bold text-[11px] rounded-full border border-emerald-500/30">
                  {product.category}
                </span>
                {product.condition && (
                  <span className="px-2.5 py-1 bg-zinc-950/80 backdrop-blur-md text-amber-300 font-bold text-[11px] rounded-full border border-amber-500/30">
                    {product.condition}
                  </span>
                )}
              </div>
            </div>

            {/* Thumbnail selector */}
            {product.photos.length > 1 && (
              <div className="flex gap-2 overflow-x-auto hide-scrollbar pt-1">
                {product.photos.map((photo, i) => (
                  <button
                    key={i}
                    onClick={() => setActivePhotoIdx(i)}
                    className={`w-14 h-14 rounded-xl overflow-hidden border-2 transition-all shrink-0 ${
                      activePhotoIdx === i ? 'border-emerald-500 scale-105' : 'border-zinc-800 opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img src={photo} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Info & Actions */}
          <div className="p-5 sm:p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-400">
                  {isOfficial ? '👑 OFFICIAL EUS LISTING' : `DORM LOCATION: ${product.dormLocation}`}
                </span>
                {onToggleWishlist && (
                  <button
                    onClick={() => onToggleWishlist(product.id)}
                    className={`p-2 rounded-full border text-[12px] font-bold flex items-center gap-1 transition-all ${
                      isWishlisted
                        ? 'bg-rose-500/20 text-rose-400 border-rose-500/40'
                        : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:text-zinc-200'
                    }`}
                  >
                    <span className={`material-symbols-outlined text-[16px] ${isWishlisted ? 'fill-current' : ''}`}>
                      favorite
                    </span>
                  </button>
                )}
              </div>

              <h2 className="text-[20px] font-bold text-zinc-100 leading-tight">
                {product.name}
              </h2>

              <div className="flex items-baseline gap-3">
                <span className="text-[26px] font-extrabold text-emerald-400">
                  {formattedPrice} ETB
                </span>
                {product.negotiable && (
                  <span className="text-[11px] font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                    Negotiable
                  </span>
                )}
              </div>

              <p className="text-[13px] text-zinc-300 line-clamp-3 leading-relaxed">
                {product.description}
              </p>

              {/* Seller widget */}
              <div
                onClick={() => {
                  if (onViewSellerProfile) onViewSellerProfile(product.sellerId);
                }}
                className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800 flex items-center justify-between cursor-pointer hover:border-emerald-500/40 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={product.sellerAvatar}
                    alt={product.sellerName}
                    className="w-10 h-10 rounded-full object-cover border border-emerald-500/40"
                  />
                  <div>
                    <h4 className="font-bold text-[14px] text-zinc-100 flex items-center gap-1">
                      {product.sellerName}
                    </h4>
                    <div className="mt-0.5">
                      <VerifiedBadge rank={product.sellerRank} verified={product.sellerVerified} size="sm" />
                    </div>
                  </div>
                </div>
                <span className="material-symbols-outlined text-[18px] text-zinc-500">
                  chevron_right
                </span>
              </div>
            </div>

            {/* Action buttons */}
            <div className="space-y-2 pt-2 border-t border-zinc-800/80">
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    onClose();
                    onStartChat(product);
                  }}
                  className="py-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 font-bold text-[13px] rounded-xl border border-zinc-700 flex items-center justify-center gap-1.5 transition-all"
                >
                  <span className="material-symbols-outlined text-[18px]">chat_bubble</span>
                  <span>Contact Seller</span>
                </button>

                <button
                  onClick={() => {
                    onClose();
                    onOrderNow(product);
                  }}
                  className="py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[13px] rounded-xl shadow-md flex items-center justify-center gap-1.5 transition-all emerald-glow"
                >
                  <span className="material-symbols-outlined text-[18px]">shopping_cart</span>
                  <span>Buy Now</span>
                </button>
              </div>

              <button
                onClick={() => {
                  onClose();
                  onSelectFullProduct(product);
                }}
                className="w-full py-2 bg-transparent hover:bg-zinc-900 text-emerald-400 font-bold text-[12px] rounded-xl text-center transition-colors"
              >
                View Full Listing Details & Reviews →
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
