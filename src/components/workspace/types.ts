export interface Course {
  id: string;
  code: string;
  title: string;
  instructor: string;
  creditHours: number;
  color: string;
  progress: number;
  currentGrade: string;
  nextExamDate?: string;
  materialsCount: number;
  assignmentsCount: number;
  notesCount: number;
}

export interface AcademicNote {
  id: string;
  courseId: string;
  title: string;
  content: string;
  type: 'text' | 'pdf' | 'voice' | 'sketch' | 'checklist';
  tags: string[];
  isFavorite: boolean;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
  voiceUrl?: string;
  attachments?: string[];
  checklist?: Array<{ id: string; text: string; done: boolean }>;
}

export interface DocumentItem {
  id: string;
  courseId: string;
  title: string;
  fileName: string;
  fileType: 'pdf' | 'docx' | 'pptx' | 'paper' | 'book';
  size: string;
  uploadDate: string;
  summary?: string;
  keyPoints?: string[];
  aiAnalyzed: boolean;
}

export interface Flashcard {
  id: string;
  deckId: string;
  front: string;
  back: string;
  lastReviewed?: string;
  easeFactor?: number;
  intervalDays?: number;
  status: 'new' | 'learning' | 'mastered';
}

export interface FlashcardDeck {
  id: string;
  courseId: string;
  title: string;
  description: string;
  cardsCount: number;
  masteredCount: number;
  color: string;
  cards: Flashcard[];
}

export interface Assignment {
  id: string;
  courseId: string;
  title: string;
  type: 'Assignment' | 'Lab Report' | 'Project' | 'Paper' | 'Quiz';
  dueDate: string;
  priority: 'High' | 'Medium' | 'Low';
  status: 'To Do' | 'In Progress' | 'Review' | 'Submitted';
  weightPercent: number;
  notes?: string;
}

export interface Exam {
  id: string;
  courseId: string;
  title: string;
  date: string;
  time: string;
  location: string;
  weightPercent: number;
  topics: string[];
  preparednessPercent: number;
}

export interface StudyPartner {
  id: string;
  name: string;
  avatar: string;
  university: string;
  department: string;
  year: number;
  gpa: number;
  sharedCourses: string[];
  availability: string;
  bio: string;
  verified: boolean;
  matchScore: number;
}

export interface ResearchPaper {
  id: string;
  title: string;
  authors: string;
  year: string;
  journal: string;
  doi?: string;
  pdfUrl?: string;
  citationApa?: string;
  citationIeee?: string;
  citationMla?: string;
  notes?: string;
}

export interface StudySessionGoal {
  id: string;
  title: string;
  targetMinutes: number;
  completedMinutes: number;
  category: string;
  date: string;
}

export interface AcademicNotification {
  id: string;
  title: string;
  message: string;
  type: 'deadline' | 'exam' | 'ai_recommendation' | 'streak' | 'announcement';
  timestamp: string;
  read: boolean;
  priority: 'urgent' | 'normal' | 'info';
  actionUrl?: string;
}
