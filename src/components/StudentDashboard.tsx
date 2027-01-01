import { GraduationCap, CheckCircle2, ArrowRight } from 'lucide-react';
import type { ExplorerProgress, Flashcard, QuizQuestion } from '../types';
import type { UserAccount, VerificationFlowKind } from '../types/rbac';
import type { QuizCreditSubmitResult, UserCreditsState } from '../services/creditsService';
import { evaluateExplorerBadges, getNextAchievement } from '../data/badges';
import { LearnView } from './LearnView';
import { YathraCreditsWallet } from './YathraCreditsWallet';

interface StudentDashboardProps {
  user: UserAccount;
  progress: ExplorerProgress;
  creditsState: UserCreditsState;
  creditsLoading?: boolean;
  questions?: QuizQuestion[];
  flashcards?: Flashcard[];
  isLoading?: boolean;
  loadError?: string | null;
  onRetryLoad?: () => void;
  onStartVerification: (flow: VerificationFlowKind) => void;
  onAnswerQuestion: (questionId: string, isCorrect: boolean | null, xpValue: number) => void;
  onReviewFlashcard: (cardId: string, xpValue?: number) => void;
  onCompleteQuizForCredits?: (
    destinationId: number | null,
    answersByQuestionId: Record<string, 'A' | 'B' | 'C' | 'D'>,
  ) => Promise<QuizCreditSubmitResult | null>;
}

export function StudentDashboard({
  user,
  progress,
  creditsState,
  creditsLoading = false,
  questions,
  flashcards,
  isLoading,
  loadError,
  onRetryLoad,
  onStartVerification,
  onAnswerQuestion,
  onReviewFlashcard,
  onCompleteQuizForCredits,
}: StudentDashboardProps) {
  const isVerified = user.roles.student === 'verified';
  const badges = evaluateExplorerBadges(progress);
  const earnedBadges = badges.filter((b) => b.unlocked).length;
  const nextBadge = getNextAchievement(badges);

  return (
    <div>
      {/* Student Tier & Perks Banner */}
      <section className="mx-auto max-w-6xl px-6 pt-8 sm:px-8">
        <div className="flex flex-col gap-5 rounded-lg border border-[#E6E0D5] bg-white p-6 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs text-[#57534E]">
              <GraduationCap className="h-4 w-4 text-[#1E3A5F]" />
              <span>Student / Learner Workspace</span>
              <span aria-hidden="true">·</span>
              <span className={isVerified ? 'font-medium text-[#1B4D3E]' : 'text-[#8A5A18]'}>
                {isVerified ? 'Verified Student Badge Active' : 'Basic Student'}
              </span>
            </div>
            <h2 className="mt-2 font-serif text-2xl font-medium text-[#1C1917]">
              {isVerified
                ? `Welcome, ${user.name}${user.verifications.studentInstitution ? ` — ${user.verifications.studentInstitution}` : ''}`
                : 'Upgrade to Verified Student without Aadhaar or passport'}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-[#57534E]">
              {isVerified
                ? 'You have full access to quizzes, cultural flashcards, study guides, and student-specific field research prompts.'
                : 'Basic Students already enjoy full access to quizzes, flashcards, and learning activities. Verify your school or college ID to unlock your Verified Student badge and study perks.'}
            </p>
          </div>

          {!isVerified ? (
            <button
              type="button"
              onClick={() => onStartVerification('student_institutional')}
              className="inline-flex items-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47] whitespace-nowrap shrink-0"
            >
              Verify School / College
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 font-mono text-xs text-[#1B4D3E] whitespace-nowrap shrink-0">
              <CheckCircle2 className="h-4 w-4" />
              Simulated Ref: {user.verifications.studentRef ?? 'SIM-STU'}
            </div>
          )}
        </div>

        {isVerified && (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-md bg-[#F2EFE9] p-4 text-xs">
              <p className="font-medium text-[#1C1917]">Heritage Research Kit</p>
              <p className="mt-1 text-[#57534E]">
                Curated reading notes on stepwell hydraulics, Chalukyan rock-cut craft, and Apatani ecology.
              </p>
            </div>
            <div className="rounded-md bg-[#F2EFE9] p-4 text-xs">
              <p className="font-medium text-[#1C1917]">Field Study Ready</p>
              <p className="mt-1 text-[#57534E]">
                Student badge carries over when you unlock Traveller or Contributor access on this account.
              </p>
            </div>
            <div className="rounded-md bg-[#F2EFE9] p-4 text-xs">
              <p className="font-medium text-[#1C1917]">Privacy Preserved</p>
              <p className="mt-1 text-[#57534E]">
                Student tier requires institutional verification only—no Aadhaar or passport required.
              </p>
            </div>
          </div>
        )}

        {/* Clear Student Learning Progress & Batch Status */}
        <div className="mt-4 rounded-lg border border-[#E6E0D5] bg-white p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-serif text-lg font-medium text-[#1C1917]">
              Your Learning Progress
            </h3>
            <span className="text-xs text-[#78716C]">
              Batch information unavailable
            </span>
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-5">
            <div className="rounded-md bg-[#FAF8F4] p-3">
              <dt className="text-[11px] text-[#57534E]">Destinations Saved</dt>
              <dd className="mt-1 font-mono text-lg font-semibold text-[#1C1917] tabular-nums">
                {progress.bookmarks.length}
              </dd>
            </div>
            <div className="rounded-md bg-[#FAF8F4] p-3">
              <dt className="text-[11px] text-[#57534E]">Entries Supported</dt>
              <dd className="mt-1 font-mono text-lg font-semibold text-[#1C1917] tabular-nums">
                {progress.verifiedIds.length}
              </dd>
            </div>
            <div className="rounded-md bg-[#FAF8F4] p-3">
              <dt className="text-[11px] text-[#57534E]">Quizzes Mastered</dt>
              <dd className="mt-1 font-mono text-lg font-semibold text-[#1C1917] tabular-nums">
                {progress.completedQuizIds.length}
              </dd>
            </div>
            <div className="rounded-md bg-[#FAF8F4] p-3">
              <dt className="text-[11px] text-[#57534E]">Flashcards Studied</dt>
              <dd className="mt-1 font-mono text-lg font-semibold text-[#1C1917] tabular-nums">
                {progress.reviewedFlashcardIds.length}
              </dd>
            </div>
            <div className="rounded-md bg-[#FAF8F4] p-3">
              <dt className="text-[11px] text-[#57534E]">Badges Earned</dt>
              <dd className="mt-1 font-mono text-lg font-semibold text-[#1B4D3E] tabular-nums">
                {earnedBadges} / {badges.length}
              </dd>
            </div>
          </dl>

          <p className="mt-3 text-xs text-[#57534E]">
            <strong>Next achievement:</strong>{' '}
            {nextBadge
              ? `${nextBadge.title} — ${nextBadge.shortRequirement} (${nextBadge.remainingCount} remaining).`
              : 'All current Explorer badges earned.'}
          </p>
        </div>

        <div className="mt-4">
          <YathraCreditsWallet
            creditsState={creditsState}
            loading={creditsLoading}
            title="Student Yathra Credits Wallet"
          />
        </div>
      </section>

      {/* Reuse existing Gamified LearnView intact */}
      <LearnView
        progress={progress}
        questions={questions}
        flashcards={flashcards}
        isLoading={isLoading}
        loadError={loadError}
        creditsState={creditsState}
        onRetryLoad={onRetryLoad}
        onAnswerQuestion={onAnswerQuestion}
        onReviewFlashcard={onReviewFlashcard}
        onCompleteQuizForCredits={onCompleteQuizForCredits}
      />
    </div>
  );
}
