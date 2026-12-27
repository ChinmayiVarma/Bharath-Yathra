import { useState } from 'react';
import { CheckCircle2, UserCheck, Clock, Info } from 'lucide-react';
import type { Destination } from '../types';
import type { ReviewSubmission, UserAccount, VerificationFlowKind } from '../types/rbac';

interface ReviewerDashboardProps {
  user: UserAccount;
  destinations: Destination[];
  reviews: ReviewSubmission[];
  onStartVerification: (flow: VerificationFlowKind) => void;
  onSubmitReview: (review: ReviewSubmission) => void;
}

export function ReviewerDashboard({
  user,
  destinations,
  reviews,
  onStartVerification,
  onSubmitReview,
}: ReviewerDashboardProps) {
  const [destinationId, setDestinationId] = useState(destinations[0]?.id ?? '');
  const [rating, setRating] = useState(5);
  const [visitDate, setVisitDate] = useState('2026-12-20');
  const [comment, setComment] = useState('');
  const [evidenceSummary, setEvidenceSummary] = useState('');
  const [photoCount, setPhotoCount] = useState('2');
  const [saved, setSaved] = useState(false);

  const tier = user.roles.reviewer;
  const isVerifiedReviewer = tier === 'verified';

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
            Verify your phone number to unlock <strong>Basic Reviewer</strong> access, or add
            identity verification and visit evidence for the <strong>Verified Reviewer</strong> badge.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onStartVerification('phone_otp')}
              className="rounded-md bg-[#1E3A5F] px-5 py-2.5 text-sm font-medium text-[#FAF8F4]"
            >
              Verify Phone (Basic Reviewer)
            </button>
            <button
              type="button"
              onClick={() => onStartVerification('reviewer_verified')}
              className="rounded-md border border-[#D6CEBE] px-5 py-2.5 text-sm font-medium text-[#1C1917] hover:bg-[#F2EFE9]"
            >
              Upgrade to Verified Reviewer
            </button>
          </div>
        </div>
      </section>
    );
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = destinations.find((d) => d.id === destinationId);
    if (!target || !comment.trim()) return;

    onSubmitReview({
      id: `rev-${Date.now()}`,
      destinationId: target.id,
      destinationName: target.name,
      authorId: user.id,
      authorName: user.name,
      tier: isVerifiedReviewer ? 'verified' : 'basic',
      rating,
      visitDate,
      comment: comment.trim(),
      evidenceSummary: evidenceSummary.trim() || undefined,
      photoCount: Math.max(0, Number.parseInt(photoCount, 10) || 0),
      status: 'Pending Review',
      createdAt: 'Just now',
    });

    setComment('');
    setEvidenceSummary('');
    setSaved(true);
    setTimeout(() => setSaved(false), 3500);
  };

  return (
    <section className="mx-auto max-w-6xl px-6 py-10 sm:px-8">
      <div className="flex flex-col gap-4 border-b border-[#E6E0D5] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#57534E]">
            <UserCheck className="h-4 w-4 text-[#1E3A5F]" />
            <span>{isVerifiedReviewer ? 'Verified Reviewer' : 'Basic Reviewer'}</span>
          </div>
          <h1 className="mt-2 font-serif text-3xl font-medium text-[#1C1917] sm:text-4xl">
            Reviewer & Verifier Workspace
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#57534E]">
            Submit grounded site reviews with photos and visit details. All reviews pass content
            moderation before publication.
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
          Identity verification alone never makes a review genuine—attaching visit evidence and
          passing content moderation are both essential to protect travellers.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="rounded-lg border border-[#E6E0D5] bg-white p-6 lg:col-span-6"
        >
          <h2 className="font-serif text-xl font-medium text-[#1C1917]">
            Submit {isVerifiedReviewer ? 'Verified' : 'Field'} Review
          </h2>

          <div className="mt-5 space-y-4">
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Destination</span>
              <select
                value={destinationId}
                onChange={(e) => setDestinationId(e.target.value)}
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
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
                <span className="font-medium text-[#1C1917]">Visit Date</span>
                <input
                  type="date"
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
              <span className="font-medium text-[#1C1917]">On-Ground Review *</span>
              <textarea
                rows={4}
                required
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share accessibility, signage, conservation condition, crowd timing, and safety notes..."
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
                placeholder="e.g., Entry ticket ref, guide receipt, or dated photo summary"
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-sm"
              />
            </label>
          </div>

          <button
            type="submit"
            className="mt-5 rounded-md bg-[#1E3A5F] px-5 py-2.5 text-sm font-medium text-[#FAF8F4] hover:bg-[#152B47]"
          >
            Submit for Moderation
          </button>
          {saved && (
            <p className="mt-2 text-xs font-medium text-[#1B4D3E]">
              Review queued for moderation. Thank you for contributing honest field details.
            </p>
          )}
        </form>

        <div className="lg:col-span-6">
          <h2 className="font-serif text-xl font-medium text-[#1C1917]">
            Community Review Ledger ({reviews.length})
          </h2>
          <div className="mt-4 divide-y divide-[#E6E0D5] border-y border-[#E6E0D5]">
            {reviews.map((rev) => (
              <article key={rev.id} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
                  <span className="inline-flex items-center gap-1.5">
                    <strong className="text-[#1C1917]">{rev.authorName}</strong>
                    <span aria-hidden="true">·</span>
                    <span className={rev.tier === 'verified' ? 'text-[#1B4D3E] font-medium' : ''}>
                      {rev.tier === 'verified' ? 'Verified Reviewer' : 'Basic Reviewer'}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[#57534E]">
                    {rev.status === 'Approved' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#1B4D3E]" />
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
                    Evidence: {rev.evidenceSummary}
                  </p>
                )}
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
