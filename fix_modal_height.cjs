const fs = require('fs');
let code = fs.readFileSync('src/views/CommunityView.tsx', 'utf8');

const t = `max-w-lg w-full max-h-[95dvh] h-full sm:h-auto overflow-hidden flex flex-col`;
const r = `max-w-lg w-full sm:max-h-[95dvh] h-full sm:h-auto overflow-hidden flex flex-col`;

code = code.replace(new RegExp(t.replace(/[.*+?^$\/()|[\\]{}\\\\]/g, '\\\\$&'), 'g'), r);
fs.writeFileSync('src/views/CommunityView.tsx', code);
console.log("Success");
