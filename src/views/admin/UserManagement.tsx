import React, { useState, useEffect } from 'react';
import { User } from '../../types';
import { api } from '../../services/api';

export const UserManagement: React.FC<{ users: User[], onRefresh: () => void, currentUser: User | null }> = ({ users, onRefresh, currentUser }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterRole, setFilterRole] = useState('ALL');
  const [passwordResets, setPasswordResets] = useState<any[]>([]);
  const [editingPasswordUser, setEditingPasswordUser] = useState<User | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({});

  const loadPasswordResets = async () => {
    try {
      const res = await api.getPasswordResets();
      setPasswordResets(res || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadPasswordResets();
    const interval = setInterval(loadPasswordResets, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleUpdateRole = async (userId: string, currentRole: string) => {
    const newRole = currentRole === 'admin' ? 'student' : 'admin';
    if (window.confirm(`Change role to ${newRole}?`)) {
      await api.updateUserAdmin(userId, { role: newRole as any });
      onRefresh();
    }
  };

  const handleVerifyUser = async (userId: string, verified: boolean) => {
    await api.updateUserAdmin(userId, { verified: !verified });
    onRefresh();
  };

  const handleSuspend = async (userId: string) => {
    if (window.confirm('Suspend user?')) {
      await api.updateUserAdmin(userId, { isSuspended: true });
      onRefresh();
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPasswordUser || !newPasswordInput) return;
    try {
      await api.adminUpdateUserPassword(editingPasswordUser.id, newPasswordInput);
      alert(`🎉 Password for ${editingPasswordUser.name} updated and sent successfully!`);
      setEditingPasswordUser(null);
      setNewPasswordInput('');
      onRefresh();
      loadPasswordResets();
    } catch (err: any) {
      alert(err.message || 'Failed to update password');
    }
  };

  const toggleRevealPassword = (userId: string) => {
    setRevealedPasswords(prev => ({ ...prev, [userId]: !prev[userId] }));
  };

  const pendingResets = passwordResets.filter(r => r.status === 'pending');

  const filteredUsers = users.filter(u => 
    (u.name.toLowerCase().includes(searchTerm.toLowerCase()) || u.email.toLowerCase().includes(searchTerm.toLowerCase())) &&
    (filterRole === 'ALL' || u.role === filterRole)
  );

  return (
    <div className="space-y-6">
      {/* Pending Password Resets Section */}
      {pendingResets.length > 0 && (
        <div className="bg-amber-950/40 border border-amber-500/40 rounded-2xl p-4 text-zinc-100 space-y-3">
          <div className="flex items-center gap-2 font-bold text-amber-400">
            <span className="material-symbols-outlined">key</span>
            <span>Pending Password Reset Requests ({pendingResets.length})</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingResets.map(req => {
              const targetUsr = users.find(u => u && u.id === req.userId);
              return (
                <div key={req.id} className="bg-zinc-900/90 border border-amber-500/30 rounded-xl p-3 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-[14px]">{req.name}</div>
                    <div className="text-[12px] text-zinc-400">{req.email}</div>
                    <div className="text-[10px] text-amber-300 mt-1">Waiting on screen for admin password reset</div>
                  </div>
                  <button
                    onClick={() => {
                      if (targetUsr) {
                        setEditingPasswordUser(targetUsr);
                        setNewPasswordInput('eus' + Math.floor(1000 + Math.random() * 9000));
                      }
                    }}
                    className="px-3 py-1.5 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-lg text-[12px] transition-colors whitespace-nowrap"
                  >
                    Set New Password & Send
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex flex-col md:flex-row gap-4 justify-between">
        <input 
          type="text" 
          placeholder="Search users by name or email..." 
          className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-zinc-100 flex-1 focus:border-emerald-500 outline-none"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <select 
          className="bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-2 text-zinc-100 focus:border-emerald-500 outline-none"
          value={filterRole}
          onChange={(e) => setFilterRole(e.target.value)}
        >
          <option value="ALL">All Roles</option>
          <option value="student">Students</option>
          <option value="admin">Admins</option>
          <option value="seller">Sellers</option>
        </select>
      </div>

      {/* Mobile Stacked Cards Layout */}
      <div className="space-y-3 sm:hidden">
        {filteredUsers.map(u => {
          const userPassword = (u as any).rawPassword || 'euss1234';
          const isRevealed = revealedPasswords[u.id];
          return (
            <div key={u.id} className="bg-zinc-950/90 border border-zinc-800 rounded-2xl p-4 space-y-3 shadow-md">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img src={u.avatar || `https://ui-avatars.com/api/?name=${u.name}&background=10b981&color=fff`} className="w-11 h-11 rounded-full object-cover border border-zinc-700 shrink-0" alt={u.name} />
                  <div>
                    <div className="font-bold text-zinc-100 text-sm">{u.name}</div>
                    <div className="text-[11px] text-zinc-500 font-mono truncate max-w-[150px]">{u.email}</div>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-widest ${
                    u.role === 'owner' 
                      ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' 
                      : u.role === 'admin'
                      ? 'bg-sky-500/10 text-sky-400 border border-sky-500/30'
                      : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                  }`}>
                    {u.role === 'owner' ? 'CHIEF OWNER' : u.role.toUpperCase()}
                  </span>
                  <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${u.verified ? 'bg-sky-500/20 text-sky-400 border border-sky-500/30' : 'bg-zinc-800 text-zinc-400 border border-zinc-700'}`}>
                    {u.verified ? 'Verified' : 'Unverified'}
                  </span>
                </div>
              </div>

              {/* Password Section */}
              <div className="flex items-center justify-between bg-zinc-900 border border-zinc-800 p-2.5 rounded-xl text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-zinc-500 font-medium text-[11px]">Pass:</span>
                  <span className="font-mono text-emerald-400 font-bold">
                    {isRevealed ? userPassword : '••••••••'}
                  </span>
                  <button 
                    onClick={() => toggleRevealPassword(u.id)} 
                    className="p-1 min-w-[36px] min-h-[36px] flex items-center justify-center text-zinc-400 hover:text-white"
                    title={isRevealed ? 'Hide Password' : 'View Password'}
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      {isRevealed ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
                <button
                  onClick={() => {
                    setEditingPasswordUser(u);
                    setNewPasswordInput(userPassword);
                  }}
                  className="px-3 py-1.5 bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-300 border border-emerald-500/30 rounded-lg text-xs font-bold min-h-[36px]"
                >
                  Edit Pass
                </button>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between pt-2 border-t border-zinc-850">
                <span className="text-[11px] text-zinc-500">{u.phone || 'No phone number'}</span>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => handleVerifyUser(u.id, !!u.verified)} 
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-zinc-900 hover:bg-sky-600/30 rounded-xl text-sky-400 border border-zinc-800" 
                    title="Toggle Verification"
                  >
                    <span className="material-symbols-outlined text-[18px]">verified</span>
                  </button>
                  {currentUser?.role === 'admin' && (
                    <button 
                      onClick={() => handleUpdateRole(u.id, u.role)} 
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-zinc-900 hover:bg-amber-600/30 rounded-xl text-amber-400 border border-zinc-800" 
                      title="Toggle Admin Role"
                    >
                      <span className="material-symbols-outlined text-[18px]">admin_panel_settings</span>
                    </button>
                  )}
                  <button 
                    onClick={() => handleSuspend(u.id)} 
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center bg-zinc-900 hover:bg-rose-600/30 rounded-xl text-rose-400 border border-zinc-800" 
                    title="Suspend User"
                  >
                    <span className="material-symbols-outlined text-[18px]">block</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Desktop Table View */}
      <div className="hidden sm:block overflow-x-auto bg-zinc-950/80 rounded-2xl border border-zinc-800">
        <table className="w-full text-left">
          <thead className="bg-zinc-900 text-xs font-bold text-zinc-400 uppercase tracking-wider border-b border-zinc-800">
            <tr>
              <th className="px-6 py-4">User</th>
              <th className="px-6 py-4">Role & Status</th>
              <th className="px-6 py-4">Password (Admin View)</th>
              <th className="px-6 py-4">Contact</th>
              <th className="px-6 py-4">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800/50">
            {filteredUsers.map(u => {
              const userPassword = (u as any).rawPassword || 'euss1234';
              const isRevealed = revealedPasswords[u.id];
              return (
                <tr key={u.id} className="hover:bg-zinc-800/30 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <img src={u.avatar || `https://ui-avatars.com/api/?name=${u.name}&background=10b981&color=fff`} className="w-10 h-10 rounded-full object-cover border border-zinc-700" alt={u.name} />
                      <div>
                        <div className="font-bold text-zinc-100">{u.name}</div>
                        <div className="text-xs text-zinc-500">ID: {u.id}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 space-y-1.5">
                    <div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-widest ${
                        u.role === 'owner' 
                          ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' 
                          : u.role === 'admin'
                          ? 'bg-sky-500/10 text-sky-400 border border-sky-500/30'
                          : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                      }`}>
                        {u.role === 'owner' ? 'CHIEF OWNER' : u.role.toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <span className={`px-2 py-0.5 rounded text-xs font-bold uppercase ${u.verified ? 'bg-sky-500/20 text-sky-400 border border-sky-500/30' : 'bg-zinc-800 text-zinc-400 border border-zinc-700'}`}>
                        {u.verified ? 'Verified' : 'Unverified'}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 px-3 py-1.5 rounded-xl w-max">
                      <span className="font-mono text-[13px] text-emerald-400">
                        {isRevealed ? userPassword : '••••••••'}
                      </span>
                      <button 
                        onClick={() => toggleRevealPassword(u.id)} 
                        className="text-zinc-400 hover:text-white"
                        title={isRevealed ? 'Hide Password' : 'View Password'}
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          {isRevealed ? 'visibility_off' : 'visibility'}
                        </span>
                      </button>
                      <button
                        onClick={() => {
                          setEditingPasswordUser(u);
                          setNewPasswordInput(userPassword);
                        }}
                        className="ml-1 px-2 py-0.5 bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-300 rounded text-[11px] font-bold"
                        title="Edit Password"
                      >
                        Edit
                      </button>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm text-zinc-400">
                    <div>{u.email}</div>
                    <div>{u.phone || 'No phone'}</div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex gap-2">
                      <button onClick={() => handleVerifyUser(u.id, !!u.verified)} className="p-2 min-w-[36px] min-h-[36px] flex items-center justify-center bg-zinc-800 hover:bg-sky-600 rounded-lg text-sky-400 hover:text-white transition-colors" title="Toggle Verification">
                        <span className="material-symbols-outlined text-sm">verified</span>
                      </button>
                      {currentUser?.role === 'admin' && (
                        <button onClick={() => handleUpdateRole(u.id, u.role)} className="p-2 min-w-[36px] min-h-[36px] flex items-center justify-center bg-zinc-800 hover:bg-amber-600 rounded-lg text-amber-400 hover:text-white transition-colors" title="Toggle Admin Role">
                          <span className="material-symbols-outlined text-sm">admin_panel_settings</span>
                        </button>
                      )}
                      <button onClick={() => handleSuspend(u.id)} className="p-2 min-w-[36px] min-h-[36px] flex items-center justify-center bg-zinc-800 hover:bg-rose-600 rounded-lg text-rose-400 hover:text-white transition-colors" title="Suspend">
                        <span className="material-symbols-outlined text-sm">block</span>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Edit Password Modal */}
      {editingPasswordUser && (
        <div className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-md p-6 space-y-4 shadow-2xl text-zinc-100">
            <div className="flex justify-between items-center border-b border-zinc-800 pb-3">
              <div>
                <h3 className="font-bold text-[18px]">Edit User Password</h3>
                <p className="text-[12px] text-zinc-400">User: {editingPasswordUser.name} ({editingPasswordUser.email})</p>
              </div>
              <button onClick={() => setEditingPasswordUser(null)} className="text-zinc-400 hover:text-white">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleSavePassword} className="space-y-4">
              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">New Password (Sent to Waiting User)</label>
                <input
                  type="text"
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  placeholder="Enter new password"
                  required
                  className="w-full bg-zinc-900 border border-zinc-700 rounded-xl px-4 py-2.5 text-[14px] text-zinc-100 font-mono focus:border-emerald-500 outline-none"
                />
                <p className="text-[11px] text-zinc-400 mt-1">
                  Once saved, if the user requested a password reset, their waiting screen will instantly display this new password.
                </p>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingPasswordUser(null)}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl font-bold text-[13px]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold text-[13px] shadow-lg emerald-glow"
                >
                  Save & Send Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
