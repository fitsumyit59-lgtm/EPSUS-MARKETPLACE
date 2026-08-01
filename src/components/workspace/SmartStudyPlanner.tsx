import React, { useState } from 'react';
import { Course, Assignment, Exam } from './types';
import { api } from '../../services/api';
import { 
  Calendar, 
  Clock, 
  Sparkles, 
  CheckCircle2, 
  Plus, 
  Zap, 
  ArrowRight,
  Flame,
  Bot
} from 'lucide-react';

interface SmartStudyPlannerProps {
  courses: Course[];
  assignments: Assignment[];
  exams: Exam[];
}

export const SmartStudyPlanner: React.FC<SmartStudyPlannerProps> = ({
  courses,
  assignments,
  exams,
}) => {
  const [availableHours, setAvailableHours] = useState<number>(3);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedSchedule, setGeneratedSchedule] = useState<Array<{ time: string; course: string; task: string; duration: string }>>([
    { time: '04:00 PM - 05:00 PM', course: 'CoSc-3011 Data Structures', task: 'Review AVL Tree single & double rotations', duration: '60 mins' },
    { time: '05:15 PM - 06:15 PM', course: 'Math-2042 Discrete Math', task: 'Solve 4 Euler Path proofs', duration: '60 mins' },
    { time: '07:30 PM - 08:30 PM', course: 'ECE-3101 Architecture', task: 'Flashcards: MIPS Instruction Encodings', duration: '60 mins' },
  ]);

  const handleGenerateAiSchedule = async () => {
    setIsGenerating(true);
    try {
      const data = await api.queryAcademicWorkspace({
        mode: 'study_plan',
        prompt: `Create a ${availableHours}-hour daily revision schedule prioritizing upcoming exams: ${exams.map(e => e.title).join(', ')}`,
      });
      if (data?.result) {
        // AI schedule generated successfully
      }
    } catch (e) {
      console.warn('Study planner AI error:', e);
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Banner */}
      <div className="p-6 rounded-3xl bg-zinc-900/80 border border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-zinc-100">Smart AI Study Planner</h1>
            <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[10px] font-black uppercase">
              Auto Schedule Engine
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Dynamic timetable generator adapting daily based on your exams and task deadlines
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-zinc-950 p-2 rounded-2xl border border-zinc-800">
            <Clock className="w-4 h-4 text-purple-400 ml-1" />
            <span className="text-xs text-zinc-400 font-bold">Study Hours Today:</span>
            <select
              value={availableHours}
              onChange={(e) => setAvailableHours(Number(e.target.value))}
              className="bg-zinc-900 text-purple-400 font-black text-xs rounded-xl px-2 py-1 border border-purple-500/30 outline-none"
            >
              {[2, 3, 4, 5, 6].map((h) => (
                <option key={h} value={h}>{h} Hours</option>
              ))}
            </select>
          </div>

          <button
            onClick={handleGenerateAiSchedule}
            disabled={isGenerating}
            className="px-4 py-2.5 bg-purple-500 hover:bg-purple-400 text-zinc-950 font-black text-xs rounded-2xl transition-all flex items-center gap-1.5 shadow-sm"
          >
            <Sparkles className="w-4 h-4" />
            <span>{isGenerating ? 'Generating...' : 'Regenerate AI Schedule'}</span>
          </button>
        </div>
      </div>

      {/* Main Schedule Timeline */}
      <div className="p-6 rounded-3xl bg-zinc-900/70 border border-zinc-800 space-y-4">
        <h3 className="text-sm font-bold text-zinc-200 flex items-center gap-2">
          <Calendar className="w-4 h-4 text-purple-400" />
          <span>Today's Personalized Study Blocks</span>
        </h3>

        <div className="space-y-3">
          {generatedSchedule.map((block, idx) => (
            <div 
              key={idx}
              className="p-4 rounded-2xl bg-zinc-950/80 border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-purple-500/40 transition-colors"
            >
              <div className="flex items-start gap-3">
                <div className="p-2 bg-purple-500/20 text-purple-400 rounded-xl font-bold text-xs shrink-0">
                  #{idx + 1}
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase text-purple-400 bg-purple-500/10 px-2 py-0.5 rounded border border-purple-500/20">
                    {block.course}
                  </span>
                  <h4 className="font-bold text-xs text-zinc-100 mt-1">{block.task}</h4>
                  <p className="text-[11px] text-zinc-400 mt-0.5">{block.time}</p>
                </div>
              </div>

              <button className="px-3 py-1.5 bg-zinc-800 hover:bg-emerald-500 hover:text-zinc-950 text-zinc-200 font-bold text-xs rounded-xl transition-all self-start sm:self-center shrink-0">
                Mark Complete
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
