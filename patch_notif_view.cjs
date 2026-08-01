const fs = require('fs');
let file = fs.readFileSync('src/views/NotificationsView.tsx', 'utf8');

file = file.replace(
  `interface NotificationsViewProps {`,
  `interface NotificationsViewProps {\n  onNavigate?: (view: string) => void;`
);

file = file.replace(
  `  onMarkRead,\n}) => {`,
  `  onMarkRead,\n  onNavigate,\n}) => {`
);

const newMap = `notifications.map((n) => {
              const isAnnouncement = n.type === 'announcement' || (n.type === 'system' && n.title.includes('📢'));
              return (
              <div
                key={n.id}
                onClick={() => {
                  if (onNavigate) {
                    if (n.actionUrl) {
                      onNavigate(n.actionUrl);
                    } else if (isAnnouncement) {
                      onNavigate('announcements');
                    }
                  }
                }}
                className={\`p-4 rounded-xl border transition-colors cursor-pointer hover:bg-zinc-800 \${
                  n.read
                    ? 'bg-zinc-900/50 border-zinc-800/80'
                    : isAnnouncement
                      ? 'bg-emerald-950/20 border-emerald-500 shadow-md'
                      : 'bg-zinc-800/80 border-emerald-500/40 shadow-sm'
                }\`}
              >
                <div className="flex justify-between items-start gap-2 mb-1">
                  <div className="flex items-center gap-2">
                    {isAnnouncement && <span className="material-symbols-outlined text-[18px] text-emerald-400">campaign</span>}
                    <span className={\`font-bold text-[15px] \${isAnnouncement ? 'text-zinc-100' : 'text-emerald-400'}\`}>{n.title}</span>
                  </div>
                  <span className="text-[11px] text-zinc-400 shrink-0">
                    {new Date(n.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="text-[14px] text-zinc-200 line-clamp-3">{n.message}</p>
                {isAnnouncement && (
                  <div className="mt-3 text-[12px] font-bold text-emerald-400 flex items-center gap-1">
                    Read Announcement <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                  </div>
                )}
              </div>
            )})`;

file = file.replace(/notifications\.map\(\(n\) => \([\s\S]*?\)\)/g, newMap);
fs.writeFileSync('src/views/NotificationsView.tsx', file);
