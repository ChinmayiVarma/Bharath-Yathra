import { useState } from 'react';
import { Award, CheckCircle2, RotateCw, ArrowRight, BookOpen } from 'lucide-react';
import type { ExplorerProgress } from '../types';
import { HERITAGE_FLASHCARDS, QUIZ_QUESTIONS, getExplorerRank } from '../data/learning';

interface LearnViewProps {
  progress: ExplorerProgress;
  onAnswerQuestion: (questionId: string, isCorrect: boolean, xpValue: number) => void;
  onReviewFlashcard: (cardId: string) => void;
}

export function LearnView({
  progress,
  onAnswerQuestion,
  onReviewFlashcard,
}: LearnViewProps) {
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const rank = getExplorerRank(progress.xp);
  const pct = Math.min(100, Math.round((progress.xp / rank.nextXp) * 100));

  const currentQuestion = QUIZ_QUESTIONS[questionIndex];
  const currentCard = HERITAGE_FLASHCARDS[cardIndex];
  const alreadyCompleted = progress.completedQuizIds.includes(currentQuestion.id);

  const handleSelectOption = (idx: number) => {
    if (selectedOption !== null) return;
    setSelectedOption(idx);
    const isCorrect = idx === currentQuestion.correctIndex;
    onAnswerQuestion(currentQuestion.id, isCorrect, currentQuestion.xp);
  };

  const handleNextQuestion = () => {
    setSelectedOption(null);
    setQuestionIndex((prev) => (prev + 1) % QUIZ_QUESTIONS.length);
  };

  const handleFlipCard = () => {
    const nextFlipped = !flipped;
    setFlipped(nextFlipped);
    if (nextFlipped) {
      onReviewFlashcard(currentCard.id);
    }
  };

  const handleNextCard = () => {
    setFlipped(false);
    setCardIndex((prev) => (prev + 1) % HERITAGE_FLASHCARDS.length);
  };

  const badges = [
    {
      id: 'first-step',
      title: 'Field Archivist',
      requirement: 'Save 1 destination bookmark',
      unlocked: progress.bookmarks.length >= 1,
    },
    {
      id: 'verifier',
      title: 'Peer Verifier',
      requirement: 'Verify 1 community site',
      unlocked: progress.verifiedIds.length >= 1,
    },
    {
      id: 'safety-sentinel',
      title: 'Safety Sentinel',
      requirement: 'Run a trip readiness check',
      unlocked: progress.safetyChecksRun >= 1,
    },
    {
      id: 'heritage-scholar',
      title: 'Heritage Scholar',
      requirement: 'Answer 3 quiz questions correctly',
      unlocked: progress.completedQuizIds.length >= 3,
    },
    {
      id: 'contributor',
      title: 'Atlas Contributor',
      requirement: 'Contribute a new hidden destination',
      unlocked: progress.contributionsCount >= 1,
    },
    {
      id: 'linguist',
      title: 'Cultural Reader',
      requirement: 'Review 3 heritage flashcards',
      unlocked: progress.reviewedFlashcardIds.length >= 3,
    },
  ];

  const unlockedCount = badges.filter((b) => b.unlocked).length;

  return (
    <section className="mx-auto max-w-6xl px-6 py-10 sm:px-8 lg:py-12">
      {/* Header & Explorer Progress Strip */}
      <div className="flex flex-col gap-6 border-b border-[#E6E0D5] pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-[#57534E]">Gamified Learning</p>
          <h1 className="mt-2 font-serif text-3xl font-medium tracking-tight text-[#1C1917] sm:text-4xl">
            Heritage Discovery Field School
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#57534E]">
            Build cultural fluency through short quizzes and regional vocabulary decks while
            earning explorer ranks and field badges.
          </p>
        </div>

        <div className="w-full max-w-sm rounded-lg bg-[#F2EFE9] p-5">
          <div className="flex items-baseline justify-between">
            <div>
              <p className="text-xs text-[#57534E]">Level {rank.level} Explorer</p>
              <p className="font-serif text-xl font-medium text-[#1C1917]">{rank.title}</p>
            </div>
            <p className="font-mono text-sm font-medium text-[#1E3A5F] tabular-nums">
              {progress.xp} / {rank.nextXp} XP
            </p>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#DED8CC]">
            <div
              className="h-full rounded-full bg-[#1E3A5F] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
          <p className="mt-2 font-mono text-[11px] text-[#57534E] tabular-nums">
            {progress.completedQuizIds.length}/{QUIZ_QUESTIONS.length} mastered · Streak{' '}
            {progress.streak} · {unlockedCount}/{badges.length} badges
          </p>
        </div>
      </div>

      {/* Interactive Quiz + Flashcard Deck */}
      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Quiz Panel */}
        <div className="rounded-lg border border-[#E6E0D5] bg-white p-6 sm:p-8 lg:col-span-7">
          <div className="flex items-center justify-between text-xs text-[#57534E]">
            <span className="font-mono tabular-nums">
              Question {questionIndex + 1} of {QUIZ_QUESTIONS.length} · {currentQuestion.region} India
            </span>
            <span className="font-mono tabular-nums">
              {alreadyCompleted ? 'Completed' : `+${currentQuestion.xp} XP`}
            </span>
          </div>

          <h2 className="mt-4 font-serif text-2xl font-medium leading-snug text-[#1C1917]">
            {currentQuestion.prompt}
          </h2>

          <div className="mt-6 space-y-2.5">
            {currentQuestion.options.map((opt, idx) => {
              const isSelected = selectedOption === idx;
              const isCorrect = idx === currentQuestion.correctIndex;
              let stateClass =
                'border-[#E6E0D5] bg-[#FAF8F4] text-[#1C1917] hover:border-[#1E3A5F]';

              if (selectedOption !== null) {
                if (isCorrect) {
                  stateClass = 'border-[#1B4D3E] bg-[#1B4D3E]/8 text-[#1B4D3E]';
                } else if (isSelected) {
                  stateClass = 'border-[#8C2D2D] bg-[#8C2D2D]/8 text-[#8C2D2D]';
                } else {
                  stateClass = 'border-[#E6E0D5] bg-[#FAF8F4] text-[#78716C] opacity-75';
                }
              }

              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleSelectOption(idx)}
                  disabled={selectedOption !== null}
                  className={`flex w-full items-center justify-between rounded-md border px-4 py-3 text-left text-sm transition-colors ${stateClass}`}
                >
                  <span>{opt}</span>
                  {selectedOption !== null && isCorrect && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1B4D3E]" />
                  )}
                </button>
              );
            })}
          </div>

          {selectedOption !== null && (
            <div className="mt-6 rounded-md bg-[#F2EFE9] p-4">
              <p className="text-xs font-medium text-[#1C1917]">
                {selectedOption === currentQuestion.correctIndex
                  ? 'Correct — nicely spotted.'
                  : 'Not quite — here is the context:'}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#57534E]">
                {currentQuestion.explanation}
              </p>
              <button
                type="button"
                onClick={handleNextQuestion}
                className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#1E3A5F] px-4 py-2 text-sm font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47]"
              >
                Next question
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Regional Flashcard Deck */}
        <div className="flex flex-col rounded-lg bg-[#F2EFE9] p-6 sm:p-8 lg:col-span-5">
          <div className="flex items-center justify-between text-xs text-[#57534E]">
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5" />
              Field Deck
            </span>
            <span className="font-mono tabular-nums">
              {cardIndex + 1} / {HERITAGE_FLASHCARDS.length}
            </span>
          </div>

          <button
            type="button"
            onClick={handleFlipCard}
            className="mt-5 flex min-h-[250px] flex-1 flex-col items-start justify-between rounded-lg border border-[#DED8CC] bg-[#FAF8F4] p-6 text-left transition-colors hover:border-[#1E3A5F]"
          >
            {!flipped ? (
              <>
                <span className="text-xs uppercase tracking-[0.12em] text-[#57534E]">
                  {currentCard.origin}
                </span>
                <p className="my-auto font-serif text-3xl font-medium text-[#1C1917]">
                  {currentCard.term}
                </p>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E3A5F]">
                  <RotateCw className="h-3.5 w-3.5" />
                  Tap to reveal meaning
                </span>
              </>
            ) : (
              <>
                <span className="text-xs uppercase tracking-[0.12em] text-[#1B4D3E]">
                  {currentCard.term} · Field Note
                </span>
                <div className="my-auto space-y-3">
                  <p className="text-sm leading-relaxed text-[#1C1917]">{currentCard.meaning}</p>
                  <p className="text-xs italic leading-relaxed text-[#57534E]">
                    Tip: {currentCard.tip}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E]">
                  <RotateCw className="h-3.5 w-3.5" />
                  Flip back
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleNextCard}
            className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-4 py-2 text-sm font-medium text-[#1C1917] transition-colors hover:bg-white"
          >
            Next term
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Achievement Badges */}
      <div className="mt-14 border-t border-[#E6E0D5] pt-10">
        <div className="flex items-baseline justify-between">
          <h2 className="font-serif text-2xl font-medium text-[#1C1917]">Explorer Badges</h2>
          <span className="font-mono text-xs text-[#57534E] tabular-nums">
            {unlockedCount} of {badges.length} earned
          </span>
        </div>
        <div className="mt-6 grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
          {badges.map((badge) => (
            <div
              key={badge.id}
              className={`border-b border-[#E6E0D5] pb-5 ${
                badge.unlocked ? 'opacity-100' : 'opacity-55'
              }`}
            >
              <div className="flex items-center gap-2">
                <Award
                  className={`h-4 w-4 ${badge.unlocked ? 'text-[#1B4D3E]' : 'text-[#78716C]'}`}
                />
                <h3 className="font-serif text-lg font-medium text-[#1C1917]">{badge.title}</h3>
              </div>
              <p className="mt-1 text-xs text-[#57534E]">{badge.requirement}</p>
              <p className="mt-2 font-mono text-[11px] text-[#57534E]">
                {badge.unlocked ? 'Earned' : 'Locked'}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
