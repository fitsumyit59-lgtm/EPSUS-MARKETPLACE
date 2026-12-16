const fs = require('fs');
let code = fs.readFileSync('src/components/social/PostCard.tsx', 'utf8');

const t1 = `<div className="relative w-full max-h-[500px] bg-zinc-950 flex items-center justify-center">
        {post.photos && post.photos.length > 0 ? (
          <img 
            src={post.photos[0]} 
            alt="Post content" 
            className="w-full object-cover"
          />`;

const r1 = `<div className="relative w-full max-h-[500px] overflow-hidden bg-zinc-950 flex items-center justify-center cursor-pointer group" onClick={() => onComment(post.id)}>
        {post.photos && post.photos.length > 0 ? (
          <img 
            src={post.photos[0]} 
            alt="Post content" 
            className="w-full h-full max-h-[500px] object-cover transition-transform duration-500 group-hover:scale-105"
          />`;

if (code.includes(t1)) {
  fs.writeFileSync('src/components/social/PostCard.tsx', code.replace(t1, r1));
  console.log("Success");
} else {
  console.log("Not found");
}
