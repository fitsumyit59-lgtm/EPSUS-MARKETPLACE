const fs = require('fs');

let content = fs.readFileSync('src/views/HomeView.tsx', 'utf8');

content = content.replace(
  /shadow-\[0_10px_30px_-10px_rgba\(16,185,129,0\.5\)\]/g,
  `shadow-lg`
);

content = content.replace(
  /hover:bg-zinc-850/g,
  `hover:bg-zinc-800`
);

content = content.replace(
  /bg-zinc-900\/50/g,
  `bg-zinc-900`
);

fs.writeFileSync('src/views/HomeView.tsx', content, 'utf8');
