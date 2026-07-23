const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

// 1. Remove SettingsView import
code = code.replace(/import \{ SettingsView \} from '\.\/views\/SettingsView';\n/, '');

// 2. Add CartItem import from CartModal
code = code.replace(/import \{ CartModal \} from '\.\/components\/CartModal';/, "import { CartModal, CartItem } from './components/CartModal';");

// 3. Update cartItems state
code = code.replace(/const \[cartItems, setCartItems\] = useState<Product\[\]>\(\[\]\);/, "const [cartItems, setCartItems] = useState<CartItem[]>([]);");

// 4. Update cart handlers & checkout
const cartHandlersNew = `  const handleAddToCart = async (product: Product) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    setCartItems(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        return prev.map(item => 
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    showToast('🛒 Added to Student Cart');
  };

  const handleUpdateQuantity = (productId: string, quantity: number) => {
    if (quantity <= 0) {
      handleRemoveFromCart(productId);
      return;
    }
    setCartItems(prev =>
      prev.map(item => item.product.id === productId ? { ...item, quantity } : item)
    );
  };

  const handleRemoveFromCart = (productId: string) => {
    setCartItems(prev => prev.filter(item => item.product.id !== productId));
    showToast('Removed item from cart');
  };

  const handleOpenCart = () => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    setIsCartModalOpen(true);
  };`;

if (code.includes('const handleOpenCart =')) {
  code = code.replace(/  const handleAddToCart = async[\s\S]*?  const handleOpenCart = \(\) => \{[\s\S]*?\};/, cartHandlersNew);
} else {
  code = code.replace(/  const handleCheckoutCart = async/, cartHandlersNew + "\n\n  const handleCheckoutCart = async");
}

// 5. Update handleCheckoutCart
const checkoutNew = `  const handleCheckoutCart = async (checkoutData: {
    deliveryType: 'Dorm-to-door' | 'Campus Pickup';
    deliveryLocation: { block: string; building: string; room: string };
    notes?: string;
    totalAmount: number;
  }) => {
    try {
      if (!currentUser) {
        setIsAuthModalOpen(true);
        return;
      }
      for (const cartItem of cartItems) {
        for (let i = 0; i < cartItem.quantity; i++) {
          await api.createOrder({
            productId: cartItem.product.id,
            deliveryType: checkoutData.deliveryType,
            deliveryLocation: checkoutData.deliveryLocation,
            notes: checkoutData.notes ? \`\${checkoutData.notes} (Bundle Item)\` : undefined,
          });
        }
      }
      showToast('🎉 Campus Student Orders Placed Successfully!');
      loadData();
      setCartItems([]);
      setIsCartModalOpen(false);
      setActiveView('orders');
    } catch (err: any) {
      console.error('Checkout failed:', err);
      showToast(err.message || 'Error processing student cart checkout.');
    }
  };`;

code = code.replace(/  const handleCheckoutCart = async[\s\S]*?  \};/, checkoutNew);

// 6. Remove activeView === 'settings' route
code = code.replace(/        \) : activeView === 'settings' \? \([\s\S]*?          \}\)/, '');

// 7. Update CartModal JSX props
code = code.replace(/<CartModal[\s\S]*?\/>/, 
`<CartModal
        cart={cartItems}
        currentUser={currentUser}
        isOpen={isCartModalOpen}
        onClose={() => setIsCartModalOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveFromCart={handleRemoveFromCart}
        onCheckout={handleCheckoutCart}
      />`);

fs.writeFileSync('src/App.tsx', code);
console.log('Successfully patched App.tsx');
