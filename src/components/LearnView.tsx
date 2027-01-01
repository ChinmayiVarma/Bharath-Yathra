import { useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, RotateCw, ArrowLeft, ArrowRight, BookOpen, RotateCcw, Info, X, Coins } from 'lucide-react';
import type { ExplorerProgress, Flashcard, QuizQuestion } from '../types';
import type { QuizCreditSubmitResult, UserCreditsState } from '../services/creditsService';
import { HERITAGE_FLASHCARDS, QUIZ_QUESTIONS, getExplorerRank } from '../data/learning';
import { evaluateExplorerBadges, type EvaluatedBadge } from '../data/badges';
import { useModalBehavior } from '../hooks/useModalBehavior';

const OPTION_LETTERS: readonly ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];

interface LearnViewProps {
  progress: ExplorerProgress;
  questions?: QuizQuestion[];
  flashcards?: Flashcard[];
  isLoading?: boolean;
  loadError?: string | null;
  creditsState?: UserCreditsState;
  onRetryLoad?: () => void;
  onAnswerQuestion: (questionId: string, isCorrect: boolean | null, xpValue: number) => void;
  onReviewFlashcard: (cardId: string, xpValue?: number) => void;
  onCompleteQuizForCredits?: (
    destinationId: number | null,
    answersByQuestionId: Record<string, 'A' | 'B' | 'C' | 'D'>,
  ) => Promise<QuizCreditSubmitResult | null>;
}

