const fs = require('fs');

let content = fs.readFileSync('server.ts', 'utf8');

const sseCode = `
// --- SSE REALTIME ARCHITECTURE ---
let sseClients = [];
app.get('/api/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
  
  sseClients.push(res);
  
  req.on('close', () => {
    sseClients = sseClients.filter(c => c !== res);
  });
});

function broadcastEvent(type, payload) {
  const message = \`event: \${type}\\ndata: \${JSON.stringify(payload)}\\n\\n\`;
  sseClients.forEach(c => c.write(message));
}
// ----------------------------------
`;

// Insert after app.use(express.json());
content = content.replace('app.use(express.json());', 'app.use(express.json());' + sseCode);

// Now, wherever there's an insert or update, we broadcast
content = content.replace(/app\.post\('\/api\/posts',[\s\S]*?res\.json\(newPost\);/g, (match) => {
  return match.replace('res.json(newPost);', 'broadcastEvent("post_added", newPost);\n    res.json(newPost);');
});

content = content.replace(/app\.post\('\/api\/posts\/:id\/like',[\s\S]*?res\.json\(post\);/g, (match) => {
  return match.replace('res.json(post);', 'broadcastEvent("post_liked", post);\n    res.json(post);');
});

content = content.replace(/app\.post\('\/api\/products',[\s\S]*?res\.json\(newProduct\);/g, (match) => {
  return match.replace('res.json(newProduct);', 'broadcastEvent("product_added", newProduct);\n    res.json(newProduct);');
});

content = content.replace(/app\.post\('\/api\/messages',[\s\S]*?res\.json\(newMessage\);/g, (match) => {
  return match.replace('res.json(newMessage);', 'broadcastEvent("message_added", newMessage);\n    res.json(newMessage);');
});

fs.writeFileSync('server.ts', content);
