import React, { useState } from 'react';
import { Course, DocumentItem } from './types';
import { api } from '../../services/api';
import { 
  FileText, 
  Upload, 
  Sparkles, 
  HelpCircle, 
  CheckCircle, 
  Globe, 
  Layers, 
  Download, 
  Eye, 
  BookOpen,
  ArrowRight
} from 'lucide-react';

interface DocumentIntelligenceCenterProps {
  courses: Course[];
  documents: DocumentItem[];
  onUploadDocument: (doc: DocumentItem) => void;
}

export const DocumentIntelligenceCenter: React.FC<DocumentIntelligenceCenterProps> = ({
  courses,
  documents,
  onUploadDocument,
}) => {
  const [selectedDoc, setSelectedDoc] = useState<DocumentItem | null>(documents[0] || null);
  const [aiAnalysisResult, setAiAnalysisResult] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [activeAction, setActiveAction] = useState<'summary' | 'extract' | 'quiz' | 'translate'>('summary');

  const handleUploadSimulated = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const newDoc: DocumentItem = {
      id: 'doc_' + Math.random().toString(36).substring(2, 9),
      courseId: courses[0]?.id || 'course-1',
      title: file.name.replace(/\.[^/.]+$/, ''),
      fileName: file.name,
      fileType: 'pdf',
      size: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
      uploadDate: new Date().toISOString().split('T')[0],
      summary: 'Uploaded material pending AI analysis.',
      keyPoints: ['Document uploaded successfully'],
      aiAnalyzed: false,
    };

    onUploadDocument(newDoc);
    setSelectedDoc(newDoc);
  };

  const handleRunAiAction = async (action: 'summary' | 'extract' | 'quiz' | 'translate') => {
    if (!selectedDoc) return;
    setActiveAction(action);
    setIsAnalyzing(true);
    setAiAnalysisResult(null);

    try {
      const mode = action === 'summary' ? 'summarize_doc' : action === 'quiz' ? 'generate_quiz' : 'explain';
      const data = await api.queryAcademicWorkspace({
        mode,
        prompt: `Perform ${action} on academic document: ${selectedDoc.title} (${selectedDoc.fileName})`,
        documentText: selectedDoc.summary || selectedDoc.title,
      });

      if (data?.result) {
        setAiAnalysisResult(data.result);
      }
    } catch (e) {
      console.warn('Doc AI analysis error:', e);
      setAiAnalysisResult('Failed to analyze document.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="p-6 rounded-3xl bg-zinc-900/80 border border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-zinc-100">Document Intelligence Center</h1>
            <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 text-[10px] font-black uppercase">
              PDF & Slide Reader
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Upload PDFs, lecture slides, research papers, or e-books for instant AI synthesis
          </p>
        </div>

        {/* Upload Button */}
        <label className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs rounded-2xl transition-all flex items-center gap-2 shadow-sm cursor-pointer shrink-0">
          <Upload className="w-4 h-4" />
          <span>Upload Academic File</span>
          <input 
            type="file" 
            accept=".pdf,.docx,.pptx,.txt" 
            onChange={handleUploadSimulated}
            className="hidden" 
          />
        </label>
      </div>

      {/* Main Grid: Document List vs AI Analysis Canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Col: Uploaded Documents list */}
        <div className="p-5 rounded-3xl bg-zinc-900/60 border border-zinc-800 space-y-4">
          <h3 className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Course Document Repository</h3>

          <div className="space-y-3">
            {documents.map((doc) => {
              const course = courses.find((c) => c.id === doc.courseId);
              const isSelected = selectedDoc?.id === doc.id;
              return (
                <div
                  key={doc.id}
                  onClick={() => {
                    setSelectedDoc(doc);
                    setAiAnalysisResult(null);
                  }}
                  className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-zinc-900 border-emerald-500/60 ring-1 ring-emerald-500/30'
                      : 'bg-zinc-950/60 border-zinc-800 hover:bg-zinc-900'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="font-bold text-xs text-zinc-100 line-clamp-1">{doc.title}</h4>
                        <p className="text-[10px] text-zinc-400">{course?.code || 'General'} • {doc.size}</p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right 2 Cols: AI Document Intelligence Canvas */}
        <div className="lg:col-span-2 p-6 rounded-3xl bg-zinc-900/70 border border-zinc-800 space-y-5">
          {selectedDoc ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-800">
                <div>
                  <span className="text-[10px] font-black uppercase text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                    Active Document
                  </span>
                  <h2 className="text-lg font-bold text-zinc-100 mt-1">{selectedDoc.title}</h2>
                  <p className="text-xs text-zinc-400">{selectedDoc.fileName} • Uploaded on {selectedDoc.uploadDate}</p>
                </div>

                {/* AI Actions */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => handleRunAiAction('summary')}
                    className="px-3 py-1.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded-xl text-xs font-bold flex items-center gap-1 hover:bg-emerald-500/30"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Summarize</span>
                  </button>

                  <button
                    onClick={() => handleRunAiAction('quiz')}
                    className="px-3 py-1.5 bg-blue-500/20 text-blue-300 border border-blue-500/40 rounded-xl text-xs font-bold flex items-center gap-1 hover:bg-blue-500/30"
                  >
                    <CheckCircle className="w-3.5 h-3.5 text-blue-400" />
                    <span>Create Quiz</span>
                  </button>

                  <button
                    onClick={() => handleRunAiAction('translate')}
                    className="px-3 py-1.5 bg-purple-500/20 text-purple-300 border border-purple-500/40 rounded-xl text-xs font-bold flex items-center gap-1 hover:bg-purple-500/30"
                  >
                    <Globe className="w-3.5 h-3.5 text-purple-400" />
                    <span>Translate</span>
                  </button>
                </div>
              </div>

              {/* Analysis Result Area */}
              {isAnalyzing ? (
                <div className="py-12 text-center text-xs text-emerald-400 animate-pulse space-y-2">
                  <Sparkles className="w-8 h-8 spin mx-auto" />
                  <p className="font-bold">AI Document Intelligence is parsing text & generating synthesis...</p>
                </div>
              ) : aiAnalysisResult ? (
                <div className="p-5 rounded-2xl bg-zinc-950 border border-zinc-800 text-xs text-zinc-200 leading-relaxed whitespace-pre-wrap font-sans space-y-2">
                  {aiAnalysisResult}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-zinc-950/80 border border-zinc-800 space-y-2">
                    <h4 className="font-bold text-xs text-emerald-400">Executive Summary</h4>
                    <p className="text-xs text-zinc-300 leading-relaxed">{selectedDoc.summary}</p>
                  </div>

                  <div className="p-4 rounded-2xl bg-zinc-950/80 border border-zinc-800 space-y-2">
                    <h4 className="font-bold text-xs text-emerald-400">Key Takeaways</h4>
                    <ul className="list-disc list-inside text-xs text-zinc-300 space-y-1">
                      {selectedDoc.keyPoints?.map((kp, i) => (
                        <li key={i}>{kp}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-16 text-zinc-500 text-xs">
              Select a document from the left list to view AI Intelligence.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
