import React, { useState } from 'react';
import { Product, User, DormLocation } from '../types';
import { useModalScrollLock } from '../hooks/useModalScrollLock';

interface OrderModalProps {
  product: Product;
  currentUser: User;
  isOpen: boolean;
  onClose: () => void;
  onSubmitOrder: (orderData: {
    productId: string;
    deliveryType: 'Dorm-to-door' | 'Campus Pickup';
    deliveryLocation: DormLocation;
    notes?: string;
  }) => Promise<void>;
}

export const OrderModal: React.FC<OrderModalProps> = ({
  product,
  currentUser,
  isOpen,
  onClose,
  onSubmitOrder,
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
  const [isSubmitting, setIsSubmitting] = useState(false);

  useModalScrollLock(isOpen);

  if (!isOpen) return null;

  const formattedPrice = new Intl.NumberFormat('en-US').format(product.price);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      await onSubmitOrder({
        productId: product.id,
        deliveryType,
        deliveryLocation: { block, building, room },
        notes,
      });
      onClose();
    } catch (err) {
      console.error('Order creation error:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto overscroll-contain flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-4 animate-fade-in" onClick={onClose}>
      <div className="bg-zinc-950 text-zinc-100 rounded-2xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-zinc-800 my-auto max-h-[85dvh] sm:max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between items-center pb-4 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-emerald-400">local_shipping</span>
            <h2 className="font-bold text-[20px] text-emerald-400">Confirm Campus Order</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-zinc-800 rounded-full text-zinc-400 hover:text-white"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {/* Product summary */}
        <div className="flex gap-4 items-center my-4 p-3 bg-zinc-900 rounded-xl border border-zinc-800">
          <img
            src={product.photos[0]}
            alt={product.name}
            className="w-16 h-16 object-cover rounded-lg"
          />
          <div className="flex-1">
            <h3 className="font-bold text-[15px] text-zinc-100 line-clamp-1">
              {product.name}
            </h3>
            <p className="text-[12px] text-zinc-400">Seller: {product.sellerName}</p>
            <p className="font-bold text-[16px] text-emerald-400">{formattedPrice} ETB</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Delivery Options */}
          <div>
            <label className="block text-[13px] font-semibold text-zinc-300 mb-1.5">
              Select Delivery Mode
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDeliveryType('Dorm-to-door')}
                className={`p-3 rounded-xl border flex flex-col items-center gap-1 transition-all ${
                  deliveryType === 'Dorm-to-door'
                    ? 'border-emerald-500 bg-emerald-600 text-white font-bold shadow-md'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:bg-zinc-800'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">meeting_room</span>
                <span className="text-[12px]">Dorm-to-Door</span>
              </button>
              <button
                type="button"
                onClick={() => setDeliveryType('Campus Pickup')}
                className={`p-3 rounded-xl border flex flex-col items-center gap-1 transition-all ${
                  deliveryType === 'Campus Pickup'
                    ? 'border-emerald-500 bg-emerald-600 text-white font-bold shadow-md'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:bg-zinc-800'
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">storefront</span>
                <span className="text-[12px]">Campus Pickup</span>
              </button>
            </div>
          </div>

          {/* Dorm Location Inputs */}
          {deliveryType === 'Dorm-to-door' && (
            <div className="space-y-3 p-3 bg-zinc-900/80 rounded-xl border border-zinc-800">
              <h4 className="font-bold text-[13px] text-emerald-400 flex items-center gap-1">
                <span className="material-symbols-outlined text-[16px]">location_on</span>
                EUS Dorm Delivery Address
              </h4>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                    Dorm Block
                  </label>
                  <select
                    value={block}
                    onChange={(e) => setBlock(e.target.value)}
                    className="w-full text-[13px] p-2 rounded-lg border border-zinc-700 bg-zinc-900 text-zinc-100 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Block A">Block A</option>
                    <option value="Block B">Block B</option>
                    <option value="Block C">Block C</option>
                    <option value="Block D">Block D</option>
                    <option value="Block E">Block E</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                    Building
                  </label>
                  <input
                    type="text"
                    value={building}
                    onChange={(e) => setBuilding(e.target.value)}
                    placeholder="Bldg 4"
                    className="w-full text-[13px] p-2 rounded-lg border border-zinc-700 bg-zinc-900 text-zinc-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                    Room No.
                  </label>
                  <input
                    type="text"
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    placeholder="204"
                    className="w-full text-[13px] p-2 rounded-lg border border-zinc-700 bg-zinc-900 text-zinc-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Delivery instructions */}
          <div>
            <label className="block text-[12px] font-semibold text-zinc-300 mb-1">
              Instructions for Dorm Runner (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Call when arriving at Block B gate"
              className="w-full p-2.5 rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-100 text-[13px] focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="p-3 bg-amber-950/40 rounded-xl border border-amber-800/50 text-[12px] text-amber-300 flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">verified</span>
            <span>
              Payment handled via Cash on Campus Delivery / Mobile Banking ETB upon receipt.
            </span>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[16px] rounded-xl transition-all active:scale-95 shadow-lg flex justify-center items-center gap-2 emerald-glow"
          >
            {isSubmitting ? (
              <span className="animate-spin material-symbols-outlined">sync</span>
            ) : (
              <>
                <span className="material-symbols-outlined">shopping_bag</span>
                Place Order ({formattedPrice} ETB)
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
