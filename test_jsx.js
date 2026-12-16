const fs = require('fs');
const content = fs.readFileSync('src/components/social/ClipsFeed.tsx', 'utf8');
try {
  require('@babel/core').transformSync(content, { presets: ['@babel/preset-react', '@babel/preset-typescript'] });
  console.log('Valid syntax');
} catch (e) {
  console.log('Error:', e.message);
}
