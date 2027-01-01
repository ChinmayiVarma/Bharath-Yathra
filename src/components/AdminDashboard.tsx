import { useState } from 'react';
import { ShieldCheck, Check, X, AlertTriangle, Users, MessageSquare, RotateCcw, Coins } from 'lucide-react';
import type { Destination, SafetyAlert } from '../types';
import type {
  CreditTransaction,
  DbContributionSubmission,
  DestinationSubmission,
  GovtAdminRequest,
  ReviewSubmission,
  SubmissionStatus,
  UserAccount,
} from '../types/rbac';
import { DEFAULT_REWARD_CONFIGS } from '../services/creditsService';
import {
  canManageGovtAdmins,
  canModerateAlert,
  canModerateDestination,
  canModerateOwnSubmission,
  canModerateReview,
  canTransitionAlertStatus,
  canTransitionReviewStatus,
  canTransitionSubmissionStatus,
  formatDisplayTimestamp,
  isAlertExpired,
} from '../utils/permissions';

interface AdminDashboardProps {
  user: UserAccount;
  destinations: Destination[];
  submissions: DestinationSubmission[];
  reviews: ReviewSubmission[];
  alerts: SafetyAlert[];
  govtRequests: GovtAdminRequest[];
  creditSubmissions?: DbContributionSubmission[];
  creditTransactions?: CreditTransaction[];
  onModerateSubmission: (id: string, status: SubmissionStatus, note: string) => void;
  onModerateReview: (id: string, status: SubmissionStatus, note?: string) => void;
  onModerateAlert: (id: string, status: 'Approved' | 'Rejected', note?: string) => void;
  onDeleteAlert: (id: string) => void;
  onUpdateGovtRequest: (id: string, status: GovtAdminRequest['status']) => void;
  onModerateCreditSubmission?: (
    submissionId: string,
    decision: 'approved' | 'rejected',
    note: string,
  ) => Promise<{ ok: boolean; error: string | null }>;
  onReverseCreditTransaction?: (
    transactionId: string,
    reason: string,
  ) => Promise<{ ok: boolean; error: string | null }>;
  onRequestResetData: () => void;
}

type AdminTab = 'submissions' | 'reviews' | 'safety' | 'credits' | 'govt';

