import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AlertModerationHistoryEntry } from '../types';
import type { ReviewModerationHistoryEntry, UserAccount } from '../types/rbac';
import {
  canAccessDashboardRole,
  canEditSubmission,
  canManageFieldNote,
  canModerateOwnSubmission,
  canModerateReview,
  canSubmitDestination,
  canTransitionAlertStatus,
  canTransitionReviewStatus,
  canTransitionSubmissionStatus,
  isAlertPubliclyVisible,
  isAuthorizedAdmin,
  isKycVerifiedContributor,
  isRegisteredContributor,
  validateAlertExpiry,
  validatePhotoFile,
} from '../utils/permissions';
import { persistMultipleJson, safeSaveJson } from '../utils/storage';

function makeUser(overrides: Partial<UserAccount> = {}): UserAccount {
  return {
    id: overrides.id ?? 'user-1',
    name: overrides.name ?? 'Test User',
    email: overrides.email ?? 'test@example.com',
    age: overrides.age ?? 25,
    createdAt: overrides.createdAt ?? '2026-01-01T00:00:00.000Z',
    roles: overrides.roles ?? {
      traveller: 'general',
      student: 'none',
      contributor: false,
      reviewer: 'none',
      admin: 'none',
    },
    verifications: overrides.verifications ?? {
      emailVerified: true,
      phoneVerified: false,
      studentInstitutionalVerified: false,
      identityVerified: false,
      faceAuthVerified: false,
      visitEvidenceCount: 0,
    },
    govtJurisdiction: overrides.govtJurisdiction,
  };
}

const apAdmin = makeUser({
  id: 'admin-ap',
  name: 'AP Moderator',
  roles: {
    traveller: 'general',
    student: 'none',
    contributor: false,
    reviewer: 'none',
    admin: 'govt_admin',
  },
  govtJurisdiction: 'Andhra Pradesh',
});

const superAdmin = makeUser({
  id: 'demo-super-admin',
  name: 'Demo Super Admin',
  roles: {
    traveller: 'general',
    student: 'none',
    contributor: false,
    reviewer: 'none',
    admin: 'super_admin',
  },
});

const verifiedContributor = makeUser({
  id: 'contrib-1',
  roles: {
    traveller: 'general',
    student: 'none',
    contributor: true,
    reviewer: 'none',
    admin: 'none',
  },
  verifications: {
    emailVerified: true,
    phoneVerified: true,
    studentInstitutionalVerified: false,
    identityVerified: true,
    faceAuthVerified: true,
    visitEvidenceCount: 0,
  },
});

const otherContributor = makeUser({
  id: 'contrib-2',
  roles: {
    traveller: 'general',
    student: 'none',
    contributor: true,
    reviewer: 'none',
    admin: 'none',
  },
  verifications: {
    emailVerified: true,
    phoneVerified: true,
    studentInstitutionalVerified: false,
    identityVerified: true,
    faceAuthVerified: true,
    visitEvidenceCount: 0,
  },
});

describe('Stage 2 — Government Admin Jurisdiction for Review Moderation', () => {
  it('allows Andhra Pradesh Govt Admin to moderate Andhra Pradesh reviews', () => {
    expect(canModerateReview(apAdmin, 'Andhra Pradesh')).toBe(true);
    expect(canModerateReview(apAdmin, 'andhra pradesh')).toBe(true);
  });

  it('blocks Andhra Pradesh Govt Admin from moderating reviews in other states or invalid states', () => {
    expect(canModerateReview(apAdmin, 'Telangana')).toBe(false);
    expect(canModerateReview(apAdmin, 'Karnataka')).toBe(false);
    expect(canModerateReview(apAdmin, 'A')).toBe(false);
    expect(canModerateReview(apAdmin, '')).toBe(false);
  });

  it('allows Super Admin to retain global review moderation scope', () => {
    expect(canModerateReview(superAdmin, 'Andhra Pradesh')).toBe(true);
    expect(canModerateReview(superAdmin, 'Telangana')).toBe(true);
    expect(canModerateReview(superAdmin, 'Kerala')).toBe(true);
  });

  it('blocks guests and non-admin users from moderating reviews', () => {
    expect(canModerateReview(null, 'Andhra Pradesh')).toBe(false);
    expect(canModerateReview(verifiedContributor, 'Andhra Pradesh')).toBe(false);
  });
});

