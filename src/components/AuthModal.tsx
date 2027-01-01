import { useEffect, useState } from 'react';
import { X, Loader2, Mail, ShieldCheck } from 'lucide-react';
import type { RoleCategory, UserAccount } from '../types/rbac';
import { DEMO_EMAIL_OTP, isValidEmail, isValidPhone } from '../services/verificationService';
import {
  isDemoOtpAllowed,
  sendPublicEmailOtp,
  signInWithDemoOtp,
  verifyPublicEmailOtp,
} from '../services/publicAuthService';
import { INDIAN_STATES_AND_UTS, normalizeIndianState } from '../utils/permissions';
import { useModalBehavior } from '../hooks/useModalBehavior';

interface AuthModalProps {
  isOpen: boolean;
  initialMode: 'login' | 'signup';
  targetRole: RoleCategory | null;
  onClose: () => void;
  onAuthSuccess: (account: UserAccount, isNewRegistration: boolean, targetRole: RoleCategory | null) => void;
  onRequestGovtAdmin: (details: {
    name: string;
    officialEmail: string;
    department: string;
    designation: string;
    jurisdiction: string;
  }) => void;
}

const OTP_RESEND_COOLDOWN_SECONDS = 30;
const otpCooldownUntilByEmail = new Map<string, number>();

export function getOtpCooldownRemaining(email: string, nowMs = Date.now()): number {
  const key = email.trim().toLowerCase();
  if (!key) return 0;
  const until = otpCooldownUntilByEmail.get(key) ?? 0;
  const remainingMs = until - nowMs;
  if (remainingMs <= 0) {
    otpCooldownUntilByEmail.delete(key);
    return 0;
  }
  return Math.ceil(remainingMs / 1000);
}

export function setOtpCooldown(
  email: string,
  seconds = OTP_RESEND_COOLDOWN_SECONDS,
  nowMs = Date.now(),
): number {
  const key = email.trim().toLowerCase();
  if (!key || seconds <= 0) return 0;
  otpCooldownUntilByEmail.set(key, nowMs + seconds * 1000);
  return seconds;
}

