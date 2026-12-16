const fs = require('fs');

// We will overwrite ProductCard.tsx to be a highly polished 2026 solid component
const productCardContent = `import React, { useState } from 'react';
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
        className="group bg-zinc-950 rounded-2xl border border-zinc-800 transition-all duration-200 hover:border-zinc-700 cursor-pointer p-4 flex flex-col sm:flex-row gap-4 sm:items-center w-full"
      >
        <div className="relative shrink-0">
          <img
            src={photos[0]}
            alt={product.name}
            className="w-24 h-24 sm:w-28 sm:h-28 object-cover rounded-xl bg-zinc-900 border border-zinc-800"
          />
          {isOfficial && (
            <span className="absolute -top-2 -right-2 px-2 py-0.5 bg-amber-500 text-zinc-950 font-black text-[9px] uppercase tracking-wider rounded-md shadow-sm">
              Official
            </span>
          )}
        </div>
        <div className="flex-1 min-w-0 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-extrabold text-accent-primary uppercase tracking-wider bg-accent-primary/10 px-2 py-0.5 rounded-md">
                {product.category}
              </span>
              <span className="text-[11px] font-bold text-zinc-500 bg-zinc-900 px-2 py-0.5 rounded-md border border-zinc-800">
                {product.condition}
              </span>
            </div>
            <h4 className="mt-1.5 font-extrabold text-white text-base sm:text-lg line-clamp-1 group-hover:text-accent-primary transition-colors">
              {product.name}
            </h4>
            <p className="mt-1 text-[12px] text-zinc-400 line-clamp-2">
              {product.description}
            </p>
          </div>
          <div className="mt-3 flex items-center justify-between">
            <div
              onClick={(e) => {
                e.stopPropagation();
                onViewSellerProfile?.(product.sellerId);
              }}
              className="flex items-center gap-2 hover:text-accent-primary transition-colors"
            >
              <img src={product.sellerAvatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=100&q=80'} alt="" className="w-5 h-5 rounded-full object-cover border border-zinc-800" />
              <span className="text-[12px] font-bold text-zinc-300">
                {product.sellerName}
              </span>
              <VerifiedBadge rank={product.sellerRank} size="sm" showLabel={false} />
            </div>
          </div>
        </div>
        <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between border-t sm:border-t-0 border-zinc-800 pt-3 sm:pt-0 sm:pl-4 sm:border-l shrink-0">
          <div className="text-left sm:text-right">
            <p className="text-xl font-black text-accent-primary font-mono tracking-tight">
              {formattedPrice} <span className="text-[10px] text-zinc-500 uppercase tracking-wider">ETB</span>
            </p>
          </div>
          <div className="flex items-center gap-2 mt-0 sm:mt-2">
            {onWishlistToggle && (
              <button
                onClick={(e) => onWishlistToggle(e, product.id)}
                className={\`p-2 rounded-xl transition-colors \${
                  isWishlisted ? 'bg-rose-500/10 text-rose-400' : 'bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800'
                }\`}
              >
                <span className={\`material-symbols-outlined text-[18px] \${isWishlisted ? 'fill' : ''}\`}>favorite</span>
              </button>
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (onQuickAction) onQuickAction(e);
                else onClick();
              }}
              className="px-4 py-2 bg-white text-zinc-950 hover:bg-zinc-200 font-extrabold text-[12px] rounded-xl transition-colors shadow-sm"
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
      className={\`group bg-zinc-950 rounded-2xl border transition-colors duration-200 hover:border-zinc-700 cursor-pointer flex flex-col overflow-hidden \${isOfficial ? 'border-amber-500/30' : 'border-zinc-800'}\`}
    >
      <div className="relative aspect-[4/3] bg-zinc-900 overflow-hidden group/photo">
        <img
          src={photos[activeImgIdx] || photos[0]}
          alt={product.name}
          className="w-full h-full object-cover transition-transform duration-500 group-hover/photo:scale-105"
        />
        {photos.length > 1 && (
          <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-1.5 z-10 opacity-0 group-hover/photo:opacity-100 transition-opacity">
            {photos.map((_, idx) => (
              <button
                key={idx}
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveImgIdx(idx);
                }}
                className={\`h-1.5 rounded-full transition-all \${activeImgIdx === idx ? 'bg-white w-4' : 'bg-white/40 w-1.5 hover:bg-white/70'}\`}
              />
            ))}
          </div>
        )}
        <div className="absolute top-2 left-2 right-2 flex items-start justify-between z-10 pointer-events-none">
          <div className="flex flex-col gap-1 pointer-events-auto">
            <span className="px-2 py-1 bg-zinc-950/90 text-[10px] font-black text-white uppercase tracking-wider rounded-lg shadow-sm">
              {product.category}
            </span>
            {isOfficial && (
              <span className="px-2 py-1 bg-amber-500 text-zinc-950 font-black text-[9px] uppercase tracking-wider rounded-lg shadow-sm">
                Official
              </span>
            )}
          </div>
          <div className="flex flex-col gap-1 pointer-events-auto">
            {onWishlistToggle && (
              <button
                onClick={(e) => onWishlistToggle(e, product.id)}
                className={\`p-1.5 rounded-full shadow-sm transition-colors \${
                  isWishlisted ? 'bg-rose-500 text-white' : 'bg-zinc-950/90 text-zinc-300 hover:text-white'
                }\`}
              >
                <span className={\`material-symbols-outlined text-[16px] \${isWishlisted ? 'fill' : ''}\`}>favorite</span>
              </button>
            )}
          </div>
        </div>
      </div>
      
      <div className={\`flex flex-col flex-1 \${viewLayout === 'dense' ? 'p-3' : 'p-4'}\`}>
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-[10px] font-bold text-zinc-500 bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-800 shrink-0">
            {product.condition}
          </span>
          <span className="text-[10px] text-zinc-500 flex items-center gap-0.5 truncate">
            <span className="material-symbols-outlined text-[12px]">location_on</span>
            {product.dormLocation}
          </span>
        </div>
        
        <h4 className="font-extrabold text-white text-[14px] leading-tight line-clamp-2 group-hover:text-accent-primary transition-colors">
          {product.name}
        </h4>
        
        <div className="mt-auto pt-3 flex items-center justify-between">
          <p className="text-lg font-black text-white font-mono tracking-tight">
            {formattedPrice} <span className="text-[9px] text-zinc-500 font-bold uppercase">ETB</span>
          </p>
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (onQuickAction) onQuickAction(e);
              else onClick();
            }}
            className="w-8 h-8 rounded-full bg-white text-zinc-950 hover:bg-zinc-200 flex items-center justify-center transition-colors shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]">add</span>
          </button>
        </div>
      </div>
    </div>
  );
};
`;

fs.writeFileSync('src/components/ProductCard.tsx', productCardContent, 'utf8');

