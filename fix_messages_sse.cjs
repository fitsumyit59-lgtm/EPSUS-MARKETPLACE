const fs = require('fs');
if (fs.existsSync('src/views/MessagesView.tsx')) {
  let content = fs.readFileSync('src/views/MessagesView.tsx', 'utf8');
  const pollRegex = /const interval = setInterval\([\s\S]*?return \(\) => clearInterval\(interval\);/g;
  content = content.replace(pollRegex, `const unsubscribe = api.subscribe(['message_added'], (e) => {
        fetchChats();
      });
      return () => unsubscribe();`);
  fs.writeFileSync('src/views/MessagesView.tsx', content);
}
