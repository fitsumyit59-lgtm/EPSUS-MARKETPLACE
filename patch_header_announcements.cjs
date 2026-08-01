const fs = require('fs');
let file = fs.readFileSync('src/components/Header.tsx', 'utf8');

const notifButtonStr = `              {/* Notifications Button */}
              <button
                onClick={onToggleNotifs}
                aria-label="View notifications"`;

const newStr = `              {/* Announcements Button */}
              <button
                onClick={() => onNavigate('announcements')}
                aria-label="View Official Announcements"
                className="relative p-2 text-zinc-400 hover:text-white hover:bg-zinc-800/60 rounded-full transition-colors hidden sm:block"
                title="Official Announcements"
              >
                <span className="material-symbols-outlined">campaign</span>
              </button>
              {/* Notifications Button */}
              <button
                onClick={onToggleNotifs}
                aria-label="View notifications"`;

file = file.replace(notifButtonStr, newStr);
fs.writeFileSync('src/components/Header.tsx', file);
