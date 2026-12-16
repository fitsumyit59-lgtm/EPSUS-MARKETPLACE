const fs = require('fs');
let content = fs.readFileSync('src/views/AdminView.tsx', 'utf8');

// The main layout contains a mobile overlay and desktop sidebar.
// Let's improve the header styling and the tabs.
content = content.replace(
  `bg-zinc-950 border-r border-zinc-800`,
  `bg-zinc-950 border-r border-zinc-800/80`
);
content = content.replace(
  `shadow-[0_0_20px_rgba(16,185,129,0.2)]`,
  ``
);

fs.writeFileSync('src/views/AdminView.tsx', content, 'utf8');
