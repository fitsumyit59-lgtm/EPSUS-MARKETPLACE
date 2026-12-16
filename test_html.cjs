const fs = require('fs');
let code = fs.readFileSync('src/views/CommunityView.tsx', 'utf8');

// I just want to see the elements of isCreatingPost modal
const lines = code.split('\n');
const start = lines.findIndex(l => l.includes('isCreatingPost && ('));
const end = lines.findIndex((l, i) => i > start && l.includes('      )}'));

console.log(lines.slice(start, end + 1).join('\n'));