export function LearnView({
  progress,
  questions = QUIZ_QUESTIONS,
  flashcards = HERITAGE_FLASHCARDS,
  isLoading = false,
  loadError = null,
  creditsState,
  onRetryLoad,
  onAnswerQuestion,
  onReviewFlashcard,
  onCompleteQuizForCredits,
}: LearnViewProps) {
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [sessionAnswered, setSessionAnswered] = useState(0);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [sessionAnswersById, setSessionAnswersById] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [creditClaimResult, setCreditClaimResult] = useState<QuizCreditSubmitResult | null>(null);
  const [claimingCredits, setClaimingCredits] = useState(false);
  const [quizFinished, setQuizFinished] = useState(false);

  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [topicFilter, setTopicFilter] = useState<string>('All');
  const [selectedBadge, setSelectedBadge] = useState<EvaluatedBadge | null>(null);

  useModalBehavior(selectedBadge !== null, () => setSelectedBadge(null));

  const availableTopics = useMemo(() => {
    const topics = new Set<string>();
    for (const q of questions) {
      if (q.region) topics.add(q.region);
    }
    return ['All', ...Array.from(topics)];
  }, [questions]);

  const filteredQuestions = useMemo(
    () =>
      topicFilter === 'All'
        ? questions
        : questions.filter((q) => q.region === topicFilter),
    [questions, topicFilter],
  );

  useEffect(() => {
    if (filteredQuestions.length > 0 && questionIndex >= filteredQuestions.length) {
      setQuestionIndex(0);
      setSelectedOption(null);
      setQuizFinished(false);
    }
  }, [filteredQuestions.length, questionIndex]);

  useEffect(() => {
    if (flashcards.length > 0 && cardIndex >= flashcards.length) {
      setCardIndex(0);
      setFlipped(false);
    }
  }, [flashcards.length, cardIndex]);

  const rank = getExplorerRank(progress.xp);
  const pct = Math.min(100, Math.round((progress.xp / rank.nextXp) * 100));

  const currentQuestion = filteredQuestions[questionIndex];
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

  const activeQuizDestinationId = useMemo<number | null | undefined>(() => {
    if (topicFilter === 'All') return null;
    const ids = new Set(
      filteredQuestions
        .map((q) => q.destinationId)
        .filter((id): id is number => typeof id === 'number'),
    );
    return ids.size === 1 ? Array.from(ids)[0] : undefined;
  }, [topicFilter, filteredQuestions]);

  const activeQuizKey =
    activeQuizDestinationId === null
      ? 'all'
      : typeof activeQuizDestinationId === 'number'
        ? `dest:${activeQuizDestinationId}`
        : null;

  const isQuizRewardClaimed = Boolean(
    activeQuizKey && creditsState?.quizClaims.some((c) => c.quizKey === activeQuizKey),
  );
  const quizRewardAmount = creditsState?.rewardConfigs.quiz_pass.credits ?? 10;

  const handleSelectOption = (idx: number) => {
    if (selectedOption !== null || !currentQuestion) return;
    setSelectedOption(idx);
    const letter = OPTION_LETTERS[idx];
    if (letter) {
      setSessionAnswersById((prev) => ({ ...prev, [currentQuestion.id]: letter }));
    }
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

  const handleNextQuestion = async () => {
    setSelectedOption(null);
    if (questionIndex + 1 >= filteredQuestions.length) {
      setQuizFinished(true);
      if (
        onCompleteQuizForCredits &&
        activeQuizDestinationId !== undefined &&
        Object.keys(sessionAnswersById).length >= filteredQuestions.length
      ) {
        setClaimingCredits(true);
        const res = await onCompleteQuizForCredits(activeQuizDestinationId, sessionAnswersById);
        setClaimingCredits(false);
        setCreditClaimResult(res);
      }
    } else {
      setQuestionIndex((prev) => prev + 1);
    }
  };

  const handleRestartQuiz = () => {
    setQuestionIndex(0);
    setSelectedOption(null);
    setSessionAnswered(0);
    setSessionCorrect(0);
    setSessionAnswersById({});
    setCreditClaimResult(null);
    setQuizFinished(false);
  };

  const handleTopicChange = (nextTopic: string) => {
    setTopicFilter(nextTopic);
    setQuestionIndex(0);
    setSelectedOption(null);
    setSessionAnswered(0);
    setSessionCorrect(0);
    setSessionAnswersById({});
    setCreditClaimResult(null);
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

  const handlePrevCard = () => {
    if (flashcards.length === 0) return;
    setFlipped(false);
    setCardIndex((prev) => (prev - 1 + flashcards.length) % flashcards.length);
  };

  const handleNextCard = () => {
    if (flashcards.length === 0) return;
    setFlipped(false);
    setCardIndex((prev) => (prev + 1) % flashcards.length);
  };

  const badges = useMemo(() => evaluateExplorerBadges(progress), [progress]);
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
          {availableTopics.length > 2 && (
            <div className="mb-5 flex flex-wrap items-center gap-1.5 border-b border-[#E6E0D5] pb-4">
              {availableTopics.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => handleTopicChange(topic)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    topicFilter === topic
                      ? 'bg-[#1E3A5F] text-[#FAF8F4]'
                      : 'bg-[#F2EFE9] text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {topic === 'All' ? 'All Topics' : `${topic} India`}
                </button>
              ))}
            </div>
          )}
          {isLoading && filteredQuestions.length === 0 ? (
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
              {filteredQuestions.some((q) => q.correctIndex !== null) ? (
                <>
                  <h2 className="mt-2 font-serif text-3xl font-medium text-[#1C1917]">
                    Session Score: {sessionCorrect} / {sessionAnswered}
                  </h2>
                  <p className="mt-2 text-sm text-[#57534E]">
                    You have mastered {progress.completedQuizIds.length} of {questions.length}{' '}
                    unique questions. Retaking lets you practice without duplicating XP.
                  </p>
                </>
              ) : (
                <>
                  <h2 className="mt-2 font-serif text-3xl font-medium text-[#1C1917]">
                    {sessionAnswered} Answers Recorded
                  </h2>
                  <p className="mt-2 text-sm text-[#57534E]">
                    Server-side quiz grading is not yet enabled in this prototype, so answer keys
                    remain protected and individual answers are recorded without client-side
                    scoring.
                  </p>
                </>
              )}
              {activeQuizKey ? (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md bg-[#FAF8F4] px-3 py-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-[#57534E]">
                    <Coins className="h-3.5 w-3.5 text-[#1E3A5F]" />
                    Reward condition: score ≥50% on full quiz, once per quiz
                  </span>
                  <span
                    className={`font-medium ${
                      isQuizRewardClaimed ? 'text-[#1B4D3E]' : 'text-[#1E3A5F]'
                    }`}
                  >
                    {isQuizRewardClaimed
                      ? 'Yathra Credits Claimed'
                      : `+${quizRewardAmount} Yathra Credits eligible`}
                  </span>
                </div>
              ) : (
                <div className="mb-4 rounded-md bg-[#FAF8F4] px-3 py-2 text-xs text-[#57534E]">
                  Multi-destination region filter is practice-only. Select{' '}
                  <strong>All Topics</strong> (or a single-destination quiz) to submit for
                  authoritative Yathra Credits.
                </div>
              )}
              {claimingCredits ? (
                <p className="mt-3 text-xs text-[#57534E]">
                  Verifying quiz score on server for Yathra Credits...
                </p>
              ) : creditClaimResult ? (
                <div className="mx-auto mt-4 max-w-md rounded-md bg-[#F2EFE9] p-3.5 text-xs text-[#1C1917]">
                  {creditClaimResult.ok ? (
                    creditClaimResult.creditsAwarded > 0 ? (
                      <p className="font-medium text-[#1B4D3E]">
                        Server verified {creditClaimResult.scorePercent}% ({creditClaimResult.correctCount}/
                        {creditClaimResult.totalQuestions}). +{creditClaimResult.creditsAwarded} Yathra
                        Credits added to your wallet!
                      </p>
                    ) : creditClaimResult.alreadyClaimed ? (
                      <p className="text-[#57534E]">
                        Server verified {creditClaimResult.scorePercent}% — reward for this quiz was
                        already claimed earlier.
                      </p>
                    ) : (
                      <p className="text-[#8A5A18]">
                        Server verified {creditClaimResult.scorePercent}% ({creditClaimResult.correctCount}/
                        {creditClaimResult.totalQuestions}). A score of at least 50% is required for
                        Yathra Credits; you can retake to earn it.
                      </p>
                    )
                  ) : (
                    <p className="text-[#57534E]">{creditClaimResult.error}</p>
                  )}
                </div>
              ) : null}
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
                  Question {questionIndex + 1} of {filteredQuestions.length} · {currentQuestion.region} India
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
                    {questionIndex + 1 >= filteredQuestions.length ? 'View Session Score' : 'Next question'}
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

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handlePrevCard}
              disabled={flashcards.length === 0}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm font-medium text-[#1C1917] hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ArrowLeft className="h-4 w-4" />
              Previous
            </button>
            <button
              type="button"
              onClick={handleNextCard}
              disabled={flashcards.length === 0}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm font-medium text-[#1C1917] hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next term
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="mt-14 border-t border-[#E6E0D5] pt-10">
        <div className="flex items-baseline justify-between">
          <div>
            <h2 className="font-serif text-2xl font-medium text-[#1C1917]">Explorer Badges</h2>
            <p className="mt-1 text-xs text-[#57534E]">
              Click Learn More on any badge to see what it means, your exact progress, and how to earn it.
            </p>
          </div>
          <span className="font-mono text-xs text-[#57534E] tabular-nums">
            {unlockedCount} of {badges.length} earned
          </span>
        </div>
        <div className="mt-6 grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
          {badges.map((badge) => (
            <div
              key={badge.id}
              className={`flex flex-col justify-between border-b border-[#E6E0D5] pb-5 ${
                badge.unlocked ? 'opacity-100' : 'opacity-80'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Award
                      className={`h-4 w-4 ${badge.unlocked ? 'text-[#1B4D3E]' : 'text-[#78716C]'}`}
                    />
                    <h3 className="font-serif text-lg font-medium text-[#1C1917]">{badge.title}</h3>
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[10px] font-medium ${
                      badge.unlocked
                        ? 'bg-[#1B4D3E]/10 text-[#1B4D3E]'
                        : 'bg-[#F2EFE9] text-[#57534E]'
                    }`}
                  >
                    {badge.unlocked ? 'Earned' : 'Pending'}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[#57534E]">{badge.shortRequirement}</p>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-[#57534E] tabular-nums">
                  {badge.currentCount} / {badge.targetCount} completed
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedBadge(badge)}
                  className="inline-flex items-center gap-1 rounded border border-[#D6CEBE] bg-[#FAF8F4] px-2.5 py-1 text-[11px] font-medium text-[#1E3A5F] transition-colors hover:bg-white"
                >
                  <Info className="h-3 w-3" />
                  Learn More
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {selectedBadge && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedBadge.title} badge details`}
          onClick={() => setSelectedBadge(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-lg bg-[#FAF8F4] p-6 text-[#1C1917] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E6E0D5] pb-4">
              <div>
                <p className="text-xs uppercase tracking-[0.12em] text-[#57534E]">
                  Explorer Badge Guide
                </p>
                <h3 className="mt-1 font-serif text-2xl font-medium text-[#1C1917]">
                  {selectedBadge.title}
                </h3>
                {selectedBadge.previousTerm && (
                  <p className="mt-0.5 text-xs text-[#78716C]">
                    Previously called &ldquo;{selectedBadge.previousTerm}&rdquo;
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSelectedBadge(null)}
                aria-label="Close badge details"
                className="flex h-8 w-8 items-center justify-center rounded-md text-[#57534E] hover:bg-[#F2EFE9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-sm">
              <div className="rounded-md bg-[#F2EFE9] p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#1C1917]">Your Progress</span>
                  <span
                    className={`font-mono font-medium ${
                      selectedBadge.unlocked ? 'text-[#1B4D3E]' : 'text-[#8A5A18]'
                    }`}
                  >
                    {selectedBadge.unlocked
                      ? 'Achieved'
                      : `${selectedBadge.remainingCount} more needed`}
                  </span>
                </div>
                <p className="mt-1 font-mono text-xs text-[#57534E] tabular-nums">
                  {selectedBadge.currentCount} / {selectedBadge.targetCount} — {selectedBadge.shortRequirement}
                </p>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-[#57534E]">
                  What it means
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-[#292524]">
                  {selectedBadge.meaning}
                </p>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-[#57534E]">
                  Why it is useful
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-[#292524]">
                  {selectedBadge.whyUseful}
                </p>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-[#57534E]">
                  How to earn it
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-[#292524]">
                  {selectedBadge.howToEarn}
                </p>
                <p className="mt-1.5 rounded border border-[#E6E0D5] bg-white px-3 py-2 text-xs text-[#57534E]">
                  <strong>Example:</strong> {selectedBadge.example}
                </p>
              </div>

              <p className="text-[11px] text-[#78716C]">{selectedBadge.persistenceNote}</p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
