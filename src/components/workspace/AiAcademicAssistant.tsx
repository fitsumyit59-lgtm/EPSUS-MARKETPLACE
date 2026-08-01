import React, { useState } from 'react';
import { User } from '../../types';
import { Course } from './types';
import { api } from '../../services/api';
import { 
  Brain, 
  Send, 
  Sparkles, 
  BookOpen, 
  HelpCircle, 
  FileText, 
  Calendar, 
  CheckCircle, 
  Layers, 
  RotateCcw,
  Bot,
  User as UserIcon,
  Copy,
  Check
} from 'lucide-react';

interface AiAcademicAssistantProps {
  currentUser: User | null;
  courses: Course[];
  selectedCourseId?: string;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  mode?: string;
}

export const AiAcademicAssistant: React.FC<AiAcademicAssistantProps> = ({
  currentUser,
  courses,
  selectedCourseId,
}) => {
  const [activeCourseId, setActiveCourseId] = useState<string>(selectedCourseId || courses[0]?.id || '');
  const [inputPrompt, setInputPrompt] = useState('');
  const [activeMode, setActiveMode] = useState<'explain' | 'summarize_doc' | 'generate_quiz' | 'generate_flashcards' | 'study_plan' | 'general'>('explain');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeCourse = courses.find((c) => c.id === activeCourseId) || courses[0];

  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([
    {
      id: 'msg-init',
      sender: 'ai',
      text: `Hello ${currentUser?.name || 'Scholar'}! I am your **EUS Workspace HQ Academic AI Tutor**.\n\nI am synced with your active course **${activeCourse?.code || 'Computer Science'}**.\n\nHow can I empower your studies today? You can ask me to:\n• **Explain difficult concepts** step-by-step\n• **Generate a 5-question mock quiz** with explanations\n• **Summarize lecture notes** or textbook sections\n• **Build an interactive 7-day exam revision plan**`,
      timestamp: 'Just now',
    },
  ]);

  const handleSendMessage = async (customPrompt?: string, modeOverride?: typeof activeMode) => {
    const promptToSend = (customPrompt || inputPrompt).trim();
    if (!promptToSend) return;

    const currentMode = modeOverride || activeMode;

    const userMsg: ChatMessage = {
      id: 'msg_' + Math.random().toString(36).substring(2, 9),
      sender: 'user',
      text: promptToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      mode: currentMode,
    };

    setChatHistory((prev) => [...prev, userMsg]);
    setInputPrompt('');
    setLoading(true);

    try {
      const data = await api.queryAcademicWorkspace({
        mode: currentMode,
        prompt: promptToSend,
        courseContext: activeCourse ? { code: activeCourse.code, title: activeCourse.title } : undefined,
        studentInfo: {
          name: currentUser?.name || 'Student',
          university: currentUser?.university || 'Addis Ababa University',
          department: currentUser?.department || 'Computer Science',
          year: currentUser?.academicYear || 'Year 3',
        },
      });

      const aiMsg: ChatMessage = {
        id: 'msg_' + Math.random().toString(36).substring(2, 9),
        sender: 'ai',
        text: data?.result || 'I have analyzed your request.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setChatHistory((prev) => [...prev, aiMsg]);
    } catch (err) {
      console.warn('AI Tutor fallback active:', err);
      // Fallback response
      const fallbackAiMsg: ChatMessage = {
        id: 'msg_' + Math.random().toString(36).substring(2, 9),
        sender: 'ai',
        text: `### 📘 Academic Tutor Guidance for ${activeCourse?.code || 'Course'}\n\n**Topic:** ${promptToSend}\n\n1. **Core Definition:** This subject addresses fundamental problem solving strategies.\n2. **Key Formulas & Proofs:** Review lecture slides for step-by-step logic.\n3. **Exam Action Item:** Solve 3 practice problems and convert key terms into flashcards!`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setChatHistory((prev) => [...prev, fallbackAiMsg]);
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Banner */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-emerald-950 via-zinc-900 to-zinc-950 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center shrink-0">
            <Brain className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-zinc-100">AI Academic Assistant</h1>
              <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 text-[10px] font-black uppercase rounded border border-emerald-500/30">
                Gemini 3.6 Flash
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              Course-aware intelligent tutor tailored for university students
            </p>
          </div>
        </div>

        {/* Course Context Picker */}
        <div className="flex items-center gap-2 bg-zinc-900 p-2 rounded-2xl border border-zinc-800">
          <BookOpen className="w-4 h-4 text-emerald-400 ml-1" />
          <span className="text-xs font-bold text-zinc-400">Context:</span>
          <select
            value={activeCourseId}
            onChange={(e) => setActiveCourseId(e.target.value)}
            className="bg-zinc-950 text-emerald-400 font-bold text-xs rounded-xl px-2.5 py-1.5 border border-emerald-500/30 outline-none"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Mode Action Selector Bar */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {[
          { id: 'explain', label: 'Explain Topic', icon: HelpCircle, desc: 'Step-by-step breakdown' },
          { id: 'generate_quiz', label: 'Generate Quiz', icon: CheckCircle, desc: 'Practice 5 questions' },
          { id: 'generate_flashcards', label: 'Create Flashcards', icon: Layers, desc: '8 Q&A cards' },
          { id: 'study_plan', label: 'Study Plan', icon: Calendar, desc: 'Revision timetable' },
          { id: 'summarize_doc', label: 'Summarize Notes', icon: FileText, desc: 'Key takeaways' },
        ].map((m) => {
          const Icon = m.icon;
          const isSelected = activeMode === m.id;
          return (
            <button
              key={m.id}
              onClick={() => setActiveMode(m.id as any)}
              className={`px-3.5 py-2.5 rounded-2xl border text-left transition-all shrink-0 flex items-center gap-2.5 ${
                isSelected
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 ring-1 ring-emerald-500/30'
                  : 'bg-zinc-900/60 text-zinc-400 border-zinc-800 hover:bg-zinc-800/80 hover:text-zinc-200'
              }`}
            >
              <Icon className={`w-4 h-4 ${isSelected ? 'text-emerald-400' : 'text-zinc-400'}`} />
              <div>
                <div className="text-xs font-bold leading-none">{m.label}</div>
                <div className="text-[10px] opacity-70 mt-0.5">{m.desc}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Chat Messages Container */}
      <div className="p-6 rounded-3xl bg-zinc-900/70 border border-zinc-800 space-y-4 min-h-[420px] flex flex-col justify-between shadow-inner">
        <div className="space-y-4 overflow-y-auto max-h-[500px] pr-2 no-scrollbar">
          {chatHistory.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.sender === 'ai' && (
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div className={`max-w-[85%] rounded-2xl p-4 text-xs sm:text-sm leading-relaxed ${
                msg.sender === 'user'
                  ? 'bg-emerald-600 text-white rounded-tr-none'
                  : 'bg-zinc-950 text-zinc-200 border border-zinc-800 rounded-tl-none space-y-2'
              }`}>
                <div className="whitespace-pre-wrap font-sans">{msg.text}</div>

                <div className="flex items-center justify-between text-[10px] text-zinc-500 pt-2 border-t border-zinc-800/60 mt-2">
                  <span>{msg.timestamp}</span>
                  {msg.sender === 'ai' && (
                    <button
                      onClick={() => copyToClipboard(msg.text, msg.id)}
                      className="hover:text-emerald-400 flex items-center gap-1 transition-colors"
                    >
                      {copiedId === msg.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                    </button>
                  )}
                </div>
              </div>

              {msg.sender === 'user' && (
                <div className="w-8 h-8 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-300 flex items-center justify-center shrink-0">
                  <UserIcon className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-3 text-xs text-emerald-400 animate-pulse p-3 bg-zinc-950/60 rounded-2xl border border-emerald-500/20 w-fit">
              <Sparkles className="w-4 h-4 spin" />
              <span>AI is generating response for {activeCourse?.code}...</span>
            </div>
          )}
        </div>

        {/* Input Controls */}
        <div className="space-y-3 pt-3 border-t border-zinc-800">
          {/* Preset Prompts */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar text-[11px]">
            <span className="text-zinc-500 font-bold shrink-0">Quick Ask:</span>
            {[
              `Explain Time Complexity of ${activeCourse?.code || 'Algorithms'}`,
              `Generate 5 Midterm Quiz Questions`,
              `Create 7-Day Exam Revision Schedule`,
            ].map((promptText, idx) => (
              <button
                key={idx}
                onClick={() => handleSendMessage(promptText)}
                className="px-2.5 py-1 rounded-xl bg-zinc-950 hover:bg-zinc-800 text-zinc-300 border border-zinc-800 hover:border-emerald-500/40 shrink-0 font-medium transition-colors"
              >
                {promptText}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <textarea
              rows={2}
              value={inputPrompt}
              onChange={(e) => setInputPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              placeholder={`Ask AI Tutor about ${activeCourse?.title || 'your course'}... (Press Enter to send)`}
              className="flex-1 bg-zinc-950 border border-zinc-800 rounded-2xl p-3 text-xs sm:text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500/60 transition-colors resize-none"
            />
            <button
              onClick={() => handleSendMessage()}
              disabled={loading || !inputPrompt.trim()}
              className="h-12 px-5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-zinc-950 font-black rounded-2xl transition-all flex items-center justify-center shrink-0 shadow-sm"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
