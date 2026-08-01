import React, { useState } from 'react';
import { Course, AcademicNote, DocumentItem, Assignment, Exam } from './types';
import { 
  BookOpen, 
  FileText, 
  FolderCheck, 
  Calendar, 
  GraduationCap, 
  Plus, 
  MessageSquare, 
  Award, 
  Clock, 
  Sparkles, 
  ChevronRight,
  ExternalLink,
  Download
} from 'lucide-react';

interface CourseWorkspaceProps {
  courses: Course[];
  notes: AcademicNote[];
  documents: DocumentItem[];
  assignments: Assignment[];
  exams: Exam[];
  selectedCourseId?: string;
  onSelectTab: (tab: string, extraId?: string) => void;
}

export const CourseWorkspace: React.FC<CourseWorkspaceProps> = ({
  courses,
  notes,
  documents,
  assignments,
  exams,
  selectedCourseId,
  onSelectTab,
}) => {
  const [activeCourseId, setActiveCourseId] = useState<string>(selectedCourseId || courses[0]?.id || '');
  const [courseSubTab, setCourseSubTab] = useState<'overview' | 'materials' | 'notes' | 'assignments' | 'discussions'>('overview');

  const activeCourse = courses.find((c) => c.id === activeCourseId) || courses[0];

  if (!activeCourse) return null;

  const courseNotes = notes.filter((n) => n.courseId === activeCourse.id);
  const courseDocs = documents.filter((d) => d.courseId === activeCourse.id);
  const courseAssignments = assignments.filter((a) => a.courseId === activeCourse.id);
  const courseExams = exams.filter((e) => e.courseId === activeCourse.id);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* 1. Course Switcher Header */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {courses.map((course) => {
          const isSelected = course.id === activeCourse.id;
          return (
            <button
              key={course.id}
              onClick={() => setActiveCourseId(course.id)}
              className={`px-4 py-3 rounded-2xl border text-left transition-all shrink-0 flex items-center gap-3 ${
                isSelected
                  ? 'bg-zinc-900 text-zinc-100 border-emerald-500/60 ring-1 ring-emerald-500/30 shadow-sm'
                  : 'bg-zinc-950/60 text-zinc-400 border-zinc-800 hover:bg-zinc-900 hover:text-zinc-200'
              }`}
            >
              <div 
                className="w-3 h-3 rounded-full shrink-0" 
                style={{ backgroundColor: course.color }} 
              />
              <div>
                <div className="text-xs font-black tracking-tight">{course.code}</div>
                <div className="text-[10px] opacity-70 truncate max-w-[140px]">{course.title}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* 2. Active Course Hero Banner */}
      <div className="p-6 md:p-8 rounded-3xl bg-zinc-900/80 border border-zinc-800 relative overflow-hidden shadow-level-1">
        <div 
          className="absolute top-0 left-0 right-0 h-2" 
          style={{ backgroundColor: activeCourse.color }} 
        />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-200 text-xs font-black border border-zinc-700 uppercase tracking-wider">
                {activeCourse.code}
              </span>
              <span className="text-xs text-zinc-400 font-semibold">
                {activeCourse.creditHours} Credit Hours
              </span>
            </div>

            <h1 className="text-2xl md:text-3xl font-black text-zinc-100 tracking-tight">
              {activeCourse.title}
            </h1>

            <p className="text-xs text-zinc-400 flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-emerald-400" />
              <span>Instructor: <strong className="text-zinc-200">{activeCourse.instructor}</strong></span>
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="p-4 rounded-2xl bg-zinc-950/80 border border-zinc-800 text-center">
              <div className="text-[10px] text-zinc-400 uppercase font-bold">Current Grade</div>
              <div className="text-2xl font-black text-emerald-400 mt-0.5">{activeCourse.currentGrade}</div>
            </div>

            <button
              onClick={() => onSelectTab('ai_assistant', activeCourse.id)}
              className="px-4 py-3 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs rounded-2xl transition-all flex items-center gap-2 shadow-sm"
            >
              <Sparkles className="w-4 h-4" />
              <span>Ask AI for {activeCourse.code}</span>
            </button>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="flex border-b border-zinc-800/80 gap-6 overflow-x-auto no-scrollbar pt-6 mt-6 text-xs font-bold">
          {[
            { id: 'overview', label: 'Overview & Progress' },
            { id: 'materials', label: `Materials (${courseDocs.length})` },
            { id: 'notes', label: `Notebook (${courseNotes.length})` },
            { id: 'assignments', label: `Assignments (${courseAssignments.length})` },
            { id: 'discussions', label: 'Peer Discussions' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setCourseSubTab(tab.id as any)}
              className={`pb-3 border-b-2 transition-all whitespace-nowrap ${
                courseSubTab === tab.id
                  ? 'border-emerald-500 text-emerald-400'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3. Sub-Tab Content rendering */}
      {courseSubTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Progress & Next Milestones */}
          <div className="lg:col-span-2 space-y-6">
            <div className="p-6 rounded-3xl bg-zinc-900/60 border border-zinc-800 space-y-4">
              <h3 className="text-sm font-bold text-zinc-200">Syllabus Completion</h3>
              <div className="space-y-2">
                <div className="flex justify-between text-xs text-zinc-400">
                  <span>Modules Completed</span>
                  <span className="font-bold text-emerald-400">{activeCourse.progress}%</span>
                </div>
                <div className="w-full h-3 bg-zinc-950 rounded-full overflow-hidden p-0.5 border border-zinc-800">
                  <div 
                    className="h-full rounded-full transition-all duration-500 bg-emerald-500"
                    style={{ width: `${activeCourse.progress}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Recent Course Notes */}
            <div className="p-6 rounded-3xl bg-zinc-900/60 border border-zinc-800 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-zinc-200 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-emerald-400" />
                  <span>Course Notes & Summaries</span>
                </h3>
                <button 
                  onClick={() => onSelectTab('notebook')}
                  className="text-xs text-emerald-400 font-bold hover:underline"
                >
                  Open Notebook
                </button>
              </div>

              {courseNotes.length === 0 ? (
                <p className="text-xs text-zinc-500">No notes created for this course yet.</p>
              ) : (
                <div className="space-y-3">
                  {courseNotes.map((note) => (
                    <div key={note.id} className="p-4 rounded-2xl bg-zinc-950/80 border border-zinc-800 space-y-1">
                      <h4 className="font-bold text-xs text-zinc-100">{note.title}</h4>
                      <p className="text-xs text-zinc-400 line-clamp-2">{note.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Col: Course Upcoming Exams & Tasks */}
          <div className="space-y-6">
            <div className="p-6 rounded-3xl bg-zinc-900/60 border border-zinc-800 space-y-4">
              <h3 className="text-sm font-bold text-zinc-200 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-amber-400" />
                <span>Course Exams</span>
              </h3>
              {courseExams.map((exam) => (
                <div key={exam.id} className="p-3.5 rounded-2xl bg-zinc-950/80 border border-zinc-800 space-y-2">
                  <div className="font-bold text-xs text-zinc-200">{exam.title}</div>
                  <div className="text-[11px] text-zinc-400">{exam.date} • {exam.time}</div>
                </div>
              ))}
            </div>

            <div className="p-6 rounded-3xl bg-zinc-900/60 border border-zinc-800 space-y-4">
              <h3 className="text-sm font-bold text-zinc-200 flex items-center gap-2">
                <FolderCheck className="w-4 h-4 text-blue-400" />
                <span>Course Assignments</span>
              </h3>
              {courseAssignments.map((asgn) => (
                <div key={asgn.id} className="p-3.5 rounded-2xl bg-zinc-950/80 border border-zinc-800 space-y-1">
                  <div className="font-bold text-xs text-zinc-200">{asgn.title}</div>
                  <div className="text-[11px] text-zinc-400">Due: {new Date(asgn.dueDate).toLocaleDateString()}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {courseSubTab === 'materials' && (
        <div className="p-6 rounded-3xl bg-zinc-900/60 border border-zinc-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-zinc-200">Lecture Slides & Document Repository</h3>
            <button 
              onClick={() => onSelectTab('doc_ai')}
              className="px-3 py-1.5 bg-emerald-500 text-zinc-950 font-bold text-xs rounded-xl"
            >
              Upload PDF
            </button>
          </div>

          <div className="space-y-3">
            {courseDocs.map((doc) => (
              <div key={doc.id} className="p-4 rounded-2xl bg-zinc-950/80 border border-zinc-800 flex items-center justify-between gap-4">
                <div>
                  <h4 className="font-bold text-xs text-zinc-100">{doc.title}</h4>
                  <p className="text-[11px] text-zinc-400 mt-0.5">{doc.fileName} • {doc.size}</p>
                </div>
                <button className="p-2 rounded-xl bg-zinc-800 text-emerald-400 hover:bg-zinc-700">
                  <Download className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {courseSubTab === 'discussions' && (
        <div className="p-6 rounded-3xl bg-zinc-900/60 border border-zinc-800 space-y-4 text-center py-12">
          <MessageSquare className="w-12 h-12 text-emerald-400 mx-auto opacity-80" />
          <h3 className="text-base font-bold text-zinc-200">{activeCourse.code} Peer Study Group</h3>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            Connect with 34 fellow students taking {activeCourse.title} at {activeCourse.instructor}'s section.
          </p>
          <button 
            onClick={() => onSelectTab('community')}
            className="px-5 py-2.5 bg-emerald-500 text-zinc-950 font-black text-xs rounded-2xl shadow-sm"
          >
            Join Course Guild Chat
          </button>
        </div>
      )}
    </div>
  );
};
