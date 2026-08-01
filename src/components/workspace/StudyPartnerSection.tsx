import React from 'react';
import { StudyPartner } from './types';
import { 
  Users, 
  Sparkles, 
  CheckCircle2, 
  MessageSquare, 
  GraduationCap, 
  Search, 
  Zap,
  ArrowRight
} from 'lucide-react';

interface StudyPartnerSectionProps {
  studyPartners: StudyPartner[];
  onNavigate?: (view: string, id?: string) => void;
}

export const StudyPartnerSection: React.FC<StudyPartnerSectionProps> = ({
  studyPartners,
  onNavigate,
}) => {
  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Banner */}
      <div className="p-6 rounded-3xl bg-zinc-900/80 border border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-zinc-100">Study Partner & Mentor Matcher</h1>
            <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-black uppercase">
              Match Engine
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Connect with campus scholars taking your courses for group revision and lab collaboration
          </p>
        </div>

        <button
          onClick={() => onNavigate?.('find-friends')}
          className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs rounded-2xl transition-all flex items-center gap-2 shadow-sm shrink-0"
        >
          <Users className="w-4 h-4" />
          <span>Explore All Campus Peers</span>
        </button>
      </div>

      {/* Partner Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {studyPartners.map((sp) => (
          <div key={sp.id} className="p-6 rounded-3xl bg-zinc-900/70 border border-zinc-800 space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <img src={sp.avatar} alt={sp.name} className="w-12 h-12 rounded-2xl object-cover border-2 border-emerald-500/40" />
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-bold text-sm text-zinc-100">{sp.name}</h3>
                    {sp.verified && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                  </div>
                  <p className="text-[11px] text-zinc-400">{sp.department} • Year {sp.year}</p>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between">
                <span className="text-[10px] font-bold text-emerald-400">Match Compatibility</span>
                <span className="text-sm font-black text-emerald-400">{sp.matchScore}%</span>
              </div>

              <p className="text-xs text-zinc-300 leading-relaxed">{sp.bio}</p>

              <div className="space-y-1">
                <div className="text-[10px] font-bold text-zinc-400 uppercase">Shared Courses:</div>
                <div className="flex flex-wrap gap-1">
                  {sp.sharedCourses.map((sc, i) => (
                    <span key={i} className="px-2 py-0.5 bg-zinc-950 text-zinc-300 rounded text-[10px] border border-zinc-800">
                      {sc}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <button
              onClick={() => onNavigate?.('chat', sp.id)}
              className="w-full py-2.5 bg-zinc-800 hover:bg-emerald-500 hover:text-zinc-950 text-zinc-200 font-black text-xs rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-sm"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Send Study Invitation</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
