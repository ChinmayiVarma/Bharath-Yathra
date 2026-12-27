import { useState } from 'react';
import { ShieldCheck, Check, X, AlertTriangle, Users, MessageSquare } from 'lucide-react';
import type { SafetyAlert } from '../types';
import type {
  DestinationSubmission,
  GovtAdminRequest,
  ReviewSubmission,
  SubmissionStatus,
  UserAccount,
} from '../types/rbac';

interface AdminDashboardProps {
  user: UserAccount;
  submissions: DestinationSubmission[];
  reviews: ReviewSubmission[];
  alerts: SafetyAlert[];
  govtRequests: GovtAdminRequest[];
  onModerateSubmission: (id: string, status: SubmissionStatus, note?: string) => void;
  onModerateReview: (id: string, status: SubmissionStatus) => void;
  onDeleteAlert: (id: string) => void;
  onUpdateGovtRequest: (id: string, status: GovtAdminRequest['status']) => void;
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
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('submissions');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const isSuperAdmin = user.roles.admin === 'super_admin';
  const pendingSubs = submissions.filter((s) => s.status === 'Pending Review').length;
  const pendingRevs = reviews.filter((r) => r.status === 'Pending Review').length;
  const pendingGovt = govtRequests.filter((g) => g.status === 'Pending Approval').length;

