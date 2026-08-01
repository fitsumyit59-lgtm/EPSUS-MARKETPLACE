const fs = require('fs');
let file = fs.readFileSync('src/views/admin/AuditBroadcast.tsx', 'utf8');

file = file.replace(
  `const [actionUrl, setActionUrl] = useState('');`,
  `const [actionUrl, setActionUrl] = useState('');\n  const [scheduledFor, setScheduledFor] = useState('');`
);

file = file.replace(
  `priority, category, bannerUrl, isPinned, actionButtonLabel, actionUrl`,
  `priority, category, bannerUrl, isPinned, actionButtonLabel, actionUrl, scheduledFor`
);

file = file.replace(
  `setActionButtonLabel('');\n    setIsPinned(false);`,
  `setActionButtonLabel('');\n    setIsPinned(false);\n    setScheduledFor('');`
);

const scheduleInput = `
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-zinc-500 uppercase mb-1 flex justify-between">
                <span>Message Content (Markdown Supported)</span>
`;
file = file.replace(
  `<label className="block text-xs font-bold text-zinc-500 uppercase mb-1 flex justify-between">\n              <span>Message Content (Markdown Supported)</span>`,
  `<label className="block text-xs font-bold text-zinc-500 uppercase mb-1">Schedule For (Leave empty to send now)</label>
            <input type="datetime-local" value={scheduledFor} onChange={e => setScheduledFor(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-zinc-100 focus:border-emerald-500 outline-none text-sm" />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-500 uppercase mb-1 flex justify-between">
              <span>Message Content (Markdown Supported)</span>`
);

fs.writeFileSync('src/views/admin/AuditBroadcast.tsx', file);
