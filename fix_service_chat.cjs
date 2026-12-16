const fs = require('fs');

const path = 'src/components/ServiceChat.tsx';
let content = fs.readFileSync(path, 'utf8');

content = content.replace(
  /<div className=\{\`fixed bottom-4 right-4 w-\[360px\] \$\{serviceStatus === 'completed' \? 'opacity-0 scale-95 pointer-events-none' : 'opacity-100 scale-100'\} transition-all duration-500\` max-w-\[calc\(100vw-2rem\)\] bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl z-\[200\] flex flex-col overflow-hidden animate-fade-in\`\}/,
  "<div className={`fixed bottom-4 right-4 w-[360px] ${serviceStatus === 'completed' ? 'opacity-0 scale-95 pointer-events-none' : 'opacity-100 scale-100'} transition-all duration-500 max-w-[calc(100vw-2rem)] bg-zinc-950 border border-zinc-800 rounded-2xl shadow-2xl z-[200] flex flex-col overflow-hidden animate-fade-in`}>"
);

fs.writeFileSync(path, content, 'utf8');
console.log('Fixed');
