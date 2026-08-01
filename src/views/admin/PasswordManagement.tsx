import React, { useState, useEffect } from 'react';
import { User } from '../../types';
import { api } from '../../services/api';

export const PasswordManagement: React.FC<{ users: User[], onRefresh: () => void }> = ({ users, onRefresh }) => {
  const [passwordResets, setPasswordResets] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({});

  const loadResets = async () => {
    try {
      const res = await api.getPasswordResets();
      setPasswordResets(res || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadResets();
    const interval = setInterval(loadResets, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser || !newPasswordInput) return;
    try {
      await api.adminUpdateUserPassword(editingUser.id, newPasswordInput);
      alert(`🔐 Password for ${editingUser.name} updated successfully! The waiting user's screen will instantly update with this password.`);
      setEditingUser(null);
      setNewPasswordInput('');
      onRefresh();
      loadResets();
    } catch (err: any) {
      alert(err.message || 'Failed to update password');
    }
  };

  const toggleReveal = (userId: string) => {
    setRevealedPasswords(prev => ({ ...prev, [userId]: !prev[userId] }));
  };

  const pendingResets = passwordResets.filter(r => r.status === 'pending');
  const fulfilledResets = passwordResets.filter(r => r.status === 'fulfilled');

  const filteredUsers = users.filter(u =>
    u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-amber-950/60 via-zinc-950 to-zinc-950 border border-amber-500/30 rounded-3xl p-6 shadow-xl flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center shadow-lg">
            <span className="material-symbols-outlined text-[32px]">key</span>
          </div>
          <div>
            <h2 className="text-xl font-black text-amber-300">Dedicated Password & Recovery Management</h2>
            <p className="text-sm text-zinc-400">View user passwords without notification, handle forgot password recovery requests instantly, and dispatch new passwords.</p>
          </div>
        </div>
        <div className="flex items-center gap-3 bg-zinc-900 border border-zinc-800 px-4 py-3 rounded-2xl">
          <span className="w-3 h-3 rounded-full bg-amber-400 animate-pulse"></span>
          <span className="text-sm font-bold text-zinc-200">{pendingResets.length} Pending Reset Requests</span>
        </div>
      </div>

      {/* Pending Reset Requests Section */}
      <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-2 font-bold text-[16px] text-amber-400">
            <span className="material-symbols-outlined">notification_important</span>
            <span>Forgot Password Waiting Queue ({pendingResets.length})</span>
          </div>
          <span className="text-xs text-zinc-500">Users are currently waiting on screen for admin password resolution</span>
        </div>

        {pendingResets.length === 0 ? (
          <div className="text-center py-8 text-zinc-500 text-sm">No pending password reset requests at this moment.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pendingResets.map(req => {
              const targetUser = users.find(u => u && u.id === req.userId);
              const currentPwd = (targetUser as any)?.rawPassword || 'euss1234';
              return (
                <div key={req.id} className="bg-zinc-900/90 border border-amber-500/40 rounded-2xl p-4 flex flex-col justify-between gap-4 shadow-md">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-bold text-[15px] text-zinc-100">{req.name}</div>
                      <div className="text-[12px] text-zinc-400">{req.email}</div>
                      <div className="text-[11px] text-amber-400 mt-1">Requested at: {new Date(req.createdAt).toLocaleTimeString()}</div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 text-[11px] font-bold border border-amber-500/30 uppercase">
                      Waiting on screen
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-zinc-800">
                    <span className="text-xs text-zinc-400">Current password: <code className="text-emerald-400 font-mono font-bold">{currentPwd}</code></span>
                    <button
                      onClick={() => {
                        if (targetUser) {
                          setEditingUser(targetUser);
                          setNewPasswordInput('eus' + Math.floor(1000 + Math.random() * 9000));
                        }
                      }}
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-xl text-[13px] transition-colors shadow-md flex items-center gap-2"
                    >
                      <span className="material-symbols-outlined text-[16px]">edit_note</span>
                      Set & Send New Password
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* All User Passwords Management Table */}
      <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6 space-y-4">
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-2 font-bold text-[16px] text-zinc-100">
            <span className="material-symbols-outlined text-emerald-400">lock_open</span>
            <span>All Users Password Direct Access & Management</span>
          </div>
          <input
            type="text"
            placeholder="Search user name or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-sm text-zinc-100 w-full md:w-80 focus:border-emerald-500 outline-none"
          />
        </div>

        {/* Mobile Stacked Cards View */}
        <div className="space-y-3 sm:hidden">
          {filteredUsers.map(u => {
            const pwd = (u as any).rawPassword || 'euss1234';
            const revealed = revealedPasswords[u.id];
            return (
              <div key={u.id} className="bg-zinc-900/90 border border-zinc-800 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <img src={u.avatar || `https://ui-avatars.com/api/?name=${u.name}&background=10b981&color=fff`} className="w-10 h-10 rounded-full object-cover border border-zinc-700 shrink-0" alt={u.name} />
                    <div>
                      <div className="font-bold text-zinc-100 text-sm">{u.name}</div>
                      <div className="text-[11px] text-zinc-500 font-mono truncate max-w-[150px]">{u.email}</div>
                    </div>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${u.role === 'admin' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'}`}>
                    {u.role}
                  </span>
                </div>

                <div className="flex items-center justify-between bg-zinc-950 border border-zinc-800 p-2.5 rounded-xl text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-zinc-500 text-[11px]">Password:</span>
                    <span className="font-mono text-emerald-400 font-bold">
                      {revealed ? pwd : '••••••••••••'}
                    </span>
                    <button
                      onClick={() => toggleReveal(u.id)}
                      className="p-1 min-w-[36px] min-h-[36px] flex items-center justify-center text-zinc-400 hover:text-white"
                      title={revealed ? 'Hide Password' : 'View Password'}
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        {revealed ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                  <button
                    onClick={() => {
                      setEditingUser(u);
                      setNewPasswordInput(pwd);
                    }}
                    className="px-3 py-1.5 bg-zinc-800 hover:bg-emerald-600 text-zinc-200 hover:text-white font-bold rounded-lg text-xs transition-colors min-h-[36px]"
                  >
                    Change
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop Table View */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-zinc-900/60 text-xs font-bold text-zinc-400 uppercase tracking-wider border-b border-zinc-800">
              <tr>
                <th className="px-6 py-4">User Details</th>
                <th className="px-6 py-4">Role</th>
                <th className="px-6 py-4">Password (Hidden/Visible)</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/50">
              {filteredUsers.map(u => {
                const pwd = (u as any).rawPassword || 'euss1234';
                const revealed = revealedPasswords[u.id];
                return (
                  <tr key={u.id} className="hover:bg-zinc-900/30 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <img src={u.avatar || `https://ui-avatars.com/api/?name=${u.name}&background=10b981&color=fff`} className="w-10 h-10 rounded-full object-cover border border-zinc-700" alt={u.name} />
                        <div>
                          <div className="font-bold text-zinc-100">{u.name}</div>
                          <div className="text-xs text-zinc-500">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`px-2.5 py-1 rounded text-xs font-bold uppercase ${u.role === 'admin' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'}`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 px-3 py-1.5 rounded-xl w-max">
                        <span className="font-mono text-emerald-400 text-sm font-bold">
                          {revealed ? pwd : '••••••••••••'}
                        </span>
                        <button
                          onClick={() => toggleReveal(u.id)}
                          className="text-zinc-400 hover:text-white p-1"
                          title={revealed ? 'Hide Password' : 'View Password'}
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            {revealed ? 'visibility_off' : 'visibility'}
                          </span>
                        </button>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => {
                          setEditingUser(u);
                          setNewPasswordInput(pwd);
                        }}
                        className="px-4 py-2 bg-zinc-800 hover:bg-emerald-600 text-zinc-200 hover:text-white font-bold rounded-xl text-xs transition-colors shadow"
                      >
                        Change Password
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Password Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-md p-6 space-y-4 shadow-2xl text-zinc-100">
            <div className="flex justify-between items-center border-b border-zinc-800 pb-3">
              <div>
                <h3 className="font-bold text-lg">Modify User Password</h3>
                <p className="text-xs text-zinc-400">{editingUser.name} ({editingUser.email})</p>
              </div>
              <button onClick={() => setEditingUser(null)} className="text-zinc-400 hover:text-white">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleSavePassword} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">New Password</label>
                <input
                  type="text"
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  placeholder="Enter new password"
                  required
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-4 py-2.5 text-sm text-zinc-100 font-mono focus:border-emerald-500 outline-none"
                />
                <p className="text-[11px] text-zinc-400 mt-1">
                  Saving this will instantly fulfill any pending forgot password request for this user and display the new password on their screen.
                </p>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl font-bold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-xs shadow-lg"
                >
                  Save & Dispatch Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
