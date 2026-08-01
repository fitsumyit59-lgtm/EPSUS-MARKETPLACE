import React, { useState } from 'react';
import { User, NotificationCategory } from '../../types';
import { api } from '../../services/api';

export const AuditBroadcast: React.FC<{ auditLogs: any[], adminUsers: User[] }> = ({ auditLogs, adminUsers }) => {
  const [broadcastTargetId, setBroadcastTargetId] = useState('ALL');
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [priority, setPriority] = useState<'Normal' | 'Important' | 'Critical' | 'Emergency'>('Normal');
  const [category, setCategory] = useState<NotificationCategory | 'Announcement'>('Announcement');
  const [bannerUrl, setBannerUrl] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [actionButtonLabel, setActionButtonLabel] = useState('');
  const [actionUrl, setActionUrl] = useState('');
  const [scheduledFor, setScheduledFor] = useState('');
  
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    try {
      if (broadcastTargetId === 'ALL') {
        await api.sendCampusBroadcast(broadcastTitle, broadcastMsg, {
          priority, category, bannerUrl, isPinned, actionButtonLabel, actionUrl, scheduledFor
        });
      } else {
        await api.sendAdminNotification(broadcastTitle, broadcastMsg, broadcastTargetId);
      }
      setSuccessMsg('Announcement broadcasted successfully!');
      setBroadcastTitle('');
      setBroadcastMsg('');
      setBannerUrl('');
      setActionUrl('');
      setActionButtonLabel('');
      setIsPinned(false);
      setScheduledFor('');
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err?.message || 'Failed to publish announcement. Please try again.');
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
      <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6 h-max">
        <h3 className="font-bold text-zinc-100 mb-4 flex items-center gap-2">
          <span className="material-symbols-outlined text-amber-400">campaign</span>
          Official Announcement Studio
        </h3>
        <p className="text-[13px] text-zinc-400 mb-6">Create high-quality, rich announcements that will be delivered to the Campus Announcement Channel and via push notifications.</p>

        {successMsg && <div className="p-3 bg-emerald-900/30 text-emerald-400 border border-emerald-500/30 rounded-xl text-sm font-bold mb-4 animate-fade-in">{successMsg}</div>}
        {errorMsg && <div className="p-3 bg-rose-900/30 text-rose-400 border border-rose-500/30 rounded-xl text-sm font-bold mb-4 animate-fade-in">{errorMsg}</div>}
        
        <form onSubmit={handleSendBroadcast} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-zinc-500 uppercase mb-1">Target Audience</label>
              <select required value={broadcastTargetId} onChange={e => setBroadcastTargetId(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-zinc-100 focus:border-emerald-500 outline-none text-sm">
                <option value="ALL">All Platform Users</option>
                {adminUsers.filter(a => a && a.id).map(a => <option key={a.id} value={a.id}>{a.name} ({a.email})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-zinc-500 uppercase mb-1">Priority Level</label>
              <select value={priority} onChange={e => setPriority(e.target.value as any)} className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-zinc-100 focus:border-emerald-500 outline-none text-sm">
                <option value="Normal">Normal</option>
                <option value="Important">Important</option>
                <option value="Critical">Critical</option>
                <option value="Emergency">Emergency</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-500 uppercase mb-1">Announcement Title</label>
            <input type="text" required placeholder="e.g., Spring Hackathon 2026 Registration Open!" value={broadcastTitle} onChange={e => setBroadcastTitle(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-zinc-100 focus:border-emerald-500 outline-none text-sm" />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-500 uppercase mb-2">Upload Banner Image (Optional)</label>
            <label className="flex flex-col items-center justify-center w-full h-32 bg-zinc-900 border border-zinc-800 border-dashed rounded-xl cursor-pointer hover:bg-zinc-800/50 hover:border-emerald-500/50 transition-all relative overflow-hidden">
              {bannerUrl ? (
                <img src={bannerUrl} className="w-full h-full object-cover" alt="Banner preview" />
              ) : (
                <div className="flex flex-col items-center gap-2 text-zinc-500">
                  <span className="material-symbols-outlined text-2xl">image</span>
                  <span className="text-xs font-bold">Click to upload banner</span>
                </div>
              )}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onload = () => setBannerUrl(reader.result as string);
                    reader.readAsDataURL(file);
                  }
                }}
              />
            </label>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-500 uppercase mb-1">Schedule For (Leave empty to send now)</label>
            <input type="datetime-local" value={scheduledFor} onChange={e => setScheduledFor(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-zinc-100 focus:border-emerald-500 outline-none text-sm" />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-500 uppercase mb-1 flex justify-between">
              <span>Message Content (Markdown Supported)</span>
              <a href="https://www.markdownguide.org/cheat-sheet/" target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline">Formatting Help</a>
            </label>
            <textarea required rows={6} placeholder="Use **bold**, *italics*, and lists to format your announcement professionally." value={broadcastMsg} onChange={e => setBroadcastMsg(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-zinc-100 focus:border-emerald-500 outline-none text-sm font-mono"></textarea>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-zinc-500 uppercase mb-1">Call to Action Label</label>
              <input type="text" placeholder="e.g., Register Now" value={actionButtonLabel} onChange={e => setActionButtonLabel(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-zinc-100 focus:border-emerald-500 outline-none text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-zinc-500 uppercase mb-1">Call to Action URL</label>
              <input type="text" placeholder="e.g., /community or https://..." value={actionUrl} onChange={e => setActionUrl(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-zinc-100 focus:border-emerald-500 outline-none text-sm" />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <input type="checkbox" id="pinToggle" checked={isPinned} onChange={e => setIsPinned(e.target.checked)} className="w-4 h-4 accent-emerald-500 bg-zinc-900 border-zinc-800 rounded" />
            <label htmlFor="pinToggle" className="text-sm font-bold text-zinc-300 select-none cursor-pointer">Pin to top of Announcements</label>
          </div>

          <button type="submit" className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-bold rounded-xl transition-all shadow-lg flex items-center justify-center gap-2">
            <span className="material-symbols-outlined">send</span>
            Publish Announcement
          </button>
        </form>
      </div>

      <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6">
        <h3 className="font-bold text-zinc-100 mb-4 flex items-center gap-2">
          <span className="material-symbols-outlined text-sky-400">policy</span>
          System Audit Trail
        </h3>
        <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-zinc-800">
          {auditLogs.length === 0 ? <p className="text-sm text-zinc-500">No logs found.</p> : auditLogs.map(log => (
            <div key={log.id} className="p-3 bg-zinc-900/50 border border-zinc-800/80 rounded-xl">
              <div className="flex justify-between items-center mb-1">
                <span className="font-bold text-zinc-200 text-sm">{log.action}</span>
                <span className="text-[10px] text-zinc-500">{new Date(log.timestamp).toLocaleString()}</span>
              </div>
              <p className="text-xs text-zinc-400">{log.details}</p>
              <p className="text-[10px] text-zinc-500 mt-2 text-right">By: {log.actorName || log.adminName}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