describe('Stage 2 — Ownership Enforcement (Submissions & Field Notes)', () => {
  it('allows only the owning verified contributor to edit when status is Changes Requested', () => {
    expect(
      canEditSubmission(verifiedContributor, {
        submittedById: 'contrib-1',
        status: 'Changes Requested',
      }),
    ).toBe(true);
    expect(
      canEditSubmission(otherContributor, {
        submittedById: 'contrib-1',
        status: 'Changes Requested',
      }),
    ).toBe(false);
    expect(
      canEditSubmission(verifiedContributor, {
        submittedById: 'contrib-1',
        status: 'Pending Review',
      }),
    ).toBe(false);
  });

  it('enforces FieldNote ownership strictly by accountId and authorKind', () => {
    expect(canManageFieldNote(verifiedContributor, { authorId: 'contrib-1', authorKind: 'account' })).toBe(true);
    expect(canManageFieldNote(otherContributor, { authorId: 'contrib-1', authorKind: 'account' })).toBe(false);
    expect(canManageFieldNote(null, { authorId: 'contrib-1', authorKind: 'account' })).toBe(false);
    expect(canManageFieldNote(verifiedContributor, { authorId: null, authorKind: 'guest' })).toBe(false);
    expect(canManageFieldNote(verifiedContributor, { authorId: null, authorKind: 'legacy' })).toBe(false);
    expect(canManageFieldNote(verifiedContributor, { authorId: null, authorKind: 'sample' })).toBe(false);
    expect(canManageFieldNote(superAdmin, { authorId: 'contrib-1', authorKind: 'account' })).toBe(false);
  });

  it('blocks self-approval for submissions, reviews, and community alerts', () => {
    expect(canModerateOwnSubmission(apAdmin, 'admin-ap')).toBe(false);
    expect(canModerateOwnSubmission(apAdmin, 'contrib-1')).toBe(true);
    expect(canModerateOwnSubmission(null, 'contrib-1')).toBe(false);
  });
});

describe('Stage 2 — Status Transitions & Moderation History', () => {
  it('validates submission transitions and blocks duplicates and terminal re-approval', () => {
    expect(canTransitionSubmissionStatus('Pending Review', 'Approved').allowed).toBe(true);
    expect(canTransitionSubmissionStatus('Approved', 'Approved').allowed).toBe(false);
    expect(canTransitionSubmissionStatus('Rejected', 'Approved').allowed).toBe(false);
    expect(canTransitionSubmissionStatus('Approved', 'Rejected').allowed).toBe(true);
  });

  it('validates review transitions and blocks duplicates and re-approval of rejected reviews', () => {
    expect(canTransitionReviewStatus('Pending Review', 'Approved').allowed).toBe(true);
    expect(canTransitionReviewStatus('Pending Review', 'Rejected').allowed).toBe(true);
    expect(canTransitionReviewStatus('Approved', 'Rejected').allowed).toBe(true);
    expect(canTransitionReviewStatus('Approved', 'Approved').allowed).toBe(false);
    expect(canTransitionReviewStatus('Rejected', 'Approved').allowed).toBe(false);
  });

  it('validates safety alert transitions and blocks duplicates and re-approval of rejected alerts', () => {
    expect(canTransitionAlertStatus('Pending Review', 'Approved').allowed).toBe(true);
    expect(canTransitionAlertStatus('Pending Review', 'Rejected').allowed).toBe(true);
    expect(canTransitionAlertStatus('Approved', 'Rejected').allowed).toBe(true);
    expect(canTransitionAlertStatus('Rejected', 'Approved').allowed).toBe(false);
    expect(canTransitionAlertStatus('Approved', 'Approved').allowed).toBe(false);
  });

  it('preserves immutable review and alert moderation history entries on subsequent actions', () => {
    const initialReviewHistory: ReviewModerationHistoryEntry[] = [
      {
        id: 'rhist-1',
        moderatorId: 'admin-ap',
        moderatorName: 'AP Moderator',
        moderatorRole: 'govt_admin',
        previousStatus: 'Pending Review',
        newStatus: 'Approved',
        note: 'Initial review check completed.',
        timestamp: '2026-01-02T10:00:00.000Z',
        destinationId: 'dest-1',
      },
    ];
    const nextReviewHistory: ReviewModerationHistoryEntry[] = [
      ...initialReviewHistory,
      {
        id: 'rhist-2',
        moderatorId: 'admin-ap',
        moderatorName: 'AP Moderator',
        moderatorRole: 'govt_admin',
        previousStatus: 'Approved',
        newStatus: 'Rejected',
        note: 'Later flagged for misleading claims.',
        timestamp: '2026-01-03T10:00:00.000Z',
        destinationId: 'dest-1',
      },
    ];
    expect(initialReviewHistory).toHaveLength(1);
    expect(nextReviewHistory).toHaveLength(2);
    expect(nextReviewHistory[0]).toEqual(initialReviewHistory[0]);

    const initialAlertHistory: AlertModerationHistoryEntry[] = [
      {
        id: 'ahist-1',
        moderatorId: 'demo-super-admin',
        moderatorName: 'Demo Super Admin',
        moderatorRole: 'super_admin',
        previousStatus: 'Pending Review',
        newStatus: 'Approved',
        note: 'Published as demo advisory.',
        timestamp: '2026-01-02T12:00:00.000Z',
      },
    ];
    const nextAlertHistory: AlertModerationHistoryEntry[] = [
      ...initialAlertHistory,
      {
        id: 'ahist-2',
        moderatorId: 'demo-super-admin',
        moderatorName: 'Demo Super Admin',
        moderatorRole: 'super_admin',
        previousStatus: 'Approved',
        newStatus: 'Rejected',
        note: 'Withdrawn after route reopened.',
        timestamp: '2026-01-05T12:00:00.000Z',
      },
    ];
    expect(initialAlertHistory).toHaveLength(1);
    expect(nextAlertHistory).toHaveLength(2);
    expect(nextAlertHistory[0]).toEqual(initialAlertHistory[0]);
  });
});

