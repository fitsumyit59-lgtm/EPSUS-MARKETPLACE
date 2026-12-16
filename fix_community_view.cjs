const fs = require('fs');

let content = fs.readFileSync('src/views/CommunityView.tsx', 'utf8');

// Replace the Instagram-style layout
const regex = /\/\* Render Instagram-style Post Cards \*\/\s*<div className="space-y-4 max-w-\[470px\] mx-auto">/g;
content = content.replace(regex, `/* Render Bento Grid Post Cards */
                <div className="columns-1 sm:columns-2 xl:columns-2 gap-4 space-y-4 [&>div]:break-inside-avoid">`);

fs.writeFileSync('src/views/CommunityView.tsx', content);

let postCardContent = fs.readFileSync('src/components/social/PostCard.tsx', 'utf8');
const pcRegex = /max-w-\[470px\] mx-auto w-full mb-6/g;
postCardContent = postCardContent.replace(pcRegex, 'w-full w-full');
// Also remove aspect-square from images so they can be their natural height or aspect-video
const aspectRegex = /aspect-square sm:aspect-auto sm:min-h-\[300px\]/g;
postCardContent = postCardContent.replace(aspectRegex, 'w-full max-h-[500px]');
fs.writeFileSync('src/components/social/PostCard.tsx', postCardContent);
