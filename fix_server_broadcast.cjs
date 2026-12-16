const fs = require('fs');
let content = fs.readFileSync('server.ts', 'utf8');

// Broadcast when a post is added
content = content.replace(/app\.post\('\/api\/posts',[\s\S]*?res\.json\(newPost\);/g, (match) => {
  if (match.includes('notifyAll("post_added"')) return match;
  return match.replace('res.json(newPost);', 'notifyAll("post_added", newPost);\n    res.json(newPost);');
});

// Broadcast when a post is liked
content = content.replace(/app\.post\('\/api\/posts\/:id\/like',[\s\S]*?res\.json\(post\);/g, (match) => {
  if (match.includes('notifyAll("post_liked"')) return match;
  return match.replace('res.json(post);', 'notifyAll("post_liked", post);\n    res.json(post);');
});

// Broadcast when a comment is added
content = content.replace(/app\.post\('\/api\/posts\/:id\/comments',[\s\S]*?res\.json\(newComment\);/g, (match) => {
  if (match.includes('notifyAll("comment_added"')) return match;
  return match.replace('res.json(newComment);', 'notifyAll("comment_added", newComment);\n    res.json(newComment);');
});

fs.writeFileSync('server.ts', content);