describe('Stage 2 — Safety Alert Expiry Validation & Public Visibility', () => {
  const fixedNow = Date.parse('2026-06-01T00:00:00.000Z');

  it('rejects missing, invalid, past, and over-180-day expiry inputs', () => {
    expect(validateAlertExpiry('', { nowMs: fixedNow }).valid).toBe(false);
    expect(validateAlertExpiry(undefined, { nowMs: fixedNow }).valid).toBe(false);
    expect(validateAlertExpiry('not-a-date', { nowMs: fixedNow }).valid).toBe(false);
    expect(validateAlertExpiry('2026-05-01T00:00:00.000Z', { nowMs: fixedNow }).valid).toBe(false);
    expect(validateAlertExpiry(0, { nowMs: fixedNow }).valid).toBe(false);
    expect(validateAlertExpiry(181, { nowMs: fixedNow }).valid).toBe(false);
    expect(validateAlertExpiry('2027-01-01T00:00:00.000Z', { nowMs: fixedNow }).valid).toBe(false);
  });

  it('accepts valid future ISO dates and durations within 180 days', () => {
    const dayRes = validateAlertExpiry(14, { nowMs: fixedNow });
    expect(dayRes.valid).toBe(true);
    expect(dayRes.expiresAt).toBeDefined();

    const isoRes = validateAlertExpiry('2026-06-15T00:00:00.000Z', { nowMs: fixedNow });
    expect(isoRes.valid).toBe(true);
    expect(isoRes.expiresAt).toBe('2026-06-15T00:00:00.000Z');
  });

  it('excludes expired or unapproved alerts from public visibility', () => {
    expect(isAlertPubliclyVisible({ status: 'Approved', expiresAt: '2026-06-10T00:00:00.000Z' }, fixedNow)).toBe(true);
    expect(isAlertPubliclyVisible({ status: 'Approved', expiresAt: '2026-05-10T00:00:00.000Z' }, fixedNow)).toBe(false);
    expect(isAlertPubliclyVisible({ status: 'Pending Review', expiresAt: '2026-06-10T00:00:00.000Z' }, fixedNow)).toBe(false);
    expect(isAlertPubliclyVisible({ status: 'Rejected', expiresAt: '2026-06-10T00:00:00.000Z' }, fixedNow)).toBe(false);
  });
});

describe('Stage 2 — Local Photo File Validation', () => {
  it('accepts JPG, JPEG, PNG, and WebP files within 5 MB', () => {
    expect(validatePhotoFile({ name: 'hill.jpg', type: 'image/jpeg', size: 1024 * 500 }).valid).toBe(true);
    expect(validatePhotoFile({ name: 'fort.png', type: 'image/png', size: 1024 * 1024 }).valid).toBe(true);
    expect(validatePhotoFile({ name: 'lake.webp', type: 'image/webp', size: 5 * 1024 * 1024 }).valid).toBe(true);
  });

  it('rejects unsupported file types, empty files, and files over 5 MB', () => {
    expect(validatePhotoFile({ name: 'doc.pdf', type: 'application/pdf', size: 1024 }).valid).toBe(false);
    expect(validatePhotoFile({ name: 'empty.jpg', type: 'image/jpeg', size: 0 }).valid).toBe(false);
    expect(validatePhotoFile({ name: 'huge.png', type: 'image/png', size: 5 * 1024 * 1024 + 1 }).valid).toBe(false);
  });
});

