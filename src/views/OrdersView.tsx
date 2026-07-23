import React, { useState, useEffect } from 'react';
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
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [ratingOrderMap, setRatingOrderMap] = useState<Record<string, { rating: number; comment: string }>>({});
  const [submittingRatingId, setSubmittingRatingId] = useState<string | null>(null);

  const loadOrders = async () => {
    if (!currentUser) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const data = await api.getOrders();
      setOrders(data);
    } catch (err) {
      console.error('Error loading orders:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, [currentUser]);

  const handleUpdateStatus = async (orderId: string, nextStatus: OrderStatus) => {
    try {
      await api.updateOrderStatus(orderId, nextStatus);
      loadOrders();
    } catch (err) {
      console.error('Error updating order status:', err);
    }
  };

  const handleRateSubmit = async (orderId: string) => {
    const entry = ratingOrderMap[orderId];
    if (!entry || !entry.rating) {
      alert('Please select a star rating from 1 to 5.');
      return;
    }
    setSubmittingRatingId(orderId);
    try {
      await api.rateOrder(orderId, entry.rating, entry.comment || '');
      await loadOrders();
    } catch (err) {
      console.error('Failed to submit rating:', err);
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
            Sign In / Register Now →
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20 md:pb-8 animate-fade-in max-w-4xl mx-auto text-zinc-100">
      <div className="flex justify-between items-center pb-3 border-b border-zinc-800">
        <div>
          <h1 className="font-bold text-[22px] text-emerald-400">EPSU Dorm Delivery & Orders</h1>
          <p className="text-[13px] text-zinc-400">Track active campus deliveries & rate sellers</p>
        </div>
        <button
          onClick={loadOrders}
          className="px-3 py-1.5 bg-zinc-800 text-emerald-400 border border-zinc-700 rounded-lg font-semibold text-[12px] flex items-center gap-1 hover:bg-emerald-600 hover:text-white transition-colors"
        >
          <span className="material-symbols-outlined text-[16px]">refresh</span>
          Refresh Status
        </button>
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
                          EPSUS Campus Admins will contact you at <strong className="text-amber-400">{o.sellerPhone || 'your registered phone'}</strong> to coordinate product pickup and service fulfillment.
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="font-bold text-amber-300">📋 Order Submitted to EPSUS Admin HQ</p>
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
                {isBuyer && (o.status === 'Completed' || o.status === 'Delivered') && (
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
                      <div className="text-[13px] text-zinc-300 bg-zinc-950 p-3 rounded-xl border border-zinc-800 space-y-1.5">
                        <div className="flex gap-1 text-amber-400 mb-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <span key={star} className="material-symbols-outlined text-[18px]">
                              {star <= (o.rating || 5) ? 'star' : 'star_outline'}
                            </span>
                          ))}
                        </div>
                        {o.reviewComment && <p className="italic text-zinc-300">"{o.reviewComment}"</p>}
                        
                        {o.feedbackApproved ? (
                          <div className="text-[11px] font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/30 flex items-center gap-1.5 w-fit">
                            <span className="material-symbols-outlined text-[14px]">verified</span>
                            <span>Rating Verified & Seller Recognized by Admin HQ</span>
                          </div>
                        ) : (
                          <div className="text-[11px] font-medium text-amber-300 bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/30 flex items-center gap-1.5 w-fit">
                            <span className="material-symbols-outlined text-[14px]">schedule</span>
                            <span>Feedback submitted - Pending EPSUS Admin review & seller score update</span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="flex items-center gap-2">
                          <span className="text-[12px] font-semibold text-zinc-400">Stars:</span>
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <button
                                key={star}
                                type="button"
                                onClick={() =>
                                  setRatingOrderMap((prev) => ({
                                    ...prev,
                                    [o.id]: { ...currentRatingState, rating: star },
                                  }))
                                }
                                className="text-amber-400 hover:scale-110 transition-transform p-1"
                              >
                                <span className="material-symbols-outlined text-[24px]">
                                  {star <= currentRatingState.rating ? 'star' : 'star_outline'}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>

                        <input
                          type="text"
                          value={currentRatingState.comment}
                          onChange={(e) =>
                            setRatingOrderMap((prev) => ({
                              ...prev,
                              [o.id]: { ...currentRatingState, comment: e.target.value },
                            }))
                          }
                          placeholder="Write feedback for seller (e.g., Fast delivery, great condition!)..."
                          className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-[13px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-amber-500"
                        />

                        <button
                          onClick={() => handleRateSubmit(o.id)}
                          disabled={submittingRatingId === o.id}
                          className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-xl text-[13px] transition-all flex items-center gap-1.5 shadow-md"
                        >
                          <span className="material-symbols-outlined text-[18px]">send</span>
                          <span>{submittingRatingId === o.id ? 'Submitting...' : 'Submit Rating & Review'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Action controls for Seller or Admin */}
                {(currentUser.role === 'seller' || currentUser.role === 'admin' || currentUser.id === o.sellerId) &&
                  o.status !== 'Completed' &&
                  o.status !== 'Cancelled' && (
                    <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800">
                      {currentStepIdx < ORDER_STEPS.length - 1 && (
                        <button
                          onClick={() =>
                            handleUpdateStatus(o.id, ORDER_STEPS[currentStepIdx + 1])
                          }
                          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-[13px] transition-transform active:scale-95 shadow-md emerald-glow"
                        >
                          Advance to "{ORDER_STEPS[currentStepIdx + 1]}" →
                        </button>
                      )}
                      <button
                        onClick={() => handleUpdateStatus(o.id, 'Cancelled')}
                        className="px-3 py-2 bg-rose-950 text-rose-300 border border-rose-800 rounded-xl font-bold text-[12px] hover:bg-rose-900 transition-colors"
                      >
                        Cancel
                      </button>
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
