import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';

export const ModerationCenter: React.FC = () => {
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchReports = async () => {
    try {
      const res = await api.getAdminReports();
      setReports(res);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const handleResolve = async (id: string) => {
    await api.resolveAdminReport(id);
    fetchReports();
  };

  if (loading) return <div className="text-zinc-500 text-sm">Loading reports...</div>;

  return (
    <div className="space-y-6">
      {/* Mobile Stacked Cards View */}
      <div className="space-y-3 sm:hidden">
        {reports.length === 0 ? (
          <div className="p-8 text-center text-zinc-500 text-sm bg-zinc-950 border border-zinc-800 rounded-2xl">
            No reports found.
          </div>
        ) : reports.map(r => (
          <div key={r.id} className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-3 shadow-md">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono text-zinc-500">ID: {r.id.substring(0, 8)}...</span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${r.status === 'resolved' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                {r.status}
              </span>
            </div>

            <div>
              <div className="text-xs text-zinc-400">Reporter: <span className="text-zinc-200 font-bold">{r.reporterName}</span></div>
              <div className="text-xs text-zinc-400 mt-0.5">
                Target: <span className="text-xs uppercase font-bold text-emerald-400 mr-1">[{r.type}]</span>
                <code className="text-zinc-300 font-mono">{r.targetId.substring(0, 8)}...</code>
              </div>
            </div>

            <div className="p-2.5 bg-rose-950/20 border border-rose-500/20 rounded-xl">
              <span className="text-[10px] uppercase font-bold text-rose-400 block mb-0.5">Reason</span>
              <p className="text-xs text-rose-200 font-medium">{r.reason}</p>
            </div>

            {r.status !== 'resolved' && (
              <div className="pt-2 border-t border-zinc-850 flex justify-end">
                <button 
                  onClick={() => handleResolve(r.id)} 
                  className="w-full px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-zinc-950 rounded-xl text-xs font-black uppercase tracking-wider transition-colors min-h-[44px] shadow-lg shadow-emerald-600/10"
                >
                  Resolve Report
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Desktop Table View */}
      <div className="hidden sm:block overflow-x-auto bg-zinc-950/80 rounded-2xl border border-zinc-800">
        <table className="w-full text-left">
          <thead className="bg-zinc-900 text-xs font-bold text-zinc-400 uppercase tracking-wider border-b border-zinc-800">
            <tr>
              <th className="px-6 py-4">Report ID</th>
              <th className="px-6 py-4">Reporter</th>
              <th className="px-6 py-4">Target (Type)</th>
              <th className="px-6 py-4">Reason</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/50">
            {reports.length === 0 ? (
              <tr><td colSpan={6} className="px-6 py-8 text-center text-zinc-500 text-sm">No reports found.</td></tr>
            ) : reports.map(r => (
              <tr key={r.id} className="hover:bg-zinc-800/30">
                <td className="px-6 py-4 text-xs font-mono text-zinc-500">{r.id.substring(0, 8)}...</td>
                <td className="px-6 py-4 text-sm text-zinc-300">{r.reporterName}</td>
                <td className="px-6 py-4 text-sm text-zinc-300">
                  <span className="text-xs uppercase font-bold text-zinc-500 mr-2">{r.type}</span>
                  {r.targetId.substring(0, 8)}...
                </td>
                <td className="px-6 py-4 text-sm text-rose-400 font-medium">{r.reason}</td>
                <td className="px-6 py-4">
                  <span className={`px-2 py-1 rounded text-[10px] font-black uppercase tracking-wider ${r.status === 'resolved' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                    {r.status}
                  </span>
                </td>
                <td className="px-6 py-4">
                  {r.status !== 'resolved' && (
                    <button onClick={() => handleResolve(r.id)} className="px-3 py-1.5 bg-zinc-800 hover:bg-emerald-600 rounded-lg text-emerald-400 hover:text-white text-xs font-bold transition-colors">
                      Resolve
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
