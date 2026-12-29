import { useEffect, useState } from 'react';
import { Award, CheckCircle2, RotateCw, ArrowRight, BookOpen, RotateCcw } from 'lucide-react';
import type { ExplorerProgress, Flashcard, QuizQuestion } from '../types';
import { HERITAGE_FLASHCARDS, QUIZ_QUESTIONS, getExplorerRank } from '../data/learning';

interface LearnViewProps {
  progress: ExplorerProgress;
  questions?: QuizQuestion[];
  flashcards?: Flashcard[];
  isLoading?: boolean;
  loadError?: string | null;
  onRetryLoad?: () => void;
  onAnswerQuestion: (questionId: string, isCorrect: boolean | null, xpValue: number) => void;
  onReviewFlashcard: (cardId: string, xpValue?: number) => void;
}

export function LearnView({
  progress,
  questions = QUIZ_QUESTIONS,
  flashcards = HERITAGE_FLASHCARDS,
  isLoading = false,
  loadError = null,
  onRetryLoad,
  onAnswerQuestion,
  onReviewFlashcard,
}: LearnViewProps) {
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [sessionAnswered, setSessionAnswered] = useState(0);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);

  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    if (questions.length > 0 && questionIndex >= questions.length) {
      setQuestionIndex(0);
      setSelectedOption(null);
      setQuizFinished(false);
    }
  }, [questions.length, questionIndex]);

  useEffect(() => {
    if (flashcards.length > 0 && cardIndex >= flashcards.length) {
      setCardIndex(0);
      setFlipped(false);
    }
  }, [flashcards.length, cardIndex]);

  const rank = getExplorerRank(progress.xp);
  const pct = Math.min(100, Math.round((progress.xp / rank.nextXp) * 100));

  const currentQuestion = questions[questionIndex];
  const currentCard = flashcards[cardIndex];
  const alreadyMastered = currentQuestion
    ? progress.completedQuizIds.includes(currentQuestion.id) ||
      (currentQuestion.correctIndex === null &&
        progress.answeredQuizIds.includes(currentQuestion.id))
    : false;

  const firstAttemptTotal =
    progress.firstAttemptCorrectIds.length + progress.firstAttemptWrongIds.length;
  const firstAttemptAccuracy =
    firstAttemptTotal > 0
      ? Math.round((progress.firstAttemptCorrectIds.length / firstAttemptTotal) * 100)
      : 0;

  const handleSelectOption = (idx: number) => {
    if (selectedOption !== null || !currentQuestion) return;
    setSelectedOption(idx);
    if (currentQuestion.correctIndex === null) {
      setSessionAnswered((n) => n + 1);
      onAnswerQuestion(currentQuestion.id, null, currentQuestion.xp);
      return;
    }
    const isCorrect = idx === currentQuestion.correctIndex;
    setSessionAnswered((n) => n + 1);
    if (isCorrect) setSessionCorrect((n) => n + 1);
    onAnswerQuestion(currentQuestion.id, isCorrect, currentQuestion.xp);
  };

  const handleNextQuestion = () => {
    setSelectedOption(null);
    if (questionIndex + 1 >= questions.length) {
      setQuizFinished(true);
    } else {
      setQuestionIndex((prev) => prev + 1);
    }
  };

  const handleRestartQuiz = () => {
    setQuestionIndex(0);
    setSelectedOption(null);
    setSessionAnswered(0);
    setSessionCorrect(0);
    setQuizFinished(false);
  };

  const handleFlipCard = () => {
    if (!currentCard) return;
    const nextFlipped = !flipped;
    setFlipped(nextFlipped);
    if (nextFlipped) {
      onReviewFlashcard(currentCard.id, currentCard.xp ?? 10);
    }
  };

  const handleNextCard = () => {
    if (flashcards.length === 0) return;
    setFlipped(false);
    setCardIndex((prev) => (prev + 1) % flashcards.length);
  };

  const badges = [
    {
      id: 'first-step',
      title: 'Field Archivist',
      requirement: 'Bookmark at least 1 destination',
      unlocked: progress.bookmarks.length >= 1,
    },
    {
      id: 'verifier',
      title: 'Peer Endorser',
      requirement: 'Endorse at least 1 catalog entry',
      unlocked: progress.verifiedIds.length >= 1,
    },
    {
      id: 'safety-sentinel',
      title: 'Safety Prepared',
      requirement: 'Run at least 1 preparedness check',
      unlocked: progress.safetyChecksRun >= 1,
    },
    {
      id: 'heritage-scholar',
      title: 'Heritage Scholar',
      requirement: 'Answer 3 unique quiz questions correctly',
      unlocked: progress.completedQuizIds.length >= 3,
    },
    {
      id: 'contributor',
      title: 'Atlas Contributor',
      requirement: 'Submit at least 1 destination for moderation',
      unlocked: progress.contributionsCount >= 1,
    },
    {
      id: 'linguist',
      title: 'Cultural Reader',
      requirement: 'Review 3 unique heritage flashcards',
      unlocked: progress.reviewedFlashcardIds.length >= 3,
    },
  ];

  const unlockedCount = badges.filter((b) => b.unlocked).length;

  return (
    <section className="mx-auto max-w-6xl px-6 py-10 sm:px-8 lg:py-12">
      <div className="flex flex-col gap-6 border-b border-[#E6E0D5] pb-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-[#57534E]">
            Gamified Learning · One-Time XP Per Activity
          </p>
          <h1 className="mt-2 font-serif text-3xl font-medium tracking-tight text-[#1C1917] sm:text-4xl">
            Heritage Discovery Field School
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#57534E]">
            Test your knowledge of India’s architecture, geology, and cultural traditions. Each
            unique question, flashcard, bookmark, or check awards XP only once.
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
            {progress.completedQuizIds.length}/{questions.length} mastered · 1st-attempt accuracy{' '}
            {firstAttemptAccuracy}% · {unlockedCount}/{badges.length} badges
          </p>
        </div>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="rounded-lg border border-[#E6E0D5] bg-white p-6 sm:p-8 lg:col-span-7">
          {isLoading && questions.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-xs uppercase tracking-[0.14em] text-[#57534E]">Loading Quiz</p>
              <p className="mt-2 text-sm text-[#57534E]">
                Fetching heritage discovery questions...
              </p>
            </div>
          ) : loadError && questions.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-xs uppercase tracking-[0.14em] text-[#8C2D2D]">
                Unable to Load Quiz
              </p>
              <p className="mt-2 text-sm text-[#57534E]">{loadError}</p>
              {onRetryLoad && (
                <button
                  type="button"
                  onClick={onRetryLoad}
                  className="mt-5 inline-flex items-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2 text-sm font-medium text-[#FAF8F4] hover:bg-[#152B47]"
                >
                  <RotateCcw className="h-4 w-4" />
                  Retry
                </button>
              )}
            </div>
          ) : !currentQuestion ? (
            <div className="py-12 text-center">
              <p className="text-xs uppercase tracking-[0.14em] text-[#57534E]">Heritage Quiz</p>
              <p className="mt-2 text-sm text-[#57534E]">
                No quiz questions are available yet.
              </p>
            </div>
          ) : quizFinished ? (
            <div className="py-8 text-center">
              <p className="text-xs uppercase tracking-[0.14em] text-[#57534E]">Quiz Complete</p>
              <h2 className="mt-2 font-serif text-3xl font-medium text-[#1C1917]">
                Session Score: {sessionCorrect} / {sessionAnswered}
              </h2>
              <p className="mt-2 text-sm text-[#57534E]">
                You have mastered {progress.completedQuizIds.length} of {questions.length}{' '}
                unique questions. Retaking lets you practice without duplicating XP.
              </p>
              <button
                type="button"
                onClick={handleRestartQuiz}
                className="mt-6 inline-flex items-center gap-2 rounded-md bg-[#1E3A5F] px-5 py-2.5 text-sm font-medium text-[#FAF8F4] hover:bg-[#152B47]"
              >
                <RotateCcw className="h-4 w-4" />
                Practice Quiz Again
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
                <span className="font-mono tabular-nums">
                  Question {questionIndex + 1} of {questions.length} · {currentQuestion.region} India
                </span>
                <span className="font-mono tabular-nums">
                  {alreadyMastered ? 'XP claimed' : `+${currentQuestion.xp} XP`}
                </span>
              </div>

              <h2 className="mt-4 font-serif text-2xl font-medium leading-snug text-[#1C1917]">
                {currentQuestion.prompt}
              </h2>

              <div className="mt-6 space-y-2.5">
                {currentQuestion.options.map((opt, idx) => {
                  const isSelected = selectedOption === idx;
                  const hasClientKey = currentQuestion.correctIndex !== null;
                  const isCorrect = hasClientKey && idx === currentQuestion.correctIndex;
                  let stateClass =
                    'border-[#E6E0D5] bg-[#FAF8F4] text-[#1C1917] hover:border-[#1E3A5F]';

                  if (selectedOption !== null) {
                    if (isCorrect) {
                      stateClass = 'border-[#1B4D3E] bg-[#1B4D3E]/8 text-[#1B4D3E]';
                    } else if (isSelected && hasClientKey) {
                      stateClass = 'border-[#8C2D2D] bg-[#8C2D2D]/8 text-[#8C2D2D]';
                    } else if (isSelected) {
                      stateClass = 'border-[#1E3A5F] bg-[#1E3A5F]/8 text-[#1E3A5F]';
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
                    {currentQuestion.correctIndex === null
                      ? 'Answer recorded.'
                      : selectedOption === currentQuestion.correctIndex
                        ? 'Correct — well spotted.'
                        : `Incorrect. Correct answer: ${currentQuestion.options[currentQuestion.correctIndex]}`}
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#57534E]">
                    {currentQuestion.explanation ??
                      'Answer key and explanation are protected until server-side grading is verified.'}
                  </p>
                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#1E3A5F] px-4 py-2 text-sm font-medium text-[#FAF8F4] hover:bg-[#152B47]"
                  >
                    {questionIndex + 1 >= questions.length ? 'View Session Score' : 'Next question'}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex flex-col rounded-lg bg-[#F2EFE9] p-6 sm:p-8 lg:col-span-5">
          <div className="flex items-center justify-between text-xs text-[#57534E]">
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5" />
              Field Deck
            </span>
            <span className="font-mono tabular-nums">
              {flashcards.length > 0 ? `${cardIndex + 1} / ${flashcards.length}` : '0 / 0'}
            </span>
          </div>

          {isLoading && flashcards.length === 0 ? (
            <div className="mt-5 flex min-h-[250px] flex-1 items-center justify-center rounded-lg border border-[#DED8CC] bg-[#FAF8F4] p-6 text-center">
              <p className="text-sm text-[#57534E]">Loading heritage flashcards...</p>
            </div>
          ) : loadError && flashcards.length === 0 ? (
            <div className="mt-5 flex min-h-[250px] flex-1 flex-col items-center justify-center rounded-lg border border-[#DED8CC] bg-[#FAF8F4] p-6 text-center">
              <p className="text-sm text-[#8C2D2D]">{loadError}</p>
              {onRetryLoad && (
                <button
                  type="button"
                  onClick={onRetryLoad}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#1E3A5F] px-3 py-1.5 text-xs font-medium text-[#FAF8F4] hover:bg-[#152B47]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Retry
                </button>
              )}
            </div>
          ) : !currentCard ? (
            <div className="mt-5 flex min-h-[250px] flex-1 items-center justify-center rounded-lg border border-[#DED8CC] bg-[#FAF8F4] p-6 text-center">
              <p className="text-sm text-[#57534E]">No flashcards are available yet.</p>
            </div>
          ) : (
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
                    {currentCard.tip && (
                      <p className="text-xs italic leading-relaxed text-[#57534E]">
                        Tip: {currentCard.tip}
                      </p>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E]">
                    <RotateCw className="h-3.5 w-3.5" />
                    Flip back
                  </span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleNextCard}
            disabled={flashcards.length === 0}
            className="mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-4 py-2 text-sm font-medium text-[#1C1917] hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Next term
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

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
