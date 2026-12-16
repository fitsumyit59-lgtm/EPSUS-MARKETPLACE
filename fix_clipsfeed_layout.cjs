const fs = require('fs');

// 1. Update RobustVideoPlayer to use object-cover
let playerContent = fs.readFileSync('src/components/social/RobustVideoPlayer.tsx', 'utf8');
playerContent = playerContent.replace(/object-contain/g, 'object-cover');
fs.writeFileSync('src/components/social/RobustVideoPlayer.tsx', playerContent);

