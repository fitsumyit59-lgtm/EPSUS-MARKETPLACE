const fs = require('fs');

let content = fs.readFileSync('src/views/CommunityView.tsx', 'utf8');

// Replace the motion.div wrapper for Create Post
content = content.replace(
  /<motion\.div\s+initial=\{\{\s*opacity:\s*0,\s*scale:\s*0\.95\s*\}\}\s*animate=\{\{\s*opacity:\s*1,\s*scale:\s*1\s*\}\}\s*className="bg-zinc-900 sm:border sm:border-zinc-800 sm:rounded-2xl max-w-lg w-full max-h-\[95dvh\] h-full sm:h-auto overflow-hidden flex flex-col"\s*>/g,
  '<div className="bg-zinc-900 sm:border sm:border-zinc-800 sm:rounded-2xl max-w-lg w-full max-h-[95dvh] h-full sm:h-auto overflow-hidden flex flex-col animate-fade-in">'
);

// Close the motion.div
content = content.replace(
  /<\/motion\.div>\s*<\/div>\s*\)\}\s*\{\/\* CREATE SUB-COMMUNITY MODAL \*\/\}/g,
  '</div>\n        </div>\n      )}\n\n      {/* CREATE SUB-COMMUNITY MODAL */}'
);

fs.writeFileSync('src/views/CommunityView.tsx', content);