  return (
    <section className="mx-auto max-w-6xl px-6 py-10 sm:px-8">
      <div className="border-b border-[#E6E0D5] pb-6">
        <div className="flex items-center gap-2 text-xs text-[#1E3A5F]">
          <ShieldCheck className="h-4 w-4" />
          <span className="font-medium">
            {isSuperAdmin
              ? 'Super Admin / Project Owner — Full Control'
              : 'Approved Government / Tourism Admin'}
          </span>
        </div>
        <h1 className="mt-2 font-serif text-3xl font-medium text-[#1C1917] sm:text-4xl">
          Moderation & Governance Console
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#57534E]">
          Review destination submissions, moderate visitor reviews, manage field safety updates,
          {isSuperAdmin ? ' and approve or revoke Government / Tourism Admin accounts.' : ' within your assigned tourism jurisdiction.'}
        </p>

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
            <p className="text-xs text-[#57534E]">Active safety alerts</p>
          </div>
          {isSuperAdmin && (
            <div className="rounded-md bg-[#F2EFE9] p-4">
              <p className="font-mono text-2xl font-medium text-[#1C1917] tabular-nums">{pendingGovt}</p>
              <p className="text-xs text-[#57534E]">Govt admin requests</p>
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-1 rounded-lg bg-[#F2EFE9] p-1">
        <button
          type="button"
          onClick={() => setTab('submissions')}
          className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
            tab === 'submissions' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
          }`}
        >
          Destinations ({submissions.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('reviews')}
          className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
            tab === 'reviews' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
          }`}
        >
          Reviews ({reviews.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('safety')}
          className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
            tab === 'safety' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
          }`}
        >
          Safety Updates ({alerts.length})
        </button>
        {isSuperAdmin && (
          <button
            type="button"
            onClick={() => setTab('govt')}
            className={`rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'govt' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
            }`}
          >
            Govt Admin Accounts ({govtRequests.length})
          </button>
        )}
      </div>

      {/* Destination Moderation */}
      {tab === 'submissions' && (
        <div className="mt-8 space-y-6">
          {submissions.map((sub) => (
            <article key={sub.id} className="rounded-lg border border-[#E6E0D5] bg-white p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs text-[#57534E]">
                    {sub.state} · {sub.region} · {sub.category} · Submitted by {sub.submittedByName} ({sub.submittedAt})
                  </p>
                  <h3 className="mt-1 font-serif text-2xl font-medium text-[#1C1917]">{sub.name}</h3>
                </div>
                <span className="font-mono text-xs font-medium text-[#1E3A5F]">{sub.status}</span>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-[#292524]">{sub.description}</p>
              <dl className="mt-4 grid grid-cols-1 gap-2 border-y border-[#E6E0D5] py-3 text-xs text-[#57534E] sm:grid-cols-3">
                <div>
                  <dt className="text-[#78716C]">Coordinates</dt>
                  <dd className="font-mono text-[#1C1917] tabular-nums">
                    {sub.lat.toFixed(4)}°N, {sub.lon.toFixed(4)}°E
                  </dd>
                </div>
                <div>
                  <dt className="text-[#78716C]">Original Photos</dt>
                  <dd className="text-[#1C1917]">{sub.photoCount} · {sub.photoLabel}</dd>
                </div>
                <div>
                  <dt className="text-[#78716C]">Sources</dt>
                  <dd className="text-[#1C1917]">{sub.references}</dd>
                </div>
              </dl>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={noteDrafts[sub.id] ?? sub.moderatorNote ?? ''}
                  onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [sub.id]: e.target.value }))}
                  placeholder="Optional moderation feedback note..."
                  className="flex-1 rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3 py-2 text-xs"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onModerateSubmission(sub.id, 'Approved', noteDrafts[sub.id])}
                    className="inline-flex items-center gap-1 rounded-md bg-[#1B4D3E] px-3 py-2 text-xs font-medium text-[#FAF8F4] hover:opacity-90"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve & Publish
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onModerateSubmission(
                        sub.id,
                        'Changes Requested',
                        noteDrafts[sub.id] || 'Please add stronger supporting references.',
                      )
                    }
                    className="rounded-md border border-[#D6CEBE] px-3 py-2 text-xs font-medium text-[#8A5A18] hover:bg-[#F2EFE9]"
                  >
                    Request Changes
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onModerateSubmission(
                        sub.id,
                        'Rejected',
                        noteDrafts[sub.id] || 'Submission did not meet verification standards.',
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-[#D6CEBE] px-3 py-2 text-xs font-medium text-[#8C2D2D] hover:bg-[#F2EFE9]"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reject
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Review Moderation */}
      {tab === 'reviews' && (
        <div className="mt-8 space-y-4">
          {reviews.map((rev) => (
            <article key={rev.id} className="rounded-lg border border-[#E6E0D5] bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="flex items-center gap-2 text-xs text-[#57534E]">
                    <MessageSquare className="h-3.5 w-3.5" />
                    <strong className="text-[#1C1917]">{rev.authorName}</strong>
                    <span>({rev.tier === 'verified' ? 'Verified Reviewer' : 'Basic Reviewer'})</span>
                    <span>· {rev.destinationName}</span>
                  </p>
                  <p className="mt-2 text-sm text-[#292524]">{rev.comment}</p>
                  {rev.evidenceSummary && (
                    <p className="mt-1 text-xs text-[#1B4D3E]">Evidence: {rev.evidenceSummary}</p>
                  )}
                </div>
                <span className="font-mono text-xs text-[#1E3A5F]">{rev.status}</span>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onModerateReview(rev.id, 'Approved')}
                  className="rounded-md bg-[#1B4D3E] px-3 py-1.5 text-xs font-medium text-[#FAF8F4]"
                >
                  Approve Review
                </button>
                <button
                  type="button"
                  onClick={() => onModerateReview(rev.id, 'Rejected')}
                  className="rounded-md border border-[#D6CEBE] px-3 py-1.5 text-xs font-medium text-[#8C2D2D]"
                >
                  Reject
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Safety Management */}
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
      {tab === 'govt' && isSuperAdmin && (
        <div className="mt-8 space-y-4">
          {govtRequests.map((req) => (
            <article key={req.id} className="rounded-lg border border-[#E6E0D5] bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-1.5 text-xs text-[#57534E]">
                    <Users className="h-3.5 w-3.5" />
                    {req.department} · {req.jurisdiction}
                  </p>
                  <h3 className="mt-1 font-serif text-xl font-medium text-[#1C1917]">
                    {req.applicantName}
                  </h3>
                  <p className="text-xs text-[#57534E]">
                    {req.designation} · {req.officialEmail} · Requested {req.requestedAt}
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