export function clearOtpCooldownsForTest(): void {
  otpCooldownUntilByEmail.clear();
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
  onAuthSuccess,
  onRequestGovtAdmin,
}: AuthModalProps) {
  useModalBehavior(isOpen, onClose);

  const [mode, setMode] = useState<'login' | 'signup' | 'govt_request'>(initialMode);
  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [age, setAge] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [useDemoOtp, setUseDemoOtp] = useState(false);
  const [govtSuccess, setGovtSuccess] = useState(false);
  const demoOtpEnabled = isDemoOtpAllowed();

  // Govt admin request fields
  const [department, setDepartment] = useState('');
  const [designation, setDesignation] = useState('');
  const [jurisdiction, setJurisdiction] = useState('Andhra Pradesh');

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setStep('form');
      setError('');
      setStatusMessage('');
      setUseDemoOtp(false);
      setGovtSuccess(false);
      setOtp('');
      setLoading(false);
      setResendCooldown(getOtpCooldownRemaining(email));
    }
  }, [isOpen, initialMode]);

  useEffect(() => {
    setResendCooldown(getOtpCooldownRemaining(email));
  }, [email]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setResendCooldown(getOtpCooldownRemaining(email));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [resendCooldown, email]);

  if (!isOpen) return null;

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setStatusMessage('');
    const cleanEmail = email.trim().toLowerCase();

    if (mode === 'signup') {
      if (name.trim().length < 2) {
        return setError('Please enter your full name.');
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
    }

    if (!isValidEmail(cleanEmail)) {
      return setError('Please enter a valid email address.');
    }

    if (demoOtpEnabled && useDemoOtp) {
      setOtp('');
      setStep('otp');
      setStatusMessage(
        `Simulated Demo OTP mode active for ${cleanEmail}. Enter demo code ${DEMO_EMAIL_OTP} below (prototype simulation only — not real email verification).`,
      );
      return;
    }

    const activeCooldown = getOtpCooldownRemaining(cleanEmail);
    if (activeCooldown > 0) {
      setResendCooldown(activeCooldown);
      return setError(`Please wait ${activeCooldown}s before requesting another verification code.`);
    }

    const parsedAge = age.trim() ? Number.parseInt(age, 10) : undefined;
    setLoading(true);
    const res = await sendPublicEmailOtp({
      email: cleanEmail,
      mode: mode === 'signup' ? 'signup' : 'login',
      fullName: mode === 'signup' ? name.trim() : undefined,
      age: mode === 'signup' ? parsedAge : undefined,
      phone: mode === 'signup' && phone.trim() ? phone.trim() : undefined,
    });
    setLoading(false);

    if (!res.ok) {
      if (res.retryAfterSeconds) {
        setResendCooldown(setOtpCooldown(cleanEmail, res.retryAfterSeconds));
      }
      return setError(res.error ?? 'Could not send verification code.');
    }

    setOtp('');
    setStep('otp');
    setResendCooldown(setOtpCooldown(cleanEmail));
    setStatusMessage(
      `Verification code requested for ${cleanEmail}. If email delivery is enabled and rate limits allow, check your inbox and spam folder.`,
    );
  };

  const handleResendOtp = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (demoOtpEnabled && useDemoOtp) {
      setOtp('');
      setStep('otp');
      setStatusMessage(
        `Simulated Demo OTP mode active for ${cleanEmail}. Enter demo code ${DEMO_EMAIL_OTP} below (prototype simulation only — not real email verification).`,
      );
      return;
    }

    const activeCooldown = getOtpCooldownRemaining(cleanEmail);
    if (activeCooldown > 0 || resendCooldown > 0 || loading) {
      if (activeCooldown > 0) setResendCooldown(activeCooldown);
      return;
    }
    setError('');
    setStatusMessage('');
    setOtp('');
    const parsedAge = age.trim() ? Number.parseInt(age, 10) : undefined;
    setLoading(true);
    const res = await sendPublicEmailOtp({
      email: cleanEmail,
      mode: mode === 'signup' ? 'signup' : 'login',
      fullName: mode === 'signup' ? name.trim() : undefined,
      age: mode === 'signup' ? parsedAge : undefined,
      phone: mode === 'signup' && phone.trim() ? phone.trim() : undefined,
    });
    setLoading(false);
    if (!res.ok) {
      if (res.retryAfterSeconds) {
        setResendCooldown(setOtpCooldown(cleanEmail, res.retryAfterSeconds));
      }
      return setError(res.error ?? 'Could not resend verification code.');
    }
    setResendCooldown(setOtpCooldown(cleanEmail));
    setStatusMessage(
      `A new verification code has been requested for ${cleanEmail}. Check your inbox and spam folder.`,
    );
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const res =
      demoOtpEnabled && useDemoOtp
        ? await signInWithDemoOtp({
            email: email.trim().toLowerCase(),
            otp,
            fullName: mode === 'signup' ? name.trim() : undefined,
            age: mode === 'signup' && age ? Number.parseInt(age, 10) : undefined,
            phone: mode === 'signup' && phone.trim() ? phone.trim() : undefined,
          })
        : await verifyPublicEmailOtp({
            email: email.trim().toLowerCase(),
            token: otp,
            fallbackName: mode === 'signup' ? name.trim() : undefined,
          });
    setLoading(false);

    if (!res.ok || !res.account) {
      return setError(res.error ?? 'Invalid or expired verification code.');
    }

    const enrichedAccount: UserAccount = {
      ...res.account,
      age: mode === 'signup' && age ? Number.parseInt(age, 10) : res.account.age,
      phone: mode === 'signup' && phone.trim() ? phone.trim() : res.account.phone,
    };

    onAuthSuccess(enrichedAccount, mode === 'signup', targetRole);
    onClose();
  };

  const handleGovtRequestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (
      name.trim().length < 2 ||
      !isValidEmail(email) ||
      department.trim().length < 3 ||
      designation.trim().length < 2
    ) {
      return setError('Complete all official authority details with a valid email address.');
    }
    const canonicalState = normalizeIndianState(jurisdiction);
    if (!canonicalState) {
      return setError('Select a valid Indian State or Union Territory from the jurisdiction list.');
    }
    onRequestGovtAdmin({
      name: name.trim(),
      officialEmail: email.trim().toLowerCase(),
      department: department.trim(),
      designation: designation.trim(),
      jurisdiction: canonicalState,
    });
    setGovtSuccess(true);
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
            <p className="text-xs uppercase tracking-[0.12em] text-[#1E3A5F]">
              {targetRole ? `Entry · ${ROLE_LABELS[targetRole]}` : 'Supabase Email OTP'}
            </p>
            <h2 className="mt-1 font-serif text-2xl font-medium text-[#1C1917]">
              {mode === 'govt_request'
                ? 'Request Tourism Admin Access'
                : mode === 'login'
                  ? 'Sign in with Email OTP'
                  : 'Create your Bharat Yathra account'}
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

        <div className="mt-4 flex items-start gap-2 rounded-md bg-[#F2EFE9] p-3 text-xs leading-relaxed text-[#57534E]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A5F]" />
          <p>
            New registrations verify their email via a one-time code and start with the default{' '}
            <strong>Traveller</strong> role. Contributor and Admin permissions require separate
            verification and approval.
          </p>
        </div>

        {demoOtpEnabled && mode !== 'govt_request' && step === 'form' && (
          <div className="mt-3 rounded-md border border-[#8A5A18]/30 bg-[#8A5A18]/8 p-3 text-xs text-[#292524]">
            <label className="flex cursor-pointer items-start gap-2">
              <input
                type="checkbox"
                checked={useDemoOtp}
                onChange={(e) => {
                  setUseDemoOtp(e.target.checked);
                  setError('');
                  setStatusMessage('');
                }}
                className="mt-0.5"
              />
              <span>
                <strong className="text-[#8A5A18]">
                  Simulated Demo OTP Mode (Staging Preview Only)
                </strong>
                <span className="mt-0.5 block text-[11px] text-[#57534E]">
                  Works without Gmail delivery using code <code>{DEMO_EMAIL_OTP}</code>. Not real
                  email verification; blocks contributions, Yathra Credits, and admin access.
                </span>
              </span>
            </label>
          </div>
        )}

        {mode !== 'govt_request' && step === 'form' && (
          <div className="mt-4 grid grid-cols-2 gap-1 rounded-lg bg-[#F2EFE9] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setStep('form');
                setError('');
                setStatusMessage('');
              }}
              className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                mode === 'login' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setStep('form');
                setError('');
                setStatusMessage('');
              }}
              className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                mode === 'signup' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
              }`}
            >
              Create Account
            </button>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-4 rounded-md bg-[#8C2D2D]/10 px-3 py-2 text-xs text-[#8C2D2D]">
            {error}
          </p>
        )}

        {statusMessage && !error && (
          <p role="status" className="mt-4 rounded-md bg-[#1B4D3E]/10 px-3 py-2 text-xs text-[#1B4D3E]">
            {statusMessage}
          </p>
        )}

        {mode === 'login' && step === 'form' && (
          <form onSubmit={handleSendOtp} className="mt-5 space-y-4">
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

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47] disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
              Send Sign-In OTP
            </button>

            <p className="text-center text-xs text-[#57534E]">
              New to Bharat Yathra?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError('');
                }}
                className="font-medium text-[#1E3A5F] hover:underline"
              >
                Create Account
              </button>
            </p>
          </form>
        )}

        {mode === 'signup' && step === 'form' && (
          <form onSubmit={handleSendOtp} className="mt-5 space-y-3.5">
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
                  placeholder="Years"
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
                />
              </label>
              <label className="block text-sm">
                <span className="font-medium text-[#1C1917]">Phone (optional)</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98..."
                  className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47] disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
              Send Email Verification OTP
            </button>
          </form>
        )}

        {(mode === 'login' || mode === 'signup') && step === 'otp' && (
          <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
            <p className="text-xs leading-relaxed text-[#57534E]">
              Enter the 6-digit verification code for <strong>{email.trim().toLowerCase()}</strong>.
              If your email contains a confirmation link instead of a 6-digit code, click the link
              to verify and sign in automatically.
            </p>
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">6-Digit Verification Code</span>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{6}"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="6-digit code"
                className="mt-1.5 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2.5 text-center font-mono text-lg tracking-[0.25em] tabular-nums focus:border-[#1E3A5F] focus:outline-none"
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47] disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Verify &amp; Continue
            </button>
            <div className="flex items-center justify-between text-xs text-[#57534E]">
              <button
                type="button"
                onClick={() => {
                  setStep('form');
                  setOtp('');
                  setError('');
                  setStatusMessage('');
                }}
                className="hover:text-[#1C1917]"
              >
                Change email
              </button>
              <button
                type="button"
                disabled={resendCooldown > 0 || loading}
                onClick={handleResendOtp}
                className="font-medium text-[#1E3A5F] hover:underline disabled:cursor-not-allowed disabled:text-[#A8A29E]"
              >
                {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
              </button>
            </div>
          </form>
        )}

        {mode === 'govt_request' && (
          <div className="mt-5">
            {govtSuccess ? (
              <div className="space-y-4 py-4">
                <p className="font-serif text-xl font-medium text-[#1B4D3E]">
                  Request queued for moderator review
                </p>
                <p className="text-sm leading-relaxed text-[#57534E]">
                  Government Admin requests are bound to verified account IDs and cannot be
                  self-activated.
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
                  Submit your official department details and canonical State/UT jurisdiction.
                  Approval grants permissions strictly to the linked account ID.
                </p>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Official full name"
                  aria-label="Official full name"
                  className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Official email (e.g., officer@tourism.gov.in)"
                  aria-label="Official email"
                  className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="Department / Directorate"
                  aria-label="Department or Directorate"
                  className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  placeholder="Designation"
                  aria-label="Designation"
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
                  Submit Request
                </button>
                <button
                  type="button"
                  onClick={() => setMode('login')}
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
