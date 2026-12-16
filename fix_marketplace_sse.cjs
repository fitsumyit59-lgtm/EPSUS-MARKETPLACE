const fs = require('fs');
if (fs.existsSync('src/views/MarketplaceView.tsx')) {
  let content = fs.readFileSync('src/views/MarketplaceView.tsx', 'utf8');
  const pollRegex = /const interval = setInterval\([\s\S]*?return \(\) => clearInterval\(interval\);/g;
  content = content.replace(pollRegex, `const unsubscribe = api.subscribe(['product_added', 'product_liked'], (e) => {
        fetchProducts(true);
      });
      return () => unsubscribe();`);
  fs.writeFileSync('src/views/MarketplaceView.tsx', content);
}
