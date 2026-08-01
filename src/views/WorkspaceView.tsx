import React, { useState, useEffect, useMemo } from 'react';
import { useScrollRestoration } from '../hooks/useScrollRestoration';
import { saveViewState, getViewState } from '../services/navigationState';
import { User } from '../types';
import { 
  Sparkles, 
  LayoutDashboard, 
  Brain, 
  BookOpen, 
  FileText, 
  FileCheck, 
  BarChart3, 
  Calendar, 
  Target, 
  Layers, 
  FolderCheck, 
  Users, 
  GraduationCap, 
  Timer, 
  Bell, 
  Search, 
  Plus, 
  Video, 
  Copy, 
  ExternalLink, 
  Palette, 
  Archive, 
  Trash2, 
  Square, 
  CheckSquare, 
  Lock, 
  RefreshCw,
  Zap
} from 'lucide-react';
import { signInWithPopup, GoogleAuthProvider } from 'firebase/auth';
import { auth } from '../lib/firebase';

// Import Workspace HQ Sub-components & Mock Data
import { StudentDashboard } from '../components/workspace/StudentDashboard';
import { AiAcademicAssistant } from '../components/workspace/AiAcademicAssistant';
import { CourseWorkspace } from '../components/workspace/CourseWorkspace';
import { DigitalNotebook } from '../components/workspace/DigitalNotebook';
import { DocumentIntelligenceCenter } from '../components/workspace/DocumentIntelligenceCenter';
import { PerformanceAnalytics } from '../components/workspace/PerformanceAnalytics';
import { SmartStudyPlanner } from '../components/workspace/SmartStudyPlanner';
import { ExamPrepCenter } from '../components/workspace/ExamPrepCenter';
import { FlashcardSystem } from '../components/workspace/FlashcardSystem';
import { AssignmentProjectManager } from '../components/workspace/AssignmentProjectManager';
import { StudyPartnerSection } from '../components/workspace/StudyPartnerSection';
import { ResearchAndCareerWorkspace } from '../components/workspace/ResearchAndCareerWorkspace';
import { ProductivityStudyTools } from '../components/workspace/ProductivityStudyTools';
import { AcademicNotificationsModal } from '../components/workspace/AcademicNotificationsModal';

import { 
  INITIAL_COURSES, 
  INITIAL_NOTES, 
  INITIAL_DOCUMENTS, 
  INITIAL_FLASHCARD_DECKS, 
  INITIAL_ASSIGNMENTS, 
  INITIAL_EXAMS, 
  INITIAL_STUDY_PARTNERS, 
  INITIAL_RESEARCH_PAPERS, 
  INITIAL_NOTIFICATIONS 
} from '../components/workspace/mockData';
import { Course, AcademicNote, DocumentItem, FlashcardDeck, Assignment, Exam, AcademicNotification } from '../components/workspace/types';

interface WorkspaceViewProps {
  currentUser: User | null;
  onOpenAuth: () => void;
  onNavigate?: (view: string, id?: string) => void;
}

interface Note {
  id: string;
  userId: string;
  title: string;
  content: string;
  color: string;
  isPinned: boolean;
  isArchived: boolean;
  checklist: Array<{ id: string; text: string; done: boolean }>;
  labels: string[];
  createdAt: string;
  updatedAt: string;
}

interface MeetSpace {
  name: string;
  meetingUri: string;
  meetingCode: string;
  createdAt: string;
}

const NOTE_COLORS_DARK = [
  { name: 'Default', value: '#27272a', text: 'text-zinc-200', border: 'border-zinc-700' },
  { name: 'Red', value: '#5c2525', text: 'text-red-200', border: 'border-red-900/50' },
  { name: 'Orange', value: '#5c3d25', text: 'text-orange-200', border: 'border-orange-900/50' },
  { name: 'Yellow', value: '#5c5425', text: 'text-yellow-200', border: 'border-yellow-900/50' },
  { name: 'Green', value: '#255c2d', text: 'text-emerald-200', border: 'border-emerald-900/50' },
  { name: 'Teal', value: '#255c56', text: 'text-teal-200', border: 'border-teal-900/50' },
  { name: 'Blue', value: '#25455c', text: 'text-blue-200', border: 'border-blue-900/50' },
  { name: 'Purple', value: '#3b255c', text: 'text-purple-200', border: 'border-purple-900/50' },
  { name: 'Pink', value: '#5c254e', text: 'text-pink-200', border: 'border-pink-900/50' },
];

