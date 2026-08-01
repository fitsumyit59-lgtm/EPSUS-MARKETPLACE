import React, { useState } from 'react';
import { motion } from 'motion/react';
import { BrainCircuit, Zap, ShieldCheck, History, AlertTriangle } from 'lucide-react';
import { api } from '../../services/api';

export const AiCommandCenter: React.FC = () => {
  const [query, setQuery] = useState('');
  const [isSandboxMode, setIsSandboxMode] = useState(true);
  const [messages, setMessages] = useState<{role: 'user' | 'ai', text: string}[]>([
    { role: 'ai', text: 'AI Command Center online. How can I assist you in managing EUS Nexus today?' }
  ]);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!query?.trim() || loading) return;
    setLoading(true);
    const userQuery = query;
    setQuery('');
    setMessages(prev => [...prev, { role: 'user', text: userQuery }]);
    
    try {
      const response = await api.aiAdminAssistant(userQuery, { sandboxMode: isSandboxMode });
      setMessages(prev => [...prev, { role: 'ai', text: response.message }]);
    } catch (error) {
      setMessages(prev => [...prev, { role: 'ai', text: 'Error: Failed to process command.' }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* AI Assistant Chat */}
      <div className="lg:col-span-2 bg-zinc-950 border border-zinc-800 rounded-3xl p-6 flex flex-col h-[600px]">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-black text-white flex items-center gap-2">
            <BrainCircuit className="text-emerald-400" /> AI Founder Assistant
          </h2>
          <div className="flex items-center gap-2 bg-zinc-900 rounded-lg p-1">
            <button 
              onClick={() => setIsSandboxMode(!isSandboxMode)}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${isSandboxMode ? 'bg-emerald-600 text-white' : 'text-zinc-400'}`}
            >
              {isSandboxMode ? 'Sandbox Mode' : 'Live Mode'}
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-4 mb-4 pr-2">
          {messages.map((m, i) => (
            <div key={i} className={`p-4 rounded-xl ${m.role === 'user' ? 'bg-zinc-800 ml-auto max-w-[80%]' : 'bg-zinc-900 border border-zinc-800 mr-auto max-w-[80%]'}`}>
              <p className="text-sm text-zinc-100">{m.text}</p>
            </div>
          ))}
          {loading && <div className="text-xs text-emerald-500 font-bold animate-pulse">Processing...</div>}
        </div>

        <div className="flex gap-2">
          <input 
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
            placeholder="Ask anything about the platform..."
            className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-white text-sm focus:outline-none focus:border-emerald-500"
          />
          <button onClick={handleSubmit} className="bg-emerald-600 hover:bg-emerald-500 text-white px-6 rounded-xl font-black text-sm">Send</button>
        </div>
      </div>

      {/* System Monitor & Actions */}
      <div className="space-y-6">
        <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6">
          <h3 className="text-sm font-black text-zinc-500 uppercase mb-4 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" /> Platform Health
          </h3>
          <div className="space-y-3">
            <div className="flex justify-between items-center text-sm">
              <span className="text-zinc-400">System Stability</span>
              <span className="text-emerald-400 font-bold">100%</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-zinc-400">Error Rate</span>
              <span className="text-emerald-400 font-bold">0.02%</span>
            </div>
          </div>
        </div>
        
        <div className="bg-zinc-950 border border-zinc-800 rounded-3xl p-6">
          <h3 className="text-sm font-black text-zinc-500 uppercase mb-4 flex items-center gap-2">
            <History className="w-4 h-4" /> Recent Changes
          </h3>
          <p className="text-xs text-zinc-500 italic">No recent AI-driven changes.</p>
        </div>
      </div>
    </div>
  );
};
