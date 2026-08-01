import React, { useState, useEffect } from 'react';
import { User } from '../../types';
import { api } from '../../services/api';

export const RoleManagement: React.FC<{ adminTeam: User[], onRefresh: () => void }> = ({ adminTeam, onRefresh }) => {
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminPass, setNewAdminPass] = useState('');
  
  const [selectedAdminId, setSelectedAdminId] = useState('');
  const [newPass, setNewPass] = useState('');

  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createAdminAccount({ name: newAdminName, email: newAdminEmail, password: newAdminPass });
      setNewAdminName('');
      setNewAdminEmail('');
      setNewAdminPass('');
      setStatusMessage('HQ Access account created successfully.');
      setTimeout(() => setStatusMessage(null), 3000);
      onRefresh();
    } catch (err: any) {
      setStatusMessage(err.message || 'Failed to create HQ access');
      setTimeout(() => setStatusMessage(null), 3000);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAdminId) return;
    try {
      await api.updateAdminPassword(selectedAdminId, newPass);
      setNewPass('');
      setSelectedAdminId('');
      setStatusMessage('Credential updated successfully.');
      setTimeout(() => setStatusMessage(null), 3000);
    } catch (err: any) {
      setStatusMessage(err.message || 'Failed to update credentials');
      setTimeout(() => setStatusMessage(null), 3000);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6">
        <h3 className="font-bold text-zinc-100 mb-4 flex items-center gap-2">
          <span className="material-symbols-outlined text-emerald-400">person_add</span>
          Provision Nexus HQ Access
        </h3>
        <form onSubmit={handleCreateAdmin} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-zinc-500 uppercase mb-1">Full Name</label>
            <input type="text" required value={newAdminName} onChange={e => setNewAdminName(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-zinc-100 focus:border-emerald-500 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-bold text-zinc-500 uppercase mb-1">HQ Email</label>
            <input type="email" required value={newAdminEmail} onChange={e => setNewAdminEmail(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-zinc-100 focus:border-emerald-500 outline-none" />
          </div>
          <div>
            <label className="block text-xs font-bold text-zinc-500 uppercase mb-1">Master Password</label>
            <input type="password" required value={newAdminPass} onChange={e => setNewAdminPass(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-zinc-100 focus:border-emerald-500 outline-none" />
          </div>
          <button type="submit" className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-all shadow-md">
            Authorize Access
          </button>
        </form>
      </div>

      <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-6">
        <h3 className="font-bold text-zinc-100 mb-4 flex items-center gap-2">
          <span className="material-symbols-outlined text-amber-400">lock_reset</span>
          Reset HQ Credentials
        </h3>
        <form onSubmit={handleUpdatePassword} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-zinc-500 uppercase mb-1">Select Member</label>
            <select required value={selectedAdminId} onChange={e => setSelectedAdminId(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-zinc-100 focus:border-emerald-500 outline-none">
              <option value="">-- Choose HQ Member --</option>
              {adminTeam.filter(a => a && a.id).map(a => <option key={a.id} value={a.id}>{a.name} ({a.email})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-zinc-500 uppercase mb-1">New Password</label>
            <input type="password" required value={newPass} onChange={e => setNewPass(e.target.value)} className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-zinc-100 focus:border-emerald-500 outline-none" />
          </div>
          <button type="submit" className="w-full py-2.5 bg-zinc-800 hover:bg-amber-600 text-amber-400 hover:text-white font-bold rounded-xl transition-all shadow-md border border-amber-500/20 mt-4">
            Authorize Change
          </button>
        </form>
      </div>
    </div>
  );
};
