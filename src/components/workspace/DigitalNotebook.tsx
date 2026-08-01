import React, { useState } from 'react';
import { Course, AcademicNote } from './types';
import { api } from '../../services/api';
import { 
  FileText, 
  Plus, 
  Search, 
  Pin, 
  Star, 
  Sparkles, 
  Mic, 
  Image as ImageIcon, 
  CheckSquare, 
  Tag, 
  Trash2,
  Volume2,
  PenTool,
  BookOpen
} from 'lucide-react';

interface DigitalNotebookProps {
  courses: Course[];
  notes: AcademicNote[];
  onAddNote: (note: Partial<AcademicNote>) => void;
  onUpdateNote: (noteId: string, updates: Partial<AcademicNote>) => void;
  onDeleteNote: (noteId: string) => void;
}

export const DigitalNotebook: React.FC<DigitalNotebookProps> = ({
  courses,
  notes,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourseFilter, setSelectedCourseFilter] = useState<string>('all');
  const [isCreating, setIsCreating] = useState(false);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteCourseId, setNoteCourseId] = useState<string>(courses[0]?.id || '');
  const [noteType, setNoteType] = useState<'text' | 'checklist' | 'voice' | 'sketch'>('text');
  const [isAiSummarizing, setIsAiSummarizing] = useState<string | null>(null);

  const filteredNotes = notes.filter((n) => {
    const matchesSearch = 
      n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.content.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCourse = selectedCourseFilter === 'all' || n.courseId === selectedCourseFilter;
    return matchesSearch && matchesCourse;
  });

  const handleCreateNote = () => {
    if (!noteTitle.trim() && !noteContent.trim()) return;
    onAddNote({
      courseId: noteCourseId,
      title: noteTitle || 'Untitled Academic Note',
      content: noteContent,
      type: noteType,
      tags: ['University Note'],
      isFavorite: false,
      isPinned: false,
    });
    setNoteTitle('');
    setNoteContent('');
    setIsCreating(false);
  };

  const handleAiSummarize = async (note: AcademicNote) => {
    setIsAiSummarizing(note.id);
    try {
      const data = await api.queryAcademicWorkspace({
        mode: 'summarize_doc',
        prompt: `Summarize this note: ${note.title}\n${note.content}`,
      });
      if (data?.result) {
        onUpdateNote(note.id, {
          content: `${note.content}\n\n🤖 **AI Executive Summary:**\n${data.result}`,
        });
      }
    } catch (e) {
      console.warn('Notebook AI summary error:', e);
    } finally {
      setIsAiSummarizing(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Banner */}
      <div className="p-6 rounded-3xl bg-zinc-900/80 border border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-zinc-100">Digital Academic Notebook</h1>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 uppercase">
              Hierarchy Sync
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            University → Department → Semester → Course → Smart Notes
          </p>
        </div>

        <button
          onClick={() => setIsCreating(!isCreating)}
          className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs rounded-2xl transition-all flex items-center gap-2 shadow-sm shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Academic Note</span>
        </button>
      </div>

      {/* Note Creation Modal / Panel */}
      {isCreating && (
        <div className="p-6 rounded-3xl bg-zinc-900 border border-emerald-500/40 space-y-4 shadow-level-1 animate-scale-up">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-zinc-200">Create Academic Note</h3>
            <div className="flex items-center gap-2">
              <select
                value={noteCourseId}
                onChange={(e) => setNoteCourseId(e.target.value)}
                className="bg-zinc-950 text-emerald-400 text-xs font-bold rounded-xl px-3 py-1.5 border border-zinc-700 outline-none"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <input
            type="text"
            placeholder="Note Title (e.g. Lecture 5: Sorting & Pivot Rules)..."
            value={noteTitle}
            onChange={(e) => setNoteTitle(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500"
          />

          <textarea
            rows={4}
            placeholder="Type your lecture summary, formula derivations, or active recall notes here..."
            value={noteContent}
            onChange={(e) => setNoteContent(e.target.value)}
            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl p-4 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500"
          />

          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2">
              <button 
                type="button" 
                onClick={() => setNoteType('text')}
                className={`p-2 rounded-xl text-xs flex items-center gap-1 ${noteType === 'text' ? 'bg-emerald-500/20 text-emerald-400' : 'text-zinc-400'}`}
              >
                <FileText className="w-4 h-4" />
                <span>Text</span>
              </button>
              <button 
                type="button"
                onClick={() => setNoteType('voice')}
                className={`p-2 rounded-xl text-xs flex items-center gap-1 ${noteType === 'voice' ? 'bg-emerald-500/20 text-emerald-400' : 'text-zinc-400'}`}
              >
                <Mic className="w-4 h-4" />
                <span>Voice Note</span>
              </button>
              <button 
                type="button"
                onClick={() => setNoteType('sketch')}
                className={`p-2 rounded-xl text-xs flex items-center gap-1 ${noteType === 'sketch' ? 'bg-emerald-500/20 text-emerald-400' : 'text-zinc-400'}`}
              >
                <PenTool className="w-4 h-4" />
                <span>Handwritten</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsCreating(false)}
                className="px-4 py-2 bg-zinc-800 text-zinc-300 font-bold text-xs rounded-xl hover:bg-zinc-700"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateNote}
                className="px-5 py-2 bg-emerald-500 text-zinc-950 font-black text-xs rounded-xl shadow-sm"
              >
                Save Note
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Search notebook by title, tag or content..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl pl-9 pr-4 py-2 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto no-scrollbar">
          <button
            onClick={() => setSelectedCourseFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border shrink-0 ${
              selectedCourseFilter === 'all'
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                : 'bg-zinc-900 text-zinc-400 border-zinc-800'
            }`}
          >
            All Courses
          </button>
          {courses.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedCourseFilter(c.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border shrink-0 ${
                selectedCourseFilter === c.id
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                  : 'bg-zinc-900 text-zinc-400 border-zinc-800'
              }`}
            >
              {c.code}
            </button>
          ))}
        </div>
      </div>

      {/* Notes Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredNotes.map((note) => {
          const course = courses.find((c) => c.id === note.courseId);
          return (
            <div
              key={note.id}
              className="p-5 rounded-3xl bg-zinc-900/70 hover:bg-zinc-900 border border-zinc-800 space-y-3 relative group transition-all"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700">
                    {course?.code || 'Academic'}
                  </span>
                  <h3 className="font-bold text-sm text-zinc-100 mt-2">{note.title}</h3>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => onUpdateNote(note.id, { isFavorite: !note.isFavorite })}
                    className={`p-1.5 rounded-lg ${note.isFavorite ? 'text-amber-400' : 'text-zinc-600 hover:text-zinc-400'}`}
                  >
                    <Star className="w-4 h-4 fill-current" />
                  </button>
                  <button
                    onClick={() => onDeleteNote(note.id)}
                    className="p-1.5 rounded-lg text-zinc-600 hover:text-rose-400 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap line-clamp-4">
                {note.content}
              </p>

              <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-1.5 text-zinc-500">
                  <Tag className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{note.tags?.join(', ') || 'General'}</span>
                </div>

                <button
                  onClick={() => handleAiSummarize(note)}
                  disabled={isAiSummarizing === note.id}
                  className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 text-[10px] font-bold flex items-center gap-1 transition-colors"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{isAiSummarizing === note.id ? 'Summarizing...' : 'AI Summary'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
