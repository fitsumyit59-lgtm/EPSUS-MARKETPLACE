const fs = require('fs');
let code = fs.readFileSync('src/components/social/PostCard.tsx', 'utf8');

const t1 = `<img 
            src={post.photos[0]} 
            alt="Post content" 
            className="w-full h-full max-h-[500px] object-cover transition-transform duration-500 group-hover:scale-105"
          />`;
const r1 = `<img 
            src={post.photos[0]} 
            alt="Post content" 
            className="w-full max-h-[500px] object-cover transition-transform duration-500 group-hover:scale-105"
          />`;

if (code.includes(t1)) {
  fs.writeFileSync('src/components/social/PostCard.tsx', code.replace(t1, r1));
}
