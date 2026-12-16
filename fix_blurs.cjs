const fs = require('fs');
let code = fs.readFileSync('src/views/CommunityView.tsx', 'utf8');

const t1 = `          className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-center justify-center p-0 sm:p-4"`;
const r1 = `          className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-0 sm:p-4"`;

const t2 = `        <div className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">`;
const r2 = `        <div className="fixed inset-0 z-[120] bg-black/80 flex items-center justify-center p-4">`;

const t3 = `        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 overflow-y-auto overscroll-contain flex items-center justify-center p-3 sm:p-4">`;
const r3 = `        <div className="fixed inset-0 bg-black/80 z-50 overflow-y-auto overscroll-contain flex items-center justify-center p-3 sm:p-4">`;

const t4 = `            <div className="flex items-center justify-between p-4 border-b border-zinc-800 bg-zinc-900/50 backdrop-blur-md shrink-0">`;
const r4 = `            <div className="flex items-center justify-between p-4 border-b border-zinc-800 bg-zinc-900 shrink-0">`;

let c = 0;
if (code.includes(t1)) { code = code.replace(t1, r1); c++; }
if (code.includes(t2)) { code = code.replace(t2, r2); c++; }
if (code.includes(t3)) { code = code.replace(t3, r3); c++; }
if (code.includes(t4)) { code = code.replace(t4, r4); c++; }

fs.writeFileSync('src/views/CommunityView.tsx', code);
console.log("Success: " + c);
