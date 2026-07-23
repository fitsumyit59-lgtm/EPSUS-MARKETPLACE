const fs = require('fs');
let code = fs.readFileSync('src/views/ProfileView.tsx', 'utf8');

// The guest theme block
code = code.replace(/        \{\/\* Theme Settings for Guest \*\/\}[\s\S]*?<\/button>\n        <\/div>/, '');

// The logged-in user theme block
code = code.replace(/      \{\/\* Theme & Visual Appearance Section \*\/\}[\s\S]*?<\/button>\n      <\/div>/, '');

fs.writeFileSync('src/views/ProfileView.tsx', code);
