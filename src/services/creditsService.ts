import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type {
  ContributorKycStatus,
  CreditRewardConfig,
  CreditRewardKey,
  CreditTransaction,
  CreditWallet,
  DbContributionSubmission,
  QuizCreditClaim,
} from '../types/rbac';

export const DEFAULT_REWARD_CONFIGS: Record<CreditRewardKey, CreditRewardConfig> = {
  quiz_pass: {
    rewardKey: 'quiz_pass',
    label: 'Quiz completed (>= 50% score)',
    credits: 10,
    isActive: true,
  },
  contributor_kyc_bonus: {
    rewardKey: 'contributor_kyc_bonus',
    label: 'Verified Contributor KYC bonus (one-time)',
    credits: 25,
    isActive: true,
  },
  destination_submission: {
    rewardKey: 'destination_submission',
    label: 'Destination submission approved',
    credits: 30,
    isActive: true,
  },
  destination_photo: {
    rewardKey: 'destination_photo',
    label: 'Destination photograph approved',
    credits: 10,
    isActive: true,
  },
  travel_review: {
    rewardKey: 'travel_review',
    label: 'Travel review approved',
    credits: 10,
    isActive: true,
  },
  travel_tip: {
    rewardKey: 'travel_tip',
    label: 'Local travel tip approved',
    credits: 10,
    isActive: true,
  },
  safety_info: {
    rewardKey: 'safety_info',
    label: 'Useful safety information approved',
    credits: 15,
    isActive: true,
  },
  info_correction: {
    rewardKey: 'info_correction',
    label: 'Incorrect-information report approved',
    credits: 10,
    isActive: true,
  },
};

export interface UserCreditsState {
  authoritative: boolean;
  wallet: CreditWallet | null;
  transactions: CreditTransaction[];
  quizClaims: QuizCreditClaim[];
  submissions: DbContributionSubmission[];
  rewardConfigs: Record<CreditRewardKey, CreditRewardConfig>;
  kycStatus: ContributorKycStatus;
  error: string | null;
}

export interface QuizCreditSubmitResult {
  ok: boolean;
  completed: boolean;
  passed: boolean;
  scorePercent: number;
  correctCount: number;
  totalQuestions: number;
  creditsAwarded: number;
  alreadyClaimed: boolean;
  quizKey: string;
  error: string | null;
}

export interface ModerationCreditResult {
  ok: boolean;
  status?: 'approved' | 'rejected';
  creditsAwarded?: number;
  error: string | null;
}

const EMPTY_KYC_STATUS: ContributorKycStatus = {
  status: 'not_started',
  provider: null,
  providerReferenceId: null,
  verifiedAt: null,
  bonusAwarded: false,
};

function mapWalletRow(userId: string, row: Record<string, unknown> | null): CreditWallet {
  if (!row) {
    return {
      userId,
      availableCredits: 0,
      totalEarned: 0,
      totalRedeemed: 0,
      updatedAt: new Date().toISOString(),
    };
  }
  return {
    userId: String(row.user_id ?? userId),
    availableCredits: Number(row.available_credits ?? 0),
    totalEarned: Number(row.total_earned ?? 0),
    totalRedeemed: Number(row.total_redeemed ?? 0),
    updatedAt: String(row.updated_at ?? new Date().toISOString()),
  };
}

function mapTxRow(row: Record<string, unknown>): CreditTransaction {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    amount: Number(row.amount ?? 0),
    txType: row.tx_type as CreditTransaction['txType'],
    rewardKey: (row.reward_key as CreditRewardKey | null) ?? null,
    description: String(row.description ?? ''),
    referenceType: row.reference_type ? String(row.reference_type) : null,
    referenceId: row.reference_id ? String(row.reference_id) : null,
    actedBy: row.acted_by ? String(row.acted_by) : null,
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapSubmissionRow(row: Record<string, unknown>): DbContributionSubmission {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    authorRole: row.author_role === 'traveller' ? 'traveller' : 'contributor',
    contributionType: (row.contribution_type as CreditRewardKey) ?? 'destination_submission',
    title: String(row.title ?? ''),
    state: row.state ? String(row.state) : null,
    destinationId: typeof row.destination_id === 'number' ? row.destination_id : null,
    evidenceNotes: row.evidence_notes ? String(row.evidence_notes) : null,
    status: (row.status as DbContributionSubmission['status']) ?? 'pending',
    reviewedBy: row.reviewed_by ? String(row.reviewed_by) : null,
    reviewNote: row.review_note ? String(row.review_note) : null,
    reviewedAt: row.reviewed_at ? String(row.reviewed_at) : null,
    creditsAwarded: Number(row.credits_awarded ?? 0),
    createdAt: String(row.created_at ?? new Date().toISOString()),
  };
}

/**
 * Loads the authenticated user's authoritative Yathra Credits state from Supabase.
 * Never uses localStorage as an authoritative source for real Yathra Credits.
 */
