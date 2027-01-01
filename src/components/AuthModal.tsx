import { useEffect, useState } from 'react';
import { X, Loader2, Mail, ShieldCheck, Eye, EyeOff, Lock, ArrowLeft } from 'lucide-react';
import type { RoleCategory, UserAccount } from '../types/rbac';
import { DEMO_EMAIL_OTP, isValidEmail, isValidPhone } from '../services/verificationService';
import {
  completePublicSignupPassword,
  fetchAuthenticatedUserAccountResult,
  isDemoOtpAllowed,
  PUBLIC_PASSWORD_MIN_LENGTH,
  sendPublicEmailOtp,
  signInPublicWithPassword,
  signInWithDemoOtp,
  validatePublicPassword,
  verifyPublicEmailOtp,
} from '../services/publicAuthService';
import { signOutAdminFromSupabase } from '../services/adminAuthService';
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
  const [step, setStep] = useState<'form' | 'otp' | 'password'>('form');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [verifiedSignupEmail, setVerifiedSignupEmail] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [loginHydrationPending, setLoginHydrationPending] = useState(false);
  const [age, setAge] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [govtSuccess, setGovtSuccess] = useState(false);
  const demoOtpEnabled = isDemoOtpAllowed();

  // Govt admin request fields
  const [department, setDepartment] = useState('');
  const [designation, setDesignation] = useState('');
  const [jurisdiction, setJurisdiction] = useState('Andhra Pradesh');

  useEffect(() => {
    if (isOpen) {
      const cleanEmail = email.trim().toLowerCase();
      const hasVerifiedSignup =
        initialMode === 'signup' && Boolean(verifiedSignupEmail && verifiedSignupEmail === cleanEmail);
      setMode(initialMode);
      setStep(hasVerifiedSignup ? 'password' : 'form');
      setError('');
      setStatusMessage(
        hasVerifiedSignup
          ? `Email ${verifiedSignupEmail} is already verified. Create your password to finish.`
          : '',
      );
      setGovtSuccess(false);
      setOtp('');
      if (!hasVerifiedSignup) {
        setPassword('');
        setConfirmPassword('');
        setPasswordSaved(false);
      }
      setLoginHydrationPending(false);
      setShowPassword(false);
      setShowConfirmPassword(false);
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

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError('');
    setStatusMessage('');
    const cleanEmail = email.trim().toLowerCase();

    if (!isValidEmail(cleanEmail)) {
      return setError('Please enter a valid email address.');
    }
    if (!password) {
      return setError('Please enter your password.');
    }

    setLoading(true);
    try {
      const res = await signInPublicWithPassword({ email: cleanEmail, password });
      if (!res.ok || !res.account) {
        if (res.retryable) {
          setLoginHydrationPending(true);
          setStatusMessage(
            'Your password was verified, but loading your profile failed. Retry below or sign out.',
          );
        }
        const errMsg = res.error ?? 'Invalid email or password.';
        if (demoOtpEnabled && errMsg === 'Invalid email or password.') {
          return setError(
            'Invalid email or password. Note: accounts created with Simulated Demo OTP are local-only and do not save passwords to Supabase — use "Sign in with Simulated Demo OTP" below.',
          );
        }
        return setError(errMsg);
      }

      setLoginHydrationPending(false);
      setPassword('');
      onAuthSuccess(res.account, false, targetRole);
      onClose();
    } catch {
      setError('Network error while signing in. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleRetryLoginHydration = async () => {
    if (loading) return;
    setError('');
    setLoading(true);
    try {
      const hydrated = await fetchAuthenticatedUserAccountResult();
      if (hydrated.status === 'ok' && hydrated.account) {
        setLoginHydrationPending(false);
        setPassword('');
        onAuthSuccess(hydrated.account, false, targetRole);
        onClose();
        return;
      }
      if (hydrated.status === 'unauthenticated') {
        setLoginHydrationPending(false);
        setStatusMessage('');
        return setError('Your session expired. Please sign in again.');
      }
      return setError(
        hydrated.error ?? 'Still unable to load your profile from the database. Please retry or sign out.',
      );
    } catch {
      setError('Network error while loading your profile. Please retry or sign out.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOutPendingLogin = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const res = await signOutAdminFromSupabase();
      if (!res.ok) {
        return setError(res.error ?? 'Could not sign out. Please try again.');
      }
      setLoginHydrationPending(false);
      setPassword('');
      setError('');
      setStatusMessage('Signed out cleanly. You can sign in again anytime.');
    } catch {
      setError('Network error while signing out. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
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
      if (verifiedSignupEmail && verifiedSignupEmail === cleanEmail) {
        setStep('password');
        setStatusMessage(`Email ${cleanEmail} is already verified. Create your password to finish.`);
        return;
      }
    }

    if (!isValidEmail(cleanEmail)) {
      return setError('Please enter a valid email address.');
    }

    if (demoOtpEnabled) {
      setPasswordSaved(false);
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
    try {
      const res = await sendPublicEmailOtp({
        email: cleanEmail,
        mode: mode === 'signup' ? 'signup' : 'login',
        fullName: mode === 'signup' ? name.trim() : undefined,
        age: mode === 'signup' ? parsedAge : undefined,
        phone: mode === 'signup' && phone.trim() ? phone.trim() : undefined,
      });

      if (!res.ok) {
        if (res.retryAfterSeconds) {
          setResendCooldown(setOtpCooldown(cleanEmail, res.retryAfterSeconds));
        }
        return setError(res.error ?? 'Could not send verification code.');
      }

      setPasswordSaved(false);
      setOtp('');
      setStep('otp');
      setResendCooldown(setOtpCooldown(cleanEmail));
      setStatusMessage(
        `Verification code requested for ${cleanEmail}. If email delivery is enabled and rate limits allow, check your inbox and spam folder.`,
      );
    } catch {
      setError('Network error while requesting verification code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (demoOtpEnabled) return;
    const cleanEmail = email.trim().toLowerCase();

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
    try {
      const res = await sendPublicEmailOtp({
        email: cleanEmail,
        mode: mode === 'signup' ? 'signup' : 'login',
        fullName: mode === 'signup' ? name.trim() : undefined,
        age: mode === 'signup' ? parsedAge : undefined,
        phone: mode === 'signup' && phone.trim() ? phone.trim() : undefined,
      });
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
    } catch {
      setError('Network error while resending verification code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError('');
    setStatusMessage('');
    const cleanEmail = email.trim().toLowerCase();
    setLoading(true);

    try {
      if (demoOtpEnabled) {
        const simCheck = await signInWithDemoOtp({
          email: cleanEmail,
          otp,
          fullName: mode === 'signup' ? name.trim() : undefined,
          selectedRole: targetRole,
        });
        if (!simCheck.ok || !simCheck.account) {
          return setError(simCheck.error ?? 'Invalid simulated verification code.');
        }
        if (mode === 'login') {
          setPassword('');
          onAuthSuccess(simCheck.account, false, targetRole);
          onClose();
          return;
        }
        setVerifiedSignupEmail(cleanEmail);
        setStep('password');
        setStatusMessage('Demo OTP verified. Create a password to finish registration.');
        return;
      }

      const res = await verifyPublicEmailOtp({
        email: cleanEmail,
        token: otp,
        fallbackName: mode === 'signup' ? name.trim() : undefined,
      });

      if (!res.ok || !res.account) {
        return setError(res.error ?? 'Invalid or expired verification code.');
      }

      setVerifiedSignupEmail(cleanEmail);
      setStep('password');
      setStatusMessage('Email verified. Create a password to complete your registration.');
    } catch {
      setError('Network error while verifying code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteSignupPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError('');
    const cleanEmail = email.trim().toLowerCase();

    if (!verifiedSignupEmail || verifiedSignupEmail !== cleanEmail) {
      setStep('form');
      return setError('Email verification is required before creating a password.');
    }

    if (!passwordSaved) {
      const pwCheck = validatePublicPassword(password, confirmPassword);
      if (!pwCheck.valid) {
        return setError(pwCheck.error ?? 'Choose a stronger password.');
      }
    }

    setLoading(true);
    try {
      const res = demoOtpEnabled
        ? await signInWithDemoOtp({
            email: cleanEmail,
            otp,
            fullName: name.trim(),
            age: age ? Number.parseInt(age, 10) : undefined,
            phone: phone.trim() ? phone.trim() : undefined,
            selectedRole: targetRole,
          })
        : await completePublicSignupPassword({
            expectedEmail: verifiedSignupEmail,
            password,
            confirmPassword,
            fullName: name.trim(),
            skipPasswordUpdate: passwordSaved,
          });

      if (!res.ok || !res.account) {
        if (res.passwordSaved) {
          setPasswordSaved(true);
          setStatusMessage(
            'Your password is saved. Click Retry Finishing Setup or switch to Sign In with your new password.',
          );
        }
        return setError(res.error ?? 'Could not complete registration.');
      }

      const enrichedAccount: UserAccount = {
        ...res.account,
        age: age ? Number.parseInt(age, 10) : res.account.age,
        phone: phone.trim() ? phone.trim() : res.account.phone,
      };

      setPassword('');
      setConfirmPassword('');
      setVerifiedSignupEmail(null);
      setPasswordSaved(false);
      onAuthSuccess(enrichedAccount, true, targetRole);
      onClose();
    } catch {
      setError('Network error while completing registration. Please try again.');
    } finally {
      setLoading(false);
    }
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
              {targetRole ? `Entry · ${ROLE_LABELS[targetRole]}` : 'Bharat Yathra Account'}
            </p>
            <h2 className="mt-1 font-serif text-2xl font-medium text-[#1C1917]">
              {mode === 'govt_request'
                ? 'Request Tourism Admin Access'
                : mode === 'login'
                  ? 'Sign in to Bharat Yathra'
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

        {demoOtpEnabled && mode === 'signup' && (
          <div className="mt-3 rounded-md border border-[#8A5A18]/30 bg-[#8A5A18]/8 p-3 text-xs text-[#292524]">
            <p>
              <strong className="text-[#8A5A18]">
                Simulated Demo OTP Mode (Staging Preview Only)
              </strong>
              <span className="mt-0.5 block text-[11px] text-[#57534E]">
                Real email OTP sending is disabled in staging. Use demo code{' '}
                <code>{DEMO_EMAIL_OTP}</code> during Step 1 (works without Gmail delivery). Demo OTP
                creates a local prototype account only — passwords are never stored and
                password-based sign-in is not enabled for demo accounts.
              </span>
            </p>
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
                setPassword('');
                setConfirmPassword('');
                setVerifiedSignupEmail(null);
                setPasswordSaved(false);
                setLoginHydrationPending(false);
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
                setPassword('');
                setConfirmPassword('');
                setVerifiedSignupEmail(null);
                setPasswordSaved(false);
                setLoginHydrationPending(false);
              }}
              className={`rounded-md py-1.5 text-xs font-medium transition-colors ${
                mode === 'signup' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
              }`}
            >
              Sign Up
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
          <form onSubmit={handlePasswordSignIn} className="mt-5 space-y-4">
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Email address</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                className="mt-1.5 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-base focus:border-[#1E3A5F] focus:outline-none sm:text-sm"
              />
            </label>

            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Password</span>
              <div className="relative mt-1.5">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 pr-10 text-base focus:border-[#1E3A5F] focus:outline-none sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#57534E] hover:text-[#1C1917]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47] disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
              Sign In
            </button>

            {demoOtpEnabled && (
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setError('');
                  const cleanEmail = email.trim().toLowerCase();
                  if (!isValidEmail(cleanEmail)) {
                    return setError('Please enter your email address above first.');
                  }
                  setOtp('');
                  setStep('otp');
                  setStatusMessage(
                    `Simulated Demo OTP mode active for ${cleanEmail}. Enter demo code ${DEMO_EMAIL_OTP} below (prototype simulation only — not real email verification).`,
                  );
                }}
                className="flex w-full items-center justify-center gap-2 rounded-md border border-[#8A5A18]/40 bg-[#8A5A18]/8 px-4 py-2 text-xs font-medium text-[#8A5A18] transition-colors hover:bg-[#8A5A18]/15 disabled:opacity-60"
              >
                <Mail className="h-3.5 w-3.5" />
                Sign in with Simulated Demo OTP (Staging Preview)
              </button>
            )}

            {loginHydrationPending && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#8A5A18]/30 bg-[#8A5A18]/8 p-3 text-xs">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleRetryLoginHydration}
                  className="font-medium text-[#1E3A5F] hover:underline disabled:opacity-50"
                >
                  Retry Loading Account
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleSignOutPendingLogin}
                  className="font-medium text-[#8C2D2D] hover:underline disabled:opacity-50"
                >
                  Sign Out Session
                </button>
              </div>
            )}

            <p className="text-center text-xs text-[#57534E]">
              New to Bharat Yathra?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setStep('form');
                  setError('');
                  setPassword('');
                  setConfirmPassword('');
                  setPasswordSaved(false);
                  setLoginHydrationPending(false);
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
                onChange={(e) => {
                  const next = e.target.value;
                  setEmail(next);
                  if (verifiedSignupEmail && next.trim().toLowerCase() !== verifiedSignupEmail) {
                    setVerifiedSignupEmail(null);
                    setPassword('');
                    setConfirmPassword('');
                    setPasswordSaved(false);
                    setOtp('');
                    setShowPassword(false);
                    setShowConfirmPassword(false);
                    setError('');
                    setStatusMessage(
                      'Email changed — please verify the new email address with an OTP.',
                    );
                  }
                }}
                placeholder="you@example.com"
                autoComplete="email"
                className="mt-1 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-base focus:border-[#1E3A5F] focus:outline-none sm:text-sm"
              />
              {verifiedSignupEmail && verifiedSignupEmail === email.trim().toLowerCase() && (
                <span className="mt-1 block text-[11px] font-medium text-[#1B4D3E]">
                  Verified: {verifiedSignupEmail}
                </span>
              )}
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
              {verifiedSignupEmail && verifiedSignupEmail === email.trim().toLowerCase()
                ? 'Continue to Create Password'
                : demoOtpEnabled
                  ? 'Continue with Simulated Demo OTP'
                  : 'Send Email Verification OTP'}
            </button>
          </form>
        )}

        {mode !== 'govt_request' && step === 'otp' && (
          <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
            <p className="text-xs leading-relaxed text-[#57534E]">
              {demoOtpEnabled ? (
                <>
                  {mode === 'signup' ? 'Step 1 of 2 — ' : ''}Enter the simulated demo code{' '}
                  <strong>{DEMO_EMAIL_OTP}</strong> for{' '}
                  <strong>{email.trim().toLowerCase()}</strong> (staging demonstration only — not
                  real email verification).
                </>
              ) : (
                <>
                  Step 1 of 2 — Enter the 6-digit verification code for{' '}
                  <strong>{email.trim().toLowerCase()}</strong>.
                </>
              )}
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
              Verify Email &amp; Continue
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
                className="inline-flex items-center gap-1 hover:text-[#1C1917]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Change email
              </button>
              {!demoOtpEnabled && (
                <button
                  type="button"
                  disabled={resendCooldown > 0 || loading}
                  onClick={handleResendOtp}
                  className="font-medium text-[#1E3A5F] hover:underline disabled:cursor-not-allowed disabled:text-[#A8A29E]"
                >
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend OTP'}
                </button>
              )}
            </div>
          </form>
        )}

        {mode === 'signup' && step === 'password' && (
          <form onSubmit={handleCompleteSignupPassword} className="mt-5 space-y-4">
            <p className="text-xs leading-relaxed text-[#57534E]">
              {demoOtpEnabled ? (
                <>
                  Step 2 of 2 (Demo Preview) — Enter a sample password (at least{' '}
                  {PUBLIC_PASSWORD_MIN_LENGTH} characters) to preview the UI for{' '}
                  <strong>{verifiedSignupEmail}</strong>. Passwords are not stored and
                  password-based sign-in is not enabled for local demo accounts.
                </>
              ) : (
                <>
                  Step 2 of 2 — Create a password (at least {PUBLIC_PASSWORD_MIN_LENGTH}{' '}
                  characters) for <strong>{verifiedSignupEmail}</strong>.
                </>
              )}
            </p>
            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Create Password *</span>
              <div className="relative mt-1.5">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={PUBLIC_PASSWORD_MIN_LENGTH}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={`At least ${PUBLIC_PASSWORD_MIN_LENGTH} characters`}
                  autoComplete="new-password"
                  className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 pr-10 text-base focus:border-[#1E3A5F] focus:outline-none sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#57534E] hover:text-[#1C1917]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>

            <label className="block text-sm">
              <span className="font-medium text-[#1C1917]">Confirm Password *</span>
              <div className="relative mt-1.5">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  minLength={PUBLIC_PASSWORD_MIN_LENGTH}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  className="w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 pr-10 text-base focus:border-[#1E3A5F] focus:outline-none sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((v) => !v)}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#57534E] hover:text-[#1C1917]"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors hover:bg-[#152B47] disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
              {passwordSaved ? 'Retry Finishing Setup' : 'Complete Registration'}
            </button>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setStep('form');
                  setPassword('');
                  setConfirmPassword('');
                  setError('');
                  setStatusMessage(
                    verifiedSignupEmail
                      ? `Email ${verifiedSignupEmail} remains verified. Update your details and continue.`
                      : '',
                  );
                }}
                className="inline-flex items-center gap-1 text-xs text-[#57534E] hover:text-[#1C1917]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to account details
              </button>
              {passwordSaved && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setStep('form');
                    setError('');
                    setStatusMessage('Sign in below using your verified email and new password.');
                  }}
                  className="text-xs font-medium text-[#1E3A5F] hover:underline"
                >
                  Sign In with Password
                </button>
              )}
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
