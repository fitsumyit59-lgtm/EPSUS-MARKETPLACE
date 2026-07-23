const fs = require('fs');

let headerCode = fs.readFileSync('src/components/Header.tsx', 'utf8');
headerCode = headerCode.replace(/Admin Portal Login/g, 'Sign-in');
fs.writeFileSync('src/components/Header.tsx', headerCode);

let authCode = fs.readFileSync('src/components/AuthModal.tsx', 'utf8');
authCode = authCode.replace(/              <div className="pt-4 border-t border-zinc-800 text-center space-y-2">\s*<p className="text-\[11px\] text-zinc-400 font-semibold uppercase tracking-wider">\s*Or Quick Demo Access:\s*<\/p>\s*<div className="grid grid-cols-3 gap-2">[\s\S]*?<\/div>\s*<\/div>/, '');

fs.writeFileSync('src/components/AuthModal.tsx', authCode);