export async function fetchUserCreditsState(userId: string): Promise<UserCreditsState> {
  if (!isSupabaseConfigured() || !supabase || !userId) {
    return {
      authoritative: false,
      wallet: null,
      transactions: [],
      quizClaims: [],
      submissions: [],
      rewardConfigs: DEFAULT_REWARD_CONFIGS,
      kycStatus: EMPTY_KYC_STATUS,
      error: null,
    };
  }

  try {
    const [walletRes, txRes, claimsRes, subsRes, cfgRes, kycRes] = await Promise.all([
      supabase
        .from('credit_wallets')
        .select('user_id, available_credits, total_earned, total_redeemed, updated_at')
        .eq('user_id', userId)
        .maybeSingle(),
      supabase
        .from('credit_transactions')
        .select('id, user_id, amount, tx_type, reward_key, description, reference_type, reference_id, acted_by, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .from('quiz_credit_claims')
        .select('id, quiz_key, destination_id, score_percent, credits_awarded, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
      supabase
        .from('contribution_submissions')
        .select('id, user_id, author_role, contribution_type, title, state, destination_id, evidence_notes, status, reviewed_by, review_note, reviewed_at, credits_awarded, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false }),
      supabase
        .from('credit_reward_configs')
        .select('reward_key, label, credits, is_active'),
      supabase
        .from('contributor_kyc_verifications')
        .select('status, provider, provider_reference_id, verified_at, bonus_transaction_id')
        .eq('user_id', userId)
        .maybeSingle(),
    ]);

    if (walletRes.error || txRes.error) {
      return {
        authoritative: false,
        wallet: null,
        transactions: [],
        quizClaims: [],
        submissions: [],
        rewardConfigs: DEFAULT_REWARD_CONFIGS,
        kycStatus: EMPTY_KYC_STATUS,
        error: walletRes.error?.message ?? txRes.error?.message ?? 'Yathra Credits tables are not yet active in Supabase.',
      };
    }

    const rewardConfigs: Record<CreditRewardKey, CreditRewardConfig> = { ...DEFAULT_REWARD_CONFIGS };
    if (!cfgRes.error && Array.isArray(cfgRes.data)) {
      for (const row of cfgRes.data as Array<Record<string, unknown>>) {
        const key = row.reward_key as CreditRewardKey;
        if (key && key in rewardConfigs) {
          rewardConfigs[key] = {
            rewardKey: key,
            label: String(row.label ?? rewardConfigs[key].label),
            credits: Number(row.credits ?? rewardConfigs[key].credits),
            isActive: Boolean(row.is_active ?? true),
          };
        }
      }
    }

    const kycRow = kycRes.data as Record<string, unknown> | null;
    const kycStatus: ContributorKycStatus = kycRow
      ? {
          status: (kycRow.status as ContributorKycStatus['status']) ?? 'not_started',
          provider: kycRow.provider ? String(kycRow.provider) : null,
          providerReferenceId: kycRow.provider_reference_id ? String(kycRow.provider_reference_id) : null,
          verifiedAt: kycRow.verified_at ? String(kycRow.verified_at) : null,
          bonusAwarded: Boolean(kycRow.bonus_transaction_id),
        }
      : EMPTY_KYC_STATUS;

    return {
      authoritative: true,
      wallet: mapWalletRow(userId, walletRes.data as Record<string, unknown> | null),
      transactions: (txRes.data ?? []).map((r) => mapTxRow(r as Record<string, unknown>)),
      quizClaims: (claimsRes.data ?? []).map((r: Record<string, unknown>) => ({
        id: String(r.id),
        quizKey: String(r.quiz_key),
        destinationId: typeof r.destination_id === 'number' ? r.destination_id : null,
        scorePercent: Number(r.score_percent ?? 0),
        creditsAwarded: Number(r.credits_awarded ?? 0),
        createdAt: String(r.created_at ?? new Date().toISOString()),
      })),
      submissions: (subsRes.data ?? []).map((r) => mapSubmissionRow(r as Record<string, unknown>)),
      rewardConfigs,
      kycStatus,
      error: null,
    };
  } catch (err) {
    return {
      authoritative: false,
      wallet: null,
      transactions: [],
      quizClaims: [],
      submissions: [],
      rewardConfigs: DEFAULT_REWARD_CONFIGS,
      kycStatus: EMPTY_KYC_STATUS,
      error: err instanceof Error ? err.message : 'Unable to load Yathra Credits.',
    };
  }
}

/**
 * Submits completed quiz answers to the trusted PostgreSQL RPC `submit_quiz_for_credits`.
 * Quiz identity (`destination_id` or NULL for full quiz) and question membership are
 * validated server-side against `public.quiz_questions`.
 */
export async function submitQuizForCredits(params: {
  destinationId: number | null;
  answersByQuestionId: Record<string, 'A' | 'B' | 'C' | 'D'>;
}): Promise<QuizCreditSubmitResult> {
  if (!isSupabaseConfigured() || !supabase) {
    return {
      ok: false,
      completed: false,
      passed: false,
      scorePercent: 0,
      correctCount: 0,
      totalQuestions: 0,
      creditsAwarded: 0,
      alreadyClaimed: false,
      quizKey: params.destinationId !== null ? `dest:${params.destinationId}` : 'all',
      error: 'Sign in with a Supabase-backed account to earn authoritative Yathra Credits.',
    };
  }

  const { data, error } = await supabase.rpc('submit_quiz_for_credits', {
    p_destination_id: params.destinationId,
    p_answers: params.answersByQuestionId,
  });

  if (error || !data) {
    return {
      ok: false,
      completed: false,
      passed: false,
      scorePercent: 0,
      correctCount: 0,
      totalQuestions: 0,
      creditsAwarded: 0,
      alreadyClaimed: false,
      quizKey: params.destinationId !== null ? `dest:${params.destinationId}` : 'all',
      error: error?.message ?? 'Could not grade quiz on server.',
    };
  }

  const res = data as Record<string, unknown>;
  return {
    ok: true,
    completed: Boolean(res.completed),
    passed: Boolean(res.passed),
    scorePercent: Number(res.score_percent ?? 0),
    correctCount: Number(res.correct_count ?? 0),
    totalQuestions: Number(res.total_questions ?? 0),
    creditsAwarded: Number(res.credits_awarded ?? 0),
    alreadyClaimed: Boolean(res.already_claimed),
    quizKey: String(res.quiz_key ?? 'all'),
    error: null,
  };
}

const ALLOWED_CONTRIBUTION_TYPES: ReadonlySet<CreditRewardKey> = new Set([
  'destination_submission',
  'destination_photo',
  'travel_review',
  'travel_tip',
  'safety_info',
  'info_correction',
]);

export async function submitContributionForReview(params: {
  authorRole: 'contributor' | 'traveller';
  contributionType: CreditRewardKey;
  title: string;
  state: string | null;
  destinationId: number | null;
  evidenceNotes: string;
  payload?: Record<string, unknown>;
}): Promise<{ ok: boolean; submissionId: string | null; error: string | null }> {
  if (!ALLOWED_CONTRIBUTION_TYPES.has(params.contributionType)) {
    return { ok: false, submissionId: null, error: 'Invalid contribution type.' };
  }
  const cleanTitle = params.title.trim();
  if (cleanTitle.length < 3) {
    return { ok: false, submissionId: null, error: 'Title must be at least 3 characters.' };
  }

  if (!isSupabaseConfigured() || !supabase) {
    return {
      ok: false,
      submissionId: null,
      error: 'Supabase is not configured for server-backed submissions.',
    };
  }

  const { data, error } = await supabase.rpc('submit_contribution_for_review', {
    p_author_role: params.authorRole,
    p_contribution_type: params.contributionType,
    p_title: cleanTitle,
    p_state: params.state,
    p_destination_id: params.destinationId,
    p_payload: params.payload ?? {},
    p_evidence_notes: params.evidenceNotes,
  });

  if (error) {
    return { ok: false, submissionId: null, error: error.message };
  }
  return { ok: true, submissionId: data ? String(data) : null, error: null };
}

export async function moderateContributionSubmission(params: {
  submissionId: string;
  decision: 'approved' | 'rejected';
  note: string;
}): Promise<ModerationCreditResult> {
  if (!isSupabaseConfigured() || !supabase) {
    return { ok: false, error: 'Supabase is not configured.' };
  }

  const { data, error } = await supabase.rpc('moderate_contribution_submission', {
    p_submission_id: params.submissionId,
    p_decision: params.decision,
    p_note: params.note,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  const res = (data ?? {}) as Record<string, unknown>;
  return {
    ok: true,
    status: (res.status as 'approved' | 'rejected') ?? params.decision,
    creditsAwarded: Number(res.credits_awarded ?? 0),
    error: null,
  };
}

export async function reverseCreditTransaction(params: {
  transactionId: string;
  reason: string;
}): Promise<{ ok: boolean; error: string | null }> {
  if (!isSupabaseConfigured() || !supabase) {
    return { ok: false, error: 'Supabase is not configured.' };
  }

  const { error } = await supabase.rpc('reverse_credit_transaction', {
    p_transaction_id: params.transactionId,
    p_reason: params.reason,
  });

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true, error: null };
}

export async function fetchAdminCreditsOverview(): Promise<{
  submissions: DbContributionSubmission[];
  transactions: CreditTransaction[];
  error: string | null;
}> {
  if (!isSupabaseConfigured() || !supabase) {
    return { submissions: [], transactions: [], error: null };
  }

  const [subsRes, txRes] = await Promise.all([
    supabase
      .from('contribution_submissions')
      .select('id, user_id, author_role, contribution_type, title, state, destination_id, evidence_notes, status, reviewed_by, review_note, reviewed_at, credits_awarded, created_at')
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('credit_transactions')
      .select('id, user_id, amount, tx_type, reward_key, description, reference_type, reference_id, acted_by, created_at')
      .order('created_at', { ascending: false })
      .limit(100),
  ]);

  if (subsRes.error) {
    return { submissions: [], transactions: [], error: subsRes.error.message };
  }

  return {
    submissions: (subsRes.data ?? []).map((r) => mapSubmissionRow(r as Record<string, unknown>)),
    transactions: txRes.error
      ? []
      : (txRes.data ?? []).map((r) => mapTxRow(r as Record<string, unknown>)),
    error: null,
  };
}
