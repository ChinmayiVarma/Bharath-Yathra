import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_REWARD_CONFIGS } from '../services/creditsService';

describe('creditsService (src/services/creditsService.ts)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('defines central reward configuration including 10 quiz credits and 25 KYC bonus', () => {
    expect(DEFAULT_REWARD_CONFIGS.quiz_pass.credits).toBe(10);
    expect(DEFAULT_REWARD_CONFIGS.contributor_kyc_bonus.credits).toBe(25);
    expect(DEFAULT_REWARD_CONFIGS.destination_submission.credits).toBe(30);
    expect(DEFAULT_REWARD_CONFIGS.destination_photo.credits).toBe(10);
    expect(DEFAULT_REWARD_CONFIGS.travel_tip.credits).toBe(10);
  });

  it('never uses localStorage as an authoritative source when Supabase is unconfigured', async () => {
    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => false,
      supabase: null,
    }));
    vi.resetModules();

    const { fetchUserCreditsState, submitQuizForCredits } = await import(
      '../services/creditsService'
    );

    const state = await fetchUserCreditsState('user-1');
    expect(state.authoritative).toBe(false);
    expect(state.wallet).toBeNull();
    expect(state.transactions).toEqual([]);

    const quizRes = await submitQuizForCredits({
      destinationId: null,
      answersByQuestionId: { q1: 'A' },
    });
    expect(quizRes.ok).toBe(false);
    expect(quizRes.creditsAwarded).toBe(0);
  });

  it('awards 10 credits for >=50% score, 0 for <50%, and prevents duplicate/concurrent quiz claims', async () => {
    const rpc = vi
      .fn()
      .mockResolvedValueOnce({
        data: {
          completed: true,
          passed: true,
          score_percent: 50,
          correct_count: 5,
          total_questions: 10,
          credits_awarded: 10,
          already_claimed: false,
          quiz_key: 'all',
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: {
          completed: true,
          passed: false,
          score_percent: 40,
          correct_count: 4,
          total_questions: 10,
          credits_awarded: 0,
          already_claimed: false,
          quiz_key: 'dest:1',
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: {
          completed: true,
          passed: true,
          score_percent: 90,
          correct_count: 9,
          total_questions: 10,
          credits_awarded: 0,
          already_claimed: true,
          quiz_key: 'all',
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: {
          completed: true,
          passed: true,
          score_percent: 90,
          correct_count: 9,
          total_questions: 10,
          credits_awarded: 0,
          already_claimed: true,
          quiz_key: 'all',
        },
        error: null,
      });

    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: { rpc },
    }));
    vi.resetModules();

    const { submitQuizForCredits } = await import('../services/creditsService');

    const passRes = await submitQuizForCredits({
      destinationId: null,
      answersByQuestionId: { q1: 'A' },
    });
    expect(passRes).toMatchObject({
      ok: true,
      passed: true,
      scorePercent: 50,
      creditsAwarded: 10,
      alreadyClaimed: false,
    });
    expect(rpc).toHaveBeenCalledWith('submit_quiz_for_credits', {
      p_destination_id: null,
      p_answers: { q1: 'A' },
    });

    const failRes = await submitQuizForCredits({
      destinationId: 1,
      answersByQuestionId: { q1: 'B' },
    });
    expect(failRes).toMatchObject({
      ok: true,
      passed: false,
      scorePercent: 40,
      creditsAwarded: 0,
    });

    // Repeat & concurrent attempts receive 0 additional credits
    const [repeat1, repeat2] = await Promise.all([
      submitQuizForCredits({ destinationId: null, answersByQuestionId: { q1: 'A' } }),
      submitQuizForCredits({ destinationId: null, answersByQuestionId: { q1: 'A' } }),
    ]);
    expect(repeat1.creditsAwarded).toBe(0);
    expect(repeat1.alreadyClaimed).toBe(true);
    expect(repeat2.creditsAwarded).toBe(0);
    expect(repeat2.alreadyClaimed).toBe(true);
  });

  it('enforces contributor/traveller moderation, self-approval block, duplicate rejection, and reversal guards', async () => {
    const rpc = vi
      .fn()
      // Approved submission awards configured credits
      .mockResolvedValueOnce({
        data: { status: 'approved', credits_awarded: 30, transaction_id: 'tx-1' },
        error: null,
      })
      // Rejected submission awards 0 credits
      .mockResolvedValueOnce({
        data: { status: 'rejected', credits_awarded: 0 },
        error: null,
      })
      // Duplicate approval blocked
      .mockResolvedValueOnce({
        data: null,
        error: { message: 'Submission already moderated (current status: approved)' },
      })
      // Self-approval blocked
      .mockResolvedValueOnce({
        data: null,
        error: { message: 'Self-approval blocked: you cannot moderate your own submission' },
      })
      // Unauthorized user blocked
      .mockResolvedValueOnce({
        data: null,
        error: { message: 'Unauthorized: outside administrator jurisdiction' },
      })
      // Negative balance reversal blocked
      .mockResolvedValueOnce({
        data: null,
        error: {
          message: 'Insufficient available credits to reverse without creating a negative balance',
        },
      });

    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: { rpc },
    }));
    vi.resetModules();

    const { moderateContributionSubmission, reverseCreditTransaction } = await import(
      '../services/creditsService'
    );

    const approved = await moderateContributionSubmission({
      submissionId: 'sub-1',
      decision: 'approved',
      note: 'Verified heritage details',
    });
    expect(approved).toEqual({ ok: true, status: 'approved', creditsAwarded: 30, error: null });

    const rejected = await moderateContributionSubmission({
      submissionId: 'sub-2',
      decision: 'rejected',
      note: 'Duplicate of existing Gandikota entry',
    });
    expect(rejected).toEqual({ ok: true, status: 'rejected', creditsAwarded: 0, error: null });

    const dupApprove = await moderateContributionSubmission({
      submissionId: 'sub-1',
      decision: 'approved',
      note: 'Retry',
    });
    expect(dupApprove.ok).toBe(false);
    expect(dupApprove.error).toContain('already moderated');

    const selfApprove = await moderateContributionSubmission({
      submissionId: 'sub-own',
      decision: 'approved',
      note: 'Self',
    });
    expect(selfApprove.ok).toBe(false);
    expect(selfApprove.error).toContain('Self-approval blocked');

    const unauth = await moderateContributionSubmission({
      submissionId: 'sub-other-state',
      decision: 'approved',
      note: 'Outside state',
    });
    expect(unauth.ok).toBe(false);
    expect(unauth.error).toContain('Unauthorized');

    const negRev = await reverseCreditTransaction({
      transactionId: 'tx-1',
      reason: 'Duplicate reversal test',
    });
    expect(negRev.ok).toBe(false);
    expect(negRev.error).toContain('negative balance');
  });

  it('reads authoritative wallet, ledger, and KYC status from Supabase without client tampering', async () => {
    const createChain = (result: unknown) => {
      const chain: Record<string, unknown> = {
        select: vi.fn(() => chain),
        eq: vi.fn(() => chain),
        order: vi.fn(() => chain),
        limit: vi.fn(() => Promise.resolve(result)),
        maybeSingle: vi.fn(() => Promise.resolve(result)),
        then: (resolve: (v: unknown) => void) => Promise.resolve(result).then(resolve),
      };
      return chain;
    };

    const from = vi.fn((table: string) => {
      if (table === 'credit_wallets') {
        return createChain({
          data: {
            user_id: 'uid-1',
            available_credits: 35,
            total_earned: 35,
            total_redeemed: 0,
            updated_at: '2027-01-01T10:00:00Z',
          },
          error: null,
        });
      }
      if (table === 'credit_transactions') {
        return createChain({
          data: [
            {
              id: 'tx-kyc',
              user_id: 'uid-1',
              amount: 25,
              tx_type: 'kyc_bonus',
              reward_key: 'contributor_kyc_bonus',
              description: 'Verified Contributor KYC bonus (one-time)',
              reference_type: 'kyc',
              reference_id: 'kyc-ref-1',
              acted_by: null,
              created_at: '2027-01-01T10:00:00Z',
            },
            {
              id: 'tx-quiz',
              user_id: 'uid-1',
              amount: 10,
              tx_type: 'quiz_reward',
              reward_key: 'quiz_pass',
              description: 'Quiz completed (80% score)',
              reference_type: 'quiz',
              reference_id: 'all',
              acted_by: null,
              created_at: '2027-01-01T09:00:00Z',
            },
          ],
          error: null,
        });
      }
      if (table === 'quiz_credit_claims') {
        return createChain({
          data: [
            {
              id: 'claim-1',
              quiz_key: 'all',
              destination_id: null,
              score_percent: 80,
              credits_awarded: 10,
              created_at: '2027-01-01T09:00:00Z',
            },
          ],
          error: null,
        });
      }
      if (table === 'contribution_submissions') {
        return createChain({
          data: [
            {
              id: 'sub-pending',
              user_id: 'uid-1',
              author_role: 'contributor',
              contribution_type: 'destination_submission',
              title: 'Hampi Vittala Complex',
              state: 'Karnataka',
              destination_id: null,
              evidence_notes: 'ASI reference',
              status: 'pending',
              reviewed_by: null,
              review_note: null,
              reviewed_at: null,
              credits_awarded: 0,
              created_at: '2027-01-01T09:30:00Z',
            },
          ],
          error: null,
        });
      }
      if (table === 'credit_reward_configs') {
        return createChain({ data: [], error: null });
      }
      if (table === 'contributor_kyc_verifications') {
        return createChain({
          data: {
            status: 'verified',
            provider: 'id_partner',
            provider_reference_id: 'kyc-ref-1',
            verified_at: '2027-01-01T10:00:00Z',
            bonus_transaction_id: 'tx-kyc',
          },
          error: null,
        });
      }
      return createChain({ data: null, error: null });
    });

    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: { from },
    }));
    vi.resetModules();

    const { fetchUserCreditsState } = await import('../services/creditsService');
    const state = await fetchUserCreditsState('uid-1');

    expect(state.authoritative).toBe(true);
    expect(state.wallet?.availableCredits).toBe(35);
    expect(state.transactions).toHaveLength(2);
    expect(state.quizClaims).toHaveLength(1);
    expect(state.submissions[0].status).toBe('pending');
    expect(state.submissions[0].creditsAwarded).toBe(0);
    expect(state.kycStatus.status).toBe('verified');
    expect(state.kycStatus.bonusAwarded).toBe(true);
  });

  it('rejects invalid contribution types, short titles, and unauthorized submissions', async () => {
    const rpc = vi
      .fn()
      .mockResolvedValueOnce({
        data: null,
        error: { message: 'Unauthorized: contributor role required' },
      })
      .mockResolvedValueOnce({
        data: 'sub-new-1',
        error: null,
      });

    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: { rpc },
    }));
    vi.resetModules();

    const { submitContributionForReview } = await import('../services/creditsService');

    const badQuizType = await submitContributionForReview({
      authorRole: 'contributor',
      contributionType: 'quiz_pass',
      title: 'Valid Title',
      state: 'Karnataka',
      destinationId: null,
      evidenceNotes: 'Note',
    });
    expect(badQuizType.ok).toBe(false);
    expect(badQuizType.error).toContain('Invalid contribution type');

    const badKycType = await submitContributionForReview({
      authorRole: 'contributor',
      contributionType: 'contributor_kyc_bonus',
      title: 'Valid Title',
      state: 'Karnataka',
      destinationId: null,
      evidenceNotes: 'Note',
    });
    expect(badKycType.ok).toBe(false);

    const emptyTitle = await submitContributionForReview({
      authorRole: 'contributor',
      contributionType: 'destination_submission',
      title: '  ',
      state: 'Karnataka',
      destinationId: null,
      evidenceNotes: 'Note',
    });
    expect(emptyTitle.ok).toBe(false);
    expect(emptyTitle.error).toContain('at least 3 characters');
    expect(rpc).not.toHaveBeenCalled();

    const unauth = await submitContributionForReview({
      authorRole: 'contributor',
      contributionType: 'destination_submission',
      title: 'Unauth Place',
      state: 'Karnataka',
      destinationId: null,
      evidenceNotes: 'Note',
    });
    expect(unauth.ok).toBe(false);
    expect(unauth.error).toContain('Unauthorized');

    const validSub = await submitContributionForReview({
      authorRole: 'traveller',
      contributionType: 'travel_review',
      title: 'Review: Hampi',
      state: 'Karnataka',
      destinationId: 1,
      evidenceNotes: 'Visited in Jan',
    });
    expect(validSub).toEqual({ ok: true, submissionId: 'sub-new-1', error: null });
  });

  it('handles missing quiz answers, extra/invalid quiz keys, and duplicate reversals cleanly', async () => {
    const rpc = vi
      .fn()
      .mockResolvedValueOnce({
        data: {
          completed: false,
          passed: false,
          score_percent: 0,
          correct_count: 2,
          total_questions: 5,
          credits_awarded: 0,
          already_claimed: false,
          quiz_key: 'all',
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: null,
        error: { message: 'Invalid question ID or answer option outside A/B/C/D' },
      })
      .mockResolvedValueOnce({
        data: null,
        error: { message: 'Transaction has already been reversed' },
      });

    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: { rpc },
    }));
    vi.resetModules();

    const { submitQuizForCredits, reverseCreditTransaction } = await import(
      '../services/creditsService'
    );

    const incomplete = await submitQuizForCredits({
      destinationId: null,
      answersByQuestionId: { q1: 'A', q2: 'B' },
    });
    expect(incomplete.ok).toBe(true);
    expect(incomplete.completed).toBe(false);
    expect(incomplete.creditsAwarded).toBe(0);

    const extraKey = await submitQuizForCredits({
      destinationId: null,
      answersByQuestionId: { extra: 'A' },
    });
    expect(extraKey.ok).toBe(false);
    expect(extraKey.error).toContain('Invalid question ID');

    const dupRev = await reverseCreditTransaction({
      transactionId: 'tx-1',
      reason: 'Second reversal attempt',
    });
    expect(dupRev.ok).toBe(false);
    expect(dupRev.error).toContain('already been reversed');
  });

  it('awards 10 credits only after admin approval for destination_photo and travel_review, and 0 on rejection or repeat', async () => {
    const rpc = vi
      .fn()
      // 1. Photo submitted (pending)
      .mockResolvedValueOnce({ data: 'sub-photo-1', error: null })
      // 2. Photo approved -> 10 credits
      .mockResolvedValueOnce({
        data: { status: 'approved', credits_awarded: 10, transaction_id: 'tx-photo-1' },
        error: null,
      })
      // 3. Repeated photo approval -> blocked
      .mockResolvedValueOnce({
        data: null,
        error: { message: 'Submission already moderated (current status: approved)' },
      })
      // 4. Photo rejected -> 0 credits
      .mockResolvedValueOnce({
        data: { status: 'rejected', credits_awarded: 0 },
        error: null,
      })
      // 5. Travel review submitted (pending)
      .mockResolvedValueOnce({ data: 'sub-review-1', error: null })
      // 6. Travel review approved -> 10 credits
      .mockResolvedValueOnce({
        data: { status: 'approved', credits_awarded: 10, transaction_id: 'tx-rev-1' },
        error: null,
      })
      // 7. Travel review rejected -> 0 credits
      .mockResolvedValueOnce({
        data: { status: 'rejected', credits_awarded: 0 },
        error: null,
      });

    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: { rpc },
    }));
    vi.resetModules();

    const { submitContributionForReview, moderateContributionSubmission } = await import(
      '../services/creditsService'
    );

    const photoSub = await submitContributionForReview({
      authorRole: 'contributor',
      contributionType: 'destination_photo',
      title: 'Photo: Gandikota Canyon',
      state: 'Andhra Pradesh',
      destinationId: 1,
      evidenceNotes: 'Sunset view from fort ramparts',
    });
    expect(photoSub).toEqual({ ok: true, submissionId: 'sub-photo-1', error: null });

    const photoApproved = await moderateContributionSubmission({
      submissionId: 'sub-photo-1',
      decision: 'approved',
      note: 'Original photo verified',
    });
    expect(photoApproved).toEqual({ ok: true, status: 'approved', creditsAwarded: 10, error: null });

    const photoRepeat = await moderateContributionSubmission({
      submissionId: 'sub-photo-1',
      decision: 'approved',
      note: 'Duplicate click',
    });
    expect(photoRepeat.ok).toBe(false);

    const photoRejected = await moderateContributionSubmission({
      submissionId: 'sub-photo-2',
      decision: 'rejected',
      note: 'Blurry duplicate upload',
    });
    expect(photoRejected).toEqual({ ok: true, status: 'rejected', creditsAwarded: 0, error: null });

    const reviewSub = await submitContributionForReview({
      authorRole: 'traveller',
      contributionType: 'travel_review',
      title: 'Review: Hampi Ruins',
      state: 'Karnataka',
      destinationId: 2,
      evidenceNotes: 'Visited morning hours, clear signage.',
    });
    expect(reviewSub).toEqual({ ok: true, submissionId: 'sub-review-1', error: null });

    const reviewApproved = await moderateContributionSubmission({
      submissionId: 'sub-review-1',
      decision: 'approved',
      note: 'Helpful first-hand travel review',
    });
    expect(reviewApproved).toEqual({ ok: true, status: 'approved', creditsAwarded: 10, error: null });

    const reviewRejected = await moderateContributionSubmission({
      submissionId: 'sub-review-2',
      decision: 'rejected',
      note: 'Promotional spam content',
    });
    expect(reviewRejected).toEqual({ ok: true, status: 'rejected', creditsAwarded: 0, error: null });
  });

  it('never awards KYC bonus for pending KYC or unconfigured/ordinary sessions', async () => {
    const createChain = (result: unknown) => {
      const chain: Record<string, unknown> = {
        select: vi.fn(() => chain),
        eq: vi.fn(() => chain),
        order: vi.fn(() => chain),
        limit: vi.fn(() => Promise.resolve(result)),
        maybeSingle: vi.fn(() => Promise.resolve(result)),
        then: (resolve: (v: unknown) => void) => Promise.resolve(result).then(resolve),
      };
      return chain;
    };

    const from = vi.fn((table: string) => {
      if (table === 'credit_wallets') {
        return createChain({
          data: {
            user_id: 'uid-pending-kyc',
            available_credits: 0,
            total_earned: 0,
            total_redeemed: 0,
            updated_at: '2027-01-01T10:00:00Z',
          },
          error: null,
        });
      }
      if (table === 'contributor_kyc_verifications') {
        return createChain({
          data: {
            status: 'pending',
            provider: 'digio',
            provider_reference_id: 'kyc-pending-1',
            verified_at: null,
            bonus_transaction_id: null,
          },
          error: null,
        });
      }
      return createChain({ data: [], error: null });
    });

    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: { from },
    }));
    vi.resetModules();

    const { fetchUserCreditsState } = await import('../services/creditsService');
    const state = await fetchUserCreditsState('uid-pending-kyc');

    expect(state.kycStatus.status).toBe('pending');
    expect(state.kycStatus.bonusAwarded).toBe(false);
    expect(state.wallet?.availableCredits).toBe(0);
    expect(state.rewardConfigs.contributor_kyc_bonus.credits).toBe(25);
  });
});
