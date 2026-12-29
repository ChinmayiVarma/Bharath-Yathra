import { useEffect, useState } from 'react';
import { X, Loader2, ShieldCheck, Eye, EyeOff, Lock } from 'lucide-react';
import type { RoleCategory, UserAccount } from '../types/rbac';
import { isValidEmail } from '../services/verificationService';
import { signInAdminWithSupabase } from '../services/adminAuthService';
import { useModalBehavior } from '../hooks/useModalBehavior';

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdminLoginSuccess: (
    account: UserAccount,
    targetRole: Extract<RoleCategory, 'admin' | 'reviewer'>,
  ) => void;
}

export function AdminLoginModal({
  isOpen,
  onClose,
  onAdminLoginSuccess,
}: AdminLoginModalProps) {
  useModalBehavior(isOpen, onClose);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setPassword('');
      setShowPassword(false);
      setError('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanEmail = email.trim().toLowerCase();

    if (!isValidEmail(cleanEmail)) {
      setError('Enter a valid administrator email address.');
      return;
    }
    if (password.length < 6) {
      setError('Enter your administrator password (at least 6 characters).');
      return;
    }

    setLoading(true);
    const result = await signInAdminWithSupabase(cleanEmail, password);
    setLoading(false);

    if (!result.ok || !result.account || !result.targetRole) {
      setError(result.error ?? 'Authentication failed.');
      return;
    }

    onAdminLoginSuccess(result.account, result.targetRole);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Administrator and Government Authority Sign In"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-lg bg-[#FAF8F4] p-6 text-[#1C1917] shadow-2xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E6E0D5] pb-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.12em] text-[#1E3A5F]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Restricted Access
            </p>
            <h2 className="mt-1 font-serif text-2xl font-medium text-[#1C1917]">
              Admin &amp; Government Authority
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
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A5F]" />
          <p>
            Sign in with your provisioned Super Admin, Government Administrator, or Moderator
            credentials. Public registration is disabled for administrative accounts.
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-md bg-[#8C2D2D]/10 px-3 py-2 text-xs text-[#8C2D2D]"
          >
            {error}
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <label className="block text-sm">
            <span className="font-medium text-[#1C1917]">Official Email</span>
            <input
              type="email"
              required
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="authority@organization.gov.in"
              className="mt-1.5 w-full rounded-md border border-[#D6CEBE] bg-white px-3 py-2 text-sm focus:border-[#1E3A5F] focus:outline-none"
            />
          </label>

          <label className="block text-sm">
            <span className="font-medium text-[#1C1917]">Password</span>
            <div className="relative mt-1.5">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full rounded-md border border-[#D6CEBE] bg-white py-2 pl-3 pr-10 text-sm focus:border-[#1E3A5F] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-[#57534E] hover:text-[#1C1917]"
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
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Verify &amp; Sign In
          </button>
        </form>
      </div>
    </div>
  );
}
