const fs = require('fs');
const path = 'src/components/ServiceChat.tsx';
let content = fs.readFileSync(path, 'utf8');

content = content.replace(
  "const newThread = await api.createChatThread(otherUserId, `Service: ${serviceTitle}`, requestId);",
  "const newThread = await api.startDirectChat(otherUserId, newMessage, { requestId, serviceTitle });"
);

content = content.replace(
  "await api.sendChatMessage(newThread.id, newMessage);",
  "// Message is sent during startDirectChat"
);

fs.writeFileSync(path, content, 'utf8');
console.log('Fixed');
