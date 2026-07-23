const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

code = code.replace(/<OrderModal\n          cart=\{cartItems\}\n          currentUser=\{currentUser\}\n          isOpen=\{isOrderModalOpen\}\n          onClose=\{\(\) => setIsOrderModalOpen\(false\)\}\n          onSubmitOrder=\{handleCreateOrder\}\n        \/>/, 
`<CartModal
          cart={cartItems}
          currentUser={currentUser}
          isOpen={isCartModalOpen}
          onClose={() => setIsCartModalOpen(false)}
          onRemoveFromCart={(id) => setCartItems(prev => prev.filter(p => p.id !== id))}
          onCheckout={handleCheckoutCart}
        />`);

code = code.replace(/const \[isOrderModalOpen, setIsOrderModalOpen\] = useState<boolean>\(false\);\n/, '');

fs.writeFileSync('src/App.tsx', code);
