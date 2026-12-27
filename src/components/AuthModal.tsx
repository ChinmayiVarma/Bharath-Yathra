import { useEffect, useState } from 'react';
import { X, Loader2, ShieldAlert, Info } from 'lucide-react';
import type { PrototypeAuthCredential, RoleCategory, UserAccount } from '../types/rbac';
import {
  DEMO_EMAIL_OTP,
  hashPrototypePassword,
  isValidEmail,
  isValidPhone,
  simulateEmailOtpVerification,
} from '../services/verificationService';
import { useModalBehavior } from '../hooks/useModalBehavior';

interface AuthModalProps {
  isOpen: boolean;
  initialMode: 'login' | 'signup';
  targetRole: RoleCategory | null;
  accounts: UserAccount[];
  credentials: PrototypeAuthCredential[];
  hasClaimedSuperAdmin: boolean;
  onClose: () => void;
  onRegisterAccount: (account: UserAccount, credential: PrototypeAuthCredential, targetRole: RoleCategory | null) => void;
  onLoginSuccess: (account: UserAccount, targetRole: RoleCategory | null) => void;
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
  accounts,
  credentials,
  hasClaimedSuperAdmin,
  onClose,
  onRegisterAccount,
  onLoginSuccess,
  onRequestGovtAdmin,
}: AuthModalProps) {
  useModalBehavior(isOpen, onClose);

  const [mode, setMode] = useState<'login' | 'signup' | 'admin_setup' | 'govt_request'>(initialMode);
  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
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
      setMode(
        targetRole === 'admin' && !hasClaimedSuperAdmin
          ? 'admin_setup'
          : targetRole === 'admin'
            ? 'login'
            : initialMode,
      );
      setStep('form');
      setError('');
      setGovtSuccess(false);
      setOtp('');
      setPassword('');
      setConfirmPassword('');
    }
  }, [isOpen, initialMode, targetRole, hasClaimedSuperAdmin]);

  if (!isOpen) return null;

  const isAdminEntry = targetRole === 'admin';

  const handleSignupStart = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanEmail = email.trim().toLowerCase();

    if (name.trim().length < 2) {
      return setError('Please enter your full name.');
    }
    if (!isValidEmail(cleanEmail)) {
      return setError('Please enter a valid email address.');
    }
    if (password.length < 6) {
      return setError('Choose a passphrase of at least 6 characters.');
    }
    if (password !== confirmPassword) {
      return setError('Passphrases do not match.');
    }
    if (targetRole === 'student') {
      const parsedAge = Number.parseInt(age, 10);
      if (!Number.isFinite(parsedAge) || parsedAge < 8 || parsedAge > 100) {
        return setError('Enter a valid age between 8 and 100 for student registration.');
      }
    }
    if (phone.trim() && !isValidPhone(phone)) {
      return setError('Enter a valid phone number (10–15 digits) or leave it blank.');
    }
    if (accounts.some((a) => a.email.toLowerCase() === cleanEmail)) {
      return setError('An account with this email already exists. Please sign in instead.');
    }

    setStep('otp');
  };

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const cleanEmail = email.trim().toLowerCase();

    const result = await simulateEmailOtpVerification(cleanEmail, otp);
    if (!result.success) {
      setLoading(false);
      return setError(result.message);
    }

    const passwordHash = await hashPrototypePassword(password);
    const accountId = `user-${Date.now()}`;
    const newAccount: UserAccount = {
      id: accountId,
      name: name.trim(),
      email: cleanEmail,
      age: age ? Number.parseInt(age, 10) : undefined,
      phone: phone.trim() || undefined,
      roles: {
        // Selecting a restricted category does NOT auto-grant Contributor, Reviewer, or Admin.
        // Only basic student (after simulated email check) and general traveller are enabled.
        student: targetRole === 'student' ? 'basic' : 'none',
        traveller: 'general',
        contributor: false,
        reviewer: 'none',
        admin: 'none',
      },
      verifications: {
        emailVerified: true,
        emailVerifiedAt: `${result.completedAt} (simulated)`,
        phoneVerified: false,
        studentInstitutionalVerified: false,
        identityVerified: false,
        faceAuthVerified: false,
        visitEvidenceCount: 0,
      },
      createdAt: result.completedAt,
    };

    const cred: PrototypeAuthCredential = {
      email: cleanEmail,
      passwordHash,
      accountId,
    };

    setLoading(false);
    onRegisterAccount(newAccount, cred, targetRole);
    onClose();
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanEmail = email.trim().toLowerCase();

    if (!isValidEmail(cleanEmail) || !password) {
      return setError('Enter both your registered email address and passphrase.');
    }

    setLoading(true);
    const enteredHash = await hashPrototypePassword(password);
    await new Promise((r) => setTimeout(r, 350));
    setLoading(false);

    const cred = credentials.find((c) => c.email.toLowerCase() === cleanEmail);
    const account = cred ? accounts.find((a) => a.id === cred.accountId) : null;

    if (!cred || !account || cred.passwordHash !== enteredHash) {
      return setError('Invalid email or passphrase. (Prototype accounts are saved locally in this browser.)');
    }

    if (
      isAdminEntry &&
      account.roles.admin !== 'super_admin' &&
      account.roles.admin !== 'govt_admin'
    ) {
      return setError(
        'This account does not have authorized Admin permissions. Ordinary users cannot access the Admin console.',
      );
    }

    onLoginSuccess(account, targetRole);
    onClose();
  };

  const handleAdminSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanEmail = email.trim().toLowerCase();
    if (name.trim().length < 2) return setError('Enter the project owner name.');
    if (!isValidEmail(cleanEmail)) return setError('Enter a valid email address.');
    if (password.length < 8) {
      return setError('Choose an owner passphrase of at least 8 characters.');
    }
    if (password !== confirmPassword) return setError('Passphrases do not match.');
    if (accounts.some((a) => a.email.toLowerCase() === cleanEmail)) {
      return setError('That email is already registered to a regular account. Use a separate owner email.');
    }

    setLoading(true);
    const passwordHash = await hashPrototypePassword(password);
    const accountId = `owner-${Date.now()}`;
    const today = new Date().toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    const ownerAccount: UserAccount = {
      id: accountId,
      name: name.trim(),
      email: cleanEmail,
      roles: {
        student: 'none',
        traveller: 'general',
        contributor: false,
        reviewer: 'none',
        admin: 'super_admin',
      },
      verifications: {
        emailVerified: false,
        phoneVerified: false,
        studentInstitutionalVerified: false,
        identityVerified: false,
        faceAuthVerified: false,
        visitEvidenceCount: 0,
      },
      createdAt: today,
      isDemo: true,
    };

    const cred: PrototypeAuthCredential = {
      email: cleanEmail,
      passwordHash,
      accountId,
    };
    setLoading(false);
    onRegisterAccount(ownerAccount, cred, 'admin');
    onClose();
  };

  const handleGovtRequestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !isValidEmail(email) || !department.trim() || !designation.trim()) {
      return setError('Complete all official authority details with a valid email address.');
    }
    onRequestGovtAdmin({
      name: name.trim(),
      officialEmail: email.trim().toLowerCase(),
      department: department.trim(),
      designation: designation.trim(),
      jurisdiction: jurisdiction.trim() || 'Unspecified Jurisdiction',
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
            <p className="text-xs uppercase tracking-[0.12em] text-[#8A5A18]">
              {targetRole ? `Simulated Entry · ${ROLE_LABELS[targetRole]}` : 'Simulated Local Auth'}
            </p>
            <h2 className="mt-1 font-serif text-2xl font-medium text-[#1C1917]">
              {mode === 'admin_setup'
                ? 'First-Run Owner Setup'
                : mode === 'govt_request'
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

        {/* Clear simulation boundary disclaimer */}
        <div className="mt-4 flex items-start gap-2 rounded-md bg-[#F2EFE9] p-3 text-xs leading-relaxed text-[#57534E]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A5F]" />
          <p>
            <strong>Frontend prototype auth only:</strong> Accounts and SHA-256 hashed demo
            passphrases are stored in browser localStorage—not a secure backend database.
          </p>
        </div>

        {/* Mode Switcher */}
        {mode !== 'govt_request' && mode !== 'admin_setup' && (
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

        {isAdminEntry && mode === 'login' && (
          <div className="mt-4 flex items-start gap-2.5 rounded-md bg-[#ECE7DD] p-3 text-xs text-[#292524]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#8A5A18]" />
            <p>
              Admin access requires an authorized email and matching passphrase. Frontend checks do
              not replace real server-side authorization.
            </p>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-4 rounded-md bg-[#8C2D2D]/10 px-3 py-2 text-xs text-[#8C2D2D]">
            {error}
          </p>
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
                autoComplete="email"
                className="mt-1.5 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Passphrase</span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your account passphrase"
                autoComplete="current-password"
                className="mt-1.5 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
              />
            </label>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47] disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Sign In
            </button>

            {accounts.length === 0 && !isAdminEntry && (
              <p className="text-center text-xs text-[#57534E]">
                No accounts registered in this browser yet. Switch to{' '}
                <button
                  type="button"
                  onClick={() => setMode('signup')}
                  className="font-medium text-[#1E3A5F] hover:underline"
                >
                  Create Account
                </button>{' '}
                to begin.
              </p>
            )}

            {isAdminEntry && (
              <button
                type="button"
                onClick={() => {
                  setMode('govt_request');
                  setError('');
                }}
                className="block w-full text-center text-xs font-medium text-[#1E3A5F] hover:underline"
              >
                Request Government / Tourism Admin approval
              </button>
            )}
          </form>
        )}

        {mode === 'admin_setup' && (
          <form onSubmit={handleAdminSetupSubmit} className="mt-5 space-y-3.5">
            <div className="flex items-start gap-2 rounded-md bg-[#ECE7DD] p-3 text-xs text-[#292524]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#8A5A18]" />
              <p>
                No Super Admin exists in this local prototype yet. Set up the owner account once—it
                locks after creation. No default admin password is hardcoded in the app.
              </p>
            </div>
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Owner Name *</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Project owner name"
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Owner Email *</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@organization.org"
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Owner Passphrase (8+ chars) *</span>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Confirm Passphrase *</span>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4]"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Create Prototype Owner Account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('govt_request');
                setError('');
              }}
              className="block w-full text-center text-xs font-medium text-[#1E3A5F] hover:underline"
            >
              Or submit a Government / Tourism Admin request
            </button>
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
                autoComplete="email"
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm">
                <span className="font-medium text-[#1C1917]">Passphrase *</span>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="6+ characters"
                  autoComplete="new-password"
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
                />
              </label>
              <label className="block text-sm">
                <span className="font-medium text-[#1C1917]">Confirm *</span>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter"
                  autoComplete="new-password"
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
                />
              </label>
            </div>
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
                  placeholder="+91 98480..."
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 font-mono text-sm tabular-nums focus:border-[#1E3A5F] focus:outline-none"
                />
              </label>
            </div>
            <p className="text-xs text-[#78716C]">
              Restricted roles (Contributor, Verified Reviewer, Admin) are not auto-granted on
              signup—complete the relevant verification steps after creating your account.
            </p>
            <button
              type="submit"
              className="w-full rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47]"
            >
              Continue to Simulated Email Check
            </button>
          </form>
        )}

        {mode === 'signup' && step === 'otp' && (
          <form onSubmit={handleOtpSubmit} className="mt-5 space-y-4">
            <div className="flex items-start gap-2 rounded-md bg-[#F2EFE9] p-3 text-xs text-[#57534E]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A5F]" />
              <p>
                <strong>Simulated Email OTP:</strong> Real email delivery is not connected yet.
                Enter <code className="font-mono font-medium text-[#1C1917]">{DEMO_EMAIL_OTP}</code>{' '}
                to complete the simulated check for <strong>{email}</strong>. Other codes are
                rejected.
              </p>
            </div>
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">6-digit simulated code</span>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="Enter code"
                className="mt-1.5 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2.5 text-center font-mono text-lg tracking-[0.25em] tabular-nums focus:border-[#1E3A5F] focus:outline-none"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47] disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Complete Simulated Verification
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
                  Request queued for Super Admin review
                </p>
                <p className="text-sm leading-relaxed text-[#57534E]">
                  Official Government / Tourism Admin accounts cannot be self-activated and require
                  explicit approval by the Super Admin.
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
                  Submit your official department details. Requests remain pending until approved by
                  the Super Admin.
                </p>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Official full name"
                  className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Official email (e.g., officer@tourism.gov.in)"
                  className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Department / Directorate"
                  className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder="Designation"
                  className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={jurisdiction}
                  onChange={(e) => setJurisdiction(e.target.value)}
                  placeholder="Assigned state or district (e.g., Andhra Pradesh)"
                  className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  className="w-full rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4]"
                >
                  Submit for Super Admin Approval
                </button>
                <button
                  type="button"
                  onClick={() => setMode(hasClaimedSuperAdmin ? 'login' : 'admin_setup')}
                  className="w-full text-center text-xs text-[#57534E] hover:text-[#1C1917]"
                >
                  Back
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
