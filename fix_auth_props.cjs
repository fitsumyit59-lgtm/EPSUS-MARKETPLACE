const fs = require('fs');

let content = fs.readFileSync('src/components/AuthModal.tsx', 'utf8');

content = content.replace(
  `onGoogleLogin?: (user: User) => void;`,
  `onGoogleLogin?: (user: User) => void;
  onRegister?: (data: any) => Promise<void>;
  onQuickLogin?: (role: UserRole) => Promise<void>;
  accentColor?: string;`
);

fs.writeFileSync('src/components/AuthModal.tsx', content, 'utf8');
