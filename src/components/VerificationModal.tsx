import { useEffect, useState } from 'react';
import { X, Loader2, CheckCircle2, ShieldAlert, Info } from 'lucide-react';
import type { UserAccount, VerificationFlowKind } from '../types/rbac';
import {
  DEMO_EMAIL_OTP,
  DEMO_PHONE_OTP,
  simulateEmailOtpVerification,
  simulateFaceAuthVerification,
  simulateIdentityVerification,
  simulatePhoneOtpVerification,
  simulateStudentVerification,
} from '../services/verificationService';

interface VerificationModalProps {
  flow: VerificationFlowKind | null;
  user: UserAccount | null;
  onClose: () => void;
  onApplyVerification: (updater: (user: UserAccount) => UserAccount, nextRole?: 'student' | 'traveller' | 'contributor' | 'reviewer') => void;
  onRequestGovtAdmin: (details: {
    name: string;
    officialEmail: string;
    department: string;
    designation: string;
    jurisdiction: string;
  }) => void;
}

export function VerificationModal({
  flow,
  user,
  onClose,
  onApplyVerification,
  onRequestGovtAdmin,
}: VerificationModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Inputs
  const [otp, setOtp] = useState('');
  const [phone, setPhone] = useState(user?.phone ?? '+91 98480 12345');
  const [institution, setInstitution] = useState('');
  const [studentIdOrEmail, setStudentIdOrEmail] = useState('');
  const [identityMethod, setIdentityMethod] = useState<'aadhaar_face_sim' | 'passport_sim'>(
    'aadhaar_face_sim',
  );
  const [consent, setConsent] = useState(false);
  const [evidenceNote, setEvidenceNote] = useState('');
  const [department, setDepartment] = useState('');
  const [designation, setDesignation] = useState('');
  const [jurisdiction, setJurisdiction] = useState('');

  useEffect(() => {
    setError('');
    setSuccessMsg('');
    setOtp('');
    setConsent(false);
    setPhone(user?.phone ?? '+91 98480 12345');
  }, [flow, user]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (flow) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [flow, onClose]);

  if (!flow || !user) return null;

  const handleEmailVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const res = await simulateEmailOtpVerification(user.email, otp);
    setLoading(false);
    if (!res.success) return setError(res.message);
    onApplyVerification((u) => ({
      ...u,
      verifications: { ...u.verifications, emailVerified: true, emailVerifiedAt: res.completedAt },
    }));
    setSuccessMsg(`${res.message} Reference: ${res.referenceId}`);
  };

  const handlePhoneVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const res = await simulatePhoneOtpVerification(phone, otp);
    setLoading(false);
    if (!res.success) return setError(res.message);
    onApplyVerification((u) => ({
      ...u,
      phone: phone.trim(),
      roles: {
        ...u.roles,
        reviewer: u.roles.reviewer === 'none' ? 'basic' : u.roles.reviewer,
      },
      verifications: { ...u.verifications, phoneVerified: true, phoneVerifiedAt: res.completedAt },
    }));
    setSuccessMsg(`${res.message} Reference: ${res.referenceId}`);
  };

  const handleStudentVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const res = await simulateStudentVerification(institution, studentIdOrEmail);
    setLoading(false);
    if (!res.success) return setError(res.message);
    onApplyVerification(
      (u) => ({
        ...u,
        roles: { ...u.roles, student: 'verified' },
        verifications: {
          ...u.verifications,
          studentInstitutionalVerified: true,
          studentInstitution: institution.trim(),
          studentRef: res.referenceId,
        },
      }),
      'student',
    );
    setSuccessMsg(`Verified Student badge unlocked automatically. Ref: ${res.referenceId}`);
  };

  const handleVisitorIdentity = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const res = await simulateIdentityVerification(identityMethod, consent);
    setLoading(false);
    if (!res.success) return setError(res.message);
    onApplyVerification(
      (u) => ({
        ...u,
        roles: { ...u.roles, traveller: 'verified' },
        verifications: {
          ...u.verifications,
          identityVerified: true,
          identityMethod,
          identityRef: res.referenceId,
          identityVerifiedAt: res.completedAt,
        },
      }),
      'traveller',
    );
    setSuccessMsg(`Verified Visitor badge unlocked automatically. Ref: ${res.referenceId}`);
  };

  const handleContributorFaceAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    // Simulate remaining prerequisites cleanly while reusing completed verifications
    let phoneRefDate = user.verifications.phoneVerifiedAt;
    let idRef = user.verifications.identityRef;
    let idDate = user.verifications.identityVerifiedAt;

    if (!user.verifications.phoneVerified) {
      const pRes = await simulatePhoneOtpVerification(phone, DEMO_PHONE_OTP);
      phoneRefDate = pRes.completedAt;
    }
    if (!user.verifications.identityVerified) {
      const iRes = await simulateIdentityVerification(identityMethod, consent);
      if (!iRes.success) {
        setLoading(false);
        return setError(iRes.message);
      }
      idRef = iRes.referenceId;
      idDate = iRes.completedAt;
    }

    const fRes = await simulateFaceAuthVerification(consent);
    setLoading(false);
    if (!fRes.success) return setError(fRes.message);

    onApplyVerification(
      (u) => ({
        ...u,
        phone: u.phone || phone.trim(),
        roles: {
          ...u.roles,
          traveller: 'verified',
          contributor: true,
          reviewer: u.roles.reviewer === 'none' ? 'basic' : u.roles.reviewer,
        },
        verifications: {
          ...u.verifications,
          emailVerified: true,
          phoneVerified: true,
          phoneVerifiedAt: phoneRefDate ?? fRes.completedAt,
          identityVerified: true,
          identityMethod: u.verifications.identityMethod ?? identityMethod,
          identityRef: idRef,
          identityVerifiedAt: idDate ?? fRes.completedAt,
          faceAuthVerified: true,
          faceAuthRef: fRes.referenceId,
          faceAuthVerifiedAt: fRes.completedAt,
        },
      }),
      'contributor',
    );
    setSuccessMsg(
      `Simulated verification passed (${fRes.referenceId}). Destination Contributor access is now unlocked automatically. New destinations still require admin moderation.`,
    );
  };

  const handleReviewerVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    if (!evidenceNote.trim()) {
      setLoading(false);
      return setError('Describe your initial visit evidence (e.g., ticket ref or dated geotagged photo).');
    }
    const res = user.verifications.identityVerified
      ? {
          success: true,
          referenceId: user.verifications.identityRef ?? 'SIM-REUSED',
          message: 'Existing identity verification reused.',
          completedAt: user.verifications.identityVerifiedAt ?? 'Today',
        }
      : await simulateIdentityVerification(identityMethod, consent);

    setLoading(false);
    if (!res.success) return setError(res.message);

    onApplyVerification(
      (u) => ({
        ...u,
        roles: {
          ...u.roles,
          traveller: 'verified',
          reviewer: 'verified',
        },
        verifications: {
          ...u.verifications,
          phoneVerified: true,
          identityVerified: true,
          identityMethod: u.verifications.identityMethod ?? identityMethod,
          identityRef: res.referenceId,
          identityVerifiedAt: res.completedAt,
          visitEvidenceCount: u.verifications.visitEvidenceCount + 1,
        },
      }),
      'reviewer',
    );
    setSuccessMsg(`Verified Reviewer badge unlocked (Ref: ${res.referenceId}). Individual reviews remain subject to moderation.`);
  };

  const handleGovtRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!department.trim() || !designation.trim()) {
      return setError('Please provide your official department and designation.');
    }
    onRequestGovtAdmin({
      name: user.name,
      officialEmail: user.email,
      department: department.trim(),
      designation: designation.trim(),
      jurisdiction: jurisdiction.trim() || 'Regional Tourism Zone',
    });
    setSuccessMsg(
      'Government / Tourism Admin request submitted. It requires Super Admin approval before admin permissions unlock.',
    );
  };

  const TITLES: Record<VerificationFlowKind, string> = {
    email_otp: 'Verify Email Address',
    phone_otp: 'Verify Phone Number',
    student_institutional: 'Upgrade to Verified Student',
    identity_visitor: 'Verified Visitor Identity Check',
    contributor_face_auth: 'Destination Contributor Verification',
    reviewer_verified: 'Upgrade to Verified Reviewer',
    govt_admin_request: 'Government / Tourism Admin Request',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={TITLES[flow]}
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg bg-[#FAF8F4] p-6 text-[#1C1917] shadow-2xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E6E0D5] pb-4">
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-[#8A5A18]">
              Simulated Prototype Verification
            </p>
            <h2 className="mt-1 font-serif text-2xl font-medium text-[#1C1917]">{TITLES[flow]}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close verification modal"
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#57534E] hover:bg-[#F2EFE9]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Honest Prototype Disclaimer */}
        <div className="mt-4 flex items-start gap-2.5 rounded-md bg-[#F2EFE9] p-3 text-xs leading-relaxed text-[#57534E]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A5F]" />
          <p>
            <strong>Simulated flow only:</strong> No real UIDAI Aadhaar, Passport, or SMS API is
            connected. Do not enter real Aadhaar numbers, passport details, or biometric data.
          </p>
        </div>

        {error && (
          <p className="mt-4 rounded-md bg-[#8C2D2D]/10 px-3 py-2 text-xs text-[#8C2D2D]">{error}</p>
        )}

        {successMsg ? (
          <div className="mt-6 space-y-4">
            <div className="flex items-start gap-3 rounded-md bg-[#1B4D3E]/10 p-4 text-sm text-[#1B4D3E]">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
              <p>{successMsg}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4]"
            >
              Continue to Dashboard
            </button>
          </div>
        ) : (
          <div className="mt-5">
            {flow === 'email_otp' && (
              <form onSubmit={handleEmailVerify} className="space-y-4">
                <p className="text-sm text-[#57534E]">
                  Demo OTP for <strong>{user.email}</strong>:{' '}
                  <code className="font-mono font-semibold text-[#1C1917]">{DEMO_EMAIL_OTP}</code>
                </p>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder={DEMO_EMAIL_OTP}
                  className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-center font-mono text-lg tracking-[0.2em]"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4]"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Verify Email
                </button>
              </form>
            )}

            {flow === 'phone_otp' && (
              <form onSubmit={handlePhoneVerify} className="space-y-4">
                <label className="block text-sm">
                  <span className="font-medium text-[#1C1917]">Phone Number</span>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-sm"
                  />
                </label>
                <p className="text-xs text-[#57534E]">
                  Demo SMS OTP:{' '}
                  <code className="font-mono font-semibold text-[#1C1917]">{DEMO_PHONE_OTP}</code>
                </p>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder={DEMO_PHONE_OTP}
                  className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-center font-mono text-lg tracking-[0.2em]"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4]"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Verify Phone & Unlock Basic Reviewer
                </button>
              </form>
            )}

            {flow === 'student_institutional' && (
              <form onSubmit={handleStudentVerify} className="space-y-4">
                <p className="text-xs text-[#1B4D3E]">
                  Student verification never requires Aadhaar or passport verification.
                </p>
                <label className="block text-sm">
                  <span className="font-medium text-[#1C1917]">School / College Name *</span>
                  <input
                    type="text"
                    required
                    value={institution}
                    onChange={(e) => setInstitution(e.target.value)}
                    placeholder="e.g., Osmania University / NIT Warangal"
                    className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-[#1C1917]">
                    Institutional Email or Student ID Ref *
                  </span>
                  <input
                    type="text"
                    required
                    value={studentIdOrEmail}
                    onChange={(e) => setStudentIdOrEmail(e.target.value)}
                    placeholder="e.g., student@university.edu or Roll Ref"
                    className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
                  />
                </label>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4]"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Complete Simulated Student Check
                </button>
              </form>
            )}

            {flow === 'identity_visitor' && (
              <form onSubmit={handleVisitorIdentity} className="space-y-4">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-[#1C1917]">Select verification pathway</p>
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-[#D6CEBE] bg-white p-3 text-xs">
                    <input
                      type="radio"
                      name="idMethod"
                      checked={identityMethod === 'aadhaar_face_sim'}
                      onChange={() => setIdentityMethod('aadhaar_face_sim')}
                      className="mt-0.5"
                    />
                    <span>
                      <strong className="text-[#1C1917]">
                        Indian Resident — Authorized Aadhaar Face Auth (Planned / Simulated)
                      </strong>
                      <span className="mt-0.5 block text-[#57534E]">
                        Future integration will use a legally authorized UIDAI verification partner.
                      </span>
                    </span>
                  </label>
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-[#D6CEBE] bg-white p-3 text-xs">
                    <input
                      type="radio"
                      name="idMethod"
                      checked={identityMethod === 'passport_sim'}
                      onChange={() => setIdentityMethod('passport_sim')}
                      className="mt-0.5"
                    />
                    <span>
                      <strong className="text-[#1C1917]">
                        Foreign Visitor — Passport Verification Flow (Planned / Simulated)
                      </strong>
                      <span className="mt-0.5 block text-[#57534E]">
                        Future backend KYC partner returns only a masked verification status.
                      </span>
                    </span>
                  </label>
                </div>

                <label className="flex items-start gap-2.5 text-xs text-[#292524]">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    I consent to running a <strong>simulated</strong> identity verification check.
                    No raw Aadhaar number, passport copy, or biometric data is stored.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4]"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Run Simulated Identity Check
                </button>
              </form>
            )}

            {flow === 'contributor_face_auth' && (
              <form onSubmit={handleContributorFaceAuth} className="space-y-4">
                <div className="rounded-md bg-[#F2EFE9] p-3.5 text-xs space-y-1.5">
                  <p className="font-medium text-[#1C1917]">Your reused verification checklist:</p>
                  <p className={user.verifications.emailVerified ? 'text-[#1B4D3E]' : 'text-[#57534E]'}>
                    {user.verifications.emailVerified ? '✓' : '○'} Email OTP verified (reused)
                  </p>
                  <p className={user.verifications.phoneVerified ? 'text-[#1B4D3E]' : 'text-[#57534E]'}>
                    {user.verifications.phoneVerified ? '✓' : '○'} Phone number verification
                  </p>
                  <p className={user.verifications.identityVerified ? 'text-[#1B4D3E]' : 'text-[#57534E]'}>
                    {user.verifications.identityVerified ? '✓' : '○'} Identity check (reused if completed)
                  </p>
                  <p className={user.verifications.faceAuthVerified ? 'text-[#1B4D3E]' : 'text-[#57534E]'}>
                    {user.verifications.faceAuthVerified ? '✓' : '○'} Authorized Aadhaar Face Auth (simulated)
                  </p>
                </div>

                {!user.verifications.phoneVerified && (
                  <label className="block text-sm">
                    <span className="font-medium text-[#1C1917]">Phone Number (simulated verify)</span>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-sm"
                    />
                  </label>
                )}

                {!user.verifications.identityVerified && (
                  <div className="flex items-center gap-4 text-xs">
                    <label className="flex items-center gap-1.5">
                      <input
                        type="radio"
                        checked={identityMethod === 'aadhaar_face_sim'}
                        onChange={() => setIdentityMethod('aadhaar_face_sim')}
                      />
                      Indian Resident (Planned UIDAI)
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input
                        type="radio"
                        checked={identityMethod === 'passport_sim'}
                        onChange={() => setIdentityMethod('passport_sim')}
                      />
                      Foreign Contributor (Passport)
                    </label>
                  </div>
                )}

                <label className="flex items-start gap-2.5 text-xs text-[#292524]">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    I initiate this <strong>simulated</strong> Aadhaar Face Authentication &
                    identity check with consent. I understand real UIDAI integration happens later
                    through authorized backend APIs, and newly submitted destinations still require
                    admin moderation.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4]"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Simulate Verification & Unlock Contributor
                </button>
              </form>
            )}

            {flow === 'reviewer_verified' && (
              <form onSubmit={handleReviewerVerify} className="space-y-4">
                <p className="text-xs text-[#57534E]">
                  Identity verification alone does not make a review genuine. Visit evidence and
                  moderation remain mandatory for Verified Reviewer submissions.
                </p>
                {user.verifications.identityVerified ? (
                  <p className="rounded-md bg-[#1B4D3E]/10 p-3 text-xs text-[#1B4D3E]">
                    ✓ Your existing identity verification ({user.verifications.identityRef}) will be
                    reused automatically.
                  </p>
                ) : (
                  <label className="flex items-start gap-2.5 text-xs text-[#292524]">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      I consent to a simulated identity verification check (reusable across Visitor
                      and Contributor roles).
                    </span>
                  </label>
                )}
                <label className="block text-sm">
                  <span className="font-medium text-[#1C1917]">Initial Visit Evidence Reference *</span>
                  <textarea
                    rows={3}
                    required
                    value={evidenceNote}
                    onChange={(e) => setEvidenceNote(e.target.value)}
                    placeholder="e.g., ASI entry ticket ref, timestamped photo description, or local guide receipt"
                    className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
                  />
                </label>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4]"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Unlock Verified Reviewer Badge
                </button>
              </form>
            )}

            {flow === 'govt_admin_request' && (
              <form onSubmit={handleGovtRequest} className="space-y-3">
                <div className="flex items-start gap-2 rounded-md bg-[#ECE7DD] p-3 text-xs text-[#292524]">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#8A5A18]" />
                  <span>
                    Government / Tourism Admin accounts cannot be auto-unlocked. Your request goes
                    to the Super Admin approval queue.
                  </span>
                </div>
                <input
                  type="text"
                  required
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Official department / board"
                  className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder="Official designation"
                  className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={jurisdiction}
                  onChange={(e) => setJurisdiction(e.target.value)}
                  placeholder="Assigned region / district"
                  className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="w-full rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4]"
                >
                  Submit Request for Super Admin Approval
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
