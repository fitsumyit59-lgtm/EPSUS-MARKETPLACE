const fs = require('fs');
let code = fs.readFileSync('src/views/CommunityView.tsx', 'utf8');

const t1 = `<img 
                  src={currentUser?.avatar} 
                  className="w-10 h-10 rounded-full border-2 border-zinc-800 object-cover" 
                  alt={currentUser?.name}
                />`;
const r1 = `<img 
                  src={currentUser?.avatar} 
                  className="w-10 h-10 rounded-full border-2 border-zinc-800 object-cover shrink-0" 
                  alt={currentUser?.name}
                />`;

const t2 = `<img src={currentUser?.avatar || 'https://api.dicebear.com/7.x/avataaars/svg?seed=guest'} alt="User" className="w-10 h-10 rounded-full border border-zinc-700" />`;
const r2 = `<img src={currentUser?.avatar || 'https://api.dicebear.com/7.x/avataaars/svg?seed=guest'} alt="User" className="w-10 h-10 rounded-full border border-zinc-700 object-cover shrink-0" />`;

if (code.includes(t1)) code = code.replace(t1, r1);
if (code.includes(t2)) code = code.replace(t2, r2);

fs.writeFileSync('src/views/CommunityView.tsx', code);
console.log("Success");
