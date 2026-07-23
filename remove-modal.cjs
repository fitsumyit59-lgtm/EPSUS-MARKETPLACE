const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

code = code.replace(/      \{\/\* Notifications Drawer Modal \*\/\}[\s\S]*?<NotificationModal[\s\S]*?\/>/, '');
code = code.replace(/  const \[isNotifOpen, setIsNotifOpen\] = useState<boolean>\(false\);\n/, '');

fs.writeFileSync('src/App.tsx', code);
