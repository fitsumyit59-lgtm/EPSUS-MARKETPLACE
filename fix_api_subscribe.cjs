const fs = require('fs');
let content = fs.readFileSync('src/services/api.ts', 'utf8');

const sseCodeNew = `
  subscribe(eventTypes: string[], callback: (payload: any) => void) {
    const token = localStorage.getItem('auth_token');
    const url = token ? \`/api/stream?token=\${token}\` : '/api/stream';
    const eventSource = new EventSource(url);
    eventTypes.forEach(type => {
      eventSource.addEventListener(type, (e) => {
        try {
          const data = JSON.parse(e.data);
          callback({ type, data });
        } catch (err) {}
      });
    });
    return () => eventSource.close();
  },
`;

content = content.replace(/subscribe\(eventTypes: string\[\], callback: \(payload: any\) => void\) \{[\s\S]*?return \(\) => eventSource\.close\(\);\n  \},/, sseCodeNew.trim());
fs.writeFileSync('src/services/api.ts', content);
