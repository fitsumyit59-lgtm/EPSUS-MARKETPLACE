import React, { useState } from 'react';
import { CommunityGroup } from '../../types';
import { api } from '../../services/api';

export const CommunityManagement: React.FC<{ communities: CommunityGroup[], onRefresh: () => void }> = ({ communities, onRefresh }) => {
  const [searchTerm, setSearchTerm] = useState('');

  const handleDelete = async (id: string) => {
    if (window.confirm('WARNING: Irreversibly delete this community?')) {
      await api.deleteCommunityAdmin(id);
      onRefresh();
    }
  };

  const handleVerify = async (id: string, current: boolean) => {
    await api.adminVerifyCommunity(id, !current);
    onRefresh();
  };

  const filtered = communities.filter(c => c.name.toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <div className="space-y-6">
      <input 
        type="text" 
        placeholder="Search communities..." 
        className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-zinc-100 w-full md:w-96 focus:border-emerald-500 outline-none"
        value={searchTerm}
        onChange={(e) => setSearchTerm(e.target.value)}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {filtered.map(c => (
          <div key={c.id} className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 flex gap-4">
            <img src={c.logo} className="w-16 h-16 rounded-2xl object-cover" alt={c.name} />
            <div className="flex-1">
              <div className="flex justify-between items-start">
                <h4 className="font-bold text-zinc-100">{c.name}</h4>
                {c.verified && <span className="material-symbols-outlined text-emerald-400 text-sm" title="Verified">verified</span>}
              </div>
              <p className="text-xs text-zinc-400 mt-1">{c.description?.substring(0, 80)}...</p>
              
              <div className="flex justify-between items-center mt-4">
                <span className="text-[10px] text-zinc-500 font-bold uppercase">{c.category} • {c.members?.length || 0} Members</span>
                <div className="flex gap-2">
                  <button onClick={() => handleVerify(c.id, !!c.verified)} className="p-1.5 bg-zinc-900 hover:bg-sky-600 rounded-lg text-zinc-400 hover:text-white transition-colors">
                    <span className="material-symbols-outlined text-[16px]">verified</span>
                  </button>
                  <button onClick={() => handleDelete(c.id)} className="p-1.5 bg-zinc-900 hover:bg-rose-600 rounded-lg text-zinc-400 hover:text-white transition-colors">
                    <span className="material-symbols-outlined text-[16px]">delete</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
