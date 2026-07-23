const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

// Replace NotificationModal rendering
code = code.replace(/<NotificationModal[^>]+>[^]*?<\/NotificationModal>/g, '');

// Add settings and notifications views
const replacement = `        ) : activeView === 'settings' ? (
          <SettingsView
            currentUser={currentUser}
            currentTheme={currentTheme}
            onSelectTheme={setCurrentTheme}
            onOpenThemeModal={() => setIsThemeModalOpen(true)}
          />
        ) : activeView === 'notifications' ? (
          <NotificationsView
            notifications={notifications}
            onMarkRead={handleMarkAllRead}
          />
        ) : activeView === 'profile' ? (`;
code = code.replace(/        \) : activeView === 'profile' \? \(/g, replacement);

fs.writeFileSync('src/App.tsx', code);
