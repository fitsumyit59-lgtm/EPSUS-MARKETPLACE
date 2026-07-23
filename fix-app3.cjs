const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

if (!code.includes("import { CartModal } from './components/CartModal';")) {
  code = code.replace(/import \{ NotificationModal \} from '\.\/components\/NotificationModal';/, "import { NotificationModal } from './components/NotificationModal';\nimport { CartModal } from './components/CartModal';");
}

if (!code.includes("const handleCheckoutCart = async")) {
  const checkoutFunc = `  const handleCheckoutCart = async (checkoutData: {
    deliveryType: 'Dorm-to-door' | 'Campus Pickup';
    deliveryLocation: { block: string; building: string; room: string };
    notes?: string;
  }) => {
    try {
      if (!currentUser) {
        setIsAuthModalOpen(true);
        return;
      }
      for (const item of cartItems) {
        await api.createOrder({
          productId: item.id,
          deliveryType: checkoutData.deliveryType,
          deliveryLocation: checkoutData.deliveryLocation,
          notes: checkoutData.notes,
        });
      }
      showToast('🎉 Campus Orders Placed Successfully!');
      loadData();
      setCartItems([]);
      setIsCartModalOpen(false);
      setActiveView('orders');
    } catch (err: any) {
      console.error('Checkout failed:', err);
    }
  };`;

  code = code.replace(/  const handleCreateListing = async/, checkoutFunc + "\n\n  const handleCreateListing = async");
}

fs.writeFileSync('src/App.tsx', code);
