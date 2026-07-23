const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

// replace state
code = code.replace(/const \[orderModalProduct, setOrderModalProduct\] = useState<Product \| null>\(null\);/, 
`const [cartItems, setCartItems] = useState<Product[]>([]);
  const [isCartModalOpen, setIsCartModalOpen] = useState<boolean>(false);`);

// replace handleOpenOrderModal
const oldHandleOpen = `  const handleOpenOrderModal = async (product: Product) => {
    if (!currentUser) {
      try {
        const u = await api.loginRole('student');
        setCurrentUser(u);
      } catch (err) {
        setIsAuthModalOpen(true);
        return;
      }
    }
    setOrderModalProduct(product);
  };`;

const newHandleOpen = `  const handleAddToCart = async (product: Product) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    setCartItems(prev => {
      if (prev.find(p => p.id === product.id)) return prev; // prevent dupes
      return [...prev, product];
    });
    showToast('🛒 Added to Cart');
  };

  const handleOpenCart = () => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    setIsCartModalOpen(true);
  };`;

code = code.replace(oldHandleOpen, newHandleOpen);

// replace all usages of handleOpenOrderModal
code = code.replace(/onQuickOrder=\{handleOpenOrderModal\}/g, "onQuickOrder={handleAddToCart}");
code = code.replace(/onOrderNow=\{handleOpenOrderModal\}/g, "onOrderNow={handleAddToCart}");

// update Header props: pass handleOpenCart, cartCount
code = code.replace(/        <Header\n/, `        <Header\n          cartCount={cartItems.length}\n          onOpenCart={handleOpenCart}\n`);

// update handleCreateOrder
const oldHandleCreateOrder = `  const handleCreateOrder = async (orderData: {
    productId: string;
    deliveryType: 'Dorm-to-door' | 'Campus Pickup';
    deliveryLocation: { block: string; building: string; room: string };
    notes?: string;
  }) => {
    try {
      if (!currentUser) {
        const u = await api.loginRole('student');
        setCurrentUser(u);
      }
      await api.createOrder(orderData);
      showToast('🎉 Campus Dorm Delivery Order Placed Successfully!');
      loadData();
      setActiveView('orders');
    } catch (err: any) {
      console.error('Order creation failed:', err);
      if (err.message?.includes('Authentication required')) {
        try {
          const u = await api.loginRole('student');
          setCurrentUser(u);
          await api.createOrder(orderData);
          showToast('🎉 Order Placed & Authenticated!');
          loadData();
          setActiveView('orders');
        } catch (retryErr) {
           setIsAuthModalOpen(true);
        }
      }
    } finally {
      setOrderModalProduct(null);
    }
  };`;

const newHandleCreateOrder = `  const handleCheckoutCart = async (checkoutData: {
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

code = code.replace(oldHandleCreateOrder, newHandleCreateOrder);

// Update Modal JSX
const oldModalJsx = `{orderModalProduct && currentUser && (
        <OrderModal
          product={orderModalProduct}
          isOpen={true}
          onClose={() => setOrderModalProduct(null)}
          onSubmitOrder={handleCreateOrder}
        />
      )}`;

const newModalJsx = `<CartModal
        cart={cartItems}
        currentUser={currentUser}
        isOpen={isCartModalOpen}
        onClose={() => setIsCartModalOpen(false)}
        onRemoveFromCart={(id) => setCartItems(prev => prev.filter(p => p.id !== id))}
        onCheckout={handleCheckoutCart}
      />`;

code = code.replace(oldModalJsx, newModalJsx);

fs.writeFileSync('src/App.tsx', code);
