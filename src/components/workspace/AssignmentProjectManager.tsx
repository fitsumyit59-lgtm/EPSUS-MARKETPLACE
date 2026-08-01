import React, { useState } from 'react';
import { Course, Assignment } from './types';
import { 
  FolderCheck, 
  Plus, 
  Clock, 
  AlertCircle, 
  CheckCircle2, 
  ChevronRight, 
  Filter,
  UserCheck
} from 'lucide-react';

interface AssignmentProjectManagerProps {
  courses: Course[];
  assignments: Assignment[];
  onUpdateAssignment: (asgnId: string, updates: Partial<Assignment>) => void;
  onAddAssignment: (asgn: Assignment) => void;
}

export const AssignmentProjectManager: React.FC<AssignmentProjectManagerProps> = ({
  courses,
  assignments,
  onUpdateAssignment,
  onAddAssignment,
}) => {
  const [filterStatus, setFilterStatus] = useState<string>('all');

  const filteredAssignments = assignments.filter((a) => {
    if (filterStatus === 'all') return true;
    return a.status === filterStatus;
  });

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="p-6 rounded-3xl bg-zinc-900/80 border border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-zinc-100">Assignment & Project Task Manager</h1>
            <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 text-[10px] font-black uppercase">
              Kanban & List
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Track homework assignments, lab reports, term papers, and team milestones
          </p>
        </div>

        <div className="flex items-center gap-2">
          {['all', 'To Do', 'In Progress', 'Submitted'].map((status) => (
            <button
              key={status}
              onClick={() => setFilterStatus(status)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                filterStatus === status
                  ? 'bg-blue-500 text-zinc-950 shadow-sm'
                  : 'bg-zinc-950 text-zinc-400 border border-zinc-800'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Task Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredAssignments.map((asgn) => {
          const course = courses.find((c) => c.id === asgn.courseId);
          return (
            <div key={asgn.id} className="p-5 rounded-3xl bg-zinc-900/70 border border-zinc-800 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-black uppercase text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                    {course?.code || 'Task'}
                  </span>
                  <h3 className="font-bold text-sm text-zinc-100 mt-2">{asgn.title}</h3>
                </div>

                <select
                  value={asgn.status}
                  onChange={(e) => onUpdateAssignment(asgn.id, { status: e.target.value as any })}
                  className="bg-zinc-950 text-emerald-400 font-bold text-xs rounded-xl px-2.5 py-1 border border-zinc-800 outline-none"
                >
                  <option value="To Do">To Do</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Review">Review</option>
                  <option value="Submitted">Submitted</option>
                </select>
              </div>

              {asgn.notes && (
                <p className="text-xs text-zinc-400 leading-relaxed">{asgn.notes}</p>
              )}

              <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between text-xs text-zinc-400">
                <span>Due: {new Date(asgn.dueDate).toLocaleDateString()}</span>
                <span className="font-bold text-amber-400">{asgn.weightPercent}% Grade Weight</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
