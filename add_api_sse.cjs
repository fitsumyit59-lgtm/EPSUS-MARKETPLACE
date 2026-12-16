const fs = require('fs');

let content = fs.readFileSync('src/services/api.ts', 'utf8');

const sseCode = `
  // --- REALTIME SSE SUBSCRIPTION ---
  subscribe(eventTypes: string[], callback: (payload: any) => void) {
    const eventSource = new EventSource('/api/stream');
    eventTypes.forEach(type => {
      eventSource.addEventListener(type, (e) => {
        const data = JSON.parse(e.data);
        callback({ type, data });
      });
    });
    return () => eventSource.close();
  }
`;

content = content.replace('class ApiService {', 'class ApiService {' + sseCode);
fs.writeFileSync('src/services/api.ts', content);