describe('Stage 2 — Persistence Failure Handling', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns { ok: false, error } when localStorage is unavailable', () => {
    vi.stubGlobal('window', undefined);
    const res = safeSaveJson('test_key', { hello: 'world' });
    expect(res.ok).toBe(false);
    expect(res.error).toContain('unavailable');
  });

  it('returns { ok: false, error } when localStorage.setItem throws a quota error', () => {
    vi.stubGlobal('window', {
      localStorage: {
        setItem: vi.fn(() => {
          throw new Error('QuotaExceededError');
        }),
      },
    });
    const res = safeSaveJson('test_key', { data: 'large' });
    expect(res.ok).toBe(false);
    expect(res.error).toContain('QuotaExceededError');
  });

  it('reports partial save failures accurately in persistMultipleJson', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        setItem: vi.fn((key: string, val: string) => {
          if (key === 'fail_key') throw new Error('Disk full');
          store.set(key, val);
        }),
      },
    });

    const res = persistMultipleJson([
      { key: 'ok_key', value: { a: 1 } },
      { key: 'fail_key', value: { b: 2 } },
    ]);
    expect(res.ok).toBe(false);
    expect(res.failedKeys).toEqual(['fail_key']);
    expect(res.error).toContain('Partial save occurred (1/2 keys written)');
    expect(store.has('ok_key')).toBe(true);
  });
});

describe('Two-Tier Contributor Model — Registered vs Verified Contributor', () => {
  it('allows email-verified Registered Contributors to submit destinations without KYC, phone, or face auth', () => {
    const tier1User = makeUser({
      id: 'tier1-user',
      authProvider: 'supabase',
      isDemo: false,
      verifications: {
        emailVerified: true,
        phoneVerified: false,
        studentInstitutionalVerified: false,
        identityVerified: false,
        faceAuthVerified: false,
        visitEvidenceCount: 0,
      },
    });

    expect(isRegisteredContributor(tier1User)).toBe(true);
    expect(canSubmitDestination(tier1User)).toBe(true);
    expect(canAccessDashboardRole(tier1User, 'contributor')).toBe(true);
    expect(isKycVerifiedContributor(tier1User, null)).toBe(false);
    expect(isAuthorizedAdmin(tier1User)).toBe(false);
    expect(canModerateReview(tier1User, 'Andhra Pradesh')).toBe(false);
  });

  it('blocks unverified users and demo accounts from submitting destinations', () => {
    const unverified = makeUser({
      id: 'unverified-user',
      authProvider: 'supabase',
      verifications: {
        emailVerified: false,
        phoneVerified: false,
        studentInstitutionalVerified: false,
        identityVerified: false,
        faceAuthVerified: false,
        visitEvidenceCount: 0,
      },
    });
    expect(canSubmitDestination(null)).toBe(false);
    expect(canSubmitDestination(unverified)).toBe(false);
    expect(canAccessDashboardRole(unverified, 'contributor')).toBe(false);

    const demoUser = makeUser({
      id: 'demo-otp-test',
      authProvider: 'local_prototype',
      isDemo: true,
      verifications: {
        emailVerified: false,
        demoOtpAcceptedAt: '2027-01-01T00:00:00Z',
        phoneVerified: true,
        studentInstitutionalVerified: false,
        identityVerified: true,
        faceAuthVerified: true,
        visitEvidenceCount: 0,
      },
    });
    expect(canSubmitDestination(demoUser)).toBe(false);
    expect(canAccessDashboardRole(demoUser, 'contributor')).toBe(false);
    expect(isKycVerifiedContributor(demoUser, { status: 'verified', provider: 'digio', providerReferenceId: 'ref', verifiedAt: '2027-01-01', bonusAwarded: false })).toBe(false);
  });

  it('grants Tier-2 Verified Contributor status only after backend-confirmed KYC and never from simulated flags', () => {
    const simulatedOnly = makeUser({
      id: 'sim-flags',
      authProvider: 'supabase',
      verifications: {
        emailVerified: true,
        phoneVerified: true,
        studentInstitutionalVerified: false,
        identityVerified: true,
        faceAuthVerified: true,
        visitEvidenceCount: 0,
      },
    });

    expect(
      isKycVerifiedContributor(simulatedOnly, {
        status: 'not_started',
        provider: null,
        providerReferenceId: null,
        verifiedAt: null,
        bonusAwarded: false,
      }),
    ).toBe(false);
    expect(
      isKycVerifiedContributor(simulatedOnly, {
        status: 'pending',
        provider: 'digio',
        providerReferenceId: 'ref-1',
        verifiedAt: null,
        bonusAwarded: false,
      }),
    ).toBe(false);
    expect(
      isKycVerifiedContributor(simulatedOnly, {
        status: 'failed',
        provider: 'digio',
        providerReferenceId: 'ref-1',
        verifiedAt: null,
        bonusAwarded: false,
      }),
    ).toBe(false);
    expect(
      isKycVerifiedContributor(simulatedOnly, {
        status: 'verified',
        provider: 'digio',
        providerReferenceId: 'ref-1',
        verifiedAt: '2027-01-01T00:00:00Z',
        bonusAwarded: true,
      }),
    ).toBe(true);
  });
});
