const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

code = code.replace(/import \{ OrderModal \} from '\.\/components\/OrderModal';/, '');

// Add missing handleAddToCart
if (code.includes('setOrderModalProduct')) {
  // It seems my previous replace for handleOpenOrderModal failed. Let's do it manually.
  code = code.replace(/  const handleOpenOrderModal = async \(product: Product\) => \{[\s\S]*?  \};/, 
  `  const handleAddToCart = async (product: Product) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }
    setCartItems(prev => {
      if (prev.find(p => p.id === product.id)) return prev;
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
  };`);
}

// Fix missing references
code = code.replace(/onQuickOrder=\{handleOpenOrderModal\}/g, "onQuickOrder={handleAddToCart}");
code = code.replace(/onOrderNow=\{handleOpenOrderModal\}/g, "onOrderNow={handleAddToCart}");
code = code.replace(/setOrderModalProduct\(null\)/g, "setIsCartModalOpen(false)");
code = code.replace(/orderModalProduct && currentUser/g, "isCartModalOpen && currentUser");
code = code.replace(/product=\{orderModalProduct\}/g, "cart={cartItems}");

fs.writeFileSync('src/App.tsx', code);
