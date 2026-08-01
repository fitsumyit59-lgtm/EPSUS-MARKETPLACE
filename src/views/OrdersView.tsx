import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useScrollRestoration } from '../hooks/useScrollRestoration';
import { Order, OrderStatus, User } from '../types';
import { api } from '../services/api';

interface OrdersViewProps {
  currentUser: User | null;
  onOpenAuth: () => void;
}

const ORDER_STEPS: OrderStatus[] = [
  'Pending',
  'Accepted',
  'Preparing',
  'Out for delivery',
  'Completed',
];

export const OrdersView: React.FC<OrdersViewProps> = ({ currentUser, onOpenAuth }) => {
  useScrollRestoration('orders');

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [ratingOrderMap, setRatingOrderMap] = useState<Record<string, { rating: number; comment: string }>>({});
  const [submittingRatingId, setSubmittingRatingId] = useState<string | null>(null);

  const [hoverRating, setHoverRating] = useState<Record<string, number>>({});

  const loadOrders = async (silent = false) => {
    if (!currentUser) {
      setLoading(false);
      return;
    }
    try {
      if (!silent && orders.length === 0) setLoading(true);
      const data = (await api.getOrders()).filter(o => o);
      setOrders(data);
    } catch (err: any) {
      if (err?.message !== 'Failed to fetch') {
        console.error('Error loading orders:', err);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await loadOrders(true);
    setIsRefreshing(false);
  };

  useEffect(() => {
    loadOrders();
    const interval = setInterval(() => {
      loadOrders(true);
    }, 15000);
    return () => clearInterval(interval);
  }, [currentUser]);

  const handleUpdateStatus = async (orderId: string, nextStatus: OrderStatus) => {
    // Optimistic update
    const previousOrders = [...orders];
    setOrders((prev) => 
      prev.map(o => o && o.id === orderId ? { ...o, status: nextStatus } : o)
    );

    try {
      await api.updateOrderStatus(orderId, nextStatus);
      loadOrders(true); // Silent refresh to sync with server
    } catch (err) {
      console.error('Error updating order status:', err);
      setOrders(previousOrders); // Rollback on error
    }
  };

  const RATING_LABELS: Record<number, string> = {
    1: 'Poor',
    2: 'Fair',
    3: 'Good',
    4: 'Very Good',
    5: 'Excellent'
  };

  const handleRateSubmit = async (orderId: string) => {
    const entry = ratingOrderMap[orderId];
    if (!entry || !entry.rating) {
      alert('Please select a star rating from 1 to 5.');
      return;
    }
    setSubmittingRatingId(orderId);

    // Optimistic update
    const previousOrders = [...orders];
    setOrders((prev) => 
      prev.map(o => o && o.id === orderId ? { ...o, isRated: true, rating: entry.rating } : o)
    );

    try {
      await api.rateOrder(orderId, entry.rating, entry.comment || '');
      await loadOrders(true); // Silent refresh
    } catch (err) {
      console.error('Failed to submit rating:', err);
      setOrders(previousOrders); // Rollback on error
      alert('Could not submit rating. Please try again.');
    } finally {
      setSubmittingRatingId(null);
    }
  };

  if (!currentUser) {
    return (
      <div className="space-y-6 pb-20 md:pb-8 animate-fade-in max-w-4xl mx-auto text-zinc-100">
        <div className="bg-zinc-950 rounded-3xl p-10 text-center space-y-4 border border-zinc-800 shadow-xl">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto">
            <span className="material-symbols-outlined text-[36px]">local_shipping</span>
          </div>
          <h2 className="font-bold text-[22px] text-zinc-100">Dorm Deliveries & Order Management</h2>
          <p className="text-[14px] text-zinc-400 max-w-md mx-auto">
            Sign in or create an account to view, track, manage, and rate your campus dorm orders.
          </p>
          <button
            onClick={onOpenAuth}
            className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-[14px] shadow-lg emerald-glow transition-all"
          >
            Sign In →
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20 md:pb-8 animate-fade-in max-w-4xl mx-auto text-zinc-100">
      {/* Landing Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-zinc-950 via-zinc-900 to-emerald-950/40 p-6 md:p-8 border border-emerald-500/30 shadow-[0_0_25px_rgba(16,185,129,0.15)]">
        <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl -z-0 pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold uppercase tracking-wider mb-2">
              <span className="material-symbols-outlined text-[16px] animate-pulse">local_shipping</span>
              <span>Campus Dorm Delivery & Escrow Protection</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white">Dorm Delivery & Order Hub</h1>
            <p className="text-xs sm:text-sm text-zinc-300 mt-1 max-w-xl leading-relaxed">
              Real-time dispatch tracking, campus pickup status, buyer escrow protection, and instant seller ratings.
            </p>
          </div>
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs flex items-center gap-2 transition-all shadow-md shrink-0 disabled:opacity-50"
          >
            <span className={`material-symbols-outlined text-[18px] ${isRefreshing ? 'animate-spin' : ''}`}>refresh</span>
            <span>Refresh Status</span>
          </button>
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="bg-zinc-950 rounded-2xl p-10 text-center text-zinc-400 space-y-3 border border-zinc-800">
          <span className="material-symbols-outlined text-[48px] text-emerald-400">local_shipping</span>
          <p className="font-semibold text-[16px] text-zinc-200">No active dorm delivery orders found.</p>
          <p className="text-[13px]">Browse products on the marketplace and tap "Buy Now".</p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((o) => {
            const currentStepIdx = ORDER_STEPS.indexOf(o.status as OrderStatus);
            const isBuyer = o.buyerId === currentUser.id;
            const currentRatingState = ratingOrderMap[o.id] || { rating: o.rating || 5, comment: o.reviewComment || '' };

            return (
              <div
                key={o.id}
                className="bg-zinc-950 rounded-2xl p-5 shadow-level-1 border border-zinc-800 space-y-4"
              >
                {/* Order Top Bar */}
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 pb-3 border-b border-zinc-800">
                  <div>
                    <span className="font-bold text-[16px] text-emerald-400">{o.id}</span>
                    <span className="text-[12px] text-zinc-400 ml-2">
                      ({new Date(o.createdAt).toLocaleDateString()})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 bg-emerald-500/10 text-emerald-400 rounded-full font-bold text-[12px] border border-emerald-500/30">
                      {o.status}
                    </span>
                    <span className="px-3 py-1 bg-zinc-800 text-zinc-300 rounded-full font-bold text-[12px] border border-zinc-700/50">
                      {o.deliveryType}
                    </span>
                  </div>
                </div>

                {/* Product & Buyer/Seller Info */}
                <div className="flex gap-4 items-center">
                  <img
                    src={o.productPhoto}
                    alt={o.productName}
                    className="w-16 h-16 rounded-xl object-cover"
                  />
                  <div className="flex-1">
                    <h3 className="font-bold text-[15px] text-zinc-100">{o.productName}</h3>
                    <p className="text-[13px] text-zinc-400">
                      Seller: <span className="font-semibold text-emerald-400">{o.sellerName}</span> | Buyer: <span className="font-semibold text-zinc-200">{o.buyerName}</span>
                    </p>
                    <p className="font-bold text-[16px] text-emerald-400 mt-0.5">
                      {o.price.toLocaleString()} ETB
                    </p>
                  </div>
                </div>

                {/* Admin Seller Contact Dispatch Banner */}
                {o.status === 'Pending' && (
                  <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-xl text-[13px] text-amber-200 flex items-center gap-2.5">
                    <span className="material-symbols-outlined text-[20px] text-amber-400">admin_panel_settings</span>
                    {o.sellerId === currentUser.id ? (
                      <div>
                        <p className="font-bold text-amber-300">⚡ New Sale Received! Admin Action Pending</p>
                        <p className="text-[12px] text-zinc-300">
                          EUS Campus Admins will contact you at <strong className="text-amber-400">{o.sellerPhone || 'your registered phone'}</strong> to coordinate product pickup and service fulfillment.
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="font-bold text-amber-300">📋 Order Submitted to EUS Admin HQ</p>
                        <p className="text-[12px] text-zinc-300">
                          Admins are contacting seller <strong className="text-emerald-400">{o.sellerName}</strong> to verify inventory and arrange campus delivery.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Delivery Location Card */}
                <div className="p-3 bg-zinc-900 rounded-xl border border-zinc-800 text-[13px] text-zinc-300 space-y-1">
                  <p className="font-bold text-emerald-400 flex items-center gap-1">
                    <span className="material-symbols-outlined text-[16px]">location_on</span>
                    Delivery Location: {typeof o.deliveryLocation === 'string' ? o.deliveryLocation : `${o.deliveryLocation?.block || ''}, ${o.deliveryLocation?.building || ''}, ${o.deliveryLocation?.room || ''}`}
                  </p>
                  {o.notes && <p className="italic text-zinc-400">Note: "{o.notes}"</p>}
                </div>

                {/* Order Status Stepper */}
                <div className="pt-2">
                  <p className="text-[12px] font-bold text-zinc-200 mb-2">Delivery Progress:</p>
                  <div className="grid grid-cols-5 gap-1 text-center">
                    {ORDER_STEPS.map((step, idx) => {
                      const isDone = currentStepIdx >= idx;
                      const isCurrent = currentStepIdx === idx;
                      return (
                        <div key={step} className="flex flex-col items-center">
                          <div
                            className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold transition-all ${
                              isCurrent
                                ? 'bg-emerald-600 text-white ring-4 ring-emerald-500/20'
                                : isDone
                                ? 'bg-emerald-500 text-zinc-950 font-bold'
                                : 'bg-zinc-800 text-zinc-500'
                            }`}
                          >
                            {isDone ? '✓' : idx + 1}
                          </div>
                          <span className="text-[10px] font-semibold text-zinc-400 mt-1 line-clamp-1">
                            {step}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Rate Order Section (For Buyer when Order is Delivered/Completed) */}
                {isBuyer && (o.status === 'Completed' || (o.status as string) === 'Delivered') && (
                  <div className="mt-4 p-4 bg-zinc-900/80 rounded-2xl border border-amber-500/30 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-[14px] text-amber-400 flex items-center gap-1">
                        <span className="material-symbols-outlined text-[18px]">grade</span>
                        {o.rating ? 'Order Rating & Review' : 'Rate Seller & Experience'}
                      </h4>
                      {o.rating && (
                        <span className="text-[12px] font-extrabold text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/30">
                          {o.rating} / 5 Stars
                        </span>
                      )}
                    </div>

                    {o.rating ? (
                      <motion.div 
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="text-[13px] text-zinc-300 bg-zinc-950 p-4 rounded-xl border border-zinc-800 space-y-2.5 shadow-inner"
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex gap-0.5 text-amber-400">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <span key={star} className="material-symbols-outlined text-[20px] fill-current">
                                {star <= (o.rating || 5) ? 'star' : 'star_outline'}
                              </span>
                            ))}
                          </div>
                          <span className="text-[12px] font-bold text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-md">
                            {RATING_LABELS[o.rating || 5]}
                          </span>
                        </div>
                        {o.reviewComment && (
                          <p className="italic text-zinc-400 border-l-2 border-zinc-800 pl-3 py-1">
                            "{o.reviewComment}"
                          </p>
                        )}
                        
                        {o.feedbackApproved ? (
                          <div className="text-[11px] font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-1.5 rounded-lg border border-emerald-500/30 flex items-center gap-2 w-fit">
                            <span className="material-symbols-outlined text-[16px]">verified</span>
                            <span>Rating Verified & Approved by Admin HQ</span>
                          </div>
                        ) : (
                          <div className="text-[11px] font-medium text-amber-300 bg-amber-500/10 px-2.5 py-1.5 rounded-lg border border-amber-500/30 flex items-center gap-2 w-fit">
                            <span className="material-symbols-outlined text-[16px] animate-pulse">schedule</span>
                            <span>Pending EUS Admin review & verification</span>
                          </div>
                        )}
                      </motion.div>
                    ) : (
                      <div className="space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                          <div className="flex items-center gap-1.5">
                            {[1, 2, 3, 4, 5].map((star) => {
                              const isActive = star <= (hoverRating[o.id] || currentRatingState.rating);
                              return (
                                <button
                                  key={star}
                                  type="button"
                                  onMouseEnter={() => setHoverRating(prev => ({ ...prev, [o.id]: star }))}
                                  onMouseLeave={() => setHoverRating(prev => ({ ...prev, [o.id]: 0 }))}
                                  onClick={() =>
                                    setRatingOrderMap((prev) => ({
                                      ...prev,
                                      [o.id]: { ...currentRatingState, rating: star },
                                    }))
                                  }
                                  className={`transition-all duration-200 transform hover:scale-125 ${
                                    isActive ? 'text-amber-400' : 'text-zinc-700'
                                  }`}
                                >
                                  <span className={`material-symbols-outlined text-[32px] ${isActive ? 'fill-current' : ''}`}>
                                    {isActive ? 'star' : 'star_outline'}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                          
                          {(hoverRating[o.id] || currentRatingState.rating) > 0 && (
                            <motion.span 
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              className="text-[14px] font-black text-amber-500 uppercase tracking-tighter"
                            >
                              {RATING_LABELS[hoverRating[o.id] || currentRatingState.rating]}
                            </motion.span>
                          )}
                        </div>

                        <div className="relative">
                          <textarea
                            rows={2}
                            value={currentRatingState.comment}
                            onChange={(e) =>
                              setRatingOrderMap((prev) => ({
                                ...prev,
                                [o.id]: { ...currentRatingState, comment: e.target.value },
                              }))
                            }
                            placeholder="Tell others about your experience with this seller..."
                            className="w-full px-4 py-3 bg-zinc-950 border border-zinc-800 rounded-2xl text-[14px] text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/20 transition-all resize-none"
                          />
                        </div>

                        <button
                          onClick={() => handleRateSubmit(o.id)}
                          disabled={submittingRatingId === o.id || !currentRatingState.rating}
                          className={`w-full sm:w-fit px-6 py-3 font-bold rounded-xl text-[14px] transition-all flex items-center justify-center gap-2 shadow-lg ${
                            !currentRatingState.rating
                              ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                              : 'bg-amber-600 hover:bg-amber-500 text-white active:scale-95'
                          }`}
                        >
                          {submittingRatingId === o.id ? (
                            <>
                              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                              <span>Submitting...</span>
                            </>
                          ) : (
                            <>
                              <span className="material-symbols-outlined text-[20px]">verified_user</span>
                              <span>Confirm & Submit Review</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Action controls for Seller, Buyer, or Admin */}
                {o.status !== 'Completed' && o.status !== 'Cancelled' && (
                  <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 pt-3 border-t border-zinc-800">
                    {/* Buyer-specific controls */}
                    {isBuyer ? (
                      <div className="flex flex-wrap items-center gap-2 flex-1 justify-between sm:justify-start">
                        {/* Cancel order button for buyer - only when Pending */}
                        {o.status === 'Pending' && (
                          <button
                            onClick={() => {
                              if (window.confirm('Are you sure you want to cancel this order? The seller will be notified.')) {
                                handleUpdateStatus(o.id, 'Cancelled');
                              }
                            }}
                            className="px-3.5 py-2 bg-rose-950/40 hover:bg-rose-950/80 text-rose-300 border border-rose-800/60 rounded-xl font-bold text-[12px] transition-all hover:border-rose-700"
                          >
                            Cancel Order
                          </button>
                        )}

                        {/* Completed button for buyer - only visible when Out for delivery */}
                        {o.status === 'Out for delivery' ? (
                          <button
                            onClick={() => handleUpdateStatus(o.id, 'Completed')}
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-[13px] transition-all active:scale-95 shadow-md emerald-glow flex items-center gap-1 animate-pulse"
                          >
                            <span className="material-symbols-outlined text-[16px]">check_circle</span>
                            Mark as Completed & Received ✓
                          </button>
                        ) : (
                          <div className="flex items-center gap-2 text-[12px] text-amber-400 bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 rounded-xl font-semibold">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                            <span>Awaiting delivery dispatch (Currently {o.status})</span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-[12px] text-zinc-500 italic">
                        Waiting for buyer to mark delivery as completed.
                      </div>
                    )}

                    {/* Seller/Admin controls */}
                    {(currentUser.role === 'admin' || currentUser.role === 'owner' || currentUser.id === o.sellerId) && (
                      <div className="flex items-center gap-2 justify-end">
                        {/* Only advance if the next step is not Completed */}
                        {currentStepIdx < ORDER_STEPS.length - 1 && ORDER_STEPS[currentStepIdx + 1] !== 'Completed' && (
                          <button
                            onClick={() =>
                              handleUpdateStatus(o.id, ORDER_STEPS[currentStepIdx + 1])
                            }
                            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-[13px] transition-all active:scale-95 shadow-md emerald-glow"
                          >
                            Advance to "{ORDER_STEPS[currentStepIdx + 1]}" →
                          </button>
                        )}
                        
                        {o.status === 'Pending' && (
                          <button
                            onClick={() => {
                              if (window.confirm('Are you sure you want to cancel this order?')) {
                                handleUpdateStatus(o.id, 'Cancelled');
                              }
                            }}
                            className="px-3 py-2 bg-rose-950 text-rose-300 border border-rose-800 rounded-xl font-bold text-[12px] hover:bg-rose-900 transition-all"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
