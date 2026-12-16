const fs = require('fs');

let content = fs.readFileSync('src/views/AdminView.tsx', 'utf8');

// Replace absolute inset-0 z-50 to something cleaner
content = content.replace(
  `overflow-hidden absolute inset-0 z-50"`,
  `overflow-hidden"`
);

// We should also replace h-screen with min-h-[calc(100vh-80px)] or something, but since the parent has a fixed height, maybe we leave it. Let's make it min-h-screen
content = content.replace(
  `min-h-screen bg-[#0A0A0C] flex flex-col md:flex-row overflow-hidden"`,
  `flex flex-col md:flex-row overflow-hidden w-full h-[calc(100vh-4rem)] bg-[#0A0A0C]"`
);

fs.writeFileSync('src/views/AdminView.tsx', content, 'utf8');
