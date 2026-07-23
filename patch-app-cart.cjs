const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

// 1. imports
code = code.replace(/import \{ OrderModal \} from '\.\/components\/OrderModal';/, "import { CartModal } from './components/CartModal';");

// 2. State
code = code.replace(/const \[orderModalProduct, setOrderModalProduct\] = useState<Product \| null>\(null\);/, 
`const [cartItems, setCartItems] = useState<Product[]>([]);
  const [isCartModalOpen, setIsCartModalOpen] = useState<boolean>(false);`);

// 3. handleQuickOrder => handleAddToCart
code = code.replace(/const handleQuickOrder = \(product: Product\) => \{/g, `const handleAddToCart = (product: Product) => {
    setCartItems(prev => [...prev, product]);
    showToast('Added to Cart!');
  };
  const handleQuickOrder = (product: Product) => {`);

// Ensure we don't redefine handleQuickOrder twice if it's there
// Wait, is handleQuickOrder already defined? Let's check how it's defined.
