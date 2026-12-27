import { useEffect, useState } from 'react';
import { X, Loader2, ShieldAlert, Info } from 'lucide-react';
import type { RoleCategory, UserAccount } from '../types/rbac';
import { DEMO_ACCOUNTS } from '../data/rbacSeed';
import {
  DEMO_EMAIL_OTP,
  simulateEmailOtpVerification,
} from '../services/verificationService';

interface AuthModalProps {
  isOpen: boolean;
  initialMode: 'login' | 'signup';
  targetRole: RoleCategory | null;
  onClose: () => void;
  onAuthenticated: (account: UserAccount, targetRole: RoleCategory | null) => void;
  onRequestGovtAdmin: (details: {
    name: string;
    officialEmail: string;
    department: string;
    designation: string;
    jurisdiction: string;
  }) => void;
}

const ROLE_LABELS: Record<RoleCategory, string> = {
  student: 'Students / Learners',
  traveller: 'Travellers / Visitors',
  contributor: 'Destination Contributors',
  reviewer: 'Reviewers / Verifiers',
  admin: 'Admins / Moderators',
};

export function AuthModal({
  isOpen,
  initialMode,
  targetRole,
  onClose,
  onAuthenticated,
  onRequestGovtAdmin,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup' | 'govt_request'>(initialMode);
  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [age, setAge] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [govtSuccess, setGovtSuccess] = useState(false);

  // Govt admin request fields
  const [department, setDepartment] = useState('');
  const [designation, setDesignation] = useState('');
  const [jurisdiction, setJurisdiction] = useState('');

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setStep('form');
      setError('');
      setGovtSuccess(false);
      setOtp('');
    }
  }, [isOpen, initialMode]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isAdminEntry = targetRole === 'admin';

  const handleSignupStart = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !email.trim()) {
      setError('Please enter your name and email address.');
      return;
    }
    setStep('otp');
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const result = await simulateEmailOtpVerification(email.trim(), otp);
    setLoading(false);
    if (!result.success) {
      setError(result.message);
      return;
    }

    const newAccount: UserAccount = {
      id: `user-${Date.now()}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      age: age ? Number.parseInt(age, 10) : undefined,
      phone: phone.trim() || undefined,
      roles: {
        // Grant basic student immediately if entering as student; always include general traveller
        student: targetRole === 'student' ? 'basic' : 'none',
        traveller: 'general',
        contributor: false,
        reviewer: 'none',
        admin: 'none',
      },
      verifications: {
        emailVerified: true,
        emailVerifiedAt: result.completedAt,
        phoneVerified: false,
        studentInstitutionalVerified: false,
        identityVerified: false,
        faceAuthVerified: false,
        visitEvidenceCount: 0,
      },
      createdAt: result.completedAt,
    };

    onAuthenticated(newAccount, targetRole);
    onClose();
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim()) {
      setError('Enter your email address to sign in.');
      return;
    }
    setLoading(true);
    await new Promise((r) => setTimeout(r, 450));
    setLoading(false);

    const normalized = email.trim().toLowerCase();
    if (normalized === DEMO_ACCOUNTS.super_admin.email) {
      onAuthenticated(DEMO_ACCOUNTS.super_admin, targetRole);
      onClose();
      return;
    }
    if (isAdminEntry) {
      setError(
        'This email is not authorized for Admin access. Use the Super Admin prototype login below or submit a Government Admin request.',
      );
      return;
    }

    const displayName = normalized.split('@')[0].replace(/[._-]/g, ' ');
    const titleName = displayName
      .split(' ')
      .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
      .join(' ');

    onAuthenticated(
      {
        ...DEMO_ACCOUNTS.explorer,
        id: `user-${normalized}`,
        name: titleName || 'Explorer',
        email: normalized,
      },
      targetRole,
    );
    onClose();
  };

  const handleGovtRequestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !department.trim() || !designation.trim()) {
      setError('Please complete all official authority details.');
      return;
    }
    onRequestGovtAdmin({
      name: name.trim(),
      officialEmail: email.trim(),
      department: department.trim(),
      designation: designation.trim(),
      jurisdiction: jurisdiction.trim() || 'State Tourism Zone',
    });
    setGovtSuccess(true);
    setError('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Account access"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-lg bg-[#FAF8F4] p-6 text-[#1C1917] shadow-2xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E6E0D5] pb-4">
          <div>
            <p className="text-xs uppercase tracking-[0.12em] text-[#57534E]">
              {targetRole ? `Entry · ${ROLE_LABELS[targetRole]}` : 'Single Account Access'}
            </p>
            <h2 className="mt-1 font-serif text-2xl font-medium text-[#1C1917]">
              {mode === 'govt_request'
                ? 'Request Tourism Admin Access'
                : mode === 'login'
                  ? 'Sign in to Bharat Yathra'
                  : 'Create your single account'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#57534E] hover:bg-[#F2EFE9]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Switcher (hide signup if on protected admin entry) */}
        {mode !== 'govt_request' && (
          <div className="mt-4 grid grid-cols-2 gap-1 rounded-lg bg-[#F2EFE9] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setStep('form');
                setError('');
              }}
              className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                mode === 'login' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              disabled={isAdminEntry}
              onClick={() => {
                setMode('signup');
                setStep('form');
                setError('');
              }}
              className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                mode === 'signup'
                  ? 'bg-white text-[#1C1917] shadow-xs'
                  : isAdminEntry
                    ? 'cursor-not-allowed text-[#A8A29E]'
                    : 'text-[#57534E]'
              }`}
            >
              {isAdminEntry ? 'Invite Only' : 'Create Account'}
            </button>
          </div>
        )}

        {isAdminEntry && mode !== 'govt_request' && (
          <div className="mt-4 flex items-start gap-2.5 rounded-md bg-[#ECE7DD] p-3 text-xs text-[#292524]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#8A5A18]" />
            <p>
              Ordinary users cannot self-register as administrators. Sign in with an authorized
              owner account or submit an official request for Super Admin approval.
            </p>
          </div>
        )}

        {error && (
          <p className="mt-4 rounded-md bg-[#8C2D2D]/10 px-3 py-2 text-xs text-[#8C2D2D]">{error}</p>
        )}

        {mode === 'login' && (
          <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Email address</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1.5 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
              />
            </label>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47] disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Continue
            </button>

            <div className="border-t border-[#E6E0D5] pt-4">
              <p className="text-xs font-medium text-[#57534E]">
                Quick Prototype Demo Accounts
              </p>
              <div className="mt-2.5 grid grid-cols-1 gap-2">
                {!isAdminEntry && (
                  <button
                    type="button"
                    onClick={() => {
                      onAuthenticated(DEMO_ACCOUNTS.explorer, targetRole);
                      onClose();
                    }}
                    className="flex items-center justify-between rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-left text-xs hover:bg-[#F2EFE9]"
                  >
                    <span>
                      <strong className="text-[#1C1917]">Aarav Sharma</strong> · Basic Student &
                      Traveller
                    </span>
                    <span className="text-[#1E3A5F]">Use</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onAuthenticated(DEMO_ACCOUNTS.super_admin, targetRole);
                    onClose();
                  }}
                  className="flex items-center justify-between rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-left text-xs hover:bg-[#F2EFE9]"
                >
                  <span>
                    <strong className="text-[#1C1917]">Chinmayi Varma</strong> · Super Admin
                    (Project Owner)
                  </span>
                  <span className="text-[#1E3A5F]">Use</span>
                </button>
              </div>
              {isAdminEntry && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('govt_request');
                    setError('');
                  }}
                  className="mt-3 w-full text-center text-xs font-medium text-[#1E3A5F] hover:underline"
                >
                  Request Government / Tourism Admin approval
                </button>
              )}
            </div>
          </form>
        )}

        {mode === 'signup' && step === 'form' && (
          <form onSubmit={handleSignupStart} className="mt-5 space-y-3.5">
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Full Name *</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Email Address *</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm">
                <span className="font-medium text-[#1C1917]">
                  Age {targetRole === 'student' ? '*' : '(optional)'}
                </span>
                <input
                  type="number"
                  min={8}
                  max={100}
                  required={targetRole === 'student'}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="21"
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-sm tabular-nums focus:border-[#1E3A5F] focus:outline-none"
                />
              </label>
              <label className="block text-sm">
                <span className="font-medium text-[#1C1917]">Phone (optional)</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 ..."
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-sm tabular-nums focus:border-[#1E3A5F] focus:outline-none"
                />
              </label>
            </div>
            <p className="text-xs text-[#78716C]">
              Additional role verifications (institutional ID, phone OTP, or simulated identity check)
              can be completed right after email verification—no duplicate account needed.
            </p>
            <button
              type="submit"
              className="w-full rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47]"
            >
              Send Simulated Email OTP
            </button>
          </form>
        )}

        {mode === 'signup' && step === 'otp' && (
          <form onSubmit={handleOtpSubmit} className="mt-5 space-y-4">
            <div className="flex items-start gap-2 rounded-md bg-[#F2EFE9] p-3 text-xs text-[#57534E]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A5F]" />
              <p>
                <strong>Simulated Email OTP:</strong> Enter{' '}
                <code className="font-mono font-medium text-[#1C1917]">{DEMO_EMAIL_OTP}</code> to
                verify <strong>{email}</strong> in prototype mode.
              </p>
            </div>
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">6-digit verification code</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder={DEMO_EMAIL_OTP}
                className="mt-1.5 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2.5 text-center font-mono text-lg tracking-[0.25em] tabular-nums focus:border-[#1E3A5F] focus:outline-none"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47] disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Verify & Activate Account
            </button>
            <button
              type="button"
              onClick={() => setStep('form')}
              className="w-full text-center text-xs text-[#57534E] hover:text-[#1C1917]"
            >
              Back to details
            </button>
          </form>
        )}

        {mode === 'govt_request' && (
          <div className="mt-5">
            {govtSuccess ? (
              <div className="space-y-4 py-4">
                <p className="font-serif text-xl font-medium text-[#1B4D3E]">
                  Request submitted for Super Admin review
                </p>
                <p className="text-sm leading-relaxed text-[#57534E]">
                  Official Government / Tourism Admin accounts require authority verification and
                  explicit approval by the Super Admin before accessing moderation tools.
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4]"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleGovtRequestSubmit} className="space-y-3">
                <p className="text-xs text-[#57534E]">
                  Submit your official department credentials. This request enters the Super Admin
                  approval queue.
                </p>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Official full name"
                  className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Official email (e.g., officer@tourism.gov.in)"
                  className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
                />
                <input
                  type="text"
                  required
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Department / Directorate"
                  className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
                />
                <input
                  type="text"
                  required
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder="Designation"
                  className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
                />
                <input
                  type="text"
                  value={jurisdiction}
                  onChange={(e) => setJurisdiction(e.target.value)}
                  placeholder="Assigned state or district scope"
                  className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
                />
                <button
                  type="submit"
                  className="w-full rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4] hover:bg-[#152B47]"
                >
                  Submit for Super Admin Approval
                </button>
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="w-full text-center text-xs text-[#57534E] hover:text-[#1C1917]"
                >
                  Back to Admin sign in
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
