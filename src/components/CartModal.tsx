import React, { useState } from 'react';
import { User, Product } from '../types';

export interface CartItem {
  product: Product;
  quantity: number;
}

interface CartModalProps {
  cart: CartItem[];
  currentUser: User | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemoveFromCart: (productId: string) => void;
  onCheckout: (data: {
    deliveryType: 'Dorm-to-door' | 'Campus Pickup';
    deliveryLocation: { block: string; building: string; room: string };
    notes?: string;
    totalAmount: number;
  }) => Promise<void>;
}

export const CartModal: React.FC<CartModalProps> = ({
  cart,
  currentUser,
  isOpen,
  onClose,
  onUpdateQuantity,
  onRemoveFromCart,
  onCheckout,
}) => {
  const [deliveryType, setDeliveryType] = useState<'Dorm-to-door' | 'Campus Pickup'>(
    'Dorm-to-door'
  );
  
  const dormLoc = currentUser?.dormLocation;
  const [block, setBlock] = useState(
    typeof dormLoc === 'object' && dormLoc?.block ? dormLoc.block : 'Block B'
  );
  const [building, setBuilding] = useState(
    typeof dormLoc === 'object' && dormLoc?.building ? dormLoc.building : 'Building 4'
  );
  const [room, setRoom] = useState(
    typeof dormLoc === 'object' && dormLoc?.room ? dormLoc.room : 'Room 204'
  );
  const [notes, setNotes] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  // Calculations
  const rawSubtotal = cart.reduce((acc, item) => acc + item.product.price * item.quantity, 0);
  const totalItemsCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  // Student Bundle Discount: 10% off if 2+ items or subtotal > 300 ETB
  const isBundleEligible = totalItemsCount >= 2 || rawSubtotal >= 300;
  const bundleDiscount = isBundleEligible ? Math.round(rawSubtotal * 0.10) : 0;

  // Promo code discount
  const promoDiscount = appliedPromo === 'EPSUS2026' ? 50 : appliedPromo === 'STUDENT' ? 30 : 0;

  // Delivery fee: Free if subtotal >= 400 ETB or with promo code, else 25 ETB for dorm-to-door
  const freeDeliveryThreshold = 400;
  const isFreeDelivery = rawSubtotal >= freeDeliveryThreshold || appliedPromo === 'EPSUS2026';
  const deliveryFee = deliveryType === 'Campus Pickup' ? 0 : (isFreeDelivery ? 0 : 25);

  const finalTotal = Math.max(0, rawSubtotal - bundleDiscount - promoDiscount + deliveryFee);
  const amountToFreeDelivery = Math.max(0, freeDeliveryThreshold - rawSubtotal);

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    const code = promoCode.trim().toUpperCase();
    if (code === 'EPSUS2026' || code === 'STUDENT') {
      setAppliedPromo(code);
    } else {
      alert('Invalid campus promo code. Try "EPSUS2026" or "STUDENT".');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setIsSubmitting(true);
    try {
      await onCheckout({
        deliveryType,
        deliveryLocation: { block, building, room },
        notes: notes ? `${notes} [Promo: ${appliedPromo || 'None'}]` : (appliedPromo ? `[Promo: ${appliedPromo}]` : undefined),
        totalAmount: finalTotal,
      });
    } catch (err) {
      console.error('Checkout error:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/75 backdrop-blur-md p-4 animate-fade-in">
      <div className="bg-zinc-950 text-zinc-100 rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-zinc-800 overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-center pb-4 border-b border-zinc-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <span className="material-symbols-outlined text-[20px]">shopping_cart</span>
            </div>
            <div>
              <h2 className="font-extrabold text-[18px] text-zinc-100 flex items-center gap-2">
                EPSUS Student Cart
                <span className="px-2 py-0.5 bg-emerald-500 text-zinc-950 text-[10px] font-extrabold rounded-full">
                  {totalItemsCount} {totalItemsCount === 1 ? 'Item' : 'Items'}
                </span>
              </h2>
              <p className="text-[11px] text-zinc-400">Multi-item order with 20-min express dorm delivery</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-zinc-900 hover:bg-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white transition-colors border border-zinc-800"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Persuasive Free Delivery Progress Bar */}
        {cart.length > 0 && deliveryType === 'Dorm-to-door' && (
          <div className="my-3 p-3 bg-gradient-to-r from-emerald-950/40 via-zinc-900 to-zinc-900 rounded-xl border border-emerald-500/30 text-[12px] space-y-1.5">
            <div className="flex justify-between font-semibold text-zinc-200">
              <span className="flex items-center gap-1 text-emerald-400">
                <span className="material-symbols-outlined text-[16px]">local_shipping</span>
                {isFreeDelivery ? '🎉 FREE Express Dorm Delivery Unlocked!' : `Add ${amountToFreeDelivery} ETB for FREE Dorm Delivery`}
              </span>
              <span className="text-zinc-400">{rawSubtotal} / {freeDeliveryThreshold} ETB</span>
            </div>
            <div className="w-full bg-zinc-800 h-2 rounded-full overflow-hidden">
              <div
                className="bg-emerald-500 h-full transition-all duration-500 rounded-full"
                style={{ width: `${Math.min(100, (rawSubtotal / freeDeliveryThreshold) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {/* Cart Items List */}
        <div className="my-2 space-y-3 max-h-56 overflow-y-auto pr-1 custom-scrollbar flex-1">
          {cart.length === 0 ? (
            <div className="text-center py-12 space-y-3">
              <span className="material-symbols-outlined text-zinc-600 text-[48px]">remove_shopping_cart</span>
              <p className="text-zinc-400 text-[14px] font-medium">Your student cart is currently empty.</p>
              <button
                onClick={onClose}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-[13px] font-bold shadow-sm"
              >
                Browse Campus Marketplace
              </button>
            </div>
          ) : (
            cart.map((item) => {
              const itemTotal = item.product.price * item.quantity;
              return (
                <div
                  key={item.product.id}
                  className="flex gap-3 items-center p-3 bg-zinc-900/90 rounded-xl border border-zinc-800/80 hover:border-zinc-700 transition-all"
                >
                  <img
                    src={item.product.photos[0] || 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=200&q=80'}
                    alt={item.product.name}
                    className="w-16 h-16 object-cover rounded-lg border border-zinc-800 flex-shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-[14px] text-zinc-100 truncate">
                      {item.product.name}
                    </h3>
                    <p className="text-[11px] text-zinc-400 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[12px] text-emerald-400">storefront</span>
                      {item.product.sellerName} ({item.product.dormLocation})
                    </p>
                    <div className="flex items-center gap-2 mt-1.5">
                      <span className="font-extrabold text-[14px] text-emerald-400">
                        {itemTotal} ETB
                      </span>
                      {item.quantity > 1 && (
                        <span className="text-[10px] text-zinc-500">
                          ({item.product.price} × {item.quantity})
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Quantity & Delete Controls */}
                  <div className="flex flex-col items-end gap-2">
                    <button
                      onClick={() => onRemoveFromCart(item.product.id)}
                      className="text-zinc-500 hover:text-red-400 p-1 transition-colors"
                      title="Remove item"
                    >
                      <span className="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                    <div className="flex items-center bg-zinc-950 rounded-lg border border-zinc-800 overflow-hidden">
                      <button
                        onClick={() => onUpdateQuantity(item.product.id, item.quantity - 1)}
                        className="px-2 py-0.5 text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors font-bold text-[13px]"
                      >
                        -
                      </button>
                      <span className="px-2.5 text-[12px] font-bold text-zinc-200">
                        {item.quantity}
                      </span>
                      <button
                        onClick={() => onUpdateQuantity(item.product.id, item.quantity + 1)}
                        className="px-2 py-0.5 text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors font-bold text-[13px]"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {cart.length > 0 && (
          <form onSubmit={handleSubmit} className="space-y-4 border-t border-zinc-800 pt-4 mt-2">
            {/* Promo Code Input */}
            <div className="flex gap-2">
              <input
                type="text"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value)}
                placeholder="Campus Promo Code (e.g. EPSUS2026)"
                className="flex-1 text-[12px] px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={handleApplyPromo}
                className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[12px] font-bold rounded-xl transition-colors border border-zinc-700"
              >
                Apply
              </button>
            </div>
            {appliedPromo && (
              <div className="text-[11px] text-emerald-400 font-semibold flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px]">check_circle</span>
                Promo "{appliedPromo}" applied successfully (-{promoDiscount} ETB & Free Delivery)!
              </div>
            )}

            {/* Delivery Options */}
            <div>
              <label className="block text-[12px] font-semibold text-zinc-300 mb-1.5">
                Select Delivery Mode
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDeliveryType('Dorm-to-door')}
                  className={`p-2.5 rounded-xl border flex flex-col items-center gap-1 transition-all ${
                    deliveryType === 'Dorm-to-door'
                      ? 'border-emerald-500 bg-emerald-600 text-white font-bold shadow-md'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:bg-zinc-800'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">meeting_room</span>
                  <span className="text-[11px]">Dorm-to-Door (20 min)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeliveryType('Campus Pickup')}
                  className={`p-2.5 rounded-xl border flex flex-col items-center gap-1 transition-all ${
                    deliveryType === 'Campus Pickup'
                      ? 'border-emerald-500 bg-emerald-600 text-white font-bold shadow-md'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:bg-zinc-800'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px]">storefront</span>
                  <span className="text-[11px]">Campus Hub Pickup (Free)</span>
                </button>
              </div>
            </div>

            {/* Dorm Location Inputs */}
            {deliveryType === 'Dorm-to-door' && (
              <div className="space-y-2.5 p-3 bg-zinc-900/90 rounded-xl border border-zinc-800">
                <h4 className="font-bold text-[12px] text-emerald-400 flex items-center gap-1">
                  <span className="material-symbols-outlined text-[15px]">location_on</span>
                  EPSU Dorm Delivery Address
                </h4>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-medium text-zinc-400 mb-0.5">
                      Dorm Block
                    </label>
                    <select
                      value={block}
                      onChange={(e) => setBlock(e.target.value)}
                      className="w-full text-[12px] p-1.5 rounded-lg border border-zinc-700 bg-zinc-900 text-zinc-100 focus:outline-none focus:border-emerald-500"
                    >
                      <option value="Block A">Block A</option>
                      <option value="Block B">Block B</option>
                      <option value="Block C">Block C</option>
                      <option value="Block D">Block D</option>
                      <option value="Block E">Block E</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium text-zinc-400 mb-0.5">
                      Building
                    </label>
                    <input
                      type="text"
                      value={building}
                      onChange={(e) => setBuilding(e.target.value)}
                      placeholder="Bldg 4"
                      className="w-full text-[12px] p-1.5 rounded-lg border border-zinc-700 bg-zinc-900 text-zinc-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium text-zinc-400 mb-0.5">
                      Room No.
                    </label>
                    <input
                      type="text"
                      value={room}
                      onChange={(e) => setRoom(e.target.value)}
                      placeholder="204"
                      className="w-full text-[12px] p-1.5 rounded-lg border border-zinc-700 bg-zinc-900 text-zinc-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Instructions */}
            <div>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Runner instructions (e.g. Call at gate upon arrival)"
                className="w-full p-2.5 rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-100 text-[12px] focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* Cost Breakdown Summary Box */}
            <div className="p-3 bg-zinc-900/80 rounded-xl border border-zinc-800 space-y-1.5 text-[12px]">
              <div className="flex justify-between text-zinc-400">
                <span>Items Subtotal ({totalItemsCount})</span>
                <span className="font-semibold text-zinc-200">{rawSubtotal} ETB</span>
              </div>
              {bundleDiscount > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Student Bundle Discount (10%)</span>
                  <span className="font-semibold">-{bundleDiscount} ETB</span>
                </div>
              )}
              {promoDiscount > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Promo Code Discount</span>
                  <span className="font-semibold">-{promoDiscount} ETB</span>
                </div>
              )}
              <div className="flex justify-between text-zinc-400">
                <span>Dorm Delivery Fee</span>
                <span className="font-semibold text-zinc-200">
                  {deliveryFee === 0 ? <strong className="text-emerald-400">FREE</strong> : `${deliveryFee} ETB`}
                </span>
              </div>
              <div className="pt-2 border-t border-zinc-800 flex justify-between items-center font-black text-[15px]">
                <span className="text-zinc-100">Total Due Upon Delivery</span>
                <span className="text-emerald-400 text-[18px]">{finalTotal} ETB</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[15px] rounded-xl transition-all active:scale-95 shadow-lg flex justify-center items-center gap-2 emerald-glow"
            >
              {isSubmitting ? (
                <span className="animate-spin material-symbols-outlined">sync</span>
              ) : (
                <>
                  <span className="material-symbols-outlined">shopping_cart_checkout</span>
                  Place Order All ({finalTotal} ETB)
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
