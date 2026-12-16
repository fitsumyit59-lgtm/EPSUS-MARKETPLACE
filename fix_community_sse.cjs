const fs = require('fs');

let content = fs.readFileSync('src/views/CommunityView.tsx', 'utf8');

// Replace the interval polling with SSE
const pollRegex = /const interval = setInterval\([\s\S]*?return \(\) => clearInterval\(interval\);/g;
content = content.replace(pollRegex, `const unsubscribe = api.subscribe(['post_added', 'post_liked', 'comment_added'], (e) => {
      fetchData(true);
      fetchSocialData();
    });
    return () => unsubscribe();`);

fs.writeFileSync('src/views/CommunityView.tsx', content);