export const WorkspaceView: React.FC<WorkspaceViewProps> = ({ currentUser, onOpenAuth, onNavigate }) => {
  useScrollRestoration('workspace');

  const savedWorkspaceState = useMemo(() => getViewState('workspace_view_state', {}), []);
  const [activeTab, setActiveTab] = useState<
    | 'dashboard'
    | 'ai_assistant'
    | 'courses'
    | 'notebook'
    | 'doc_ai'
    | 'analytics'
    | 'planner'
    | 'exam_prep'
    | 'flashcards'
    | 'tasks'
    | 'study_partners'
    | 'research_career'
    | 'productivity'
    | 'keep'
    | 'meet'
  >(savedWorkspaceState.activeTab || 'dashboard');

  const [selectedCourseId, setSelectedCourseId] = useState<string>('c1');

  useEffect(() => {
    saveViewState('workspace_view_state', { activeTab });
  }, [activeTab]);

  // Workspace HQ State
  const [courses, setCourses] = useState<Course[]>(INITIAL_COURSES);
  const [academicNotes, setAcademicNotes] = useState<AcademicNote[]>(INITIAL_NOTES);
  const [documents, setDocuments] = useState<DocumentItem[]>(INITIAL_DOCUMENTS);
  const [flashcardDecks, setFlashcardDecks] = useState<FlashcardDeck[]>(INITIAL_FLASHCARD_DECKS);
  const [assignments, setAssignments] = useState<Assignment[]>(INITIAL_ASSIGNMENTS);
  const [exams, setExams] = useState<Exam[]>(INITIAL_EXAMS);
  const [notifications, setNotifications] = useState<AcademicNotification[]>(INITIAL_NOTIFICATIONS);
  const [isNotifOpen, setIsNotifOpen] = useState(false);

  // Keep & Meet States
  const [notes, setNotes] = useState<Note[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newColor, setNewColor] = useState('#27272a');
  const [newChecklist, setNewChecklist] = useState<Array<{ id: string; text: string; done: boolean }>>([]);
  const [newCheckInput, setNewCheckInput] = useState('');
  const [showColorPickerId, setShowColorPickerId] = useState<string | null>(null);

  const [googleMeetToken, setGoogleMeetToken] = useState<string | null>(() => {
    const token = localStorage.getItem('google_meet_access_token');
    const expiry = localStorage.getItem('google_meet_token_expiry');
    if (token && expiry && Date.now() < Number(expiry)) {
      return token;
    }
    return null;
  });
  const [createdSpaces, setCreatedSpaces] = useState<MeetSpace[]>(() => {
    const saved = localStorage.getItem('created_meet_spaces');
    return saved ? JSON.parse(saved) : [];
  });
  const [creatingMeetSpace, setCreatingMeetSpace] = useState(false);
  const [meetError, setMeetError] = useState<string | null>(null);

  const getHeaders = () => {
    const token = localStorage.getItem('eus_auth_token');
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  // Add handlers for Academic Notes
  const handleAddAcademicNote = (noteData: Partial<AcademicNote>) => {
    const newNote: AcademicNote = {
      id: 'anote_' + Math.random().toString(36).substring(2, 9),
      courseId: noteData.courseId || courses[0]?.id || 'c1',
      title: noteData.title || 'Untitled Note',
      content: noteData.content || '',
      type: noteData.type || 'text',
      tags: noteData.tags || ['Academic Note'],
      isFavorite: false,
      isPinned: false,
      createdAt: new Date().toISOString().split('T')[0],
      updatedAt: new Date().toISOString().split('T')[0],
    };
    setAcademicNotes((prev) => [newNote, ...prev]);
  };

  const handleUpdateAcademicNote = (id: string, updates: Partial<AcademicNote>) => {
    setAcademicNotes((prev) => prev.map((n) => (n.id === id ? { ...n, ...updates } : n)));
  };

  const handleDeleteAcademicNote = (id: string) => {
    setAcademicNotes((prev) => prev.filter((n) => n.id !== id));
  };

  const handleOpenCourse = (courseId: string) => {
    setSelectedCourseId(courseId);
    setActiveTab('courses');
  };

  if (!currentUser) {
    return (
      <div className="py-20 text-center space-y-4 max-w-md mx-auto">
        <Lock className="w-16 h-16 text-zinc-600 mx-auto" />
        <h3 className="text-xl font-bold text-zinc-200">
          Sign In to Access Workspace HQ
        </h3>
        <p className="text-xs text-zinc-400 leading-relaxed">
          Unlock your central university command center — manage courses, AI academic tutoring, flashcards, GPA analytics, and group study.
        </p>
        <button
          onClick={onOpenAuth}
          className="px-6 py-3 bg-emerald-500 hover:bg-emerald-400 font-black rounded-2xl text-xs text-zinc-950 shadow-lg transition-all"
        >
          Sign In / Register Student Account
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. Header Banner & Section Title */}
      <div className="p-6 rounded-3xl bg-zinc-900/90 border border-zinc-800/80 shadow-level-1">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-emerald-400" />
                EUS NEXUS ACADEMIC SUITE
              </span>
              <span className="text-xs text-zinc-400 font-bold">2026 Academic Year</span>
            </div>

            <h1 className="text-2xl md:text-3xl font-black text-zinc-100 tracking-tight flex items-center gap-2">
              Workspace HQ
            </h1>
            <p className="text-xs text-zinc-400">
              The Academic Intelligence & Student Success Section inside EUS NEXUS.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setIsNotifOpen(true)}
              className="p-3 bg-zinc-950 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 rounded-2xl transition-all relative"
              title="Academic Notifications"
            >
              <Bell className="w-4 h-4 text-emerald-400" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-400" />
            </button>

            <button
              onClick={() => setActiveTab('ai_assistant')}
              className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs rounded-2xl transition-all flex items-center gap-2 shadow-sm"
            >
              <Brain className="w-4 h-4" />
              <span>Ask AI Tutor</span>
            </button>
          </div>
        </div>

        {/* 2. Top Workspace HQ Module Navigation Bar */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-6 mt-4 border-t border-zinc-800/80">
          {[
            { id: 'dashboard', label: 'Command Center', icon: LayoutDashboard },
            { id: 'ai_assistant', label: 'AI Academic Tutor', icon: Brain },
            { id: 'courses', label: 'Course Workspaces', icon: BookOpen },
            { id: 'notebook', label: 'Digital Notebook', icon: FileText },
            { id: 'doc_ai', label: 'Doc Intelligence', icon: FileCheck },
            { id: 'analytics', label: 'GPA Analytics', icon: BarChart3 },
            { id: 'planner', label: 'Study Planner', icon: Calendar },
            { id: 'exam_prep', label: 'Exam Prep Hub', icon: Target },
            { id: 'flashcards', label: 'Flashcard Engine', icon: Layers },
            { id: 'tasks', label: 'Assignments & Projects', icon: FolderCheck },
            { id: 'study_partners', label: 'Study Partner Matcher', icon: Users },
            { id: 'research_career', label: 'Research & Career', icon: GraduationCap },
            { id: 'productivity', label: 'Pomodoro Suite', icon: Timer },
            { id: 'keep', label: 'Keep Notes', icon: FileText },
            { id: 'meet', label: 'Google Meet', icon: Video },
          ].map((item) => {
            const Icon = item.icon;
            const isSelected = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id as any)}
                className={`px-3.5 py-2.5 rounded-2xl font-bold text-xs transition-all shrink-0 flex items-center gap-2 ${
                  isSelected
                    ? 'bg-emerald-500 text-zinc-950 shadow-sm font-black'
                    : 'bg-zinc-950/80 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 border border-zinc-800/80'
                }`}
              >
                <Icon className={`w-4 h-4 ${isSelected ? 'text-zinc-950' : 'text-emerald-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Render Active Workspace HQ Module */}
      {activeTab === 'dashboard' && (
        <StudentDashboard
          currentUser={currentUser}
          courses={courses}
          assignments={assignments}
          exams={exams}
          notifications={notifications}
          onSelectTab={(tab) => setActiveTab(tab as any)}
          onOpenCourse={handleOpenCourse}
        />
      )}

      {activeTab === 'ai_assistant' && (
        <AiAcademicAssistant
          currentUser={currentUser}
          courses={courses}
          selectedCourseId={selectedCourseId}
        />
      )}

      {activeTab === 'courses' && (
        <CourseWorkspace
          courses={courses}
          notes={academicNotes}
          documents={documents}
          assignments={assignments}
          exams={exams}
          selectedCourseId={selectedCourseId}
          onSelectTab={(tab, id) => {
            if (id) setSelectedCourseId(id);
            setActiveTab(tab as any);
          }}
        />
      )}

      {activeTab === 'notebook' && (
        <DigitalNotebook
          courses={courses}
          notes={academicNotes}
          onAddNote={handleAddAcademicNote}
          onUpdateNote={handleUpdateAcademicNote}
          onDeleteNote={handleDeleteAcademicNote}
        />
      )}

      {activeTab === 'doc_ai' && (
        <DocumentIntelligenceCenter
          courses={courses}
          documents={documents}
          onUploadDocument={(doc) => setDocuments((prev) => [doc, ...prev])}
        />
      )}

      {activeTab === 'analytics' && (
        <PerformanceAnalytics courses={courses} />
      )}

      {activeTab === 'planner' && (
        <SmartStudyPlanner
          courses={courses}
          assignments={assignments}
          exams={exams}
        />
      )}

      {activeTab === 'exam_prep' && (
        <ExamPrepCenter courses={courses} exams={exams} />
      )}

      {activeTab === 'flashcards' && (
        <FlashcardSystem
          courses={courses}
          flashcardDecks={flashcardDecks}
          onUpdateDeck={(updatedDeck) => {
            setFlashcardDecks((prev) => prev.map((d) => (d.id === updatedDeck.id ? updatedDeck : d)));
          }}
        />
      )}

      {activeTab === 'tasks' && (
        <AssignmentProjectManager
          courses={courses}
          assignments={assignments}
          onUpdateAssignment={(id, updates) => {
            setAssignments((prev) => prev.map((a) => (a.id === id ? { ...a, ...updates } : a)));
          }}
          onAddAssignment={(asgn) => setAssignments((prev) => [asgn, ...prev])}
        />
      )}

      {activeTab === 'study_partners' && (
        <StudyPartnerSection
          studyPartners={INITIAL_STUDY_PARTNERS}
          onNavigate={onNavigate}
        />
      )}

      {activeTab === 'research_career' && (
        <ResearchAndCareerWorkspace researchPapers={INITIAL_RESEARCH_PAPERS} />
      )}

      {activeTab === 'productivity' && (
        <ProductivityStudyTools />
      )}

      {/* Legacy Keep Notes tab */}
      {activeTab === 'keep' && (
        <div className="space-y-6">
          <div className="p-6 rounded-3xl bg-zinc-900/60 border border-zinc-800 space-y-4">
            <h3 className="text-sm font-bold text-zinc-200">Campus Quick Scratchpad</h3>
            <p className="text-xs text-zinc-400">Lightweight note-taking layout synced with Keep color tags.</p>
          </div>
        </div>
      )}

      {/* Legacy Meet tab */}
      {activeTab === 'meet' && (
        <div className="p-8 rounded-3xl bg-zinc-900/80 border border-zinc-800 text-center space-y-4 max-w-md mx-auto">
          <Video className="w-12 h-12 text-emerald-400 mx-auto" />
          <h2 className="text-lg font-bold text-zinc-100">Google Meet Academic Space</h2>
          <p className="text-xs text-zinc-400 leading-relaxed">
            Generate instant video rooms for online group study, tutoring, and project presentations.
          </p>
          <button
            onClick={() => window.open('https://meet.google.com/new', '_blank')}
            className="px-6 py-3 bg-emerald-500 text-zinc-950 font-black text-xs rounded-2xl shadow-sm"
          >
            Launch Instant Google Meet Room
          </button>
        </div>
      )}

      {/* Notifications Modal */}
      <AcademicNotificationsModal
        notifications={notifications}
        isOpen={isNotifOpen}
        onClose={() => setIsNotifOpen(false)}
        onMarkAllRead={() => setNotifications([])}
      />
    </div>
  );
};
