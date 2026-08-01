import React, { useState } from 'react';
import { Course, FlashcardDeck, Flashcard } from './types';
import { 
  Layers, 
  Sparkles, 
  RotateCcw, 
  CheckCircle, 
  Plus, 
  Brain, 
  Award, 
  ArrowRight,
  Eye,
  Check
} from 'lucide-react';

interface FlashcardSystemProps {
  courses: Course[];
  flashcardDecks: FlashcardDeck[];
  onUpdateDeck: (deck: FlashcardDeck) => void;
}

export const FlashcardSystem: React.FC<FlashcardSystemProps> = ({
  courses,
  flashcardDecks,
  onUpdateDeck,
}) => {
  const [selectedDeck, setSelectedDeck] = useState<FlashcardDeck | null>(flashcardDecks[0] || null);
  const [isStudying, setIsStudying] = useState(false);
  const [cardIndex, setCardIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);

  const activeCard = selectedDeck?.cards[cardIndex];

  const handleGradeCard = (rating: 'again' | 'hard' | 'good' | 'easy') => {
    if (!selectedDeck || !activeCard) return;

    setShowAnswer(false);
    if (cardIndex < selectedDeck.cards.length - 1) {
      setCardIndex((prev) => prev + 1);
    } else {
      setIsStudying(false);
      setCardIndex(0);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header Banner */}
      <div className="p-6 rounded-3xl bg-zinc-900/80 border border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-zinc-100">Flashcard Memory Engine</h1>
            <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-black uppercase">
              Spaced Repetition
            </span>
          </div>
          <p className="text-xs text-zinc-400 mt-1">
            Active recall flashcard decks auto-generated from your course lectures
          </p>
        </div>

        <button 
          onClick={() => setIsStudying(true)}
          disabled={!selectedDeck}
          className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs rounded-2xl transition-all flex items-center gap-2 shadow-sm shrink-0"
        >
          <Brain className="w-4 h-4" />
          <span>Study Active Deck ({selectedDeck?.cards.length || 0} Cards)</span>
        </button>
      </div>

      {/* Main Grid: Decks vs Study Mode */}
      {!isStudying ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {flashcardDecks.map((deck) => {
            const course = courses.find((c) => c.id === deck.courseId);
            const isSelected = selectedDeck?.id === deck.id;
            return (
              <div
                key={deck.id}
                onClick={() => setSelectedDeck(deck)}
                className={`p-6 rounded-3xl border cursor-pointer transition-all space-y-4 ${
                  isSelected
                    ? 'bg-zinc-900 border-emerald-500/60 ring-1 ring-emerald-500/30'
                    : 'bg-zinc-950/60 border-zinc-800 hover:bg-zinc-900'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-black uppercase text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                      {course?.code || 'Deck'}
                    </span>
                    <h3 className="font-bold text-base text-zinc-100 mt-2">{deck.title}</h3>
                    <p className="text-xs text-zinc-400 mt-0.5">{deck.description}</p>
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between text-xs text-zinc-400">
                  <span>{deck.cardsCount} Total Cards</span>
                  <span className="text-emerald-400 font-bold">{deck.masteredCount} Mastered</span>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Active Flashcard Study Mode */
        <div className="p-8 rounded-3xl bg-zinc-900/90 border border-zinc-800 max-w-xl mx-auto space-y-6 text-center shadow-level-1">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Card {cardIndex + 1} of {selectedDeck?.cards.length}</span>
            <button
              onClick={() => setIsStudying(false)}
              className="text-emerald-400 font-bold hover:underline"
            >
              Exit Review
            </button>
          </div>

          {activeCard && (
            <div 
              onClick={() => setShowAnswer(!showAnswer)}
              className="min-h-[200px] p-8 rounded-2xl bg-zinc-950 border border-zinc-800 flex flex-col items-center justify-center cursor-pointer space-y-3 transition-all hover:border-emerald-500/40"
            >
              <div className="text-[10px] font-black text-zinc-500 uppercase tracking-widest">
                {showAnswer ? 'Back Answer' : 'Front Question (Click to flip)'}
              </div>

              <div className="text-sm md:text-base font-bold text-zinc-100 leading-relaxed">
                {showAnswer ? activeCard.back : activeCard.front}
              </div>
            </div>
          )}

          {/* Spaced Repetition Rating Buttons */}
          {showAnswer && (
            <div className="grid grid-cols-4 gap-2 pt-2">
              <button
                onClick={() => handleGradeCard('again')}
                className="py-2.5 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 rounded-xl font-bold text-xs"
              >
                Again
              </button>
              <button
                onClick={() => handleGradeCard('hard')}
                className="py-2.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-xl font-bold text-xs"
              >
                Hard
              </button>
              <button
                onClick={() => handleGradeCard('good')}
                className="py-2.5 bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 border border-blue-500/40 rounded-xl font-bold text-xs"
              >
                Good
              </button>
              <button
                onClick={() => handleGradeCard('easy')}
                className="py-2.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 rounded-xl font-bold text-xs"
              >
                Easy
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
