const fs = require('fs');
let code = fs.readFileSync('src/components/find-friends/OnboardingModal.tsx', 'utf8');

const t1 = `<div className="flex items-center justify-between p-6 border-b border-neutral-800">`;
const r1 = `<div className="shrink-0 flex items-center justify-between p-6 border-b border-neutral-800">`;

const t2 = `<div className="px-6 pt-4 flex items-center justify-between gap-2">`;
const r2 = `<div className="shrink-0 px-6 pt-4 flex items-center justify-between gap-2">`;

code = code.replace(t1, r1).replace(t2, r2);
fs.writeFileSync('src/components/find-friends/OnboardingModal.tsx', code);
console.log("Success");
