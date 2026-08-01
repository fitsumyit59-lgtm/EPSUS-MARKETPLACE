const fs = require('fs');
let file = fs.readFileSync('src/components/NotificationModal.tsx', 'utf8');

file = file.replace(
  `interface NotificationModalProps {`,
  `interface NotificationModalProps {\n  onNavigate?: (view: string) => void;`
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
                    onClose();
                  }
                }}
                className={\`p-3 rounded-xl border transition-colors cursor-pointer hover:bg-zinc-800 \${
                  n.read
                    ? 'bg-zinc-900/50 border-zinc-800/80'
                    : isAnnouncement
                      ? 'bg-emerald-950/20 border-emerald-500 shadow-md'
                      : 'bg-zinc-800/80 border-emerald-500/40 shadow-sm'
                }\`}
              >
                <div className="flex justify-between items-start gap-2 mb-1">
                  <div className="flex items-center gap-1.5">
                    {isAnnouncement && <span className="material-symbols-outlined text-[16px] text-emerald-400">campaign</span>}
                    <span className={\`font-bold text-[14px] \${isAnnouncement ? 'text-zinc-100' : 'text-emerald-400'}\`}>{n.title}</span>
                  </div>
                  <span className="text-[10px] text-zinc-400 shrink-0">
                    {new Date(n.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="text-[13px] text-zinc-300 line-clamp-2">{n.message}</p>
                {isAnnouncement && (
                  <div className="mt-2 text-[11px] font-bold text-emerald-400 flex items-center gap-1">
                    Read Announcement <span className="material-symbols-outlined text-[12px]">arrow_forward</span>
                  </div>
                )}
              </div>
            )})`;

file = file.replace(/notifications\.map\(\(n\) => \([\s\S]*?\)\)/g, newMap);
fs.writeFileSync('src/components/NotificationModal.tsx', file);
