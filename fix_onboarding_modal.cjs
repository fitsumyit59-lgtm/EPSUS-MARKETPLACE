const fs = require('fs');
let code = fs.readFileSync('src/components/find-friends/OnboardingModal.tsx', 'utf8');

const target1 = `<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-neutral-900 border border-neutral-800 rounded-3xl shadow-2xl overflow-hidden my-8">`;
const replace1 = `<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-0 sm:p-4">
      <div className="relative w-full max-w-3xl bg-neutral-900 sm:border sm:border-neutral-800 sm:rounded-3xl shadow-2xl overflow-hidden h-full sm:h-auto sm:max-h-[90dvh] flex flex-col">`;

const target2 = `{/* Content Body */}
        <div className="p-6 max-h-[70dvh] overflow-y-auto space-y-6">`;
const replace2 = `{/* Content Body */}
        <div className="flex-1 p-6 overflow-y-auto space-y-6 overscroll-contain">`;

const target3 = `{/* Modal Footer Controls */}
        {step < 6 && (
          <div className="flex items-center justify-between p-6 border-t border-neutral-800 bg-neutral-900/90">`;
const replace3 = `{/* Modal Footer Controls */}
        {step < 6 && (
          <div className="shrink-0 flex items-center justify-between p-6 border-t border-neutral-800 bg-neutral-900">`;

let success = 0;
if (code.includes(target1)) { code = code.replace(target1, replace1); success++; } else console.log('target1 missing');
if (code.includes(target2)) { code = code.replace(target2, replace2); success++; } else console.log('target2 missing');
if (code.includes(target3)) { code = code.replace(target3, replace3); success++; } else console.log('target3 missing');

fs.writeFileSync('src/components/find-friends/OnboardingModal.tsx', code);
console.log("Success: " + success);
