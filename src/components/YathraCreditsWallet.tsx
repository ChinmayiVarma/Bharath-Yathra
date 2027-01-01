import { Coins, Clock, ArrowUpRight, ArrowDownRight, Sparkles, ShieldAlert } from 'lucide-react';
import type { UserCreditsState } from '../services/creditsService';

interface YathraCreditsWalletProps {
  creditsState: UserCreditsState;
  loading?: boolean;
  title?: string;
  compact?: boolean;
}

export function YathraCreditsWallet({
  creditsState,
  loading = false,
  title = 'My Yathra Credits',
  compact = false,
}: YathraCreditsWalletProps) {
  const pendingCount = creditsState.submissions.filter((s) => s.status === 'pending').length;
  const approvedCount = creditsState.submissions.filter((s) => s.status === 'approved').length;

  return (
    <section className="rounded-lg border border-[#E6E0D5] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E6E0D5] pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.12em] text-[#1E3A5F]">
            <Coins className="h-4 w-4" />
            <span>Shared Yathra Credits Wallet</span>
          </div>
          <h3 className="mt-1 font-serif text-xl font-medium text-[#1C1917]">{title}</h3>
          <p className="mt-1 text-xs text-[#57534E]">
            Separate from Learning XP. Earned from verified quiz passes (≥50%, once per quiz),
            admin-approved contributions, and optional Verified Contributor KYC.
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium ${
            creditsState.authoritative
              ? 'bg-[#1B4D3E]/10 text-[#1B4D3E]'
              : 'bg-[#8A5A18]/10 text-[#8A5A18]'
          }`}
        >
          {creditsState.authoritative ? 'Database-Backed' : 'Awaiting DB Connection'}
        </span>
      </div>

      {!creditsState.authoritative && (
        <div className="mt-4 flex items-start gap-2.5 rounded-md bg-[#F2EFE9] p-3.5 text-xs text-[#57534E]">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#8A5A18]" />
          <div>
            <p className="font-medium text-[#1C1917]">
              Authoritative wallet requires an active Supabase session &amp; credits schema
            </p>
            <p className="mt-0.5">
              {creditsState.error
                ? creditsState.error
                : 'Real Yathra Credits are never stored or awarded in browser localStorage.'}
            </p>
          </div>
        </div>
      )}

      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-md bg-[#FAF8F4] p-3.5">
          <dt className="text-[11px] text-[#57534E]">Available Credits</dt>
          <dd className="mt-1 font-mono text-2xl font-semibold text-[#1E3A5F] tabular-nums">
            {loading ? '—' : (creditsState.wallet?.availableCredits ?? 0)}
          </dd>
        </div>
        <div className="rounded-md bg-[#FAF8F4] p-3.5">
          <dt className="text-[11px] text-[#57534E]">Total Earned</dt>
          <dd className="mt-1 font-mono text-2xl font-semibold text-[#1B4D3E] tabular-nums">
            {loading ? '—' : (creditsState.wallet?.totalEarned ?? 0)}
          </dd>
        </div>
        <div className="rounded-md bg-[#FAF8F4] p-3.5">
          <dt className="text-[11px] text-[#57534E]">Total Redeemed</dt>
          <dd className="mt-1 font-mono text-2xl font-semibold text-[#1C1917] tabular-nums">
            {loading ? '—' : (creditsState.wallet?.totalRedeemed ?? 0)}
          </dd>
        </div>
        <div className="rounded-md bg-[#FAF8F4] p-3.5">
          <dt className="text-[11px] text-[#57534E]">Pending Review</dt>
          <dd className="mt-1 flex items-baseline gap-1.5 font-mono text-2xl font-semibold text-[#8A5A18] tabular-nums">
            {loading ? '—' : pendingCount}
            <span className="font-sans text-[11px] font-normal text-[#57534E]">
              ({approvedCount} approved)
            </span>
          </dd>
        </div>
      </dl>

      {!compact && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h4 className="text-xs font-medium uppercase tracking-[0.1em] text-[#57534E]">
              Recent Transactions &amp; Reward History
            </h4>
            {creditsState.transactions.length === 0 ? (
              <p className="mt-3 rounded-md bg-[#FAF8F4] p-4 text-xs text-[#57534E]">
                No credit transactions recorded yet. Pending submissions do not appear as available
                credits until explicitly approved by an administrator.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-[#E6E0D5] rounded-md border border-[#E6E0D5]">
                {creditsState.transactions.slice(0, 8).map((tx) => {
                  const isPositive = tx.amount >= 0;
                  return (
                    <li
                      key={tx.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[#1C1917]">{tx.description}</p>
                        <p className="mt-0.5 text-[11px] text-[#78716C]">
                          {new Date(tx.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </p>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 font-mono font-semibold tabular-nums ${
                          isPositive ? 'text-[#1B4D3E]' : 'text-[#8C2D2D]'
                        }`}
                      >
                        {isPositive ? (
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowDownRight className="h-3.5 w-3.5" />
                        )}
                        {isPositive ? `+${tx.amount}` : tx.amount}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="lg:col-span-5 space-y-4">
            {creditsState.submissions.length > 0 && (
              <div>
                <h4 className="text-xs font-medium uppercase tracking-[0.1em] text-[#57534E]">
                  Contribution Status &amp; Rewards
                </h4>
                <ul className="mt-2.5 divide-y divide-[#E6E0D5] rounded-md border border-[#E6E0D5]">
                  {creditsState.submissions.slice(0, 6).map((sub) => {
                    const rewardPreview =
                      creditsState.rewardConfigs[sub.contributionType]?.credits ?? 10;
                    return (
                      <li key={sub.id} className="px-3.5 py-2.5 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[#1C1917]">{sub.title}</p>
                            <p className="mt-0.5 text-[11px] text-[#78716C]">
                              {sub.contributionType.replace(/_/g, ' ')} ·{' '}
                              {new Date(sub.createdAt).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[10px] font-medium uppercase ${
                              sub.status === 'approved'
                                ? 'bg-[#1B4D3E]/10 text-[#1B4D3E]'
                                : sub.status === 'rejected'
                                  ? 'bg-[#8C2D2D]/10 text-[#8C2D2D]'
                                  : 'bg-[#8A5A18]/10 text-[#8A5A18]'
                            }`}
                          >
                            {sub.status === 'approved'
                              ? `Approved (+${sub.creditsAwarded})`
                              : sub.status === 'rejected'
                                ? 'Rejected (0)'
                                : `Pending (+${rewardPreview})`}
                          </span>
                        </div>
                        {sub.reviewNote && (
                          <p className="mt-1 text-[11px] text-[#57534E]">Note: {sub.reviewNote}</p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div className="rounded-md bg-[#F2EFE9] p-4">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#1E3A5F]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>Partner Rewards · Coming Soon</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#57534E]">
                Future redemption options may include partner hotel discounts, guided-tour offers,
                local cultural experiences, and museum or attraction passes.
              </p>
              <p className="mt-2 flex items-start gap-1.5 text-[11px] text-[#78716C]">
                <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  No live hotel or commercial partnerships are active yet, and credits have no cash
                  withdrawal value.
                </span>
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
