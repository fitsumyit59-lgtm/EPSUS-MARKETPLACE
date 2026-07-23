const fs = require('fs');
let code = fs.readFileSync('src/views/ProfileView.tsx', 'utf8');

// Find the place where guest state ends
let index = code.indexOf('Sign In / Register Now →');
if (index !== -1) {
    let sub = code.substring(index, index + 300);
    console.log(sub);
}
