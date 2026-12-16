const fs = require('fs');

const path = 'src/App.tsx';
let content = fs.readFileSync(path, 'utf8');

if (!content.includes("import { ServiceChat }")) {
  content = content.replace(
    "import { OrderModal } from './components/OrderModal';",
    "import { OrderModal } from './components/OrderModal';\nimport { ServiceChat } from './components/ServiceChat';"
  );
  fs.writeFileSync(path, content, 'utf8');
}

const chatPath = 'src/components/ServiceChat.tsx';
let chatContent = fs.readFileSync(chatPath, 'utf8');

chatContent = chatContent.replace('!t.groupId', '!t.isGroup');
chatContent = chatContent.replace('!t.groupId', '!t.isGroup'); 
chatContent = chatContent.replace('api.sendMessage(threadId, newMessage)', 'api.sendMessage(threadId, { text: newMessage })');
chatContent = chatContent.replace('api.sendMessage(newThread.id, newMessage)', 'api.sendMessage(newThread.id, { text: newMessage })');

fs.writeFileSync(chatPath, chatContent, 'utf8');

