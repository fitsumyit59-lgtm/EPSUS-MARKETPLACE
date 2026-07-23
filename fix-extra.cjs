const fs = require('fs');
let code = fs.readFileSync('src/views/ProfileView.tsx', 'utf8');
code = code.replace(/      <\/>\n      \)}\n/, '');
fs.writeFileSync('src/views/ProfileView.tsx', code);
