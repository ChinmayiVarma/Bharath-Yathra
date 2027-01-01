import { useState } from 'react';
import { ShieldCheck, CheckCircle2, Info, Lock } from 'lucide-react';
import type { ContributorKycStatus } from '../types/rbac';

interface ContributorKycCardProps {
  kycStatus: ContributorKycStatus;
  bonusCredits: number;
  isSupabaseSession: boolean;
}

export function ContributorKycCard({
  kycStatus,
  bonusCredits,
  isSupabaseSession,
}: ContributorKycCardProps) {
  const [consent, setConsent] = useState(false);
  const [notice, setNotice] = useState('');

  const isVerified = kycStatus.status === 'verified';

  const handleStartKyc = () => {
    if (!consent) {
      setNotice('Please review the privacy notice and check the consent box first.');
      return;
    }
    setNotice(
      'Optional trusted KYC provider integration is not yet activated in this environment. You can continue submitting destinations using your verified Email OTP without KYC.',
    );
  };

  return (
    <section className="rounded-lg border border-[#E6E0D5] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6E0D5] pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.12em] text-[#1E3A5F]">
            <ShieldCheck className="h-4 w-4" />
            <span>Optional Verified Contributor KYC</span>
          </div>
          <h3 className="mt-1 font-serif text-xl font-medium text-[#1C1917]">
            {isVerified
              ? 'Verified Contributor Badge Active'
              : 'Optional Identity Verification (Not Required to Submit)'}
          </h3>
        </div>

        {isVerified ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B4D3E]/10 px-3 py-1 text-xs font-medium text-[#1B4D3E]">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Verified Contributor
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F2EFE9] px-3 py-1 text-xs font-medium text-[#57534E]">
            Optional · Email OTP Active
          </span>
        )}
      </div>

      {isVerified ? (
        <div className="mt-4 space-y-2 text-xs text-[#57534E]">
          <p className="text-[#1B4D3E]">
            Your identity was verified via a trusted backend callback
            {kycStatus.provider ? ` (${kycStatus.provider})` : ''}.
            {kycStatus.bonusAwarded
              ? ` One-time +${bonusCredits} Yathra Credits KYC bonus awarded.`
              : ''}
          </p>
          <p className="font-mono text-[11px] text-[#78716C]">
            Reference ID: {kycStatus.providerReferenceId ?? 'Recorded'} · Content submissions still
            require admin moderation.
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-md bg-[#FAF8F4] p-3 text-xs">
              <p className="font-medium text-[#1C1917]">Security Purpose</p>
              <p className="mt-1 text-[#57534E]">
                Establishes verified contributor identity for higher-trust heritage curation.
              </p>
            </div>
            <div className="rounded-md bg-[#FAF8F4] p-3 text-xs">
              <p className="font-medium text-[#1C1917]">Benefits</p>
              <p className="mt-1 text-[#57534E]">
                Unlocks the <strong>Verified Contributor</strong> badge and a one-time{' '}
                <strong>+{bonusCredits} Yathra Credits</strong> bonus after backend verification.
              </p>
            </div>
            <div className="rounded-md bg-[#FAF8F4] p-3 text-xs">
              <p className="font-medium text-[#1C1917]">Data Minimisation</p>
              <p className="mt-1 text-[#57534E]">
                Stores only provider reference ID, status, and timestamp — never Aadhaar/passport
                numbers, scans, or biometrics.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-md bg-[#F2EFE9] p-3 text-xs text-[#57534E]">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1E3A5F]" />
            <p>
              KYC is completely optional. Registered Contributors can submit destinations using
              Email OTP alone, and KYC verification is separate from contributor-role and content
              approval.
            </p>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[#292524]">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => {
                setConsent(e.target.checked);
                setNotice('');
              }}
              className="mt-0.5"
            />
            <span>
              I understand the purpose, minimal data retention, and consent to initiating a future
              trusted KYC provider check (verified strictly via backend callback, never simulated).
            </span>
          </label>

          {notice && (
            <p className="rounded-md bg-[#1E3A5F]/8 px-3 py-2 text-xs text-[#1E3A5F]">{notice}</p>
          )}

          <button
            type="button"
            disabled={!isSupabaseSession}
            onClick={handleStartKyc}
            className="inline-flex items-center gap-2 rounded-md border border-[#1E3A5F] px-4 py-2 text-xs font-medium text-[#1E3A5F] transition-colors hover:bg-[#1E3A5F] hover:text-[#FAF8F4] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Lock className="h-3.5 w-3.5" />
            {isSupabaseSession
              ? 'Verify via Trusted KYC Provider (Coming Soon)'
              : 'Sign in with Supabase Email OTP First'}
          </button>
        </div>
      )}
    </section>
  );
}
