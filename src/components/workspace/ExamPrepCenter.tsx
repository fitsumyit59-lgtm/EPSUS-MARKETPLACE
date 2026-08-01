import React, { useState } from 'react';
import { Course, Exam } from './types';
import { 
  Target, 
  Calendar, 
  Clock, 
  CheckCircle2, 
  HelpCircle, 
  Sparkles, 
  Award, 
  Zap, 
  RotateCcw,
  BookOpen
} from 'lucide-react';

interface ExamPrepCenterProps {
  courses: Course[];
  exams: Exam[];
}

export const ExamPrepCenter: React.FC<ExamPrepCenterProps> = ({ courses, exams }) => {
  const [activeTab, setActiveTab] = useState<'exams' | 'mock_test' | 'past_papers'>('exams');
  const [selectedExam, setSelectedExam] = useState<Exam | null>(exams[0] || null);
  const [mockStarted, setMockStarted] = useState(false);
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [submittedTest, setSubmittedTest] = useState(false);

  const mockQuestions = [
    {
      question: 'In an AVL Tree, what is the maximum allowed difference between heights of left and right subtrees for any node?',
      options: ['0', '1', '2', '3'],
      correct: 1,
      explanation: 'AVL trees strictly enforce a Balance Factor (Height_Left - Height_Right) of -1, 0, or 1.',
    },
    {
      question: 'Which shortest path algorithm handles graphs with negative edge weights without negative cycles?',
      options: ['Dijkstra Algorithm', 'Bellman-Ford Algorithm', 'Floyd-Warshall Algorithm', 'Kruskal Algorithm'],
      correct: 1,
      explanation: 'Bellman-Ford runs in O(V*E) time and safely supports negative edge weights.',
    },
    {
      question: 'In MIPS architecture, what is the purpose of the Forwarding Unit in a 5-stage pipeline?',
      options: ['Branch prediction', 'Data Hazard resolution without stalling', 'Cache line prefetching', 'Register file initialization'],
      correct: 1,
      explanation: 'The forwarding unit routes ALU result buffers directly to execution stages, bypassing stall cycles.',
    },
  ];

  const calculateScore = () => {
    let score = 0;
    mockQuestions.forEach((q, idx) => {
      if (selectedAnswers[idx] === q.correct) score += 1;
    });
    return score;
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Banner */}
      <div className="p-6 rounded-3xl bg-zinc-900/80 border border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-zinc-100">Exam Preparation Center</h1>
            <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px] font-black uppercase">
              Sprint Revision Hub
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Solve past university exams, launch interactive AI mock tests, and review high-yield summaries
          </p>
        </div>

        <div className="flex items-center gap-2">
          {['exams', 'mock_test', 'past_papers'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab as any)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                activeTab === tab
                  ? 'bg-rose-500 text-zinc-950 shadow-sm'
                  : 'bg-zinc-950 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
              }`}
            >
              {tab === 'exams' ? 'Exam Countdown' : tab === 'mock_test' ? 'AI Mock Exam' : 'Past Exams'}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'exams' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {exams.map((exam) => (
            <div key={exam.id} className="p-6 rounded-3xl bg-zinc-900/70 border border-zinc-800 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-black uppercase text-rose-400 bg-rose-500/10 px-2.5 py-0.5 rounded border border-rose-500/20">
                    {exam.date}
                  </span>
                  <h3 className="font-bold text-base text-zinc-100 mt-2">{exam.title}</h3>
                  <p className="text-xs text-zinc-400">{exam.location}</p>
                </div>
                <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800 text-center shrink-0">
                  <div className="text-[10px] text-zinc-400 font-bold uppercase">Weight</div>
                  <div className="text-lg font-black text-rose-400">{exam.weightPercent}%</div>
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <div className="text-xs font-bold text-zinc-300">Key Syllabus Topics:</div>
                <div className="flex flex-wrap gap-1.5">
                  {exam.topics.map((t, idx) => (
                    <span key={idx} className="px-2.5 py-1 bg-zinc-950 text-zinc-300 rounded-lg text-[11px] border border-zinc-800">
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              <button
                onClick={() => {
                  setActiveTab('mock_test');
                  setMockStarted(true);
                }}
                className="w-full py-2.5 bg-rose-500 hover:bg-rose-400 text-zinc-950 font-black text-xs rounded-xl transition-colors shadow-sm flex items-center justify-center gap-1.5"
              >
                <Zap className="w-4 h-4" />
                <span>Launch Timed AI Mock Exam</span>
              </button>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'mock_test' && (
        <div className="p-6 rounded-3xl bg-zinc-900/80 border border-zinc-800 space-y-6">
          {!mockStarted ? (
            <div className="text-center py-12 space-y-4 max-w-md mx-auto">
              <Target className="w-12 h-12 text-rose-400 mx-auto" />
              <h2 className="text-xl font-bold text-zinc-100">AI Mock Examination Engine</h2>
              <p className="text-xs text-zinc-400 leading-relaxed">
                3-Question sample mock test simulating midterm exam difficulty with instant explanations.
              </p>
              <button
                onClick={() => setMockStarted(true)}
                className="px-6 py-3 bg-rose-500 text-zinc-950 font-black text-xs rounded-2xl shadow-sm"
              >
                Start Timed Test Now
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {!submittedTest ? (
                <>
                  <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
                    <span className="text-xs font-bold text-zinc-400">Question {currentQuestionIdx + 1} of {mockQuestions.length}</span>
                    <span className="text-xs font-black text-rose-400 bg-rose-500/10 px-3 py-1 rounded-full border border-rose-500/20">
                      ⏱️ 15:00 Remaining
                    </span>
                  </div>

                  <div className="space-y-4">
                    <h3 className="text-sm font-bold text-zinc-100">
                      {mockQuestions[currentQuestionIdx].question}
                    </h3>

                    <div className="space-y-2">
                      {mockQuestions[currentQuestionIdx].options.map((opt, oIdx) => {
                        const isSelected = selectedAnswers[currentQuestionIdx] === oIdx;
                        return (
                          <button
                            key={oIdx}
                            onClick={() => setSelectedAnswers({ ...selectedAnswers, [currentQuestionIdx]: oIdx })}
                            className={`w-full p-3.5 rounded-2xl border text-left text-xs font-semibold transition-all ${
                              isSelected
                                ? 'bg-rose-500/20 text-rose-300 border-rose-500'
                                : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:bg-zinc-900'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-4">
                    <button
                      disabled={currentQuestionIdx === 0}
                      onClick={() => setCurrentQuestionIdx((p) => p - 1)}
                      className="px-4 py-2 bg-zinc-800 disabled:opacity-40 text-zinc-300 font-bold text-xs rounded-xl"
                    >
                      Previous
                    </button>

                    {currentQuestionIdx < mockQuestions.length - 1 ? (
                      <button
                        onClick={() => setCurrentQuestionIdx((p) => p + 1)}
                        className="px-5 py-2 bg-rose-500 text-zinc-950 font-black text-xs rounded-xl"
                      >
                        Next Question
                      </button>
                    ) : (
                      <button
                        onClick={() => setSubmittedTest(true)}
                        className="px-6 py-2 bg-emerald-500 text-zinc-950 font-black text-xs rounded-xl"
                      >
                        Submit Exam
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <div className="py-8 text-center space-y-4">
                  <Award className="w-12 h-12 text-emerald-400 mx-auto" />
                  <h2 className="text-2xl font-black text-zinc-100">
                    Exam Completed! Score: <span className="text-emerald-400">{calculateScore()} / {mockQuestions.length}</span>
                  </h2>

                  <div className="space-y-3 text-left max-w-xl mx-auto pt-4">
                    {mockQuestions.map((q, idx) => (
                      <div key={idx} className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-1">
                        <p className="font-bold text-xs text-zinc-200">Q{idx + 1}: {q.question}</p>
                        <p className="text-xs text-emerald-400 font-semibold">Correct Answer: {q.options[q.correct]}</p>
                        <p className="text-[11px] text-zinc-400">{q.explanation}</p>
                      </div>
                    ))}
                  </div>

                  <button
                    onClick={() => {
                      setSubmittedTest(false);
                      setMockStarted(false);
                      setCurrentQuestionIdx(0);
                      setSelectedAnswers({});
                    }}
                    className="px-6 py-2.5 bg-zinc-800 text-zinc-200 font-bold text-xs rounded-2xl hover:bg-zinc-700"
                  >
                    Retake Test
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
