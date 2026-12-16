const fs = require('fs');

let content = fs.readFileSync('src/views/CommunityView.tsx', 'utf8');

// Replace the motion.div wrapper for Create Story
content = content.replace(
  /<motion\.div\s+initial=\{\{\s*opacity:\s*0,\s*scale:\s*0\.95\s*\}\}\s*animate=\{\{\s*opacity:\s*1,\s*scale:\s*1\s*\}\}\s*className="w-full max-w-lg bg-zinc-950 border border-zinc-800 rounded-3xl overflow-hidden shadow-2xl"\s*>/g,
  '<div className="w-full max-w-lg bg-zinc-950 border border-zinc-800 rounded-3xl overflow-hidden shadow-2xl animate-fade-in">'
);

// Close the motion.div for create story
content = content.replace(
  /<\/motion\.div>\s*<\/div>\s*\)\}\s*\{\/\* STORY VIEW MODAL \*\/\}/g,
  '</div>\n        </div>\n      )}\n\n      {/* STORY VIEW MODAL */}'
);

fs.writeFileSync('src/views/CommunityView.tsx', content);
