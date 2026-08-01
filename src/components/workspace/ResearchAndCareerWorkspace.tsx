import React, { useState } from 'react';
import { ResearchPaper } from './types';
import { 
  BookOpen, 
  Award, 
  Briefcase, 
  Sparkles, 
  Copy, 
  Check, 
  ExternalLink,
  GraduationCap
} from 'lucide-react';

interface ResearchAndCareerWorkspaceProps {
  researchPapers: ResearchPaper[];
}

export const ResearchAndCareerWorkspace: React.FC<ResearchAndCareerWorkspaceProps> = ({ researchPapers }) => {
  const [citationFormat, setCitationFormat] = useState<'APA' | 'IEEE' | 'MLA'>('APA');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyCitation = (paper: ResearchPaper) => {
    const text = citationFormat === 'APA' ? paper.citationApa : paper.citationIeee;
    if (text) {
      navigator.clipboard.writeText(text);
      setCopiedId(paper.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="p-6 rounded-3xl bg-zinc-900/80 border border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-zinc-100">Research & Career Growth Connection</h1>
            <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-black uppercase">
              Academic Portfolio
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Organize citations, research papers, skill badges, and campus internship opportunities
          </p>
        </div>

        <div className="flex items-center gap-2">
          {['APA', 'IEEE', 'MLA'].map((fmt) => (
            <button
              key={fmt}
              onClick={() => setCitationFormat(fmt as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                citationFormat === fmt
                  ? 'bg-emerald-500 text-zinc-950 shadow-sm'
                  : 'bg-zinc-950 text-zinc-400 border border-zinc-800'
              }`}
            >
              {fmt} Format
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Research Papers & Citations */}
        <div className="p-6 rounded-3xl bg-zinc-900/70 border border-zinc-800 space-y-4">
          <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-emerald-400" />
            <span>Research Repository & Citation Engine</span>
          </h3>

          <div className="space-y-3">
            {researchPapers.map((paper) => (
              <div key={paper.id} className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2">
                <h4 className="font-bold text-xs text-zinc-100">{paper.title}</h4>
                <p className="text-[11px] text-zinc-400">{paper.authors} ({paper.year}) • {paper.journal}</p>

                <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800/80 flex items-center justify-between text-xs text-zinc-300 font-mono">
                  <span className="truncate mr-2">{citationFormat === 'APA' ? paper.citationApa : paper.citationIeee}</span>
                  <button
                    onClick={() => copyCitation(paper)}
                    className="text-emerald-400 hover:text-emerald-300 shrink-0 p-1"
                  >
                    {copiedId === paper.id ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Career & Skill Matrix */}
        <div className="p-6 rounded-3xl bg-zinc-900/70 border border-zinc-800 space-y-4">
          <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-blue-400" />
            <span>Student Career Skills Matrix</span>
          </h3>

          <div className="space-y-3">
            {[
              { skill: 'Data Structures & Algorithmic Proofs', level: 'Advanced (92%)', badge: 'Validated' },
              { skill: 'Database Normalization (SQL & BCNF)', level: 'Proficient (85%)', badge: 'Validated' },
              { skill: 'MIPS Assembly & Pipeline Hardware', level: 'Intermediate (78%)', badge: 'In Progress' },
            ].map((sk, idx) => (
              <div key={idx} className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 flex items-center justify-between gap-3">
                <div>
                  <h4 className="font-bold text-xs text-zinc-100">{sk.skill}</h4>
                  <p className="text-[11px] text-zinc-400 mt-0.5">{sk.level}</p>
                </div>
                <span className="px-2.5 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-[10px] font-black rounded-lg">
                  {sk.badge}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
