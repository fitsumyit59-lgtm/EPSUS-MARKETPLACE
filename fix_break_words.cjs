const fs = require('fs');

let content = fs.readFileSync('src/components/social/PostCard.tsx', 'utf8');
content = content.replace(/className="text-sm text-zinc-300 leading-relaxed line-clamp-6"/g, 'className="text-sm text-zinc-300 leading-relaxed line-clamp-6 break-words"');
fs.writeFileSync('src/components/social/PostCard.tsx', content);

let homeContent = fs.readFileSync('src/views/HomeView.tsx', 'utf8');
homeContent = homeContent.replace(/truncate max-w-\[80px\]/g, 'truncate max-w-[120px]');
fs.writeFileSync('src/views/HomeView.tsx', homeContent);

