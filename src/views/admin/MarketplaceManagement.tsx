import React, { useState } from 'react';
import { Product, Order } from '../../types';
import { api } from '../../services/api';

export const MarketplaceManagement: React.FC<{ products: Product[], orders: Order[], onRefresh: () => void }> = ({ products, orders, onRefresh }) => {
  const [activeTab, setActiveTab] = useState<'listings' | 'orders'>('listings');
  const [listingsFilter, setListingsFilter] = useState<'all' | 'pending' | 'approved'>('all');

  const handleDelete = async (id: string) => {
    if (window.confirm('Delete listing permanently?')) {
      await api.deleteProduct(id);
      onRefresh();
    }
  };

  const handleUpdateStatus = async (id: string, status: string) => {
    await api.updateOrderStatusAdmin(id, status);
    onRefresh();
  };

  const handleApproveStatus = async (id: string, approve: boolean) => {
    await api.updateProduct(id, { isApproved: approve });
    onRefresh();
  };

  const filteredProducts = products.filter(p => {
    if (listingsFilter === 'pending') return !p.isApproved;
    if (listingsFilter === 'approved') return p.isApproved;
    return true;
  });

  const pendingCount = products.filter(p => !p.isApproved).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-4 items-center justify-between">
        <div className="flex gap-2 p-1 bg-zinc-900 rounded-xl w-max border border-zinc-800">
          <button 
            onClick={() => setActiveTab('listings')} 
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors flex items-center gap-2 ${activeTab === 'listings' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'}`}
          >
            <span>Listings ({products.length})</span>
            {pendingCount > 0 && (
              <span className="bg-amber-500/20 text-amber-400 border border-amber-500/30 text-[10px] px-1.5 py-0.5 rounded font-black">
                {pendingCount} PENDING
              </span>
            )}
          </button>
          <button 
            onClick={() => setActiveTab('orders')} 
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors ${activeTab === 'orders' ? 'bg-zinc-800 text-white' : 'text-zinc-400 hover:text-zinc-200'}`}
          >
            Orders ({orders.length})
          </button>
        </div>

        {activeTab === 'listings' && (
          <div className="flex gap-1 bg-zinc-900 border border-zinc-850 p-1 rounded-xl">
            {(['all', 'pending', 'approved'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setListingsFilter(mode)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all uppercase tracking-wider ${
                  listingsFilter === mode 
                    ? 'bg-zinc-800 text-zinc-100 shadow-sm' 
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {mode} ({mode === 'all' ? products.length : mode === 'pending' ? pendingCount : products.length - pendingCount})
              </button>
            ))}
          </div>
        )}
      </div>

      {activeTab === 'listings' && (
        <>
          {filteredProducts.length === 0 ? (
            <div className="text-center py-12 bg-zinc-950 border border-zinc-800 rounded-2xl">
              <span className="material-symbols-outlined text-[48px] text-zinc-600 block mb-2">storefront</span>
              <p className="text-zinc-400 text-sm font-semibold">No listings found matching this filter.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredProducts.map(p => (
                <div key={p.id} className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 flex flex-col gap-3 group relative overflow-hidden">
                  
                  {/* Status Ribbon/Badge */}
                  <div className="absolute top-4 right-4 z-10">
                    <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black tracking-wider uppercase border ${
                      p.isApproved 
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                        : 'bg-amber-500/10 text-amber-400 border-amber-500/20 animate-pulse'
                    }`}>
                      {p.isApproved ? 'Live & Approved' : 'Pending Review'}
                    </span>
                  </div>

                  <div className="flex gap-4">
                    <img src={p.photos[0]} className="w-20 h-20 rounded-xl object-cover border border-zinc-800" alt={p.name} />
                    <div className="flex-1 pr-16">
                      <h4 className="font-bold text-zinc-100 line-clamp-1">{p.name}</h4>
                      <p className="text-emerald-400 font-black mt-0.5">{p.price} ETB</p>
                      <p className="text-[11px] text-zinc-500 mt-1">Seller: <span className="text-zinc-300 font-medium">{p.sellerName}</span></p>
                    </div>
                  </div>

                  <div className="flex justify-between items-center pt-3 border-t border-zinc-850 mt-auto">
                    <span className="text-[10px] text-zinc-500 font-bold uppercase">{p.category}</span>
                    <div className="flex gap-2">
                      {/* Approval toggle controls */}
                      {p.isApproved ? (
                        <button 
                          onClick={() => handleApproveStatus(p.id, false)} 
                          className="px-2.5 py-1.5 bg-zinc-900 hover:bg-amber-600/20 text-amber-500 hover:text-amber-400 border border-zinc-800 hover:border-amber-500/30 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1"
                          title="Place on Hold/Reject"
                        >
                          <span className="material-symbols-outlined text-[14px]">pause</span>
                          <span>Hold</span>
                        </button>
                      ) : (
                        <button 
                          onClick={() => handleApproveStatus(p.id, true)} 
                          className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-zinc-950 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1 shadow-lg shadow-emerald-600/10"
                          title="Approve Listing"
                        >
                          <span className="material-symbols-outlined text-[14px]">done</span>
                          <span>Approve</span>
                        </button>
                      )}

                      <button 
                        onClick={() => handleDelete(p.id)} 
                        className="p-1.5 bg-zinc-900 hover:bg-rose-600/20 text-zinc-400 hover:text-rose-400 border border-zinc-800 hover:border-rose-500/30 rounded-xl transition-all" 
                        title="Remove Listing Permanently"
                      >
                        <span className="material-symbols-outlined text-[16px]">delete</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {activeTab === 'orders' && (
        <div className="space-y-3">
          {/* Mobile Stacked Card View for Orders */}
          <div className="space-y-3 sm:hidden">
            {orders.map(o => (
              <div key={o.id} className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-3 shadow-md">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono text-zinc-500">ID: {o.id.substring(0, 10)}</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${(o.status as string).toLowerCase() === 'completed' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : (o.status as string).toLowerCase() === 'pending' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' : (o.status as string).toLowerCase() === 'cancelled' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' : 'bg-sky-500/20 text-sky-400 border border-sky-500/30'}`}>
                    {o.status}
                  </span>
                </div>

                <div>
                  <h4 className="font-bold text-zinc-100 text-sm">{o.productName}</h4>
                  <div className="flex gap-4 text-xs text-zinc-400 mt-1">
                    <span>Buyer: <code className="text-zinc-300 font-mono">{o.buyerId.substring(0, 8)}</code></span>
                    <span>Seller: <code className="text-zinc-300 font-mono">{o.sellerId.substring(0, 8)}</code></span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-zinc-850">
                  <span className="text-xs text-zinc-500 font-bold uppercase">Update Status:</span>
                  <select 
                    value={o.status}
                    onChange={(e) => handleUpdateStatus(o.id, e.target.value)}
                    className="bg-zinc-900 border border-zinc-700 rounded-xl text-xs px-3 py-2 text-zinc-200 outline-none focus:border-emerald-500 min-h-[44px]"
                  >
                    <option value="pending">Pending</option>
                    <option value="processing">Processing</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Table View for Orders */}
          <div className="hidden sm:block overflow-x-auto bg-zinc-950/80 rounded-2xl border border-zinc-800">
            <table className="w-full text-left">
              <thead className="bg-zinc-900 text-xs font-bold text-zinc-400 uppercase tracking-wider border-b border-zinc-800">
                <tr>
                  <th className="px-6 py-4">Order ID</th>
                  <th className="px-6 py-4">Product</th>
                  <th className="px-6 py-4">Buyer/Seller</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/50">
                {orders.map(o => (
                  <tr key={o.id} className="hover:bg-zinc-800/30">
                    <td className="px-6 py-4 text-xs font-mono text-zinc-500">{o.id}</td>
                    <td className="px-6 py-4 font-semibold text-sm text-zinc-200">{o.productName}</td>
                    <td className="px-6 py-4 text-xs text-zinc-400">
                      <div>B: {o.buyerId.substring(0, 8)}</div>
                      <div>S: {o.sellerId.substring(0, 8)}</div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2 py-1 rounded text-[10px] font-black uppercase tracking-wider ${(o.status as string).toLowerCase() === 'completed' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : (o.status as string).toLowerCase() === 'pending' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' : (o.status as string).toLowerCase() === 'cancelled' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' : 'bg-sky-500/20 text-sky-400 border border-sky-500/30'}`}>
                        {o.status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <select 
                        value={o.status}
                        onChange={(e) => handleUpdateStatus(o.id, e.target.value)}
                        className="bg-zinc-900 border border-zinc-700 rounded-lg text-xs px-2 py-1 text-zinc-300 outline-none focus:border-emerald-500"
                      >
                        <option value="pending">Pending</option>
                        <option value="processing">Processing</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
