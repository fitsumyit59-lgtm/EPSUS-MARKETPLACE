import React from 'react';
import { Product } from '../types';
import { VerifiedBadge } from './VerifiedBadge';

interface ProductCardProps {
  product: Product;
  onClick: () => void;
  onQuickAction?: (e: React.MouseEvent) => void;
  onViewSellerProfile?: (sellerId: string) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onClick,
  onQuickAction,
  onViewSellerProfile,
}) => {
  const formattedPrice = new Intl.NumberFormat('en-US').format(product.price);
  const isOfficial = Boolean(product.isAdminOfficial);

  return (
    <div
      onClick={onClick}
      className={`bg-zinc-950 rounded-xl p-3 shadow-level-1 transition-all border group cursor-pointer flex flex-col justify-between relative ${
        isOfficial
          ? 'border-amber-500/80 ring-2 ring-amber-500/30 hover:border-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.15)] bg-gradient-to-b from-amber-950/20 via-[#0F0F12] to-[#0F0F12]'
          : 'border-zinc-800 hover:border-emerald-500/40 hover:shadow-level-2'
      }`}
    >
      {/* Top Banner for Admin Official Listing */}
      {isOfficial && (
        <div className="mb-2 bg-gradient-to-r from-amber-500 via-amber-400 to-amber-600 text-zinc-950 px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center justify-between shadow-md">
          <div className="flex items-center gap-1">
            <span className="material-symbols-outlined text-[13px]">verified</span>
            <span>{product.officialBadgeText || '👑 OFFICIAL EPSUS ADMIN PROVIDER'}</span>
          </div>
          <span className="bg-zinc-950/80 text-amber-300 text-[9px] px-1.5 py-0.2 rounded font-bold">
            PINNED TOP
          </span>
        </div>
      )}

      <div>
        <div className="relative aspect-square rounded-lg overflow-hidden mb-3 bg-zinc-800">
          <img
            src={product.photos[0] || 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=80'}
            alt={product.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            loading="lazy"
          />

          {/* Badge Overlay */}
          <div className="absolute top-2 right-2 bg-zinc-900/90 backdrop-blur-sm p-1.5 rounded-full shadow-sm border border-zinc-800">
            <VerifiedBadge rank={product.sellerRank} verified={product.sellerVerified} showLabel={false} size="sm" />
          </div>

          {/* Official Seal Badge */}
          {isOfficial && (
            <div className="absolute bottom-2 left-2 bg-amber-500/90 text-zinc-950 font-black px-2 py-0.5 rounded text-[10px] uppercase flex items-center gap-1 shadow backdrop-blur-sm">
              <span className="material-symbols-outlined text-[12px]">security</span>
              <span>Admin HQ Verified</span>
            </div>
          )}

          {/* Availability tag */}
          {!isOfficial && product.availability !== 'In Stock' && (
            <div className="absolute bottom-2 left-2 bg-zinc-950/80 backdrop-blur-sm text-zinc-200 px-2 py-0.5 rounded text-[11px] font-semibold border border-zinc-800">
              {product.availability}
            </div>
          )}
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <p className="font-semibold text-[11px] text-zinc-400 uppercase tracking-wider">
              {product.category}
            </p>
            {isOfficial && (
              <span className="text-[10px] font-bold text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">
                Official Campus Direct
              </span>
            )}
          </div>
          <h4 className={`font-medium text-[15px] line-clamp-1 transition-colors ${
            isOfficial ? 'text-amber-200 font-bold group-hover:text-amber-400' : 'text-zinc-100 group-hover:text-emerald-400'
          }`}>
            {product.name}
          </h4>
          <p className="text-[12px] text-zinc-400 flex items-center gap-1 mt-0.5">
            <span className={`material-symbols-outlined text-[14px] ${isOfficial ? 'text-amber-400' : 'text-emerald-500'}`}>
              location_on
            </span>
            {product.dormLocation}
          </p>

          {/* Seller Profile Link Pill */}
          <div
            onClick={(e) => {
              e.stopPropagation();
              if (onViewSellerProfile) onViewSellerProfile(product.sellerId);
            }}
            className="mt-2 flex items-center gap-1.5 px-2 py-1 rounded-lg bg-zinc-900/90 border border-zinc-800 hover:border-emerald-500/50 cursor-pointer group/seller transition-all w-fit"
            title={`View ${product.sellerName}'s Profile & Portfolio`}
          >
            <img
              src={product.sellerAvatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=100&q=80'}
              alt={product.sellerName}
              className="w-4 h-4 rounded-full object-cover"
            />
            <span className="text-[11px] font-medium text-zinc-300 group-hover/seller:text-emerald-400 truncate max-w-[120px]">
              {product.sellerName}
            </span>
            <span className="material-symbols-outlined text-[12px] text-zinc-500 group-hover/seller:text-emerald-400">
              arrow_forward
            </span>
          </div>
        </div>
      </div>

      <div className="flex justify-between items-center mt-3 pt-2 border-t border-zinc-800/80">
        <div>
          <span className={`font-bold text-[18px] ${isOfficial ? 'text-amber-400' : 'text-emerald-400'}`}>
            {formattedPrice} ETB
          </span>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            if (onQuickAction) onQuickAction(e);
            else onClick();
          }}
          aria-label="View or Buy Product"
          className={`w-9 h-9 rounded-full flex items-center justify-center transition-transform active:scale-90 shadow-sm text-white ${
            isOfficial ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold' : 'bg-emerald-600 hover:bg-emerald-500'
          }`}
        >
          <span className="material-symbols-outlined text-[20px]">
            {isOfficial ? 'shopping_bag' : 'add'}
          </span>
        </button>
      </div>
    </div>
  );
};
