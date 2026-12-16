const fs = require('fs');

let content = fs.readFileSync('src/views/HomeView.tsx', 'utf8');

// Replace Hero section
const heroStart = content.indexOf('{/* 1. FLAGSHIP HERO SECTION */}');
const heroEnd = content.indexOf('{/* 2. UNIVERSAL SEARCH / AI COMM */}') - 1; // Actually there's probably a closing tag before this

// Let's do string replacement instead.
content = content.replace(
  `bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950`,
  `bg-zinc-950`
);
content = content.replace(
  /<div className="absolute -top-1\/4 -right-1\/4 w-\[60%\] h-\[120%\] bg-accent-primary\/10 rounded-full blur-2xl" \/>/g,
  ``
);
content = content.replace(
  /<div className="absolute -bottom-1\/4 -left-1\/4 w-\[60%\] h-\[120%\] bg-amber-500\/10 rounded-full blur-2xl" \/>/g,
  ``
);
content = content.replace(
  /radial-gradient\(circle at 2px 2px, rgba\(255,255,255,0.3\) 1px, transparent 0\)/g,
  `none`
);
content = content.replace(
  /emerald-glow/g,
  ``
);
content = content.replace(
  /shadow-\[0_0_20px_rgba\(16,185,129,0\.3\)\]/g,
  ``
);

fs.writeFileSync('src/views/HomeView.tsx', content, 'utf8');
