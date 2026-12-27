import { X, CheckCircle2, ArrowRight, Lock } from 'lucide-react';
import type { RoleCategory, UserAccount, VerificationFlowKind } from '../types/rbac';
import { useModalBehavior } from '../hooks/useModalBehavior';

interface RoleHubModalProps {
  isOpen: boolean;
  user: UserAccount | null;
  onClose: () => void;
  onOpenRole: (role: RoleCategory) => void;
  onStartVerification: (flow: VerificationFlowKind) => void;
  onActivateBasicStudent: () => void;
  onActivateBasicReviewer: () => void;
}

export function RoleHubModal({
  isOpen,
  user,
  onClose,
  onOpenRole,
  onStartVerification,
  onActivateBasicStudent,
  onActivateBasicReviewer,
}: RoleHubModalProps) {
  useModalBehavior(Boolean(isOpen && user), onClose);

  if (!isOpen || !user) return null;

  const v = user.verifications;

  const cards = [
    {
      id: 'student' as RoleCategory,
      title: 'Students / Learners',
      status:
        user.roles.student === 'verified'
          ? 'Verified Student (Sim)'
          : user.roles.student === 'basic'
            ? 'Basic Student (Sim)'
            : 'Not active',
      unlocked: user.roles.student !== 'none',
      reused: [v.emailVerified ? 'Email check (sim)' : null].filter(Boolean) as string[],
      needed:
        user.roles.student === 'verified'
          ? 'Institutional badge unlocked (no Aadhaar/passport needed).'
          : user.roles.student === 'basic'
            ? 'Add institution name & student ID/email for Verified Student status.'
            : 'Complete simulated email verification to unlock Basic Student.',
      primaryActionLabel:
        user.roles.student === 'none'
          ? v.emailVerified
            ? 'Activate Basic Student'
            : 'Verify Email (Sim)'
          : user.roles.student === 'basic'
            ? 'Upgrade to Verified'
            : 'Open Dashboard',
      onAction: () => {
        onClose();
        if (user.roles.student === 'none') {
          if (v.emailVerified) onActivateBasicStudent();
          else onStartVerification('email_otp');
        } else if (user.roles.student === 'basic') {
          onStartVerification('student_institutional');
        } else {
          onOpenRole('student');
        }
      },
    },
    {
      id: 'traveller' as RoleCategory,
      title: 'Travellers / Visitors',
      status: user.roles.traveller === 'verified' ? 'Verified Visitor (Sim)' : 'General Visitor',
      unlocked: true,
      reused: [
        v.emailVerified ? 'Email check (sim)' : null,
        v.identityVerified ? 'Identity check (sim)' : null,
      ].filter(Boolean) as string[],
      needed:
        user.roles.traveller === 'verified'
          ? 'Verified visitor status active. Visit evidence required per review.'
          : 'Optional simulated Aadhaar (IN) or Passport (Foreign) check for Verified Visitor status.',
      primaryActionLabel:
        user.roles.traveller === 'verified' ? 'Open Dashboard' : 'Verify Visitor Identity',
      onAction: () => {
        onClose();
        if (user.roles.traveller === 'verified') onOpenRole('traveller');
        else onStartVerification('identity_visitor');
      },
    },
    {
      id: 'contributor' as RoleCategory,
      title: 'Destination Contributors',
      status: user.roles.contributor ? 'Verified Contributor (Sim)' : 'Locked',
      unlocked: user.roles.contributor,
      reused: [
        v.emailVerified ? 'Email check' : null,
        v.phoneVerified ? 'Phone check' : null,
        v.identityVerified ? 'Identity check' : null,
        v.faceAuthVerified ? 'Face auth (sim)' : null,
      ].filter(Boolean) as string[],
      needed: user.roles.contributor
        ? 'Submissions always enter admin moderation before public listing.'
        : 'Requires email, phone, identity & simulated face check before unlocking.',
      primaryActionLabel: user.roles.contributor ? 'Open Dashboard' : 'Complete Verification',
      onAction: () => {
        onClose();
        if (user.roles.contributor) onOpenRole('contributor');
        else onStartVerification('contributor_face_auth');
      },
    },
    {
      id: 'reviewer' as RoleCategory,
      title: 'Reviewers / Verifiers',
      status:
        user.roles.reviewer === 'verified'
          ? 'Verified Reviewer (Sim)'
          : user.roles.reviewer === 'basic'
            ? 'Basic Reviewer (Sim)'
            : 'Locked',
      unlocked: user.roles.reviewer !== 'none',
      reused: [
        v.emailVerified ? 'Email check' : null,
        v.phoneVerified ? 'Phone check' : null,
        v.identityVerified ? 'Identity check' : null,
      ].filter(Boolean) as string[],
      needed:
        user.roles.reviewer === 'verified'
          ? 'Visit evidence & moderation still required per review.'
          : user.roles.reviewer === 'basic'
            ? 'Identity + visit evidence unlocks Verified Reviewer.'
            : 'Verify phone OTP (simulated) to unlock Basic Reviewer.',
      primaryActionLabel:
        user.roles.reviewer === 'none'
          ? v.phoneVerified
            ? 'Activate Basic Reviewer'
            : 'Verify Phone (Sim)'
          : user.roles.reviewer === 'basic'
            ? 'Upgrade to Verified'
            : 'Open Dashboard',
      onAction: () => {
        onClose();
        if (user.roles.reviewer === 'none') {
          if (v.phoneVerified) onActivateBasicReviewer();
          else onStartVerification('phone_otp');
        } else if (user.roles.reviewer === 'basic') {
          onStartVerification('reviewer_verified');
        } else {
          onOpenRole('reviewer');
        }
      },
    },
    {
      id: 'admin' as RoleCategory,
      title: 'Admins / Moderators',
      status:
        user.roles.admin === 'super_admin'
          ? 'Super Admin (Prototype)'
          : user.roles.admin === 'govt_admin'
            ? 'Approved Govt Admin'
            : user.roles.admin === 'govt_pending'
              ? 'Pending Super Admin Approval'
              : 'Restricted',
      unlocked: user.roles.admin === 'super_admin' || user.roles.admin === 'govt_admin',
      reused: [],
      needed:
        'Government / Tourism Admin accounts require official authority verification and Super Admin approval.',
      primaryActionLabel:
        user.roles.admin === 'super_admin' || user.roles.admin === 'govt_admin'
          ? 'Open Admin Panel'
          : user.roles.admin === 'govt_pending'
            ? 'Approval Pending'
            : 'Request Govt Admin Role',
      onAction: () => {
        onClose();
        if (user.roles.admin === 'super_admin' || user.roles.admin === 'govt_admin') {
          onOpenRole('admin');
        } else if (user.roles.admin !== 'govt_pending') {
          onStartVerification('govt_admin_request');
        }
      },
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Explore more roles"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-lg bg-[#FAF8F4] p-6 text-[#1C1917] shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E6E0D5] pb-4">
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-[#57534E]">
              Single Account · {user.name}
            </p>
            <h2 className="mt-1 font-serif text-2xl font-medium text-[#1C1917]">
              Explore More Roles & Additional Access
            </h2>
            <p className="mt-1 text-sm text-[#57534E]">
              Completed simulated verifications are reused automatically across roles.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close roles modal"
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#57534E] hover:bg-[#F2EFE9]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {cards.map((card) => (
            <div
              key={card.id}
              className="flex flex-col justify-between rounded-lg border border-[#E6E0D5] bg-white p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-serif text-lg font-medium text-[#1C1917]">{card.title}</h3>
                  {card.unlocked ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1B4D3E]" />
                  ) : (
                    <Lock className="h-4 w-4 shrink-0 text-[#78716C]" />
                  )}
                </div>
                <p className="mt-1 font-mono text-xs text-[#1E3A5F]">{card.status}</p>
                {card.reused.length > 0 && (
                  <p className="mt-2 text-xs text-[#1B4D3E]">
                    Reused: {card.reused.join(' · ')}
                  </p>
                )}
                <p className="mt-2 text-xs leading-relaxed text-[#57534E]">{card.needed}</p>
              </div>
              <button
                type="button"
                disabled={card.id === 'admin' && user.roles.admin === 'govt_pending'}
                onClick={card.onAction}
                className="mt-4 inline-flex w-full items-center justify-between rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3.5 py-2 text-xs font-medium text-[#1C1917] transition-colors hover:bg-[#F2EFE9] disabled:opacity-60"
              >
                <span>{card.primaryActionLabel}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
