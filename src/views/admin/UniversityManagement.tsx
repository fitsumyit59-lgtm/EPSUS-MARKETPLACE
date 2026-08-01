import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';

export const UniversityManagement: React.FC = () => {
  const [universities, setUniversities] = useState<{ id: string; name: string; createdAt: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [newUnivName, setNewUnivName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const fetchUniversities = async () => {
    setLoading(true);
    try {
      const data = await api.getUniversities() as any[];
      setUniversities(data);
    } catch (err) {
      console.error('Failed to fetch universities', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUniversities();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUnivName.trim()) return;
    setError(null);
    try {
      await api.adminAddUniversity(newUnivName.trim());
      setNewUnivName('');
      fetchUniversities();
    } catch (err: any) {
      setError(err.message || 'Failed to add university');
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to remove this university? Users registered with this university will keep it, but new users won\'t be able to select it.')) return;
    try {
      await api.adminDeleteUniversity(id);
      fetchUniversities();
    } catch (err: any) {
      setError(err.message || 'Failed to delete university');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-black text-white uppercase tracking-tight">University Management</h2>
          <p className="text-sm text-zinc-400">Manage the list of universities available for user registration.</p>
        </div>
      </div>

      <div className="bg-zinc-900/50 border border-zinc-800 rounded-3xl p-6">
        <form onSubmit={handleAdd} className="flex gap-3 mb-6">
          <input
            type="text"
            value={newUnivName}
            onChange={(e) => setNewUnivName(e.target.value)}
            placeholder="Enter university name (e.g. Addis Ababa University)"
            className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-white focus:border-emerald-500 outline-none transition-colors"
          />
          <button
            type="submit"
            disabled={!newUnivName.trim()}
            className="bg-emerald-600 hover:bg-emerald-500 disabled:bg-zinc-800 text-white font-bold px-6 py-3 rounded-xl transition-all shadow-lg flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-[20px]">add</span>
            Add University
          </button>
        </form>

        {error && (
          <div className="mb-6 p-4 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400 text-sm font-bold flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">error</span>
            {error}
          </div>
        )}

        <div className="space-y-3">
          {loading ? (
            <div className="flex justify-center py-10">
              <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : universities.length === 0 ? (
            <div className="text-center py-10 text-zinc-500 italic">No universities added yet.</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {universities.map((u) => (
                <div key={u.id} className="bg-zinc-950 border border-zinc-800/80 rounded-2xl p-4 flex justify-between items-center hover:border-zinc-700 transition-all group">
                  <div>
                    <h3 className="font-bold text-white text-sm">{u.name}</h3>
                    <p className="text-[10px] text-zinc-500 uppercase tracking-widest mt-1">ID: {u.id}</p>
                  </div>
                  <button
                    onClick={() => handleDelete(u.id)}
                    className="p-2 text-zinc-600 hover:text-rose-500 hover:bg-rose-500/10 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                  >
                    <span className="material-symbols-outlined text-[18px]">delete</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      
      <div className="bg-amber-500/5 border border-amber-500/20 rounded-2xl p-6">
        <div className="flex gap-3">
          <span className="material-symbols-outlined text-amber-500">info</span>
          <div>
            <h4 className="font-bold text-amber-400 text-sm">Administration Policy</h4>
            <p className="text-[12px] text-zinc-400 mt-1 leading-relaxed">
              Adding a university here will immediately make it selectable for new users during registration. 
              Only Chief Owners and Super Admins should modify this directory to maintain campus integrity.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
