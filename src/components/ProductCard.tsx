import React, { useState } from 'react';
import { Product } from '../types';
import { VerifiedBadge } from './VerifiedBadge';

interface ProductCardProps {
  product: Product;
  onClick: () => void;
  onQuickAction?: (e: React.MouseEvent) => void;
  onViewSellerProfile?: (sellerId: string) => void;
  isWishlisted?: boolean;
  onWishlistToggle?: (e: React.MouseEvent, productId: string) => void;
  isCompared?: boolean;
  onCompareToggle?: (e: React.MouseEvent, product: Product) => void;
  onQuickView?: (e: React.MouseEvent, product: Product) => void;
  viewLayout?: 'grid' | 'dense' | 'list';
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onClick,
  onQuickAction,
  onViewSellerProfile,
  isWishlisted = false,
  onWishlistToggle,
  isCompared = false,
  onCompareToggle,
  onQuickView,
  viewLayout = 'grid',
}) => {
  const [activeImgIdx, setActiveImgIdx] = useState(0);

  if (!product) return null;

  const formattedPrice = new Intl.NumberFormat('en-US').format(product.price);
  const isOfficial = Boolean(product.isAdminOfficial);
  const photos = product.photos && product.photos.length > 0 ? product.photos : ['https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=600&q=80'];

  // LIST VIEW LAYOUT
  if (viewLayout === 'list') {
    return (
      <div
        onClick={onClick}
        className={`group glass-panel rounded-2xl border p-4 transition-all duration-300 hover:border-emerald-500/40 hover:shadow-level-2 cursor-pointer relative flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between ${
          isOfficial ? 'border-amber-500/40 bg-amber-950/10' : 'border-zinc-800/80 bg-zinc-950/80'
        }`}
      >
        <div className="flex items-center gap-4 w-full sm:w-auto">
          {/* Photo */}
          <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-xl overflow-hidden bg-zinc-900 border border-zinc-800 shrink-0">
            <img src={photos[0]} alt={product.name} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
            <span className="absolute top-2 left-2 px-2 py-0.5 bg-zinc-950/80 backdrop-blur-md text-[10px] font-extrabold text-emerald-400 rounded-md border border-emerald-500/30">
              {product.category}
            </span>
          </div>

          {/* Details */}
          <div className="space-y-1.5 flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 bg-zinc-900 text-zinc-300 rounded text-[10px] font-bold border border-zinc-800">
                {product.condition}
              </span>
              {product.negotiable && (
                <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 rounded text-[10px] font-extrabold border border-emerald-500/20">
                  NEGOTIABLE
                </span>
              )}
            </div>

            <h4 className="font-extrabold text-white text-[16px] truncate group-hover:text-emerald-400 transition-colors">
              {product.name}
            </h4>

            <p className="text-[12px] text-zinc-400 line-clamp-1">{product.description}</p>

            <div className="flex items-center gap-3 text-[11px] text-zinc-400 pt-1">
              <span className="flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px] text-emerald-400">location_on</span>
                {product.dormLocation}
              </span>
              <span>•</span>
              <span
                onClick={(e) => {
                  e.stopPropagation();
                  onViewSellerProfile?.(product.sellerId);
                }}
                className="hover:text-emerald-400 font-bold flex items-center gap-1 cursor-pointer"
              >
                <img src={product.sellerAvatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=100&q=80'} alt="" className="w-4 h-4 rounded-full object-cover" />
                {product.sellerName}
              </span>
            </div>
          </div>
        </div>

        {/* Actions & Price */}
        <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto border-t sm:border-t-0 border-zinc-800 pt-3 sm:pt-0 shrink-0 gap-3">
          <div className="text-left sm:text-right">
            <p className="text-xl font-black text-emerald-400 font-mono">
              {formattedPrice} <span className="text-[10px] font-bold text-zinc-500 uppercase">ETB</span>
            </p>
          </div>

          <div className="flex items-center gap-2">
            {onWishlistToggle && (
              <button
                onClick={(e) => onWishlistToggle(e, product.id)}
                className={`p-2 rounded-xl border transition-all ${
                  isWishlisted ? 'bg-rose-500/10 text-rose-400 border-rose-500/40' : 'bg-zinc-900 text-zinc-400 border-zinc-800'
                }`}
              >
                <span className={`material-symbols-outlined text-[18px] ${isWishlisted ? 'fill' : ''}`}>favorite</span>
              </button>
            )}

            <button
              onClick={(e) => {
                e.stopPropagation();
                if (onQuickAction) onQuickAction(e);
                else onClick();
              }}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-[12px] rounded-xl transition-all shadow-md active-press"
            >
              Get Item
            </button>
          </div>
        </div>
      </div>
    );
  }

  // DENSE / GRID VIEW LAYOUT
  return (
    <div
      onClick={onClick}
      className={`group glass-panel rounded-2xl border transition-all duration-300 hover:border-emerald-500/40 hover:shadow-level-2 cursor-pointer relative flex flex-col justify-between overflow-hidden ${
        isOfficial ? 'border-amber-500/40 bg-amber-950/10' : 'border-zinc-800/80 bg-zinc-950/80'
      } ${viewLayout === 'dense' ? 'p-3' : 'p-4'}`}
    >
      {/* Top Banner & Photo Slider */}
      <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-zinc-900 border border-zinc-800/80 group/photo">
        <img
          src={photos[activeImgIdx] || photos[0]}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-700 group-hover/photo:scale-105"
        />

        {/* Hover image carousel dots if multiple photos */}
        {photos.length > 1 && (
          <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1 z-10 opacity-0 group-hover/photo:opacity-100 transition-opacity">
            {photos.map((_, idx) => (
              <button
                key={idx}
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveImgIdx(idx);
                }}
                className={`w-2 h-2 rounded-full transition-all ${activeImgIdx === idx ? 'bg-emerald-400 w-4' : 'bg-white/60'}`}
              />
            ))}
          </div>
        )}

        {/* Top Badges Overlay */}
        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between z-10 pointer-events-none">
          <span className="px-2.5 py-1 bg-zinc-950/80 backdrop-blur-md text-[10px] font-extrabold text-emerald-400 rounded-lg border border-emerald-500/30 shadow-sm pointer-events-auto">
            {product.category}
          </span>

          <div className="flex items-center gap-1.5 pointer-events-auto">
            {onQuickView && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickView(e, product);
                }}
                className="p-1.5 bg-zinc-950/80 hover:bg-zinc-900 backdrop-blur-md text-zinc-300 hover:text-white rounded-lg border border-zinc-700/80 shadow-sm transition-all"
                title="Quick Preview"
              >
                <span className="material-symbols-outlined text-[16px]">visibility</span>
              </button>
            )}

            {onWishlistToggle && (
              <button
                onClick={(e) => onWishlistToggle(e, product.id)}
                className={`p-1.5 backdrop-blur-md rounded-lg border shadow-sm transition-all ${
                  isWishlisted ? 'bg-rose-950/90 text-rose-400 border-rose-500/40' : 'bg-zinc-950/80 text-zinc-400 hover:text-white border-zinc-700/80'
                }`}
                title="Save to Wishlist"
              >
                <span className={`material-symbols-outlined text-[16px] ${isWishlisted ? 'fill text-rose-400' : ''}`}>favorite</span>
              </button>
            )}
          </div>
        </div>

        {/* Condition / Official Badge Bottom Overlay */}
        <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5">
          {isOfficial ? (
            <span className="px-2 py-0.5 bg-amber-500 text-zinc-950 font-black text-[9px] uppercase tracking-wider rounded-md shadow-sm">
              HQ OFFICIAL
            </span>
          ) : (
            <span className="px-2 py-0.5 bg-zinc-950/90 backdrop-blur-md text-zinc-300 font-bold text-[9px] rounded-md border border-zinc-800">
              {product.condition}
            </span>
          )}
        </div>
      </div>

      {/* Details Section */}
      <div className="space-y-2 pt-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-extrabold text-white text-[15px] line-clamp-1 group-hover:text-emerald-400 transition-colors tracking-tight">
            {product.name}
          </h4>
        </div>

        <p className="text-[12px] text-zinc-400 line-clamp-2 leading-relaxed">{product.description}</p>

        {/* Seller Bar */}
        <div className="flex items-center justify-between pt-2 border-t border-zinc-800/80">
          <div
            onClick={(e) => {
              e.stopPropagation();
              onViewSellerProfile?.(product.sellerId);
            }}
            className="flex items-center gap-1.5 cursor-pointer group/seller"
          >
            <img
              src={product.sellerAvatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=100&q=80'}
              alt={product.sellerName}
              className="w-5 h-5 rounded-full object-cover border border-zinc-700"
            />
            <span className="text-[11px] font-bold text-zinc-300 group-hover/seller:text-emerald-400 truncate max-w-[100px]">
              {product.sellerName}
            </span>
            <VerifiedBadge rank={product.sellerRank} size="sm" showLabel={false} />
          </div>

          <span className="text-[11px] text-zinc-400 flex items-center gap-1 font-medium">
            <span className="material-symbols-outlined text-[14px] text-emerald-400">location_on</span>
            <span className="truncate max-w-[70px]">{product.dormLocation}</span>
          </span>
        </div>

        {/* Price & Action Row */}
        <div className="flex items-center justify-between pt-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">Price</p>
            <p className="text-lg font-black text-emerald-400 font-mono tracking-tight">
              {formattedPrice} <span className="text-[10px] text-zinc-400 font-bold uppercase">ETB</span>
            </p>
          </div>

          <button
            onClick={(e) => {
              e.stopPropagation();
              if (onQuickAction) onQuickAction(e);
              else onClick();
            }}
            className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-[12px] rounded-xl transition-all shadow-md active-press flex items-center gap-1"
          >
            <span className="material-symbols-outlined text-[16px]">shopping_cart</span>
            <span>Get Item</span>
          </button>
        </div>
      </div>
    </div>
  );
};
