import React, { useState } from 'react';

export const SystemSettings: React.FC = () => {
  const [allowSignups, setAllowSignups] = useState(() => {
    return localStorage.getItem('euss_allow_signups') !== 'false';
  });
  const [maintenanceMode, setMaintenanceMode] = useState(() => {
    return localStorage.getItem('euss_maintenance_mode') === 'true';
  });
  const [requireApproval, setRequireApproval] = useState(() => {
    return localStorage.getItem('euss_require_approval') === 'true';
  });
  const [savedBanner, setSavedBanner] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem('euss_allow_signups', String(allowSignups));
    localStorage.setItem('euss_maintenance_mode', String(maintenanceMode));
    localStorage.setItem('euss_require_approval', String(requireApproval));
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 3000);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {savedBanner && (
        <div className="p-4 bg-emerald-950/80 border border-emerald-500/50 rounded-2xl text-emerald-300 font-bold text-sm flex items-center gap-2 animate-fade-in shadow-lg">
          <span className="material-symbols-outlined text-emerald-400">check_circle</span>
          <span>System configuration updated and saved to platform registry!</span>
        </div>
      )}
      <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6">
        <h2 className="text-lg font-black text-white mb-6">Platform Settings</h2>
        
        <form onSubmit={handleSave} className="space-y-6">
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-zinc-500 uppercase">General Configuration</h3>
            
            <div className="flex items-center justify-between p-4 bg-zinc-900 rounded-xl border border-zinc-800">
              <div>
                <div className="font-bold text-zinc-100">Allow New User Registrations</div>
                <div className="text-xs text-zinc-400">Open platform for new accounts to sign up</div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" className="sr-only peer" checked={allowSignups} onChange={e => setAllowSignups(e.target.checked)} />
                <div className="w-11 h-6 bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
              </label>
            </div>

            <div className="flex items-center justify-between p-4 bg-zinc-900 rounded-xl border border-zinc-800">
              <div>
                <div className="font-bold text-zinc-100">Maintenance Mode</div>
                <div className="text-xs text-zinc-400">Lock non-admin users out temporarily</div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" className="sr-only peer" checked={maintenanceMode} onChange={e => setMaintenanceMode(e.target.checked)} />
                <div className="w-11 h-6 bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-rose-500"></div>
              </label>
            </div>

            <div className="flex items-center justify-between p-4 bg-zinc-900 rounded-xl border border-zinc-800">
              <div>
                <div className="font-bold text-zinc-100">Require Manual Approval for Sellers</div>
                <div className="text-xs text-zinc-400">New sellers must be verified by admin before posting</div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" className="sr-only peer" checked={requireApproval} onChange={e => setRequireApproval(e.target.checked)} />
                <div className="w-11 h-6 bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
              </label>
            </div>
          </div>

          <div className="pt-4 border-t border-zinc-800 flex justify-end">
            <button type="submit" className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-all">
              Save Configuration
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
