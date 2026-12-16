const fs = require('fs');

let content = fs.readFileSync('src/views/CommunityView.tsx', 'utf8');

// Replace emerald with accent
content = content.replace(/emerald-600/g, 'accent-primary');
content = content.replace(/emerald-500/g, 'accent-primary');
content = content.replace(/emerald-400/g, 'accent-primary');
content = content.replace(/bg-gradient-to-r from-emerald-900\/40 via-zinc-900 to-teal-900\/30 border border-emerald-500\/20/g, 'bg-zinc-900 border border-zinc-800');
content = content.replace(/bg-emerald-500\/10 border border-emerald-500\/30 text-emerald-400/g, 'bg-accent-primary/10 border border-accent-primary/30 text-accent-primary');
content = content.replace(/shadow-emerald-500\/25/g, 'shadow-accent-primary/25');
content = content.replace(/bg-gradient-to-r from-emerald-500 to-teal-500/g, 'bg-accent-primary');
content = content.replace(/bg-gradient-to-tr from-purple-600 to-indigo-600/g, 'bg-zinc-800 border-zinc-700 text-white');

fs.writeFileSync('src/views/CommunityView.tsx', content);
