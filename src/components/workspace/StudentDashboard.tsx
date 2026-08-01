import React from 'react';
import { User } from '../../types';
import { Course, Assignment, Exam, AcademicNotification } from './types';
import { 
  Sparkles, 
  BookOpen, 
  Clock, 
  Award, 
  Calendar, 
  TrendingUp, 
  Brain, 
  CheckCircle2, 
  AlertCircle, 
  ArrowRight,
  Flame,
  Target,
  Zap
} from 'lucide-react';

interface StudentDashboardProps {
  currentUser: User | null;
  courses: Course[];
  assignments: Assignment[];
  exams: Exam[];
  notifications: AcademicNotification[];
  onSelectTab: (tab: string) => void;
  onOpenCourse: (courseId: string) => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  currentUser,
  courses,
  assignments,
  exams,
  notifications,
  onSelectTab,
  onOpenCourse,
}) => {
  const studentName = currentUser?.name || 'Student Scholar';
  const university = currentUser?.university || 'Addis Ababa University';
  const department = currentUser?.department || 'Computer Science';
  const year = currentUser?.academicYear || 'Year 3';

  // Calculate statistics
  const activeCoursesCount = courses.length;
  const pendingAssignmentsCount = assignments.filter((a) => a.status !== 'Submitted').length;
  const urgentDeadline = assignments.find((a) => a.status !== 'Submitted' && a.priority === 'High');
  const nextExam = exams[0];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* 1. Student Hero Profile Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-zinc-900 to-zinc-950 p-6 md:p-8 border border-emerald-500/30 shadow-level-1">
        {/* Ambient Glow */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/10 blur-[90px] rounded-full pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 w-64 h-64 bg-teal-500/10 blur-[80px] rounded-full pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded-full text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                WORKSPACE HQ COMMAND CENTER
              </span>
              <span className="px-3 py-1 bg-zinc-800/80 text-zinc-300 rounded-full text-[11px] font-bold border border-zinc-700">
                Semester II • 2026 Academic Year
              </span>
            </div>

            <div>
              <h1 className="text-2xl md:text-4xl font-black text-zinc-100 tracking-tight">
                Welcome back, <span className="text-emerald-400">{studentName}</span> 👋
              </h1>
              <p className="text-zinc-400 text-sm mt-1 flex flex-wrap items-center gap-2">
                <span>{university}</span> • <span>{department}</span> • <span className="text-emerald-400 font-semibold">{year}</span>
              </p>
            </div>

            {/* AI Recommendation Banner Ticker */}
            <div className="p-3.5 rounded-2xl bg-zinc-900/90 border border-emerald-500/30 flex items-start sm:items-center gap-3 backdrop-blur-md">
              <div className="p-2 bg-emerald-500/20 rounded-xl text-emerald-400 shrink-0">
                <Brain className="w-5 h-5" />
              </div>
              <div className="flex-1 text-xs">
                <p className="font-bold text-zinc-200">AI Academic Insight</p>
                <p className="text-zinc-400 mt-0.5">
                  You have <span className="text-emerald-400 font-bold">2 upcoming exams</span> in 12 days. Taking a 10-min AI Flashcard practice session today will improve memory retention by +28%.
                </p>
              </div>
              <button 
                onClick={() => onSelectTab('flashcards')}
                className="px-3 py-1.5 bg-emerald-500 text-zinc-950 font-black text-xs rounded-xl hover:bg-emerald-400 transition-colors shrink-0 flex items-center gap-1 shadow-sm"
              >
                <span>Practice Now</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Quick Metrics Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3 shrink-0">
            <div className="p-4 rounded-2xl bg-zinc-900/80 border border-zinc-800 text-center flex flex-col justify-center">
              <div className="flex items-center justify-center gap-1 text-xs text-zinc-400 font-medium">
                <Award className="w-4 h-4 text-emerald-400" />
                Current CGPA
              </div>
              <div className="text-2xl md:text-3xl font-black text-emerald-400 mt-1">3.88</div>
              <div className="text-[10px] text-zinc-500 mt-0.5">Top 5% in Department</div>
            </div>

            <div className="p-4 rounded-2xl bg-zinc-900/80 border border-zinc-800 text-center flex flex-col justify-center">
              <div className="flex items-center justify-center gap-1 text-xs text-zinc-400 font-medium">
                <BookOpen className="w-4 h-4 text-blue-400" />
                Active Courses
              </div>
              <div className="text-2xl md:text-3xl font-black text-zinc-100 mt-1">{activeCoursesCount}</div>
              <div className="text-[10px] text-zinc-500 mt-0.5">15 Total Credit Hours</div>
            </div>

            <div className="p-4 rounded-2xl bg-zinc-900/80 border border-zinc-800 text-center flex flex-col justify-center">
              <div className="flex items-center justify-center gap-1 text-xs text-zinc-400 font-medium">
                <Clock className="w-4 h-4 text-amber-400" />
                Deadlines
              </div>
              <div className="text-2xl md:text-3xl font-black text-amber-400 mt-1">{pendingAssignmentsCount}</div>
              <div className="text-[10px] text-zinc-500 mt-0.5">Due this week</div>
            </div>

            <div className="p-4 rounded-2xl bg-zinc-900/80 border border-zinc-800 text-center flex flex-col justify-center">
              <div className="flex items-center justify-center gap-1 text-xs text-zinc-400 font-medium">
                <Flame className="w-4 h-4 text-orange-500" />
                Study Streak
              </div>
              <div className="text-2xl md:text-3xl font-black text-orange-400 mt-1">7 Days</div>
              <div className="text-[10px] text-zinc-500 mt-0.5">14.5 hrs this week</div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Main Grid: Active Courses & Upcoming Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left 2 Cols: Active Courses & Quick Study Tools */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Header & Section Title */}
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-zinc-100 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-emerald-400" />
              <span>Current Course Workspaces</span>
            </h2>
            <button
              onClick={() => onSelectTab('courses')}
              className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1"
            >
              <span>View All ({courses.length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Courses Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {courses.map((course) => (
              <div
                key={course.id}
                onClick={() => onOpenCourse(course.id)}
                className="group p-5 rounded-2xl bg-zinc-900/60 hover:bg-zinc-900 border border-zinc-800/80 hover:border-emerald-500/40 transition-all cursor-pointer relative overflow-hidden shadow-sm hover:shadow-md"
              >
                <div 
                  className="absolute top-0 left-0 right-0 h-1"
                  style={{ backgroundColor: course.color }}
                />

                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700">
                      {course.code}
                    </span>
                    <h3 className="font-bold text-zinc-100 mt-2 text-base group-hover:text-emerald-400 transition-colors line-clamp-1">
                      {course.title}
                    </h3>
                    <p className="text-xs text-zinc-400 mt-0.5">{course.instructor}</p>
                  </div>
                  <span className="text-xs font-black px-2 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 rounded-lg shrink-0">
                    {course.currentGrade}
                  </span>
                </div>

                {/* Progress bar */}
                <div className="mt-4 space-y-1.5">
                  <div className="flex justify-between text-[11px] text-zinc-400 font-medium">
                    <span>Course Completion</span>
                    <span className="font-bold text-zinc-200">{course.progress}%</span>
                  </div>
                  <div className="w-full h-2 bg-zinc-800 rounded-full overflow-hidden">
                    <div 
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${course.progress}%`, backgroundColor: course.color }}
                    />
                  </div>
                </div>

                {/* Footer specs */}
                <div className="mt-4 pt-3 border-t border-zinc-800/80 flex items-center justify-between text-[11px] text-zinc-400">
                  <span>{course.materialsCount} Materials</span>
                  <span>{course.notesCount} Notes</span>
                  <span>{course.assignmentsCount} Tasks</span>
                </div>
              </div>
            ))}
          </div>

          {/* Quick Academic Power Actions */}
          <div className="p-6 rounded-3xl bg-zinc-900/70 border border-zinc-800 space-y-4">
            <h3 className="text-sm font-bold text-zinc-200 flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              <span>Workspace HQ Smart Tools</span>
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <button
                onClick={() => onSelectTab('ai_assistant')}
                className="p-3.5 rounded-2xl bg-zinc-950/80 hover:bg-emerald-950/30 border border-zinc-800 hover:border-emerald-500/40 text-left transition-all group"
              >
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                  <Brain className="w-5 h-5" />
                </div>
                <div className="font-bold text-xs text-zinc-200 group-hover:text-emerald-400">AI Tutor</div>
                <div className="text-[10px] text-zinc-400 mt-0.5">Solve & explain</div>
              </button>

              <button
                onClick={() => onSelectTab('doc_ai')}
                className="p-3.5 rounded-2xl bg-zinc-950/80 hover:bg-blue-950/30 border border-zinc-800 hover:border-blue-500/40 text-left transition-all group"
              >
                <div className="w-9 h-9 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="font-bold text-xs text-zinc-200 group-hover:text-blue-400">Doc AI Center</div>
                <div className="text-[10px] text-zinc-400 mt-0.5">Summarize PDFs</div>
              </button>

              <button
                onClick={() => onSelectTab('planner')}
                className="p-3.5 rounded-2xl bg-zinc-950/80 hover:bg-purple-950/30 border border-zinc-800 hover:border-purple-500/40 text-left transition-all group"
              >
                <div className="w-9 h-9 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                  <Calendar className="w-5 h-5" />
                </div>
                <div className="font-bold text-xs text-zinc-200 group-hover:text-purple-400">Study Planner</div>
                <div className="text-[10px] text-zinc-400 mt-0.5">Auto schedule</div>
              </button>

              <button
                onClick={() => onSelectTab('exam_prep')}
                className="p-3.5 rounded-2xl bg-zinc-950/80 hover:bg-rose-950/30 border border-zinc-800 hover:border-rose-500/40 text-left transition-all group"
              >
                <div className="w-9 h-9 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                  <Target className="w-5 h-5" />
                </div>
                <div className="font-bold text-xs text-zinc-200 group-hover:text-rose-400">Exam Prep</div>
                <div className="text-[10px] text-zinc-400 mt-0.5">Mock tests</div>
              </button>
            </div>
          </div>
        </div>

        {/* Right Col: Deadlines, Exams, Notifications & Announcements */}
        <div className="space-y-6">
          
          {/* Upcoming Exams Countdown Widget */}
          <div className="p-5 rounded-3xl bg-zinc-900/80 border border-zinc-800 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-emerald-400" />
                <span>Upcoming Exams</span>
              </h3>
              <button 
                onClick={() => onSelectTab('exam_prep')}
                className="text-[11px] font-bold text-emerald-400 hover:underline"
              >
                Prep Hub
              </button>
            </div>

            <div className="space-y-3">
              {exams.map((exam) => (
                <div 
                  key={exam.id}
                  className="p-3.5 rounded-2xl bg-zinc-950/80 border border-zinc-800/90 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-xs text-zinc-200">{exam.title}</h4>
                      <p className="text-[11px] text-zinc-400 mt-0.5">{exam.location}</p>
                    </div>
                    <span className="px-2 py-0.5 bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px] font-black rounded uppercase shrink-0">
                      {exam.date}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-zinc-400 pt-1">
                    <span>{exam.time}</span>
                    <span className="text-emerald-400 font-bold">{exam.preparednessPercent}% Prepared</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Assignments & Tasks Widget */}
          <div className="p-5 rounded-3xl bg-zinc-900/80 border border-zinc-800 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-400" />
                <span>Pending Deadlines</span>
              </h3>
              <button 
                onClick={() => onSelectTab('tasks')}
                className="text-[11px] font-bold text-emerald-400 hover:underline"
              >
                Tasks ({assignments.filter(a => a.status !== 'Submitted').length})
              </button>
            </div>

            <div className="space-y-2.5">
              {assignments.slice(0, 3).map((asgn) => (
                <div 
                  key={asgn.id}
                  className="p-3 rounded-2xl bg-zinc-950/60 border border-zinc-800/80 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-xs text-zinc-200 truncate">{asgn.title}</p>
                    <p className="text-[10px] text-zinc-400 mt-0.5">
                      Due: {new Date(asgn.dueDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </p>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase shrink-0 ${
                    asgn.priority === 'High' 
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                      : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                  }`}>
                    {asgn.priority}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Activity Feed & Campus Announcements */}
          <div className="p-5 rounded-3xl bg-zinc-900/80 border border-zinc-800 space-y-3">
            <h3 className="text-sm font-bold text-zinc-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-400" />
              <span>Workspace HQ Activity</span>
            </h3>

            <div className="space-y-3 text-xs text-zinc-300">
              {notifications.map((notif) => (
                <div key={notif.id} className="p-3 rounded-xl bg-zinc-950/50 border border-zinc-800/60 space-y-1">
                  <div className="flex items-center justify-between font-bold text-emerald-400">
                    <span>{notif.title}</span>
                    <span className="text-[10px] text-zinc-500 font-normal">{notif.timestamp}</span>
                  </div>
                  <p className="text-zinc-400 text-[11px] leading-relaxed">{notif.message}</p>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
};
