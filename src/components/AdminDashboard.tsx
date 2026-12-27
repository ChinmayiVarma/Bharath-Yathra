import { useState } from 'react';
import { ShieldCheck, Check, X, AlertTriangle, Users, MessageSquare, RotateCcw } from 'lucide-react';
import type { SafetyAlert } from '../types';
import type {
  DestinationSubmission,
  GovtAdminRequest,
  ReviewSubmission,
  SubmissionStatus,
  UserAccount,
} from '../types/rbac';
import { canManageGovtAdmins, canModerateDestination } from '../utils/permissions';

interface AdminDashboardProps {
  user: UserAccount;
  submissions: DestinationSubmission[];
  reviews: ReviewSubmission[];
  alerts: SafetyAlert[];
  govtRequests: GovtAdminRequest[];
  onModerateSubmission: (id: string, status: SubmissionStatus, note: string) => void;
  onModerateReview: (id: string, status: SubmissionStatus, note?: string) => void;
  onDeleteAlert: (id: string) => void;
  onUpdateGovtRequest: (id: string, status: GovtAdminRequest['status']) => void;
  onRequestResetData: () => void;
}

type AdminTab = 'submissions' | 'reviews' | 'safety' | 'govt';

export function AdminDashboard({
  user,
  submissions,
  reviews,
  alerts,
  govtRequests,
  onModerateSubmission,
  onModerateReview,
  onDeleteAlert,
  onUpdateGovtRequest,
  onRequestResetData,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('submissions');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [reviewNoteDrafts, setReviewNoteDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  const superAdminAllowed = canManageGovtAdmins(user);
  const pendingSubs = submissions.filter((s) => s.status === 'Pending Review').length;
  const pendingRevs = reviews.filter((r) => r.status === 'Pending Review').length;
  const pendingGovt = govtRequests.filter((g) => g.status === 'Pending Approval').length;

  const visibleSubmissions = submissions.filter(
    (s) => superAdminAllowed || canModerateDestination(user, s.state),
  );

  const handleSubAction = (sub: DestinationSubmission, status: SubmissionStatus) => {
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
    const note = (reviewNoteDrafts[rev.id] ?? '').trim();
    if (status === 'Rejected' && note.length < 8) {
      setError('Provide a clear reason (at least 8 characters) when rejecting a review.');
      return;
    }
    setError('');
    onModerateReview(rev.id, status, note || undefined);
  };

  return (
    <section className="mx-auto max-w-6xl px-6 py-10 sm:px-8">
      <div className="flex flex-col gap-4 border-b border-[#E6E0D5] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#1E3A5F]">
            <ShieldCheck className="h-4 w-4" />
            <span className="font-medium">
              {superAdminAllowed
                ? 'Super Admin / Project Owner — Full Prototype Access'
                : `Approved Govt Admin — Scope: ${user.govtJurisdiction ?? 'Assigned Region'}`}
            </span>
          </div>
          <h1 className="mt-2 font-serif text-3xl font-medium text-[#1C1917] sm:text-4xl">
            Moderation & Governance Console
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#57534E]">
            Frontend moderation simulation only — real deployments must enforce these checks on the
            server. Approving destination content never auto-verifies site safety.
          </p>
        </div>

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

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-md bg-[#F2EFE9] p-4">
          <p className="font-mono text-2xl font-medium text-[#1C1917] tabular-nums">{pendingSubs}</p>
          <p className="text-xs text-[#57534E]">Pending destinations</p>
        </div>
        <div className="rounded-md bg-[#F2EFE9] p-4">
          <p className="font-mono text-2xl font-medium text-[#1C1917] tabular-nums">{pendingRevs}</p>
          <p className="text-xs text-[#57534E]">Pending reviews</p>
        </div>
        <div className="rounded-md bg-[#F2EFE9] p-4">
          <p className="font-mono text-2xl font-medium text-[#1C1917] tabular-nums">{alerts.length}</p>
          <p className="text-xs text-[#57534E]">Active advisories</p>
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
          Reviews ({reviews.length})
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
          Safety Advisories ({alerts.length})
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
              No destination submissions fall within your assigned jurisdiction.
            </p>
          ) : (
            visibleSubmissions.map((sub) => (
              <article key={sub.id} className="rounded-lg border border-[#E6E0D5] bg-white p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-[#57534E]">
                      {sub.district}, {sub.state} · {sub.region} · {sub.category} · Submitted by{' '}
                      {sub.submittedByName} ({sub.submittedAt})
                    </p>
                    <h3 className="mt-1 font-serif text-2xl font-medium text-[#1C1917]">{sub.name}</h3>
                  </div>
                  <span className="font-mono text-xs font-medium text-[#1E3A5F]">{sub.status}</span>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-[#292524]">{sub.description}</p>
                <dl className="mt-4 grid grid-cols-1 gap-2 border-y border-[#E6E0D5] py-3 text-xs text-[#57534E] sm:grid-cols-3">
                  <div>
                    <dt className="text-[#78716C]">GPS Coordinates</dt>
                    <dd className="font-mono text-[#1C1917] tabular-nums">
                      {sub.lat.toFixed(4)}°N, {sub.lon.toFixed(4)}°E
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#78716C]">Media Status</dt>
                    <dd className="text-[#8A5A18]">
                      {sub.photoCount} photo metadata — not auto-authenticated
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#78716C]">Sources</dt>
                    <dd className="text-[#1C1917]">{sub.references}</dd>
                  </div>
                </dl>

                {sub.history.length > 0 && (
                  <details className="mt-3 text-xs text-[#57534E]">
                    <summary className="cursor-pointer font-medium hover:text-[#1C1917]">
                      Submission History ({sub.history.length})
                    </summary>
                    <ul className="mt-1.5 space-y-1 border-l border-[#DED8CC] pl-3">
                      {sub.history.map((h) => (
                        <li key={h.id}>
                          <strong>{h.status}</strong>: {h.note} ({h.actor}, {h.timestamp})
                        </li>
                      ))}
                    </ul>
                  </details>
                )}

                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                  <input
                    type="text"
                    value={noteDrafts[sub.id] ?? ''}
                    onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [sub.id]: e.target.value }))}
                    placeholder="Moderation note (required for Reject / Request Changes)..."
                    className="flex-1 rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-xs"
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSubAction(sub, 'Approved')}
                      className="inline-flex items-center gap-1 rounded-md bg-[#1B4D3E] px-3 py-2 text-xs font-medium text-[#FAF8F4] hover:opacity-90"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve Content
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSubAction(sub, 'Changes Requested')}
                      className="rounded-md border border-[#D6CEBE] px-3 py-2 text-xs font-medium text-[#8A5A18] hover:bg-[#F2EFE9]"
                    >
                      Request Changes
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSubAction(sub, 'Rejected')}
                      className="inline-flex items-center gap-1 rounded-md border border-[#D6CEBE] px-3 py-2 text-xs font-medium text-[#8C2D2D] hover:bg-[#F2EFE9]"
                    >
                      <X className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {/* Review Moderation */}
      {tab === 'reviews' && (
        <div className="mt-8 space-y-4">
          {reviews.map((rev) => (
            <article key={rev.id} className="rounded-lg border border-[#E6E0D5] bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                    <MessageSquare className="h-3.5 w-3.5" />
                    <strong className="text-[#1C1917]">{rev.authorName}</strong>
                    <span>({rev.tier === 'verified' ? 'Verified Reviewer' : 'Basic Reviewer'})</span>
                    <span>· {rev.destinationName}</span>
                  </p>
                  <p className="mt-2 text-sm text-[#292524]">{rev.comment}</p>
                  {rev.evidenceSummary && (
                    <p className="mt-1 text-xs text-[#8A5A18]">
                      Evidence (pending manual check): {rev.evidenceSummary}
                    </p>
                  )}
                </div>
                <span className="font-mono text-xs text-[#1E3A5F]">{rev.status}</span>
              </div>
              <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={reviewNoteDrafts[rev.id] ?? ''}
                  onChange={(e) =>
                    setReviewNoteDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))
                  }
                  placeholder="Reason if rejecting review..."
                  className="flex-1 rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-1.5 text-xs"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleRevAction(rev, 'Approved')}
                    className="rounded-md bg-[#1B4D3E] px-3 py-1.5 text-xs font-medium text-[#FAF8F4]"
                  >
                    Approve Review
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRevAction(rev, 'Rejected')}
                    className="rounded-md border border-[#D6CEBE] px-3 py-1.5 text-xs font-medium text-[#8C2D2D]"
                  >
                    Reject
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Safety Advisories */}
      {tab === 'safety' && (
        <div className="mt-8 divide-y divide-[#E6E0D5] border-y border-[#E6E0D5]">
          {alerts.map((alert) => (
            <div key={alert.id} className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center">
              <div>
                <p className="flex items-center gap-1.5 text-xs text-[#8A5A18]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {alert.severity} · {alert.destinationName} · {alert.reportedAt}
                </p>
                <p className="mt-1 font-serif text-lg font-medium text-[#1C1917]">{alert.title}</p>
                <p className="text-sm text-[#57534E]">{alert.detail}</p>
              </div>
              <button
                type="button"
                onClick={() => onDeleteAlert(alert.id)}
                className="shrink-0 rounded-md border border-[#D6CEBE] px-3 py-1.5 text-xs font-medium text-[#8C2D2D] hover:bg-[#F2EFE9]"
              >
                Resolve & Remove
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Govt Admin Approvals (Super Admin Only) */}
      {tab === 'govt' && superAdminAllowed && (
        <div className="mt-8 space-y-4">
          {govtRequests.map((req) => (
            <article key={req.id} className="rounded-lg border border-[#E6E0D5] bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-1.5 text-xs text-[#57534E]">
                    <Users className="h-3.5 w-3.5" />
                    {req.department} · Scope: {req.jurisdiction}
                  </p>
                  <h3 className="mt-1 font-serif text-xl font-medium text-[#1C1917]">
                    {req.applicantName}
                  </h3>
                  <p className="text-xs text-[#57534E]">
                    {req.designation} · {req.officialEmail} · {req.requestedAt}
                  </p>
                </div>
                <span className="font-mono text-xs font-medium text-[#1E3A5F]">{req.status}</span>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {req.status !== 'Approved' && (
                  <button
                    type="button"
                    onClick={() => onUpdateGovtRequest(req.id, 'Approved')}
                    className="rounded-md bg-[#1B4D3E] px-3 py-1.5 text-xs font-medium text-[#FAF8F4]"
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
    </section>
  );
}
