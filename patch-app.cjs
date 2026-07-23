const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

// 1. Add import for NotificationModal
if (!code.includes('NotificationModal')) {
    code = code.replace(/import \{ ThemeModal, THEME_OPTIONS \} from '\.\/components\/ThemeModal';/, "import { ThemeModal, THEME_OPTIONS } from './components/ThemeModal';\nimport { NotificationModal } from './components/NotificationModal';");
}

// 2. Remove NotificationsView import
code = code.replace(/import \{ NotificationsView \} from '\.\/views\/NotificationsView';\n/, '');

// 3. Add isNotifOpen state
code = code.replace(/const \[isAuthModalOpen, setIsAuthModalOpen\] = useState<boolean>\(false\);/, "const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);\n  const [isNotifOpen, setIsNotifOpen] = useState<boolean>(false);");

// 4. Update onToggleNotifs
code = code.replace(/onToggleNotifs=\{\(\) => setActiveView\('notifications'\)\}/, "onToggleNotifs={() => setIsNotifOpen(true)}");

// 5. Remove NotificationsView block
code = code.replace(/        \) : activeView === 'notifications' \? \([\s\S]*?onMarkRead=\{handleMarkNotifsRead\}\n          \/>\n/, "");

// 6. Add NotificationModal at the end of the return statement
code = code.replace(/      <ThemeModal/, "      <NotificationModal\n        notifications={notifications}\n        isOpen={isNotifOpen}\n        onClose={() => setIsNotifOpen(false)}\n        onMarkRead={handleMarkNotifsRead}\n      />\n\n      <ThemeModal");

fs.writeFileSync('src/App.tsx', code);
