import { useEffect, useState } from 'react';
import { X, Loader2, CheckCircle2, ShieldAlert, Info } from 'lucide-react';
import type { UserAccount, VerificationFlowKind } from '../types/rbac';
import {
  DEMO_EMAIL_OTP,
  DEMO_PHONE_OTP,
  isValidPhone,
  simulateEmailOtpVerification,
  simulateFaceAuthVerification,
  simulateIdentityVerification,
  simulatePhoneOtpVerification,
  simulateStudentVerification,
} from '../services/verificationService';
import {
  INDIAN_STATES_AND_UTS,
  isMeaningfulEvidence,
  normalizeIndianState,
} from '../utils/permissions';
import { useModalBehavior } from '../hooks/useModalBehavior';

interface VerificationModalProps {
  flow: VerificationFlowKind | null;
  user: UserAccount | null;
  onClose: () => void;
  onApplyVerification: (
    updater: (user: UserAccount) => UserAccount,
    nextRole?: 'student' | 'traveller' | 'contributor' | 'reviewer',
  ) => void;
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
  useModalBehavior(Boolean(flow && user), onClose);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [otp, setOtp] = useState('');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [institution, setInstitution] = useState('');
  const [studentIdOrEmail, setStudentIdOrEmail] = useState('');
  const [identityMethod, setIdentityMethod] = useState<'aadhaar_face_sim' | 'passport_sim'>(
    'aadhaar_face_sim',
  );
  const [consent, setConsent] = useState(false);
  const [evidenceNote, setEvidenceNote] = useState('');
  const [department, setDepartment] = useState('');
  const [designation, setDesignation] = useState('');
  const [jurisdiction, setJurisdiction] = useState('Andhra Pradesh');

