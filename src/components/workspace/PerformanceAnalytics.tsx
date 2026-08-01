import React, { useState } from 'react';
import { Course } from './types';
import { 
  TrendingUp, 
  Award, 
  Calculator, 
  Brain, 
  BarChart3, 
  CheckCircle2, 
  AlertTriangle,
  Sparkles,
  Zap
} from 'lucide-react';

interface PerformanceAnalyticsProps {
  courses: Course[];
}

export const PerformanceAnalytics: React.FC<PerformanceAnalyticsProps> = ({ courses }) => {
  const [targetGpa, setTargetGpa] = useState<number>(3.90);
  const [courseGradeInputs, setCourseGradeInputs] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    courses.forEach((c) => {
      initial[c.id] = c.currentGrade || 'A';
    });
    return initial;
  });

  const gradeToPoints = (grade: string): number => {
    switch (grade) {
      case 'A+': return 4.0;
      case 'A': return 4.0;
      case 'A-': return 3.75;
      case 'B+': return 3.5;
      case 'B': return 3.0;
      case 'B-': return 2.75;
      case 'C+': return 2.5;
      case 'C': return 2.0;
      default: return 3.5;
    }
  };

  // Live estimated GPA calculation
  let totalPoints = 0;
  let totalCredits = 0;

  courses.forEach((c) => {
    const grade = courseGradeInputs[c.id] || 'A';
    const points = gradeToPoints(grade);
    totalPoints += points * c.creditHours;
    totalCredits += c.creditHours;
  });

  const estimatedSemesterGpa = totalCredits > 0 ? (totalPoints / totalCredits).toFixed(2) : '3.88';

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Banner */}
      <div className="p-6 rounded-3xl bg-zinc-900/80 border border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-zinc-100">Academic Performance Analytics</h1>
            <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-black uppercase">
              GPA Engine
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Track grade trajectories, calculate predicted CGPA, and receive AI grade optimization tips
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 text-center">
            <div className="text-[10px] text-zinc-400 font-bold uppercase">Target CGPA</div>
            <div className="text-lg font-black text-amber-400">{targetGpa.toFixed(2)}</div>
          </div>

          <div className="p-3 rounded-2xl bg-zinc-950 border border-emerald-500/40 text-center">
            <div className="text-[10px] text-emerald-400 font-bold uppercase">Estimated Semester GPA</div>
            <div className="text-lg font-black text-emerald-400">{estimatedSemesterGpa}</div>
          </div>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left 2 Cols: Interactive GPA Calculator */}
        <div className="lg:col-span-2 p-6 rounded-3xl bg-zinc-900/70 border border-zinc-800 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
              <Calculator className="w-4 h-4 text-emerald-400" />
              <span>Interactive Semester GPA Estimator</span>
            </h3>
            <span className="text-xs text-zinc-400">{totalCredits} Total Credits</span>
          </div>

          <div className="space-y-3">
            {courses.map((course) => (
              <div 
                key={course.id}
                className="p-4 rounded-2xl bg-zinc-950/80 border border-zinc-800 flex items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-zinc-100">{course.code}</span>
                    <span className="text-[10px] text-zinc-400">{course.creditHours} Credits</span>
                  </div>
                  <div className="text-xs text-zinc-400 mt-0.5">{course.title}</div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="text-[10px] text-zinc-500 font-bold">Predicted Grade</div>
                    <select
                      value={courseGradeInputs[course.id] || 'A'}
                      onChange={(e) => setCourseGradeInputs({ ...courseGradeInputs, [course.id]: e.target.value })}
                      className="bg-zinc-900 text-emerald-400 font-black text-xs rounded-xl px-2.5 py-1 border border-emerald-500/40 outline-none"
                    >
                      {['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C'].map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Historical Semester Chart representation */}
          <div className="p-5 rounded-2xl bg-zinc-950/80 border border-zinc-800 space-y-3">
            <h4 className="text-xs font-bold text-zinc-300">GPA Growth History across Semesters</h4>
            <div className="grid grid-cols-4 gap-2 text-center pt-2">
              {[
                { sem: 'Year 1 - S1', gpa: '3.70' },
                { sem: 'Year 1 - S2', gpa: '3.82' },
                { sem: 'Year 2 - S1', gpa: '3.85' },
                { sem: 'Year 2 - S2', gpa: '3.90' },
              ].map((s, idx) => (
                <div key={idx} className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800">
                  <div className="text-[10px] text-zinc-400 font-bold">{s.sem}</div>
                  <div className="text-sm font-black text-emerald-400 mt-0.5">{s.gpa}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Col: AI Strengths & Weaknesses Analysis */}
        <div className="p-6 rounded-3xl bg-zinc-900/70 border border-zinc-800 space-y-5">
          <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
            <Brain className="w-4 h-4 text-emerald-400" />
            <span>AI Strength & Weakness Radar</span>
          </h3>

          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-xs text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                <span>Academic Strength</span>
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed">
                Computer Architecture & Assembly (92% mastery). Strong understanding of register instruction pipelines.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-xs text-amber-400">
                <AlertTriangle className="w-4 h-4" />
                <span>Focus Area Required</span>
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed">
                Discrete Math Graph Proofs (65% mastery). Practice graph coloring algorithms to reach your 3.90 target.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2">
              <div className="text-xs font-bold text-zinc-200">AI Optimization Plan</div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Dedicate 2 hours of active recall flashcards to Discrete Math this Thursday to guarantee an 'A' grade.
              </p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
