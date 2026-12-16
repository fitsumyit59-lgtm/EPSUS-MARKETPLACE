const fs = require('fs');
let c = fs.readFileSync('server.ts', 'utf8');
console.log(c.includes('app.get(\'/api/stream\', (req, res) => {'));
console.log(c.includes('sseClients.push(res);'));