  // Reset only when opening a different flow or switching accounts — NEVER when user verification fields update!
  useEffect(() => {
    setError('');
    setSuccessMsg('');
    setOtp('');
    setConsent(false);
    setEvidenceNote('');
    setDepartment('');
    setDesignation('');
    setJurisdiction('Andhra Pradesh');
    setPhone(user?.phone ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flow, user?.id]);

  if (!flow || !user) return null;

  const isFlowAlreadyDone =
    !successMsg &&
    ((flow === 'email_otp' && user.verifications.emailVerified) ||
      (flow === 'phone_otp' && user.verifications.phoneVerified) ||
      (flow === 'student_institutional' && user.roles.student === 'verified') ||
      (flow === 'identity_visitor' && user.roles.traveller === 'verified') ||
      (flow === 'contributor_face_auth' && user.roles.contributor) ||
      (flow === 'reviewer_verified' && user.roles.reviewer === 'verified'));

  const handleEmailVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const res = await simulateEmailOtpVerification(user.email, otp);
    setLoading(false);
    if (!res.success) return setError(res.message);
    onApplyVerification((u) => ({
      ...u,
      verifications: {
        ...u.verifications,
        emailVerified: true,
        emailVerifiedAt: `${res.completedAt} (simulated)`,
      },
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
      verifications: {
        ...u.verifications,
        phoneVerified: true,
        phoneVerifiedAt: `${res.completedAt} (simulated)`,
      },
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
    setSuccessMsg(`${res.message} Ref: ${res.referenceId}`);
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
          identityVerifiedAt: `${res.completedAt} (simulated)`,
        },
      }),
      'traveller',
    );
    setSuccessMsg(`${res.message} Ref: ${res.referenceId}`);
  };

  const handleContributorFaceAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!user.verifications.phoneVerified) {
      if (!isValidPhone(phone)) {
        return setError('Enter a valid phone number (10–15 digits) before continuing.');
      }
      if (otp.trim() !== DEMO_PHONE_OTP) {
        return setError(`Enter the simulated SMS code (${DEMO_PHONE_OTP}). Invalid codes are rejected.`);
      }
    }

    setLoading(true);
    let phoneRefDate = user.verifications.phoneVerifiedAt;
    let idRef = user.verifications.identityRef;
    let idDate = user.verifications.identityVerifiedAt;

    if (!user.verifications.phoneVerified) {
      const pRes = await simulatePhoneOtpVerification(phone, otp);
      if (!pRes.success) {
        setLoading(false);
        return setError(pRes.message);
      }
      phoneRefDate = `${pRes.completedAt} (simulated)`;
    }

    if (!user.verifications.identityVerified) {
      const iRes = await simulateIdentityVerification(identityMethod, consent);
      if (!iRes.success) {
        setLoading(false);
        return setError(iRes.message);
      }
      idRef = iRes.referenceId;
      idDate = `${iRes.completedAt} (simulated)`;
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
          phoneVerifiedAt: phoneRefDate ?? `${fRes.completedAt} (simulated)`,
          identityVerified: true,
          identityMethod: u.verifications.identityMethod ?? identityMethod,
          identityRef: idRef,
          identityVerifiedAt: idDate ?? `${fRes.completedAt} (simulated)`,
          faceAuthVerified: true,
          faceAuthRef: fRes.referenceId,
          faceAuthVerifiedAt: `${fRes.completedAt} (simulated)`,
        },
      }),
      'contributor',
    );
    setSuccessMsg(`${fRes.message} Ref: ${fRes.referenceId}. Submissions remain subject to admin moderation.`);
  };

  const handleReviewerVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const evCheck = isMeaningfulEvidence(evidenceNote);
    if (!evCheck.valid) {
      return setError(evCheck.error ?? 'Describe your visit evidence clearly.');
    }
    if (!user.verifications.phoneVerified && (!isValidPhone(phone) || otp.trim() !== DEMO_PHONE_OTP)) {
      return setError(`Verify your phone number first using the simulated code (${DEMO_PHONE_OTP}).`);
    }

    setLoading(true);
    const res = user.verifications.identityVerified
      ? {
          success: true,
          referenceId: user.verifications.identityRef ?? 'SIM-REUSED',
          message: 'Existing simulated identity check reused.',
          completedAt: user.verifications.identityVerifiedAt ?? 'Today',
        }
      : await simulateIdentityVerification(identityMethod, consent);

    setLoading(false);
    if (!res.success) return setError(res.message);

    onApplyVerification(
      (u) => ({
        ...u,
        phone: u.phone || phone.trim(),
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
    setSuccessMsg(
      `Simulated Verified Reviewer status unlocked (Ref: ${res.referenceId}). Individual reviews and visit evidence remain subject to moderation.`,
    );
  };

  const handleGovtRequest = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!department.trim() || !designation.trim()) {
      return setError('Please provide official department and designation.');
    }
    const canonicalState = normalizeIndianState(jurisdiction);
    if (!canonicalState) {
      return setError('Select a valid Indian State or Union Territory jurisdiction.');
    }
    onRequestGovtAdmin({
      name: user.name,
      officialEmail: user.email,
      department: department.trim(),
      designation: designation.trim(),
      jurisdiction: canonicalState,
    });
    setSuccessMsg(
      'Government / Tourism Admin request submitted and bound to your account ID. It requires Super Admin approval before admin permissions unlock.',
    );
  };

  const TITLES: Record<VerificationFlowKind, string> = {
    email_otp: 'Simulated Email Verification',
    phone_otp: 'Simulated Phone Verification',
    student_institutional: 'Simulated Student Verification',
    identity_visitor: 'Simulated Visitor Identity Check',
    contributor_face_auth: 'Simulated Contributor Verification',
    reviewer_verified: 'Simulated Verified Reviewer Upgrade',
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
              Simulated Flow — Not Real Verification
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

        <div className="mt-4 flex items-start gap-2.5 rounded-md bg-[#F2EFE9] p-3 text-xs leading-relaxed text-[#57534E]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A5F]" />
          <p>
            <strong>Prototype disclaimer:</strong> No real email OTP, SMS OTP, UIDAI Aadhaar, or
            Passport API is connected. Never enter real Aadhaar numbers, passport scans, or
            biometric information.
          </p>
        </div>

        {error && (
          <p role="alert" className="mt-4 rounded-md bg-[#8C2D2D]/10 px-3 py-2 text-xs text-[#8C2D2D]">
            {error}
          </p>
        )}

        {successMsg ? (
          <div className="mt-6 space-y-4">
            <div
              role="status"
              className="flex items-start gap-3 rounded-md bg-[#1B4D3E]/10 p-4 text-sm text-[#1B4D3E]"
            >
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
        ) : isFlowAlreadyDone ? (
          <div className="mt-6 space-y-4">
            <div
              role="status"
              className="flex items-start gap-3 rounded-md bg-[#1B4D3E]/10 p-4 text-sm text-[#1B4D3E]"
            >
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-medium">Already completed (simulated)</p>
                <p className="mt-1 text-xs">
                  Your account already holds this simulated verification step and reuses it across
                  eligible roles. No need to submit it again.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4]"
            >
              Close
            </button>
          </div>
        ) : (
          <div className="mt-5">
            {flow === 'email_otp' && (
              <form onSubmit={handleEmailVerify} className="space-y-4">
                <p className="text-sm text-[#57534E]">
                  Simulated code for <strong>{user.email}</strong>:{' '}
                  <code className="font-mono font-semibold text-[#1C1917]">{DEMO_EMAIL_OTP}</code>
                </p>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="Enter 6-digit code"
                  className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-center font-mono text-lg tracking-[0.2em]"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4]"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Run Simulated Email Check
                </button>
              </form>
            )}

            {flow === 'phone_otp' && (
              <form onSubmit={handlePhoneVerify} className="space-y-4">
                <label className="block text-sm">
                  <span className="font-medium text-[#1C1917]">Phone Number *</span>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98480 12345"
                    className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-sm"
                  />
                </label>
                <p className="text-xs text-[#57534E]">
                  Simulated SMS code:{' '}
                  <code className="font-mono font-semibold text-[#1C1917]">{DEMO_PHONE_OTP}</code>{' '}
                  (other codes are rejected).
                </p>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="Enter 6-digit code"
                  className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-center font-mono text-lg tracking-[0.2em]"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4]"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Verify Phone (Simulated) & Unlock Basic Reviewer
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
                    placeholder="e.g., Osmania University"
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
                    placeholder="e.g., student@university.edu"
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
                  <p className="text-sm font-medium text-[#1C1917]">Select planned pathway</p>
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
                        Future backend integration via legally permitted UIDAI partner.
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
                        Foreign Visitor — Passport KYC Flow (Planned / Simulated)
                      </strong>
                      <span className="mt-0.5 block text-[#57534E]">
                        Future partner returns masked verification status only.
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
                    I consent to running a <strong>simulated</strong> check. No raw Aadhaar number,
                    passport scan, or biometric data is stored.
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
                <div className="space-y-1.5 rounded-md bg-[#F2EFE9] p-3.5 text-xs">
                  <p className="font-medium text-[#1C1917]">Reused verification checklist:</p>
                  <p className={user.verifications.emailVerified ? 'text-[#1B4D3E]' : 'text-[#57534E]'}>
                    {user.verifications.emailVerified ? '✓' : '○'} Email check (reused, simulated)
                  </p>
                  <p className={user.verifications.phoneVerified ? 'text-[#1B4D3E]' : 'text-[#57534E]'}>
                    {user.verifications.phoneVerified ? '✓' : '○'} Phone OTP check (simulated)
                  </p>
                  <p className={user.verifications.identityVerified ? 'text-[#1B4D3E]' : 'text-[#57534E]'}>
                    {user.verifications.identityVerified ? '✓' : '○'} Identity check (reused if done)
                  </p>
                  <p className={user.verifications.faceAuthVerified ? 'text-[#1B4D3E]' : 'text-[#57534E]'}>
                    {user.verifications.faceAuthVerified ? '✓' : '○'} Face Auth pathway (simulated only)
                  </p>
                </div>

                {!user.verifications.phoneVerified && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block text-xs">
                      <span className="font-medium text-[#1C1917]">Phone Number *</span>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98480 12345"
                        className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-sm"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="font-medium text-[#1C1917]">
                        Simulated Code ({DEMO_PHONE_OTP}) *
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={otp}
                        onChange={(e) => setOtp(e.target.value)}
                        placeholder="6-digit code"
                        className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-sm"
                      />
                    </label>
                  </div>
                )}

                {!user.verifications.identityVerified && (
                  <div className="flex flex-wrap items-center gap-4 text-xs">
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
                    I initiate this <strong>simulated</strong> contributor verification with
                    consent. Real UIDAI integration is future backend work; all submitted
                    destinations require admin moderation.
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4]"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Complete Simulated Check & Unlock Contributor
                </button>
              </form>
            )}

            {flow === 'reviewer_verified' && (
              <form onSubmit={handleReviewerVerify} className="space-y-4">
                <p className="text-xs text-[#57534E]">
                  Identity verification alone never makes a review genuine—visit evidence and
                  content moderation remain required.
                </p>
                {!user.verifications.phoneVerified && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="block text-xs">
                      <span className="font-medium text-[#1C1917]">Phone Number *</span>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98480 12345"
                        className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-sm"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="font-medium text-[#1C1917]">
                        Simulated Code ({DEMO_PHONE_OTP}) *
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={otp}
                        onChange={(e) => setOtp(e.target.value)}
                        placeholder="6-digit code"
                        className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-sm"
                      />
                    </label>
                  </div>
                )}
                {user.verifications.identityVerified ? (
                  <p className="rounded-md bg-[#1B4D3E]/10 p-3 text-xs text-[#1B4D3E]">
                    ✓ Existing simulated identity ref ({user.verifications.identityRef}) will be
                    reused.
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
                  <span className="font-medium text-[#1C1917]">Initial Visit Evidence Summary *</span>
                  <textarea
                    rows={3}
                    required
                    value={evidenceNote}
                    onChange={(e) => setEvidenceNote(e.target.value)}
                    placeholder="e.g., Entry ticket ref or dated photograph description (pending moderator review)"
                    className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
                  />
                </label>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4]"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Unlock Verified Reviewer (Simulated)
                </button>
              </form>
            )}

            {flow === 'govt_admin_request' && (
              <form onSubmit={handleGovtRequest} className="space-y-3">
                <div className="flex items-start gap-2 rounded-md bg-[#ECE7DD] p-3 text-xs text-[#292524]">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#8A5A18]" />
                  <span>
                    Government / Tourism Admin accounts cannot self-activate. Requests require
                    Super Admin approval.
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
                <label className="block text-xs">
                  <span className="font-medium text-[#1C1917]">Assigned State / UT Jurisdiction *</span>
                  <select
                    required
                    value={jurisdiction}
                    onChange={(e) => setJurisdiction(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
                  >
                    {INDIAN_STATES_AND_UTS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </label>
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
