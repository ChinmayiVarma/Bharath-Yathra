import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  applySignupPreservation,
  buildDefaultTravellerAccount,
  extractSafeSignupMetadata,
  getDefaultRoleForAccount,
  resolveDashboardGuard,
  sanitizeLocalPrototypeAccount,
} from '../services/publicAuthService';
import {
  clearOtpCooldownsForTest,
  getOtpCooldownRemaining,
  setOtpCooldown,
} from '../components/AuthModal';
import type { UserAccount } from '../types/rbac';

function createMockSupabase(options?: {
  signInWithOtp?: ReturnType<typeof vi.fn>;
  verifyOtp?: ReturnType<typeof vi.fn>;
  getSession?: ReturnType<typeof vi.fn>;
  updateUser?: ReturnType<typeof vi.fn>;
  profileResult?: { data: unknown; error: unknown };
  profileUpdateResult?: { error: unknown };
  rolesResult?: { data: unknown; error: unknown };
}) {
  const signInWithOtp = options?.signInWithOtp ?? vi.fn().mockResolvedValue({ error: null });
  const verifyOtp =
    options?.verifyOtp ??
    vi.fn().mockResolvedValue({
      data: {
        user: {
          id: 'uid-100',
          email: 'traveller@example.com',
          email_confirmed_at: '2026-06-01T00:00:00Z',
          created_at: '2026-06-01T00:00:00Z',
          user_metadata: { full_name: 'Asha', age: 24, phone: '+91 98480 12345' },
        },
      },
      error: null,
    });
  const getSession =
    options?.getSession ??
    vi.fn().mockResolvedValue({ data: { session: null }, error: null });
  const updateUser = options?.updateUser ?? vi.fn().mockResolvedValue({ error: null });

  const profileResult = options?.profileResult ?? {
    data: {
      id: 'uid-100',
      full_name: 'Asha',
      email: 'traveller@example.com',
      is_identity_verified: false,
      jurisdiction_state: null,
      created_at: '2026-06-01T00:00:00Z',
    },
    error: null,
  };
  const profileUpdateResult = options?.profileUpdateResult ?? { error: null };
  const rolesResult = options?.rolesResult ?? {
    data: [{ roles: { role_name: 'traveller' } }],
    error: null,
  };

  const from = vi.fn((table: string) => {
    if (table === 'profiles') {
      return {
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn().mockResolvedValue(profileResult),
          })),
        })),
        update: vi.fn(() => ({
          eq: vi.fn().mockResolvedValue(profileUpdateResult),
        })),
      };
    }
    if (table === 'user_roles') {
      return {
        select: vi.fn(() => ({
          eq: vi.fn().mockResolvedValue(rolesResult),
        })),
      };
    }
    throw new Error(`Unexpected table: ${table}`);
  });

  return {
    auth: {
      signInWithOtp,
      verifyOtp,
      getSession,
      updateUser,
    },
    from,
  };
}

