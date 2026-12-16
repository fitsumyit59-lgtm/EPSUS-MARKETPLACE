const fs = require('fs');
let content = fs.readFileSync('server.ts', 'utf8');

content = content.replace(/app\.get\('\/api\/stream', \(req, res\) => \{[\s\S]*?res\.setHeader\('Content-Type', 'text\/event-stream'\);/, `app.get('/api/stream', (req, res) => {
  const token = req.query.token;
  const userId = token ? (db.tokens || {})[token] : null;
  // We allow anonymous connections for public broadcast events.
  const clientId = userId || Math.random().toString(36).substring(7);

  res.setHeader('Content-Type', 'text/event-stream');`);

// We also need to change \`clients.set(userId, res);\` to \`clients.set(clientId, res);\`
content = content.replace(/clients\.set\(userId, res\);/, 'clients.set(clientId, res);');
content = content.replace(/clients\.delete\(userId\);/, 'clients.delete(clientId);');

// Let's add a broadcast function to notify all clients
const broadcastCode = `
function notifyAll(event, data) {
  for (const [id, res] of clients.entries()) {
    res.write(\`event: \${event}\\ndata: \${JSON.stringify(data)}\\n\\n\`);
    if (typeof res.flush === 'function') res.flush();
  }
}
`;

if (!content.includes('function notifyAll')) {
  content = content.replace('function notifyUser(', broadcastCode + '\nfunction notifyUser(');
}

fs.writeFileSync('server.ts', content);
