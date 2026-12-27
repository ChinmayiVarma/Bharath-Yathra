import { useState } from 'react';
import { CheckCircle2, UserCheck, Clock, Info, AlertCircle, Pencil, Trash2 } from 'lucide-react';
import type { Destination } from '../types';
import type { ReviewSubmission, UserAccount, VerificationFlowKind } from '../types/rbac';
import {
  createEntityId,
  formatDisplayTimestamp,
  isMeaningfulEvidence,
  isMeaningfulText,
  nowIso,
} from '../utils/permissions';

interface ReviewerDashboardProps {
  user: UserAccount;
  destinations: Destination[];
  reviews: ReviewSubmission[];
  onStartVerification: (flow: VerificationFlowKind) => void;
  onSubmitReview: (review: ReviewSubmission) => void;
  onUpdateReview: (review: ReviewSubmission) => void;
  onDeleteReview: (reviewId: string) => void;
}

export function ReviewerDashboard({
  user,
  destinations,
  reviews,
  onStartVerification,
  onSubmitReview,
  onUpdateReview,
  onDeleteReview,
}: ReviewerDashboardProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [destinationId, setDestinationId] = useState(destinations[0]?.id ?? '');
  const [rating, setRating] = useState(5);
  const [visitDate, setVisitDate] = useState('');
  const [comment, setComment] = useState('');
  const [evidenceSummary, setEvidenceSummary] = useState('');
  const [photoCount, setPhotoCount] = useState('0');
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  const tier = user.roles.reviewer;
  const isVerifiedReviewer = tier === 'verified';
  const todayIso = new Date().toISOString().split('T')[0];

  const myReviews = reviews.filter((r) => r.authorId === user.id);

  const resetForm = () => {
    setEditingId(null);
    setDestinationId(destinations[0]?.id ?? '');
    setRating(5);
    setVisitDate('');
    setComment('');
    setEvidenceSummary('');
    setPhotoCount('0');
    setError('');
  };

  const handleEdit = (rev: ReviewSubmission) => {
    if (rev.authorId !== user.id) return;
    setEditingId(rev.id);
    setDestinationId(rev.destinationId);
    setRating(rev.rating);
    setVisitDate(rev.visitDate);
    setComment(rev.comment);
    setEvidenceSummary(rev.evidenceSummary ?? '');
    setPhotoCount(String(rev.photoCount));
    setError('');
    setSavedMsg('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (tier === 'none') {
    return (
      <section className="mx-auto max-w-4xl px-6 py-12 sm:px-8">
        <div className="rounded-lg border border-[#E6E0D5] bg-white p-8">
          <p className="text-xs uppercase tracking-[0.14em] text-[#57534E]">
            Reviewers / Verifiers
          </p>
          <h1 className="mt-2 font-serif text-3xl font-medium text-[#1C1917]">
            Choose your reviewer level
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#57534E]">
            Complete simulated phone verification to unlock <strong>Basic Reviewer</strong> access,
            or add simulated identity verification and meaningful visit evidence for the{' '}
            <strong>Verified Reviewer</strong> badge.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onStartVerification('phone_otp')}
              className="rounded-md bg-[#1E3A5F] px-5 py-2.5 text-sm font-medium text-[#FAF8F4]"
            >
              Verify Phone (Simulated Basic)
            </button>
            <button
              type="button"
              onClick={() => onStartVerification('reviewer_verified')}
              className="rounded-md border border-[#D6CEBE] px-5 py-2.5 text-sm font-medium text-[#1C1917] hover:bg-[#F2EFE9]"
            >
              Upgrade to Verified Reviewer (Sim)
            </button>
          </div>
        </div>
      </section>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSavedMsg('');

    const target = destinations.find((d) => d.id === destinationId);
    if (!target) return setError('Select a valid destination.');
    if (!visitDate || visitDate > todayIso) {
      return setError('Enter a valid visit date that is today or earlier.');
    }

    const commentCheck = isMeaningfulText(comment, 20, 'Review comment');
    if (!commentCheck.valid) {
      return setError(commentCheck.error ?? 'Write a meaningful on-ground review (20+ characters).');
    }

    if (isVerifiedReviewer || evidenceSummary.trim().length > 0) {
      const evCheck = isMeaningfulEvidence(evidenceSummary);
      if (!evCheck.valid) {
        return setError(
          evCheck.error ?? 'Provide meaningful visit evidence (not repeated letters or placeholders).',
        );
      }
    }

    const duplicate = reviews.some(
      (r) => r.authorId === user.id && r.destinationId === target.id && r.id !== editingId,
    );
    if (duplicate) {
      return setError(
        `You already have a review for ${target.name}. Edit your existing review instead of submitting a duplicate.`,
      );
    }

    const timestampIso = nowIso();

    if (editingId) {
      const existing = myReviews.find((r) => r.id === editingId);
      if (!existing) {
        return setError('You can only edit your own reviews.');
      }
      onUpdateReview({
        ...existing,
        rating,
        visitDate,
        comment: comment.trim(),
        evidenceSummary: evidenceSummary.trim() || undefined,
        evidenceStatus: evidenceSummary.trim() ? 'submitted' : 'none',
        evidenceAuthenticated: false,
        photoCount: Math.max(0, Number.parseInt(photoCount, 10) || 0),
        status: 'Pending Review',
        updatedAt: timestampIso,
        history: existing.history ?? [],
      });
      resetForm();
      setSavedMsg('Review updated and returned to Pending Review for moderation.');
      return;
    }

    onSubmitReview({
      id: createEntityId('rev'),
      destinationId: target.id,
      destinationName: target.name,
      authorId: user.id,
      authorName: user.name,
      tier: isVerifiedReviewer ? 'verified' : 'basic',
      rating,
      visitDate,
      comment: comment.trim(),
      evidenceSummary: evidenceSummary.trim() || undefined,
      evidenceStatus: evidenceSummary.trim() ? 'submitted' : 'none',
      evidenceAuthenticated: false,
      photoCount: Math.max(0, Number.parseInt(photoCount, 10) || 0),
      status: 'Pending Review',
      createdAt: timestampIso,
      history: [],
    });

    resetForm();
    setSavedMsg('Review queued as Pending Review. It will appear publicly only after approval.');
  };

  return (
    <section className="mx-auto max-w-6xl px-6 py-10 sm:px-8">
      <div className="flex flex-col gap-4 border-b border-[#E6E0D5] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#57534E]">
            <UserCheck className="h-4 w-4 text-[#1E3A5F]" />
            <span>{isVerifiedReviewer ? 'Verified Reviewer (Simulated)' : 'Basic Reviewer (Simulated)'}</span>
          </div>
          <h1 className="mt-2 font-serif text-3xl font-medium text-[#1C1917] sm:text-4xl">
            Reviewer & Verifier Workspace
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#57534E]">
            Submit one grounded review per destination. Self-reported dates and visit evidence are
            never treated as independently verified.
          </p>
        </div>

        {!isVerifiedReviewer && (
          <button
            type="button"
            onClick={() => onStartVerification('reviewer_verified')}
            className="rounded-md bg-[#1E3A5F] px-4 py-2 text-sm font-medium text-[#FAF8F4] whitespace-nowrap shrink-0"
          >
            Upgrade to Verified Reviewer
          </button>
        )}
      </div>

      <div className="mt-6 flex items-start gap-2.5 rounded-md bg-[#F2EFE9] p-3.5 text-xs text-[#57534E]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A5F]" />
        <p>
          Identity checks alone never make a review authentic. All visit dates, descriptions, and
          evidence summaries are self-reported and marked{' '}
          <strong>Not independently verified</strong> until checked by moderators.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="rounded-lg border border-[#E6E0D5] bg-white p-6 lg:col-span-6"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-xl font-medium text-[#1C1917]">
              {editingId ? 'Edit My Review' : `Submit ${isVerifiedReviewer ? 'Verified' : 'Basic'} Review`}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
              >
                Cancel edit
              </button>
            )}
          </div>

          {error && (
            <p role="alert" className="mt-4 rounded-md bg-[#8C2D2D]/10 px-3 py-2 text-xs text-[#8C2D2D]">
              {error}
            </p>
          )}
          {savedMsg && (
            <p role="status" className="mt-4 rounded-md bg-[#1B4D3E]/10 px-3 py-2 text-xs font-medium text-[#1B4D3E]">
              {savedMsg}
            </p>
          )}

          <div className="mt-5 space-y-4">
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Destination *</span>
              <select
                value={destinationId}
                disabled={Boolean(editingId)}
                onChange={(e) => setDestinationId(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm disabled:opacity-65"
              >
                {destinations.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.state})
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-3 gap-3">
              <label className="block text-sm">
                <span className="font-medium text-[#1C1917]">Rating</span>
                <select
                  value={rating}
                  onChange={(e) => setRating(Number(e.target.value))}
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 font-mono text-sm"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{n} / 5</option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                <span className="font-medium text-[#1C1917]">Visit Date *</span>
                <input
                  type="date"
                  required
                  max={todayIso}
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 font-mono text-xs"
                />
              </label>
              <label className="block text-sm">
                <span className="font-medium text-[#1C1917]">Photos</span>
                <input
                  type="number"
                  min={0}
                  max={10}
                  value={photoCount}
                  onChange={(e) => setPhotoCount(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 font-mono text-sm"
                />
              </label>
            </div>

            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">On-Ground Review (20+ chars) *</span>
              <textarea
                rows={4}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share accessibility, signage, conservation condition, crowd timing, and observed hazards..."
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
              />
            </label>

            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">
                Visit Evidence {isVerifiedReviewer ? '*' : '(optional)'}
              </span>
              <input
                type="text"
                required={isVerifiedReviewer}
                value={evidenceSummary}
                onChange={(e) => setEvidenceSummary(e.target.value)}
                placeholder="e.g., ASI entry ticket #4821 dated morning visit"
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
              />
            </label>
          </div>

          <button
            type="submit"
            className="mt-5 rounded-md bg-[#1E3A5F] px-5 py-2.5 text-sm font-medium text-[#FAF8F4] hover:bg-[#152B47]"
          >
            {editingId ? 'Save Changes & Resubmit' : 'Submit for Moderation'}
          </button>
        </form>

        <div className="lg:col-span-6">
          <h2 className="font-serif text-xl font-medium text-[#1C1917]">
            My Submitted Reviews ({myReviews.length})
          </h2>
          <p className="mt-1 text-xs text-[#57534E]">
            Only your own reviews appear here for editing or deletion. Approved reviews appear on
            the matching destination page.
          </p>
          <div className="mt-4 divide-y divide-[#E6E0D5] border-y border-[#E6E0D5]">
            {myReviews.length === 0 ? (
              <p className="py-6 text-xs text-[#57534E]">You have not submitted any reviews yet.</p>
            ) : (
              myReviews.map((rev) => (
                <article key={rev.id} className="py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
                    <span className={rev.tier === 'verified' ? 'font-medium text-[#1B4D3E]' : ''}>
                      {rev.tier === 'verified' ? 'Verified Reviewer (Sim)' : 'Basic Reviewer'} · Visit: {rev.visitDate} (unverified)
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[#57534E]">
                      {rev.status === 'Approved' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#1B4D3E]" />
                      ) : rev.status === 'Rejected' ? (
                        <AlertCircle className="h-3.5 w-3.5 text-[#8C2D2D]" />
                      ) : (
                        <Clock className="h-3.5 w-3.5 text-[#8A5A18]" />
                      )}
                      {rev.status}
                    </span>
                  </div>
                  <p className="mt-1 font-serif text-base font-medium text-[#1C1917]">
                    {rev.destinationName} ·{' '}
                    <span className="font-mono text-xs tabular-nums">{rev.rating}/5</span>
                  </p>
                  <p className="mt-1.5 text-sm text-[#292524]">{rev.comment}</p>
                  {rev.evidenceSummary && (
                    <p className="mt-1.5 text-xs text-[#57534E]">
                      Evidence (self-reported, unverified): {rev.evidenceSummary}
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-[#78716C]">
                    Submitted: {formatDisplayTimestamp(rev.createdAt)}
                    {rev.updatedAt ? ` · Updated: ${formatDisplayTimestamp(rev.updatedAt)}` : ''}
                  </p>
                  {rev.moderatorNote && (
                    <p className="mt-2 rounded bg-[#F2EFE9] p-2 text-xs text-[#292524]">
                      <strong>Moderator reason:</strong> {rev.moderatorNote}
                    </p>
                  )}
                  <div className="mt-3 flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleEdit(rev)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteReview(rev.id)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#8C2D2D] hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