describe('publicAuthService (src/services/publicAuthService.ts)', () => {
  afterEach(() => {
    clearOtpCooldownsForTest();
    vi.unstubAllEnvs();
    vi.doUnmock('../lib/supabase');
    vi.resetModules();
  });

  it('rejects OTP send and verify cleanly when Supabase is unconfigured', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
    vi.resetModules();

    const { sendPublicEmailOtp, verifyPublicEmailOtp } = await import(
      '../services/publicAuthService'
    );

    const sendRes = await sendPublicEmailOtp({
      email: 'traveller@example.com',
      mode: 'signup',
      fullName: 'Asha',
    });
    expect(sendRes.ok).toBe(false);
    expect(sendRes.error).toMatch(/Supabase Auth is not configured/i);

    const verifyRes = await verifyPublicEmailOtp({
      email: 'traveller@example.com',
      token: '123456',
    });
    expect(verifyRes.ok).toBe(false);
    expect(verifyRes.error).toMatch(/Supabase Auth is not configured/i);
  });

  it('validates email and OTP format before contacting Supabase', async () => {
    const { sendPublicEmailOtp, verifyPublicEmailOtp } = await import(
      '../services/publicAuthService'
    );

    const badEmail = await sendPublicEmailOtp({ email: 'invalid', mode: 'login' });
    expect(badEmail.ok).toBe(false);
    expect(badEmail.error).toMatch(/valid email/i);

    const badOtp = await verifyPublicEmailOtp({
      email: 'user@example.com',
      token: 'abc',
    });
    expect(badOtp.ok).toBe(false);
    expect(badOtp.error).toMatch(/numeric verification code/i);
  });

  it('sends registration OTP with shouldCreateUser: true and safe signup metadata', async () => {
    const mockClient = createMockSupabase();
    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: mockClient,
    }));
    vi.resetModules();

    const { sendPublicEmailOtp } = await import('../services/publicAuthService');
    const res = await sendPublicEmailOtp({
      email: '  Asha@Example.com ',
      mode: 'signup',
      fullName: '  Asha Rao  ',
      age: 22,
      phone: '+91 98480 12345',
    });

    expect(res).toEqual({ ok: true, error: null });
    expect(mockClient.auth.signInWithOtp).toHaveBeenCalledWith({
      email: 'asha@example.com',
      options: {
        shouldCreateUser: true,
        data: { full_name: 'Asha Rao', age: 22, phone: '+91 98480 12345' },
      },
    });
  });

  it('sends login OTP with shouldCreateUser: false and maps missing-account errors', async () => {
    const signInWithOtp = vi
      .fn()
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: { message: 'Signups not allowed for otp' } });

    const mockClient = createMockSupabase({ signInWithOtp });
    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: mockClient,
    }));
    vi.resetModules();

    const { sendPublicEmailOtp } = await import('../services/publicAuthService');

    const okRes = await sendPublicEmailOtp({
      email: 'Existing@Example.com',
      mode: 'login',
    });
    expect(okRes).toEqual({ ok: true, error: null });
    expect(signInWithOtp).toHaveBeenNthCalledWith(1, {
      email: 'existing@example.com',
      options: {
        shouldCreateUser: false,
        data: undefined,
      },
    });

    const missingRes = await sendPublicEmailOtp({
      email: 'unknown@example.com',
      mode: 'login',
    });
    expect(missingRes.ok).toBe(false);
    expect(missingRes.error).toMatch(/No account was found/i);
  });

  it('verifies email OTP with type "email", preserves signup age/phone, and defaults to traveller role', async () => {
    const mockClient = createMockSupabase({
      rolesResult: { data: [], error: null },
    });
    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: mockClient,
    }));
    vi.resetModules();

    const { verifyPublicEmailOtp } = await import('../services/publicAuthService');
    const res = await verifyPublicEmailOtp({
      email: 'Traveller@Example.com',
      token: '123456',
      fallbackName: 'Asha',
    });

    expect(mockClient.auth.verifyOtp).toHaveBeenCalledWith({
      email: 'traveller@example.com',
      token: '123456',
      type: 'email',
    });
    expect(res.ok).toBe(true);
    expect(res.error).toBeNull();
    expect(res.account?.id).toBe('uid-100');
    expect(res.account?.name).toBe('Asha');
    expect(res.account?.age).toBe(24);
    expect(res.account?.phone).toBe('+91 98480 12345');
    expect(res.account?.authProvider).toBe('supabase');
    expect(res.account?.roles).toEqual({
      student: 'none',
      traveller: 'general',
      contributor: false,
      reviewer: 'none',
      admin: 'none',
    });
  });

  it('returns an error when Supabase OTP verification fails', async () => {
    const verifyOtp = vi.fn().mockResolvedValue({
      data: { user: null },
      error: { message: 'Token has expired or is invalid' },
    });
    const mockClient = createMockSupabase({ verifyOtp });
    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: mockClient,
    }));
    vi.resetModules();

    const { verifyPublicEmailOtp } = await import('../services/publicAuthService');
    const res = await verifyPublicEmailOtp({
      email: 'traveller@example.com',
      token: '999999',
    });

    expect(res.ok).toBe(false);
    expect(res.account).toBeNull();
    expect(res.error).toBe(
      'Invalid or expired 6-digit verification code. Check the latest email or request a new code.',
    );
  });

  it('distinguishes database role-query failures from genuine traveller accounts and allows retry', async () => {
    const mockClient = createMockSupabase({
      profileResult: { data: null, error: { message: 'Database timeout' } },
      rolesResult: { data: null, error: { message: 'Database timeout' } },
    });
    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: mockClient,
    }));
    vi.resetModules();

    const { fetchAuthenticatedUserAccountResult, verifyPublicEmailOtp } = await import(
      '../services/publicAuthService'
    );

    const verifyRes = await verifyPublicEmailOtp({
      email: 'traveller@example.com',
      token: '123456',
    });
    expect(verifyRes.ok).toBe(false);
    expect(verifyRes.account).toBeNull();
    expect(verifyRes.retryable).toBe(true);
    expect(verifyRes.error).toMatch(/Unable to load your profile and roles/i);

    const authResult = await fetchAuthenticatedUserAccountResult(undefined, {
      id: 'uid-100',
      email: 'traveller@example.com',
      email_confirmed_at: '2026-06-01T00:00:00Z',
    } as never);
    expect(authResult.status).toBe('error');
    expect(authResult.account).toBeNull();
  });

  it('rejects unconfirmed users whose email_confirmed_at is null as unauthenticated', async () => {
    const mockClient = createMockSupabase();
    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: mockClient,
    }));
    vi.resetModules();

    const { fetchAuthenticatedUserAccountResult } = await import(
      '../services/publicAuthService'
    );

    const authResult = await fetchAuthenticatedUserAccountResult(undefined, {
      id: 'uid-unconfirmed',
      email: 'unconfirmed@example.com',
      email_confirmed_at: null,
    } as never);
    expect(authResult).toEqual({
      status: 'unauthenticated',
      account: null,
      error: null,
    });
  });

  it('hydrates assigned backend roles when present in user_roles', async () => {
    const mockClient = createMockSupabase({
      rolesResult: {
        data: [{ roles: { role_name: 'reviewer' } }],
        error: null,
      },
    });
    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: mockClient,
    }));
    vi.resetModules();

    const { verifyPublicEmailOtp, getDefaultRoleForAccount: getRole } = await import(
      '../services/publicAuthService'
    );
    const res = await verifyPublicEmailOtp({
      email: 'reviewer@example.com',
      token: '123456',
    });

    expect(res.ok).toBe(true);
    expect(res.account?.roles.reviewer).toBe('verified');
    expect(res.account?.roles.admin).toBe('none');
    expect(res.account && getRole(res.account)).toBe('reviewer');
  });

  it('strips forged privileged roles from localStorage prototype accounts', () => {
    const tampered: UserAccount = {
      id: 'local-1',
      name: 'Tampered User',
      email: 'tampered@example.com',
      createdAt: '2026-01-01T00:00:00Z',
      isDemo: true,
      govtJurisdiction: 'Andhra Pradesh',
      roles: {
        student: 'verified',
        traveller: 'verified',
        contributor: true,
        reviewer: 'verified',
        admin: 'super_admin',
      },
      verifications: {
        emailVerified: true,
        phoneVerified: true,
        studentInstitutionalVerified: true,
        identityVerified: true,
        faceAuthVerified: true,
        visitEvidenceCount: 5,
      },
    };

    const sanitized = sanitizeLocalPrototypeAccount(tampered);
    expect(sanitized.isDemo).toBe(true);
    expect(sanitized.authProvider).toBe('local_prototype');
    expect(sanitized.govtJurisdiction).toBeUndefined();
    expect(sanitized.roles).toEqual({
      student: 'none',
      traveller: 'general',
      contributor: false,
      reviewer: 'none',
      admin: 'none',
    });
  });

  it('waits on dashboard refresh while auth hydration is running for public and admin users', () => {
    const adminAccount: UserAccount = {
      ...buildDefaultTravellerAccount('admin-1', 'admin@gov.in', 'Admin'),
      roles: {
        student: 'none',
        traveller: 'verified',
        contributor: true,
        reviewer: 'verified',
        admin: 'super_admin',
      },
    };
    const travellerAccount = buildDefaultTravellerAccount('user-1', 'u@example.com', 'User');

    expect(
      resolveDashboardGuard({
        screen: 'dashboard',
        activeRole: 'admin',
        authHydrating: true,
        currentUser: null,
      }),
    ).toEqual({ action: 'wait' });

    expect(
      resolveDashboardGuard({
        screen: 'dashboard',
        activeRole: 'traveller',
        authHydrating: true,
        currentUser: null,
      }),
    ).toEqual({ action: 'wait' });

    expect(
      resolveDashboardGuard({
        screen: 'dashboard',
        activeRole: 'admin',
        authHydrating: false,
        currentUser: adminAccount,
      }),
    ).toEqual({ action: 'allow' });

    expect(
      resolveDashboardGuard({
        screen: 'dashboard',
        activeRole: 'admin',
        authHydrating: false,
        currentUser: travellerAccount,
      }),
    ).toEqual({ action: 'fallback_role', nextRole: 'traveller' });

    expect(
      resolveDashboardGuard({
        screen: 'dashboard',
        activeRole: 'traveller',
        authHydrating: false,
        currentUser: null,
      }),
    ).toEqual({ action: 'redirect_home' });
  });

  it('ignores role fields in signup metadata and preserves age/phone across hydration', () => {
    const hints = extractSafeSignupMetadata({
      full_name: 'Meera',
      age: 19,
      phone: '+91 98480 54321',
      roles: { admin: 'super_admin' },
      admin: 'super_admin',
    });

    expect(hints).toEqual({
      name: 'Meera',
      age: 19,
      phone: '+91 98480 54321',
    });

    const hydrated = buildDefaultTravellerAccount('uid-200', 'meera@example.com');
    const preserved = applySignupPreservation(hydrated, hints, true);
    expect(preserved.name).toBe('Meera');
    expect(preserved.age).toBe(19);
    expect(preserved.phone).toBe('+91 98480 54321');
    expect(preserved.roles.admin).toBe('none');
    expect(preserved.roles.traveller).toBe('general');
  });

  it('updates non-privileged Supabase profile fields safely without modifying roles', async () => {
    const updateUser = vi.fn().mockResolvedValue({ error: null });
    const mockClient = createMockSupabase({
      getSession: vi.fn().mockResolvedValue({
        data: { session: { user: { id: 'uid-100', email: 'asha@example.com' } } },
        error: null,
      }),
      updateUser,
    });
    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: mockClient,
    }));
    vi.resetModules();

    const { updateAuthenticatedUserProfile } = await import('../services/publicAuthService');

    const badAge = await updateAuthenticatedUserProfile({ age: 5 });
    expect(badAge.ok).toBe(false);
    expect(updateUser).not.toHaveBeenCalled();

    const okRes = await updateAuthenticatedUserProfile({
      fullName: 'Asha Devi',
      age: 25,
      phone: '+91 98480 99999',
    });
    expect(okRes).toEqual({ ok: true, error: null });
    expect(updateUser).toHaveBeenCalledWith({
      data: { full_name: 'Asha Devi', age: 25, phone: '+91 98480 99999' },
    });
    expect(mockClient.from).toHaveBeenCalledWith('profiles');
  });

  it('persists OTP resend cooldown by email across modal/step switches', () => {
    const start = 1_000_000;
    setOtpCooldown('  User@Example.com ', 30, start);

    expect(getOtpCooldownRemaining('user@example.com', start + 5_000)).toBe(25);
    expect(getOtpCooldownRemaining('other@example.com', start + 5_000)).toBe(0);
    expect(getOtpCooldownRemaining('user@example.com', start + 31_000)).toBe(0);
  });

  it('assigns ONLY the default traveller role to new public registrations', () => {
    const account = buildDefaultTravellerAccount('uid-123', 'newuser@example.com', 'Ravi');

    expect(account.roles).toEqual({
      student: 'none',
      traveller: 'general',
      contributor: false,
      reviewer: 'none',
      admin: 'none',
    });
    expect(account.verifications.emailVerified).toBe(true);
    expect(getDefaultRoleForAccount(account)).toBe('traveller');
  });

  it('enforces exactly 6 digits in verifyPublicEmailOtp before calling Supabase', async () => {
    const verifyOtp = vi.fn();
    const mockClient = createMockSupabase({ verifyOtp });
    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: mockClient,
    }));
    vi.resetModules();

    const { verifyPublicEmailOtp } = await import('../services/publicAuthService');

    for (const badToken of ['12345', '12345678', '12ab56', '']) {
      const res = await verifyPublicEmailOtp({
        email: 'user@example.com',
        token: badToken,
      });
      expect(res.ok).toBe(false);
      expect(res.error).toContain('6-digit');
    }
    expect(verifyOtp).not.toHaveBeenCalled();
  });

  it('maps expired, already-used, invalid, and rate-limited OTP errors cleanly', async () => {
    const signInWithOtp = vi.fn().mockResolvedValue({
      error: {
        message: 'For security purposes, you can only request this after 45 seconds.',
        status: 429,
        code: 'over_email_send_rate_limit',
      },
    });
    const verifyOtp = vi
      .fn()
      .mockResolvedValueOnce({
        data: { user: null },
        error: { message: 'Token has expired' },
      })
      .mockResolvedValueOnce({
        data: { user: null },
        error: { message: 'Token has already been used' },
      })
      .mockResolvedValueOnce({
        data: { user: null },
        error: { message: 'Invalid token' },
      })
      .mockResolvedValueOnce({
        data: { user: null },
        error: { message: 'Too many requests', status: 429 },
      });

    const mockClient = createMockSupabase({ signInWithOtp, verifyOtp });
    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: mockClient,
    }));
    vi.resetModules();

    const { sendPublicEmailOtp, verifyPublicEmailOtp } = await import(
      '../services/publicAuthService'
    );

    const rateRes = await sendPublicEmailOtp({ email: 'user@example.com', mode: 'login' });
    expect(rateRes).toEqual({
      ok: false,
      error: 'Too many verification code requests. Please wait 45s before requesting another code.',
      retryAfterSeconds: 45,
    });

    const expiredRes = await verifyPublicEmailOtp({ email: 'user@example.com', token: '123456' });
    expect(expiredRes.ok).toBe(false);
    expect(expiredRes.error).toContain('expired');

    const usedRes = await verifyPublicEmailOtp({ email: 'user@example.com', token: '123456' });
    expect(usedRes.ok).toBe(false);
    expect(usedRes.error).toContain('already been used');

    const invalidRes = await verifyPublicEmailOtp({ email: 'user@example.com', token: '123456' });
    expect(invalidRes.ok).toBe(false);
    expect(invalidRes.error).toContain('Invalid or expired 6-digit');

    const verifyRateRes = await verifyPublicEmailOtp({
      email: 'user@example.com',
      token: '123456',
    });
    expect(verifyRateRes.ok).toBe(false);
    expect(verifyRateRes.error).toContain('Too many verification attempts');
  });

  it('allows Demo OTP on Vercel Preview staging builds and always disables it on Vercel Production', async () => {
    // 1. Vercel Production must ALWAYS block Demo OTP, even if staging flags are misconfigured
    vi.stubEnv('VITE_VERCEL_ENV', 'production');
    vi.stubEnv('VITE_ENABLE_DEMO_OTP', 'true');
    vi.stubEnv('VITE_APP_ENV', 'staging');
    vi.resetModules();

    let mod = await import('../services/publicAuthService');
    expect(mod.isDemoOtpAllowed()).toBe(false);

    const prodBlocked = await mod.signInWithDemoOtp({
      email: 'demo@example.com',
      otp: '482910',
    });
    expect(prodBlocked.ok).toBe(false);

    // 2. Non-staging VITE_APP_ENV must also block Demo OTP on Preview
    vi.stubEnv('VITE_VERCEL_ENV', 'preview');
    vi.stubEnv('VITE_APP_ENV', 'production');
    vi.resetModules();
    mod = await import('../services/publicAuthService');
    expect(mod.isDemoOtpAllowed()).toBe(false);

    // 3. Missing VITE_ENABLE_DEMO_OTP must block Demo OTP on Preview
    vi.stubEnv('VITE_APP_ENV', 'staging');
    vi.stubEnv('VITE_ENABLE_DEMO_OTP', 'false');
    vi.resetModules();
    mod = await import('../services/publicAuthService');
    expect(mod.isDemoOtpAllowed()).toBe(false);

    // 4. Vercel Preview + VITE_ENABLE_DEMO_OTP=true + VITE_APP_ENV=staging enables Demo OTP
    vi.stubEnv('VITE_ENABLE_DEMO_OTP', 'true');
    vi.resetModules();
    mod = await import('../services/publicAuthService');
    expect(mod.isDemoOtpAllowed()).toBe(true);

    const badCode = await mod.signInWithDemoOtp({ email: 'demo@example.com', otp: '000000' });
    expect(badCode.ok).toBe(false);

    const okRes = await mod.signInWithDemoOtp({
      email: 'demo@example.com',
      otp: '482910',
      fullName: 'Demo Visitor',
    });
    expect(okRes.ok).toBe(true);
    expect(okRes.account?.isDemo).toBe(true);
    expect(okRes.account?.authProvider).toBe('local_prototype');
    expect(okRes.account?.verifications.emailVerified).toBe(false);
    expect(okRes.account?.verifications.emailVerifiedAt).toBeUndefined();
    expect(okRes.account?.verifications.demoOtpAcceptedAt).toBeTruthy();
    expect(okRes.account?.roles.admin).toBe('none');

    // Tampered localStorage verifications/roles are stripped by sanitizeLocalPrototypeAccount
    const tampered = mod.sanitizeLocalPrototypeAccount({
      ...okRes.account!,
      roles: {
        student: 'verified',
        traveller: 'verified',
        contributor: true,
        reviewer: 'verified',
        admin: 'super_admin',
      },
      verifications: {
        ...okRes.account!.verifications,
        emailVerified: true,
        emailVerifiedAt: '2027-01-01T00:00:00Z',
        identityVerified: true,
        faceAuthVerified: true,
      },
    });
    expect(tampered.isDemo).toBe(true);
    expect(tampered.authProvider).toBe('local_prototype');
    expect(tampered.verifications.emailVerified).toBe(false);
    expect(tampered.verifications.emailVerifiedAt).toBeUndefined();
    expect(tampered.verifications.identityVerified).toBe(false);
    expect(tampered.roles.admin).toBe('none');
    expect(tampered.roles.contributor).toBe(false);
    expect(tampered.roles.reviewer).toBe('none');
    expect(tampered.roles.traveller).toBe('general');

    const {
      isSimulatedDemoAccount,
      isAuthorizedAdmin,
      canSubmitDestination,
      canSubmitAlert,
      canAccessDashboardRole,
    } = await import('../utils/permissions');

    // Removing demoOtpAcceptedAt or changing it to an arbitrary value cannot bypass demo blocks
    const markerRemoved = mod.sanitizeLocalPrototypeAccount({
      ...tampered,
      roles: {
        ...tampered.roles,
        admin: 'govt_admin',
        contributor: true,
        reviewer: 'verified',
      },
      verifications: {
        ...tampered.verifications,
        emailVerified: true,
        demoOtpAcceptedAt: undefined,
      },
    });
    expect(markerRemoved.isDemo).toBe(true);
    expect(markerRemoved.authProvider).toBe('local_prototype');
    expect(markerRemoved.verifications.emailVerified).toBe(false);
    expect(markerRemoved.verifications.emailVerifiedAt).toBeUndefined();
    expect(markerRemoved.roles.admin).toBe('none');
    expect(markerRemoved.roles.contributor).toBe(false);
    expect(markerRemoved.roles.reviewer).toBe('none');
    expect(isSimulatedDemoAccount(markerRemoved)).toBe(true);
    expect(isAuthorizedAdmin(markerRemoved)).toBe(false);
    expect(canSubmitDestination(markerRemoved)).toBe(false);
    expect(canSubmitAlert(markerRemoved)).toBe(false);
    expect(canAccessDashboardRole(markerRemoved, 'admin')).toBe(false);
    expect(canAccessDashboardRole(markerRemoved, 'contributor')).toBe(false);
    expect(canAccessDashboardRole(markerRemoved, 'reviewer')).toBe(false);

    const markerModified = mod.sanitizeLocalPrototypeAccount({
      ...okRes.account!,
      verifications: {
        ...okRes.account!.verifications,
        emailVerified: true,
        demoOtpAcceptedAt: 'tampered-arbitrary-value',
      },
    });
    expect(isSimulatedDemoAccount(markerModified)).toBe(true);
    expect(markerModified.verifications.emailVerified).toBe(false);
    expect(isAuthorizedAdmin(markerModified)).toBe(false);
    expect(canSubmitDestination(markerModified)).toBe(false);
    expect(canSubmitAlert(markerModified)).toBe(false);

    expect(isAuthorizedAdmin(okRes.account!)).toBe(false);
    expect(canSubmitDestination(okRes.account!)).toBe(false);
    expect(canSubmitAlert(okRes.account!)).toBe(false);
    expect(canAccessDashboardRole(okRes.account!, 'admin')).toBe(false);
    expect(canAccessDashboardRole(okRes.account!, 'contributor')).toBe(false);
    expect(canAccessDashboardRole(okRes.account!, 'reviewer')).toBe(false);
  });

  it('resolves role-appropriate default dashboard entries for all account roles', () => {
    const base = buildDefaultTravellerAccount('u-1', 'user@example.com');
    expect(getDefaultRoleForAccount(base)).toBe('traveller');

    expect(
      getDefaultRoleForAccount({ ...base, roles: { ...base.roles, student: 'verified' } }),
    ).toBe('student');
    expect(
      getDefaultRoleForAccount({ ...base, roles: { ...base.roles, reviewer: 'basic' } }),
    ).toBe('reviewer');
    expect(
      getDefaultRoleForAccount({ ...base, roles: { ...base.roles, contributor: true } }),
    ).toBe('contributor');
    expect(
      getDefaultRoleForAccount({ ...base, roles: { ...base.roles, admin: 'govt_admin' } }),
    ).toBe('admin');
    expect(
      getDefaultRoleForAccount({ ...base, roles: { ...base.roles, admin: 'super_admin' } }),
    ).toBe('admin');
  });

  it('supports password-based public Sign In, rejects invalid credentials and unconfirmed emails, and completes verified-email password signup', async () => {
    const signInWithPassword = vi
      .fn()
      .mockResolvedValueOnce({
        data: {
          user: {
            id: 'uid-pw-1',
            email: 'traveller@example.com',
            email_confirmed_at: '2026-06-01T00:00:00Z',
            created_at: '2026-06-01T00:00:00Z',
            user_metadata: { full_name: 'Asha' },
          },
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: { user: null },
        error: { message: 'Invalid login credentials' },
      })
      .mockResolvedValueOnce({
        data: {
          user: {
            id: 'uid-unconfirmed',
            email: 'unconfirmed@example.com',
            email_confirmed_at: null,
          },
        },
        error: null,
      });

    const signOut = vi.fn().mockResolvedValue({ error: null });
    const updateUser = vi.fn().mockResolvedValue({
      data: {
        user: {
          id: 'uid-pw-1',
          email: 'traveller@example.com',
          email_confirmed_at: '2026-06-01T00:00:00Z',
          created_at: '2026-06-01T00:00:00Z',
          user_metadata: { full_name: 'Asha' },
        },
      },
      error: null,
    });
    const getSession = vi
      .fn()
      .mockResolvedValueOnce({ data: { session: null }, error: null })
      .mockResolvedValueOnce({
        data: {
          session: {
            user: {
              id: 'uid-pw-1',
              email: 'traveller@example.com',
              email_confirmed_at: '2026-06-01T00:00:00Z',
            },
          },
        },
        error: null,
      });

    const mockClient = createMockSupabase({ getSession, updateUser });
    (mockClient.auth as Record<string, unknown>).signInWithPassword = signInWithPassword;
    (mockClient.auth as Record<string, unknown>).signOut = signOut;

    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: mockClient,
    }));
    vi.resetModules();

    const {
      signInPublicWithPassword,
      validatePublicPassword,
      completePublicSignupPassword,
    } = await import('../services/publicAuthService');

    // Password validation
    expect(validatePublicPassword('short', 'short').valid).toBe(false);
    expect(validatePublicPassword('StrongPass1', 'Mismatch1').valid).toBe(false);
    expect(validatePublicPassword('StrongPass1', 'StrongPass1').valid).toBe(true);

    // 1. Valid password sign in
    const okSignIn = await signInPublicWithPassword({
      email: 'traveller@example.com',
      password: 'StrongPass1',
    });
    expect(okSignIn.ok).toBe(true);
    expect(okSignIn.account?.email).toBe('traveller@example.com');

    // 2. Incorrect password
    const badPw = await signInPublicWithPassword({
      email: 'traveller@example.com',
      password: 'WrongPassword',
    });
    expect(badPw.ok).toBe(false);
    expect(badPw.error).toBe('Invalid email or password.');

    // 3. Unconfirmed email rejected & signed out
    const unconfirmed = await signInPublicWithPassword({
      email: 'unconfirmed@example.com',
      password: 'StrongPass1',
    });
    expect(unconfirmed.ok).toBe(false);
    expect(unconfirmed.error).toMatch(/verify your email/i);
    expect(signOut).toHaveBeenCalled();

    // 4. Signup password setup blocked when session is not verified
    const unverifiedSetup = await completePublicSignupPassword({
      expectedEmail: 'traveller@example.com',
      password: 'StrongPass1',
      confirmPassword: 'StrongPass1',
      fullName: 'Asha',
    });
    expect(unverifiedSetup.ok).toBe(false);
    expect(unverifiedSetup.error).toMatch(/Verify your email/i);

    // 5. Signup password setup succeeds on verified OTP session matching expectedEmail
    const verifiedSetup = await completePublicSignupPassword({
      expectedEmail: 'TRAVELLER@example.com',
      password: 'StrongPass1',
      confirmPassword: 'StrongPass1',
      fullName: 'Asha',
    });
    expect(verifiedSetup.ok).toBe(true);
    expect(updateUser).toHaveBeenCalledWith({ password: 'StrongPass1' });
    expect(verifiedSetup.account?.name).toBe('Asha');

    // 6. Mismatched expectedEmail vs active session email is rejected
    getSession.mockResolvedValueOnce({
      data: {
        session: {
          user: {
            id: 'uid-pw-1',
            email: 'traveller@example.com',
            email_confirmed_at: '2026-06-01T00:00:00Z',
          },
        },
      },
      error: null,
    });
    const mismatchSetup = await completePublicSignupPassword({
      expectedEmail: 'other@example.com',
      password: 'StrongPass1',
      confirmPassword: 'StrongPass1',
      fullName: 'Asha',
    });
    expect(mismatchSetup.ok).toBe(false);
    expect(mismatchSetup.error).toMatch(/does not match/i);
  });

  it('reports passwordSaved: true when updateUser succeeds but profile hydration fails, allowing safe retry', async () => {
    const getSession = vi.fn().mockResolvedValue({
      data: {
        session: {
          user: {
            id: 'uid-retry',
            email: 'retry@example.com',
            email_confirmed_at: '2026-06-01T00:00:00Z',
          },
        },
      },
      error: null,
    });
    const updateUser = vi.fn().mockResolvedValue({
      data: {
        user: {
          id: 'uid-retry',
          email: 'retry@example.com',
          email_confirmed_at: '2026-06-01T00:00:00Z',
          created_at: '2026-06-01T00:00:00Z',
          user_metadata: { full_name: 'Retry User' },
        },
      },
      error: null,
    });

    const signInWithPassword = vi
      .fn()
      .mockResolvedValueOnce({
        data: { user: null },
        error: { message: 'Invalid login credentials' },
      })
      .mockResolvedValueOnce({
        data: {
          user: {
            id: 'uid-retry',
            email: 'retry@example.com',
            email_confirmed_at: null,
          },
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: {
          user: {
            id: 'uid-retry',
            email: 'other@example.com',
            email_confirmed_at: '2026-06-01T00:00:00Z',
          },
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: {
          user: {
            id: 'uid-different',
            email: 'retry@example.com',
            email_confirmed_at: '2026-06-01T00:00:00Z',
          },
        },
        error: null,
      })
      .mockResolvedValueOnce({
        data: {
          user: {
            id: 'uid-retry',
            email: 'retry@example.com',
            email_confirmed_at: '2026-06-01T00:00:00Z',
            created_at: '2026-06-01T00:00:00Z',
            user_metadata: { full_name: 'Retry User' },
          },
        },
        error: null,
      });

    const mockClient = createMockSupabase({
      getSession,
      updateUser,
      profileResult: { data: null, error: { message: 'Temporary DB outage' } },
      rolesResult: { data: null, error: { message: 'Temporary DB outage' } },
    });
    (mockClient.auth as Record<string, unknown>).signInWithPassword = signInWithPassword;

    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: mockClient,
    }));
    vi.resetModules();

    const { completePublicSignupPassword } = await import('../services/publicAuthService');
    const partialRes = await completePublicSignupPassword({
      expectedEmail: 'retry@example.com',
      password: 'StrongPass1',
      confirmPassword: 'StrongPass1',
      fullName: 'Retry User',
    });

    expect(partialRes.ok).toBe(false);
    expect(partialRes.passwordSaved).toBe(true);
    expect(partialRes.retryable).toBe(true);
    expect(partialRes.error).toMatch(/password was saved/i);

    // Retry with skipPasswordUpdate: true verifies password via signInWithPassword
    updateUser.mockClear();
    const emptyPwRetry = await completePublicSignupPassword({
      expectedEmail: 'retry@example.com',
      password: '',
      confirmPassword: '',
      fullName: 'Retry User',
      skipPasswordUpdate: true,
    });
    expect(emptyPwRetry.ok).toBe(false);
    expect(signInWithPassword).not.toHaveBeenCalled();

    const wrongPwRetry = await completePublicSignupPassword({
      expectedEmail: 'retry@example.com',
      password: 'WrongPassword1',
      confirmPassword: 'WrongPassword1',
      fullName: 'Retry User',
      skipPasswordUpdate: true,
    });
    expect(wrongPwRetry.ok).toBe(false);

    const unconfirmedRetry = await completePublicSignupPassword({
      expectedEmail: 'retry@example.com',
      password: 'StrongPass1',
      confirmPassword: 'StrongPass1',
      fullName: 'Retry User',
      skipPasswordUpdate: true,
    });
    expect(unconfirmedRetry.ok).toBe(false);

    const mismatchRetry = await completePublicSignupPassword({
      expectedEmail: 'retry@example.com',
      password: 'StrongPass1',
      confirmPassword: 'StrongPass1',
      fullName: 'Retry User',
      skipPasswordUpdate: true,
    });
    expect(mismatchRetry.ok).toBe(false);

    const idMismatchRetry = await completePublicSignupPassword({
      expectedEmail: 'retry@example.com',
      password: 'StrongPass1',
      confirmPassword: 'StrongPass1',
      fullName: 'Retry User',
      skipPasswordUpdate: true,
    });
    expect(idMismatchRetry.ok).toBe(false);

    const fromMock = (mockClient as { from: ReturnType<typeof vi.fn> }).from;
    fromMock.mockImplementation((table: string) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: () =>
            Promise.resolve(
              table === 'profiles'
                ? { data: { id: 'uid-retry', full_name: 'Retry User', email: 'retry@example.com' }, error: null }
                : { data: null, error: null },
            ),
          then: (resolve: (v: unknown) => void) =>
            resolve({ data: [{ roles: { role_name: 'traveller' } }], error: null }),
        }),
      }),
      update: () => ({ eq: () => Promise.resolve({ error: null }) }),
    }));

    const retryRes = await completePublicSignupPassword({
      expectedEmail: 'retry@example.com',
      password: 'StrongPass1',
      confirmPassword: 'StrongPass1',
      fullName: 'Retry User',
      skipPasswordUpdate: true,
    });
    expect(retryRes.ok).toBe(true);
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: 'retry@example.com',
      password: 'StrongPass1',
    });
    expect(updateUser).not.toHaveBeenCalledWith(
      expect.objectContaining({ password: expect.anything() }),
    );
    expect(retryRes.account?.email).toBe('retry@example.com');
  });

  it('handles network failures cleanly across signInPublicWithPassword and sendPublicEmailOtp', async () => {
    const signInWithPassword = vi.fn().mockRejectedValue(new Error('Failed to fetch'));
    const signInWithOtp = vi.fn().mockRejectedValue(new Error('Network timeout'));

    const mockClient = createMockSupabase({ signInWithOtp });
    (mockClient.auth as Record<string, unknown>).signInWithPassword = signInWithPassword;

    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: mockClient,
    }));
    vi.resetModules();

    const { signInPublicWithPassword, sendPublicEmailOtp } = await import(
      '../services/publicAuthService'
    );

    await expect(
      signInPublicWithPassword({ email: 'user@example.com', password: 'StrongPass1' }),
    ).rejects.toThrow('Failed to fetch');
    await expect(
      sendPublicEmailOtp({ email: 'user@example.com', mode: 'signup' }),
    ).rejects.toThrow('Network timeout');
  });

  it('returns retryable: true when signInPublicWithPassword succeeds but DB hydration fails, allowing session recovery or sign-out', async () => {
    const signInWithPassword = vi.fn().mockResolvedValue({
      data: {
        user: {
          id: 'uid-hydrate-fail',
          email: 'traveller@example.com',
          email_confirmed_at: '2026-06-01T00:00:00Z',
        },
      },
      error: null,
    });
    const getSession = vi.fn().mockResolvedValue({
      data: {
        session: {
          user: {
            id: 'uid-hydrate-fail',
            email: 'traveller@example.com',
            email_confirmed_at: '2026-06-01T00:00:00Z',
          },
        },
      },
      error: null,
    });

    const mockClient = createMockSupabase({
      getSession,
      profileResult: { data: null, error: { message: 'Temporary DB outage' } },
      rolesResult: { data: null, error: { message: 'Temporary DB outage' } },
    });
    (mockClient.auth as Record<string, unknown>).signInWithPassword = signInWithPassword;

    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: mockClient,
    }));
    vi.resetModules();

    const { signInPublicWithPassword, fetchAuthenticatedUserAccountResult } = await import(
      '../services/publicAuthService'
    );

    const loginRes = await signInPublicWithPassword({
      email: 'traveller@example.com',
      password: 'StrongPass1',
    });
    expect(loginRes.ok).toBe(false);
    expect(loginRes.retryable).toBe(true);
    expect(loginRes.account).toBeNull();

    // Recover once DB is reachable again
    const fromMock = (mockClient as { from: ReturnType<typeof vi.fn> }).from;
    fromMock.mockImplementation((table: string) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: () =>
            Promise.resolve(
              table === 'profiles'
                ? {
                    data: {
                      id: 'uid-hydrate-fail',
                      full_name: 'Traveller',
                      email: 'traveller@example.com',
                    },
                    error: null,
                  }
                : { data: null, error: null },
            ),
          then: (resolve: (v: unknown) => void) =>
            resolve({ data: [{ roles: { role_name: 'traveller' } }], error: null }),
        }),
      }),
    }));

    const retryRes = await fetchAuthenticatedUserAccountResult();
    expect(retryRes.status).toBe('ok');
    expect(retryRes.account?.email).toBe('traveller@example.com');
  });

  it('preserves contributor role in staging Demo OTP without granting real contributor or admin privileges', async () => {
    vi.stubEnv('VITE_VERCEL_ENV', 'preview');
    vi.stubEnv('VITE_APP_ENV', 'staging');
    vi.stubEnv('VITE_ENABLE_DEMO_OTP', 'true');
    vi.resetModules();

    const mod = await import('../services/publicAuthService');
    const perms = await import('../utils/permissions');

    const contributorDemo = await mod.signInWithDemoOtp({
      email: 'contrib-demo@example.com',
      otp: '482910',
      fullName: 'Contributor Demo',
      selectedRole: 'contributor',
    });
    expect(contributorDemo.ok).toBe(true);
    expect(contributorDemo.account?.demoSelectedRole).toBe('contributor');
    expect(mod.getDefaultRoleForAccount(contributorDemo.account!)).toBe('contributor');
    expect(perms.canAccessDashboardRole(contributorDemo.account, 'contributor')).toBe(true);
    expect(perms.canSubmitDestination(contributorDemo.account)).toBe(false);
    expect(perms.isAuthorizedAdmin(contributorDemo.account)).toBe(false);

    const travellerDemo = await mod.signInWithDemoOtp({
      email: 'traveller-demo@example.com',
      otp: '482910',
      fullName: 'Traveller Demo',
      selectedRole: 'traveller',
    });
    expect(travellerDemo.ok).toBe(true);
    expect(travellerDemo.account?.demoSelectedRole).toBe('traveller');
    expect(mod.getDefaultRoleForAccount(travellerDemo.account!)).toBe('traveller');
    expect(perms.canAccessDashboardRole(travellerDemo.account, 'contributor')).toBe(false);
    expect(perms.canAccessDashboardRole(travellerDemo.account, 'admin')).toBe(false);

    const forgedDemoRole = mod.sanitizeLocalPrototypeAccount({
      ...contributorDemo.account!,
      demoSelectedRole: 'admin' as unknown as 'contributor',
    });
    expect(forgedDemoRole.demoSelectedRole).toBeUndefined();
    expect(mod.getDefaultRoleForAccount(forgedDemoRole)).toBe('traveller');
    expect(perms.canAccessDashboardRole(forgedDemoRole, 'admin')).toBe(false);

    const preservedContributor = mod.sanitizeLocalPrototypeAccount(contributorDemo.account!);
    expect(preservedContributor.demoSelectedRole).toBe('contributor');
  });
});
