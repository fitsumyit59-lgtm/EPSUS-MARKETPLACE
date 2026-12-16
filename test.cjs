const fs = require('fs');
let code = fs.readFileSync('src/views/CommunityView.tsx', 'utf8');
let idx = code.indexOf('Create Production Guild');
console.log(code.substring(idx - 100, idx + 300));
