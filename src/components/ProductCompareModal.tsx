import React from 'react';
import { Product } from '../types';
import { VerifiedBadge } from './VerifiedBadge';
import { useModalScrollLock } from '../hooks/useModalScrollLock';

interface ProductCompareModalProps {
  products: Product[];
  isOpen: boolean;
  onClose: () => void;
  onRemoveItem: (productId: string) => void;
  onClearAll: () => void;
  onSelectProduct: (product: Product) => void;
  onOrderNow: (product: Product) => void;
}

export const ProductCompareModal: React.FC<ProductCompareModalProps> = ({
  products,
  isOpen,
  onClose,
  onRemoveItem,
  onClearAll,
  onSelectProduct,
  onOrderNow,
}) => {
  useModalScrollLock(isOpen);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md overflow-y-auto overscroll-contain p-3 sm:p-6 flex items-center justify-center animate-fade-in">
      <div className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-5xl overflow-hidden shadow-2xl relative my-auto p-5 sm:p-6 space-y-4 max-h-[90vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex justify-between items-center pb-3 border-b border-zinc-800 shrink-0">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-emerald-400 text-[22px]">compare_arrows</span>
            <h3 className="font-bold text-[18px] sm:text-[20px] text-zinc-100">
              Compare Products ({products.length})
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {products.length > 0 && (
              <button
                onClick={onClearAll}
                className="px-3 py-1.5 text-[12px] font-bold text-rose-400 hover:bg-rose-500/10 rounded-xl transition-colors"
              >
                Clear All
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-full bg-zinc-900 text-zinc-400 hover:text-white border border-zinc-800"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
          </div>
        </div>

        {/* Content Table Area */}
        {products.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <span className="material-symbols-outlined text-[48px] text-zinc-600">compare_arrows</span>
            <p className="text-zinc-400 text-[14px]">No items added to compare list.</p>
            <p className="text-zinc-500 text-[12px]">Click &quot;+ Compare&quot; on any product card in the marketplace.</p>
          </div>
        ) : (
          <div className="overflow-x-auto flex-1 hide-scrollbar pt-2">
            <div className="min-w-[600px] grid grid-cols-1 gap-4">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-800">
                    <th className="p-3 text-[12px] uppercase font-extrabold text-zinc-500 w-32">Attribute</th>
                    {products.map((p) => (
                      <th key={p.id} className="p-3 w-1/3 min-w-[180px] align-top relative">
                        <button
                          onClick={() => onRemoveItem(p.id)}
                          className="absolute top-2 right-2 p-1 rounded-full bg-zinc-900 text-zinc-500 hover:text-rose-400"
                          title="Remove from comparison"
                        >
                          <span className="material-symbols-outlined text-[16px]">close</span>
                        </button>
                        <div className="space-y-2 pr-6">
                          <img
                            src={p.photos[0]}
                            alt={p.name}
                            className="w-20 h-20 rounded-xl object-cover border border-zinc-800"
                          />
                          <h4 className="font-bold text-[14px] text-zinc-100 line-clamp-2">{p.name}</h4>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-[13px] text-zinc-300">
                  <tr>
                    <td className="p-3 font-bold text-zinc-400 bg-zinc-900/30">Price</td>
                    {products.map((p) => (
                      <td key={p.id} className="p-3 font-extrabold text-emerald-400 text-[16px]">
                        {new Intl.NumberFormat('en-US').format(p.price)} ETB
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="p-3 font-bold text-zinc-400 bg-zinc-900/30">Category</td>
                    {products.map((p) => (
                      <td key={p.id} className="p-3 font-semibold text-zinc-200">
                        {p.category}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="p-3 font-bold text-zinc-400 bg-zinc-900/30">Condition</td>
                    {products.map((p) => (
                      <td key={p.id} className="p-3">
                        <span className="px-2.5 py-1 bg-zinc-900 rounded-lg text-emerald-300 border border-zinc-800 font-bold text-[12px]">
                          {p.condition || 'Good / Pre-owned'}
                        </span>
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="p-3 font-bold text-zinc-400 bg-zinc-900/30">Dorm Location</td>
                    {products.map((p) => (
                      <td key={p.id} className="p-3 text-zinc-300">
                        📍 {p.dormLocation}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="p-3 font-bold text-zinc-400 bg-zinc-900/30">Seller</td>
                    {products.map((p) => (
                      <td key={p.id} className="p-3">
                        <div className="flex items-center gap-2">
                          <img src={p.sellerAvatar} alt="" className="w-6 h-6 rounded-full object-cover" />
                          <span className="font-semibold text-zinc-200">{p.sellerName}</span>
                          <VerifiedBadge rank={p.sellerRank} verified={p.sellerVerified} showLabel={false} size="sm" />
                        </div>
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="p-3 font-bold text-zinc-400 bg-zinc-900/30">Negotiable</td>
                    {products.map((p) => (
                      <td key={p.id} className="p-3">
                        {p.negotiable ? (
                          <span className="text-amber-400 font-bold">Yes (Price Negotiable)</span>
                        ) : (
                          <span className="text-zinc-500">Fixed Price</span>
                        )}
                      </td>
                    ))}
                  </tr>

                  <tr>
                    <td className="p-3 font-bold text-zinc-400 bg-zinc-900/30">Action</td>
                    {products.map((p) => (
                      <td key={p.id} className="p-3">
                        <div className="space-y-2">
                          <button
                            onClick={() => {
                              onClose();
                              onOrderNow(p);
                            }}
                            className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[12px] rounded-xl shadow-sm"
                          >
                            Buy Now
                          </button>
                          <button
                            onClick={() => {
                              onClose();
                              onSelectProduct(p);
                            }}
                            className="w-full py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-semibold text-[11px] rounded-xl"
                          >
                            Full View
                          </button>
                        </div>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