export function AdminDashboard({
  user,
  destinations,
  submissions,
  reviews,
  alerts,
  govtRequests,
  creditSubmissions = [],
  creditTransactions = [],
  onModerateSubmission,
  onModerateReview,
  onModerateAlert,
  onDeleteAlert,
  onUpdateGovtRequest,
  onModerateCreditSubmission,
  onReverseCreditTransaction,
  onRequestResetData,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('submissions');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [reviewNoteDrafts, setReviewNoteDrafts] = useState<Record<string, string>>({});
  const [alertNoteDrafts, setAlertNoteDrafts] = useState<Record<string, string>>({});
  const [creditNoteDrafts, setCreditNoteDrafts] = useState<Record<string, string>>({});
  const [reversalDrafts, setReversalDrafts] = useState<Record<string, string>>({});
  const [moderatingSubId, setModeratingSubId] = useState<string | null>(null);
  const [reversingTxId, setReversingTxId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const superAdminAllowed = canManageGovtAdmins(user);
  const destStateMap = new Map(destinations.map((d) => [d.id, d.state]));

  const visibleSubmissions = submissions.filter(
    (s) => superAdminAllowed || canModerateDestination(user, s.state),
  );
  const visibleReviews = reviews.filter((r) => {
    if (superAdminAllowed) return true;
    const state = destStateMap.get(r.destinationId);
    return state ? canModerateReview(user, state) : false;
  });
  const visibleAlerts = alerts.filter(
    (a) => superAdminAllowed || canModerateAlert(user, a.state),
  );

  const localPendingSubs = visibleSubmissions.filter((s) => s.status === 'Pending Review');
  const localPendingKeys = new Set(
    localPendingSubs.map((s) => `${s.name.trim().toLowerCase()}::${s.state.trim().toLowerCase()}`),
  );
  const dbPendingDestinationCount = creditSubmissions.filter((s) => {
    if (s.contributionType !== 'destination_submission' || s.status !== 'pending') return false;
    const inJurisdiction = superAdminAllowed || (s.state ? canModerateDestination(user, s.state) : false);
    if (!inJurisdiction) return false;
    const key = `${s.title.trim().toLowerCase()}::${(s.state ?? '').trim().toLowerCase()}`;
    return !localPendingKeys.has(key);
  }).length;
  const pendingSubs = localPendingSubs.length + dbPendingDestinationCount;
  const pendingRevs = visibleReviews.filter((r) => r.status === 'Pending Review').length;
  const pendingAlerts = visibleAlerts.filter((a) => a.status === 'Pending Review').length;
  const pendingGovt = govtRequests.filter((g) => g.status === 'Pending Approval').length;

  const handleSubAction = (sub: DestinationSubmission, status: SubmissionStatus) => {
    const transitionCheck = canTransitionSubmissionStatus(sub.status, status);
    if (!transitionCheck.allowed) {
      setError(transitionCheck.error ?? 'Invalid moderation transition.');
      return;
    }
    if (status === 'Approved' && !canModerateOwnSubmission(user, sub.submittedById)) {
      setError('Self-approval blocked: You cannot approve your own submission.');
      return;
    }
    const note = (noteDrafts[sub.id] ?? '').trim();
    if ((status === 'Rejected' || status === 'Changes Requested') && note.length < 8) {
      setError(`Provide a clear reason (at least 8 characters) before marking "${sub.name}" as ${status}.`);
      return;
    }
    setError('');
    onModerateSubmission(
      sub.id,
      status,
      note || (status === 'Approved' ? 'Content approved (safety remains unverified).' : ''),
    );
  };

  const handleRevAction = (rev: ReviewSubmission, status: SubmissionStatus) => {
    const destState = destStateMap.get(rev.destinationId);
    if (!superAdminAllowed && (!destState || !canModerateReview(user, destState))) {
      setError(`Your jurisdiction cannot moderate reviews for ${rev.destinationName}.`);
      return;
    }
    const transitionCheck = canTransitionReviewStatus(rev.status, status);
    if (!transitionCheck.allowed) {
      setError(transitionCheck.error ?? 'Invalid review moderation transition.');
      return;
    }
    if (status === 'Approved' && !canModerateOwnSubmission(user, rev.authorId)) {
      setError('Self-approval blocked: You cannot approve your own review.');
      return;
    }
    const note = (reviewNoteDrafts[rev.id] ?? '').trim();
    if (status === 'Rejected' && note.length < 8) {
      setError('Provide a clear reason (at least 8 characters) when rejecting a review.');
      return;
    }
    setError('');
    onModerateReview(rev.id, status, note || undefined);
  };

  const handleAlertAction = (alert: SafetyAlert, status: 'Approved' | 'Rejected') => {
    const transitionCheck = canTransitionAlertStatus(alert.status, status);
    if (!transitionCheck.allowed) {
      setError(transitionCheck.error ?? 'Invalid alert moderation transition.');
      return;
    }
    if (
      status === 'Approved' &&
      alert.sourceType !== 'official_demo' &&
      !canModerateOwnSubmission(user, alert.submittedById)
    ) {
      setError('Self-approval blocked: You cannot approve your own community alert.');
      return;
    }
    const note = (alertNoteDrafts[alert.id] ?? '').trim();
    if (status === 'Rejected' && note.length < 6) {
      setError('Provide a brief reason when rejecting a safety advisory report.');
      return;
    }
    setError('');
    onModerateAlert(alert.id, status, note || undefined);
  };

  return (
    <section className="mx-auto max-w-6xl px-6 py-10 sm:px-8">
      <div className="flex flex-col gap-4 border-b border-[#E6E0D5] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#1E3A5F]">
            <ShieldCheck className="h-4 w-4" />
            <span className="font-medium">
              {superAdminAllowed
                ? 'Demo Moderator Sandbox — Full Prototype Access (Not Production Auth)'
                : `Approved Govt Admin (Prototype) — State Scope: ${user.govtJurisdiction ?? 'None'}`}
            </span>
          </div>
          <h1 className="mt-2 font-serif text-3xl font-medium text-[#1C1917] sm:text-4xl">
            Moderation & Governance Console
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#57534E]">
            Approving content never auto-verifies site safety. Rejecting a previously approved
            destination immediately removes it from public discovery. Production admin privileges
            require a trusted backend.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setTab('credits');
            setError('');
          }}
          className={`inline-flex items-center gap-1 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
            tab === 'credits' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
          }`}
        >
          <Coins className="h-3.5 w-3.5" />
          Yathra Credits ({creditSubmissions.filter((s) => s.status === 'pending').length})
        </button>
        {superAdminAllowed && (
          <button
            type="button"
            onClick={onRequestResetData}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#D6CEBE] bg-white px-3.5 py-2 text-xs font-medium text-[#8C2D2D] hover:bg-[#F2EFE9] whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo Data
          </button>
        )}
      </div>

      <div
        className={`mt-6 grid grid-cols-2 gap-4 ${superAdminAllowed ? 'sm:grid-cols-5' : 'sm:grid-cols-4'}`}
      >
        <div className="rounded-md bg-[#F2EFE9] p-4">
          <p className="font-mono text-2xl font-medium text-[#1C1917] tabular-nums">
            {destinations.length}
          </p>
          <p className="text-xs text-[#57534E]">Published destinations</p>
        </div>
        <div className="rounded-md bg-[#F2EFE9] p-4">
          <p className="font-mono text-2xl font-medium text-[#1C1917] tabular-nums">{pendingSubs}</p>
          <p className="text-xs text-[#57534E]">Pending destinations</p>
        </div>
        <div className="rounded-md bg-[#F2EFE9] p-4">
          <p className="font-mono text-2xl font-medium text-[#1C1917] tabular-nums">{pendingRevs}</p>
          <p className="text-xs text-[#57534E]">Pending reviews</p>
        </div>
        <div className="rounded-md bg-[#F2EFE9] p-4">
          <p className="font-mono text-2xl font-medium text-[#1C1917] tabular-nums">{pendingAlerts}</p>
          <p className="text-xs text-[#57534E]">Pending safety alerts</p>
        </div>
        {superAdminAllowed && (
          <div className="rounded-md bg-[#F2EFE9] p-4">
            <p className="font-mono text-2xl font-medium text-[#1C1917] tabular-nums">{pendingGovt}</p>
            <p className="text-xs text-[#57534E]">Govt admin requests</p>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-1 rounded-lg bg-[#F2EFE9] p-1">
        <button
          type="button"
          onClick={() => {
            setTab('submissions');
            setError('');
          }}
          className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
            tab === 'submissions' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
          }`}
        >
          Destinations ({visibleSubmissions.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('reviews');
            setError('');
          }}
          className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
            tab === 'reviews' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
          }`}
        >
          Reviews ({visibleReviews.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('safety');
            setError('');
          }}
          className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
            tab === 'safety' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
          }`}
        >
          Safety Advisories ({visibleAlerts.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('credits');
            setError('');
          }}
          className={`inline-flex items-center gap-1 rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
            tab === 'credits' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
          }`}
        >
          <Coins className="h-3.5 w-3.5" />
          Yathra Credits ({creditSubmissions.filter((s) => s.status === 'pending').length})
        </button>
        {superAdminAllowed && (
          <button
            type="button"
            onClick={() => {
              setTab('govt');
              setError('');
            }}
            className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'govt' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
            }`}
          >
            Govt Admin Accounts ({govtRequests.length})
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-md bg-[#8C2D2D]/10 px-3 py-2 text-xs text-[#8C2D2D]">
          {error}
        </p>
      )}

      {/* Destination Moderation */}
      {tab === 'submissions' && (
        <div className="mt-8 space-y-6">
          {visibleSubmissions.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#57534E]">
              No destination submissions fall within your assigned canonical state jurisdiction.
            </p>
          ) : (
            visibleSubmissions.map((sub) => {
              const isOwn = !canModerateOwnSubmission(user, sub.submittedById);
              return (
                <article key={sub.id} className="rounded-lg border border-[#E6E0D5] bg-white p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-[#57534E]">
                        {sub.district}, {sub.state} · {sub.region} · {sub.category} · Submitted by{' '}
                        {sub.submittedByName} ({formatDisplayTimestamp(sub.submittedAt)})
                      </p>
                      <h3 className="mt-1 font-serif text-2xl font-medium text-[#1C1917]">{sub.name}</h3>
                    </div>
                    <span className="font-mono text-xs font-medium text-[#1E3A5F]">
                      {sub.status}
                      {sub.publishedDestinationId ? ' (Published)' : ' (Unpublished)'}
                    </span>
                  </div>

                  <p className="mt-3 text-sm leading-relaxed text-[#292524]">{sub.description}</p>
                  <p className="mt-2 text-xs leading-relaxed text-[#57534E]">
                    <strong>Historical / Cultural Context:</strong> {sub.historicalContext || 'Not provided'}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                    <strong>Contributor Safety Notes (Unverified):</strong> {sub.safetyNotes || 'None'}
                  </p>
                  <dl className="mt-4 grid grid-cols-1 gap-2 border-y border-[#E6E0D5] py-3 text-xs text-[#57534E] sm:grid-cols-3">
                    <div>
                      <dt className="text-[#78716C]">GPS Coordinates</dt>
                      <dd className="font-mono text-[#1C1917] tabular-nums">
                        {sub.lat.toFixed(4)}°N, {sub.lon.toFixed(4)}°E
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#78716C]">Evidence / Media Status</dt>
                      <dd className="text-[#8A5A18]">
                        {sub.photoCount} photo metadata ({sub.photoLabel}) — not auto-authenticated
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#78716C]">Cited Sources</dt>
                      <dd className="text-[#1C1917]">{sub.references}</dd>
                    </div>
                  </dl>

                  {sub.history.length > 0 && (
                    <details className="mt-3 text-xs text-[#57534E]" open>
                      <summary className="cursor-pointer font-medium hover:text-[#1C1917]">
                        Moderation & Submission History ({sub.history.length})
                      </summary>
                      <ul className="mt-1.5 space-y-1 border-l border-[#DED8CC] pl-3">
                        {sub.history.map((h) => (
                          <li key={h.id}>
                            <strong>{h.status}</strong>: {h.note} ({h.actor},{' '}
                            {formatDisplayTimestamp(h.timestamp)})
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}

                  {isOwn && (
                    <p className="mt-3 rounded bg-[#ECE7DD] px-3 py-2 text-xs text-[#8A5A18]">
                      Self-approval is disabled: another authorized moderator must approve your own submission.
                    </p>
                  )}

                  <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={noteDrafts[sub.id] ?? ''}
                      onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [sub.id]: e.target.value }))}
                      placeholder="Moderation note (required for Reject / Request Changes)..."
                      aria-label={`Moderation note for ${sub.name}`}
                      className="flex-1 rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-xs"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isOwn || !canTransitionSubmissionStatus(sub.status, 'Approved').allowed}
                        onClick={() => handleSubAction(sub, 'Approved')}
                        className="inline-flex items-center gap-1 rounded-md bg-[#1B4D3E] px-3 py-2 text-xs font-medium text-[#FAF8F4] hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve Content
                      </button>
                      <button
                        type="button"
                        disabled={!canTransitionSubmissionStatus(sub.status, 'Changes Requested').allowed}
                        onClick={() => handleSubAction(sub, 'Changes Requested')}
                        className="rounded-md border border-[#D6CEBE] px-3 py-2 text-xs font-medium text-[#8A5A18] hover:bg-[#F2EFE9] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        Request Changes
                      </button>
                      <button
                        type="button"
                        disabled={!canTransitionSubmissionStatus(sub.status, 'Rejected').allowed}
                        onClick={() => handleSubAction(sub, 'Rejected')}
                        className="inline-flex items-center gap-1 rounded-md border border-[#D6CEBE] px-3 py-2 text-xs font-medium text-[#8C2D2D] hover:bg-[#F2EFE9] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <X className="h-3.5 w-3.5" />
                        {sub.publishedDestinationId ? 'Reject & Unpublish' : 'Reject'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Review Moderation (Jurisdiction-gated with immutable history) */}
      {tab === 'reviews' && (
        <div className="mt-8 space-y-4">
          {visibleReviews.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#57534E]">
              No reviews fall within your assigned canonical state jurisdiction.
            </p>
          ) : (
            visibleReviews.map((rev) => {
              const isOwnReview = rev.authorId === user.id;
              const destState = destStateMap.get(rev.destinationId) ?? 'Unknown state';
              const canApprove =
                !isOwnReview && canTransitionReviewStatus(rev.status, 'Approved').allowed;
              const canReject = canTransitionReviewStatus(rev.status, 'Rejected').allowed;
              return (
                <article key={rev.id} className="rounded-lg border border-[#E6E0D5] bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                        <MessageSquare className="h-3.5 w-3.5" />
                        <strong className="text-[#1C1917]">{rev.authorName}</strong>
                        <span>({rev.tier === 'verified' ? 'Verified Reviewer (Sim)' : 'Basic Reviewer'})</span>
                        <span>· {rev.destinationName} ({destState})</span>
                        <span>· {rev.rating}/5</span>
                        <span>· Visit date: {rev.visitDate} (self-reported)</span>
                      </p>
                      <p className="mt-2 text-sm text-[#292524]">{rev.comment}</p>
                      {rev.evidenceSummary && (
                        <p className="mt-1 text-xs text-[#8A5A18]">
                          {rev.evidenceStatus === 'moderator_reviewed'
                            ? 'Evidence reviewed by moderator – authenticity not independently verified: '
                            : 'Evidence submitted – authenticity not independently verified: '}
                          {rev.evidenceSummary}
                        </p>
                      )}
                    </div>
                    <span className="font-mono text-xs text-[#1E3A5F]">{rev.status}</span>
                  </div>

                  {rev.history && rev.history.length > 0 && (
                    <details className="mt-3 text-xs text-[#57534E]">
                      <summary className="cursor-pointer font-medium hover:text-[#1C1917]">
                        Moderation History ({rev.history.length})
                      </summary>
                      <ul className="mt-1.5 space-y-1 border-l border-[#DED8CC] pl-3">
                        {rev.history.map((h) => (
                          <li key={h.id}>
                            <strong>{h.previousStatus} → {h.newStatus}</strong>: {h.note} (
                            {h.moderatorName}, {h.moderatorRole}, {formatDisplayTimestamp(h.timestamp)})
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}

                  <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={reviewNoteDrafts[rev.id] ?? ''}
                      onChange={(e) =>
                        setReviewNoteDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))
                      }
                      placeholder="Moderation note (required if rejecting review)..."
                      aria-label={`Moderation reason for review by ${rev.authorName}`}
                      className="flex-1 rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-1.5 text-xs"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={!canApprove}
                        onClick={() => handleRevAction(rev, 'Approved')}
                        className="rounded-md bg-[#1B4D3E] px-3 py-1.5 text-xs font-medium text-[#FAF8F4] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        Approve Review
                      </button>
                      <button
                        type="button"
                        disabled={!canReject}
                        onClick={() => handleRevAction(rev, 'Rejected')}
                        className="rounded-md border border-[#D6CEBE] px-3 py-1.5 text-xs font-medium text-[#8C2D2D] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Safety Advisories (Jurisdiction-gated moderation) */}
      {tab === 'safety' && (
        <div className="mt-8 space-y-4">
          {visibleAlerts.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#57534E]">
              No safety advisories fall within your assigned canonical state jurisdiction.
            </p>
          ) : (
            visibleAlerts.map((alert) => {
              const expired = isAlertExpired(alert);
              const isOwnCommunityAlert =
                alert.sourceType !== 'official_demo' &&
                !canModerateOwnSubmission(user, alert.submittedById);
              return (
                <article key={alert.id} className="rounded-lg border border-[#E6E0D5] bg-white p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="flex flex-wrap items-center gap-1.5 text-xs text-[#8A5A18]">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>{alert.severity}</span>
                        <span>· {alert.destinationName} ({alert.state})</span>
                        <span>
                          ·{' '}
                          {alert.sourceType === 'sample'
                            ? 'Sample Demo Advisory'
                            : alert.sourceType === 'official_demo'
                              ? 'Moderator Notice (Demo — Not Official Govt)'
                              : 'Community Report (Unverified until Approved)'}
                        </span>
                      </p>
                      <p className="mt-1 font-serif text-lg font-medium text-[#1C1917]">{alert.title}</p>
                      <p className="text-sm text-[#57534E]">{alert.detail}</p>
                      <p className="mt-1 text-xs text-[#78716C]">
                        Submitted by: {alert.reportedBy} · {formatDisplayTimestamp(alert.reportedAt)}
                        {alert.expiresAt ? ` · Expires: ${formatDisplayTimestamp(alert.expiresAt)}` : ''}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-medium text-[#1E3A5F]">
                      {alert.status}
                      {expired ? ' (Expired)' : ''}
                    </span>
                  </div>

                  {alert.moderationHistory && alert.moderationHistory.length > 0 && (
                    <details className="mt-3 text-xs text-[#57534E]">
                      <summary className="cursor-pointer font-medium hover:text-[#1C1917]">
                        Moderation History ({alert.moderationHistory.length})
                      </summary>
                      <ul className="mt-1.5 space-y-1 border-l border-[#DED8CC] pl-3">
                        {alert.moderationHistory.map((h) => (
                          <li key={h.id}>
                            <strong>{h.previousStatus} → {h.newStatus}</strong>: {h.note} (
                            {h.moderatorName}, {h.moderatorRole}, {formatDisplayTimestamp(h.timestamp)})
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}

                  <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={alertNoteDrafts[alert.id] ?? ''}
                      onChange={(e) =>
                        setAlertNoteDrafts((prev) => ({ ...prev, [alert.id]: e.target.value }))
                      }
                      placeholder="Optional moderator note (required if rejecting)..."
                      aria-label={`Moderator note for alert ${alert.title}`}
                      className="flex-1 rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-1.5 text-xs"
                    />
                    <div className="flex flex-wrap gap-2">
                      {canTransitionAlertStatus(alert.status, 'Approved').allowed && (
                        <button
                          type="button"
                          disabled={isOwnCommunityAlert}
                          onClick={() => handleAlertAction(alert, 'Approved')}
                          className="rounded-md bg-[#1B4D3E] px-3 py-1.5 text-xs font-medium text-[#FAF8F4] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          {alert.sourceType === 'official_demo'
                            ? 'Approve Demo Notice'
                            : 'Approve as Community Alert'}
                        </button>
                      )}
                      {canTransitionAlertStatus(alert.status, 'Rejected').allowed && (
                        <button
                          type="button"
                          onClick={() => handleAlertAction(alert, 'Rejected')}
                          className="rounded-md border border-[#D6CEBE] px-3 py-1.5 text-xs font-medium text-[#8C2D2D]"
                        >
                          Reject
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteAlert(alert.id)}
                        className="rounded-md border border-[#D6CEBE] px-3 py-1.5 text-xs font-medium text-[#57534E] hover:bg-[#F2EFE9]"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Govt Admin Approvals (Super Admin Sandbox Only) */}
      {tab === 'govt' && superAdminAllowed && (
        <div className="mt-8 space-y-4">
          {govtRequests.map((req) => (
            <article key={req.id} className="rounded-lg border border-[#E6E0D5] bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-1.5 text-xs text-[#57534E]">
                    <Users className="h-3.5 w-3.5" />
                    {req.department} · Canonical Scope: <strong>{req.jurisdiction}</strong>
                  </p>
                  <h3 className="mt-1 font-serif text-xl font-medium text-[#1C1917]">
                    {req.applicantName}
                  </h3>
                  <p className="text-xs text-[#57534E]">
                    {req.designation} · {req.officialEmail} · {formatDisplayTimestamp(req.requestedAt)}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-[#78716C]">
                    Bound Account ID: {req.userId ?? 'Unlinked (applicant must register/sign in first)'}
                  </p>
                </div>
                <span className="font-mono text-xs font-medium text-[#1E3A5F]">{req.status}</span>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {req.status !== 'Approved' && (
                  <button
                    type="button"
                    disabled={!req.userId}
                    onClick={() => onUpdateGovtRequest(req.id, 'Approved')}
                    className="rounded-md bg-[#1B4D3E] px-3 py-1.5 text-xs font-medium text-[#FAF8F4] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Approve Govt Admin
                  </button>
                )}
                {req.status === 'Pending Approval' && (
                  <button
                    type="button"
                    onClick={() => onUpdateGovtRequest(req.id, 'Rejected')}
                    className="rounded-md border border-[#D6CEBE] px-3 py-1.5 text-xs font-medium text-[#8C2D2D]"
                  >
                    Reject Request
                  </button>
                )}
                {req.status === 'Approved' && (
                  <button
                    type="button"
                    onClick={() => onUpdateGovtRequest(req.id, 'Revoked')}
                    className="rounded-md border border-[#D6CEBE] px-3 py-1.5 text-xs font-medium text-[#8C2D2D]"
                  >
                    Revoke Access
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {tab === 'credits' && (
        <div className="mt-6 space-y-6">
          <div className="rounded-lg border border-[#E6E0D5] bg-white p-5">
            <h2 className="font-serif text-xl font-medium text-[#1C1917]">
              Contribution Credit Moderation &amp; Duplicate Review
            </h2>
            <p className="mt-1 text-xs text-[#57534E]">
              Approve useful contributor or traveller submissions to award configured Yathra Credits,
              or reject duplicates/low-quality entries with a reason. Self-approval is blocked.
            </p>

            {creditSubmissions.length === 0 ? (
              <p className="mt-4 rounded-md bg-[#FAF8F4] p-4 text-xs text-[#57534E]">
                No database-backed contribution submissions found in this environment.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {creditSubmissions.map((sub) => {
                  const previewCredits = DEFAULT_REWARD_CONFIGS[sub.contributionType]?.credits ?? 0;
                  const isOwn = sub.userId === user.id;
                  return (
                    <article
                      key={sub.id}
                      className="rounded-md border border-[#E6E0D5] bg-[#FAF8F4] p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] uppercase tracking-[0.1em] text-[#57534E]">
                            {sub.authorRole} · {sub.contributionType.replace(/_/g, ' ')}
                            {sub.state ? ` · ${sub.state}` : ''}
                          </span>
                          <h3 className="mt-0.5 font-serif text-lg font-medium text-[#1C1917]">
                            {sub.title}
                          </h3>
                          {sub.evidenceNotes && (
                            <p className="mt-1 text-xs text-[#57534E]">
                              Evidence: {sub.evidenceNotes}
                            </p>
                          )}
                        </div>
                        <div className="text-right text-xs">
                          <span className="font-mono font-semibold text-[#1E3A5F]">
                            {sub.status === 'pending'
                              ? `Preview: +${previewCredits} credits`
                              : sub.status === 'approved'
                                ? `Awarded: +${sub.creditsAwarded} credits`
                                : 'Rejected (0 credits)'}
                          </span>
                          <p className="mt-0.5 font-mono text-[11px] text-[#78716C] uppercase">
                            {sub.status}
                          </p>
                        </div>
                      </div>

                      {sub.status === 'pending' && onModerateCreditSubmission && (
                        <div className="mt-3 space-y-2 border-t border-[#E6E0D5] pt-3">
                          <input
                            type="text"
                            value={creditNoteDrafts[sub.id] ?? ''}
                            onChange={(e) =>
                              setCreditNoteDrafts((prev) => ({
                                ...prev,
                                [sub.id]: e.target.value,
                              }))
                            }
                            placeholder="Moderation note or duplicate/rejection reason (min 8 chars for reject)"
                            className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-1.5 text-xs"
                          />
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              disabled={isOwn || moderatingSubId === sub.id}
                              onClick={async () => {
                                if (moderatingSubId) return;
                                setModeratingSubId(sub.id);
                                try {
                                  const res = await onModerateCreditSubmission(
                                    sub.id,
                                    'approved',
                                    creditNoteDrafts[sub.id] ?? 'Approved after manual review.',
                                  );
                                  if (!res.ok) setError(res.error ?? 'Could not approve submission.');
                                  else setError('');
                                } finally {
                                  setModeratingSubId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-md bg-[#1B4D3E] px-3 py-1.5 text-xs font-medium text-[#FAF8F4] disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              <Check className="h-3.5 w-3.5" />
                              {moderatingSubId === sub.id
                                ? 'Approving…'
                                : `Approve (+${previewCredits} Credits)`}
                            </button>
                            <button
                              type="button"
                              disabled={moderatingSubId === sub.id}
                              onClick={async () => {
                                if (moderatingSubId) return;
                                const note = (creditNoteDrafts[sub.id] ?? '').trim();
                                if (note.length < 8) {
                                  setError(
                                    'Provide a clear rejection/duplicate reason (at least 8 characters).',
                                  );
                                  return;
                                }
                                setModeratingSubId(sub.id);
                                try {
                                  const res = await onModerateCreditSubmission(
                                    sub.id,
                                    'rejected',
                                    note,
                                  );
                                  if (!res.ok) setError(res.error ?? 'Could not reject submission.');
                                  else setError('');
                                } finally {
                                  setModeratingSubId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-md border border-[#8C2D2D]/40 px-3 py-1.5 text-xs font-medium text-[#8C2D2D] disabled:cursor-not-allowed disabled:opacity-45"
                            >
                              <X className="h-3.5 w-3.5" />
                              {moderatingSubId === sub.id
                                ? 'Rejecting…'
                                : 'Reject / Mark Duplicate'}
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-lg border border-[#E6E0D5] bg-white p-5">
            <h3 className="font-serif text-lg font-medium text-[#1C1917]">
              Credit Ledger Audit &amp; Reversals
            </h3>
            {creditTransactions.length === 0 ? (
              <p className="mt-3 text-xs text-[#57534E]">
                No database credit transactions recorded yet.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {creditTransactions.slice(0, 20).map((tx) => (
                  <div
                    key={tx.id}
                    className="flex flex-col gap-2 rounded-md border border-[#E6E0D5] p-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="font-medium text-[#1C1917]">{tx.description}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-[#78716C]">
                        {tx.txType} · User {tx.userId.slice(0, 8)}… ·{' '}
                        {formatDisplayTimestamp(tx.createdAt)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`font-mono font-semibold ${
                          tx.amount >= 0 ? 'text-[#1B4D3E]' : 'text-[#8C2D2D]'
                        }`}
                      >
                        {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                      </span>
                      {superAdminAllowed && tx.amount > 0 && onReverseCreditTransaction && (
                        <>
                          <input
                            type="text"
                            value={reversalDrafts[tx.id] ?? ''}
                            onChange={(e) =>
                              setReversalDrafts((prev) => ({
                                ...prev,
                                [tx.id]: e.target.value,
                              }))
                            }
                            placeholder="Reversal reason (min 8 chars)"
                            className="rounded border border-[#D6CEBE] px-2 py-1 text-[11px]"
                          />
                          <button
                            type="button"
                            disabled={reversingTxId === tx.id}
                            onClick={async () => {
                              if (reversingTxId) return;
                              const reason = (reversalDrafts[tx.id] ?? '').trim();
                              if (reason.length < 8) {
                                setError('Reversal reason must be at least 8 characters.');
                                return;
                              }
                              setReversingTxId(tx.id);
                              try {
                                const res = await onReverseCreditTransaction(tx.id, reason);
                                if (!res.ok) setError(res.error ?? 'Reversal failed.');
                                else setError('');
                              } finally {
                                setReversingTxId(null);
                              }
                            }}
                            className="rounded border border-[#8C2D2D]/40 px-2.5 py-1 text-[11px] font-medium text-[#8C2D2D] disabled:opacity-45"
                          >
                            {reversingTxId === tx.id ? 'Reversing…' : 'Reverse'}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
