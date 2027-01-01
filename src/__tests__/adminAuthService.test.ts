import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildUserAccountFromSupabase } from '../services/adminAuthService';
import { canAccessDashboardRole, isAuthorizedAdmin } from '../utils/permissions';

describe('adminAuthService (src/services/adminAuthService.ts)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('rejects admin sign-in without falling back to hardcoded credentials when Supabase is unconfigured', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_ANON_KEY', '');
    vi.resetModules();

    const { signInAdminWithSupabase } = await import('../services/adminAuthService');
    const result = await signInAdminWithSupabase('admin@example.com', 'password123');

    expect(result.ok).toBe(false);
    expect(result.account).toBeNull();
    expect(result.error).toMatch(/Supabase Auth is not configured/i);
  });

  it('validates empty email or password before calling Supabase', async () => {
    const { signInAdminWithSupabase } = await import('../services/adminAuthService');
    const res = await signInAdminWithSupabase('', '');
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/email address and password/i);
  });

  it('maps super_admin, govt_admin, and reviewer roles from backend records and blocks ordinary users', () => {
    const superAdmin = buildUserAccountFromSupabase(
      'uid-1',
      'super@bharath.gov.in',
      {
        id: 'uid-1',
        full_name: 'Chief Steward',
        email: 'super@bharath.gov.in',
        is_identity_verified: true,
        jurisdiction_state: null,
        created_at: '2026-01-01T00:00:00Z',
      },
      new Set(['super_admin']),
    );
    expect(superAdmin.roles.admin).toBe('super_admin');
    expect(isAuthorizedAdmin(superAdmin)).toBe(true);
    expect(canAccessDashboardRole(superAdmin, 'admin')).toBe(true);

    const govtAdmin = buildUserAccountFromSupabase(
      'uid-2',
      'officer@ap.gov.in',
      {
        id: 'uid-2',
        full_name: 'State Officer',
        email: 'officer@ap.gov.in',
        is_identity_verified: true,
        jurisdiction_state: 'Andhra Pradesh',
        created_at: '2026-01-01T00:00:00Z',
      },
      new Set(['govt_admin']),
    );
    expect(govtAdmin.roles.admin).toBe('govt_admin');
    expect(govtAdmin.govtJurisdiction).toBe('Andhra Pradesh');
    expect(isAuthorizedAdmin(govtAdmin)).toBe(true);

    const reviewer = buildUserAccountFromSupabase(
      'uid-3',
      'mod@bharath.in',
      null,
      new Set(['reviewer']),
    );
    expect(reviewer.roles.reviewer).toBe('verified');
    expect(reviewer.roles.admin).toBe('none');
    expect(isAuthorizedAdmin(reviewer)).toBe(false);
    expect(canAccessDashboardRole(reviewer, 'admin')).toBe(false);
    expect(canAccessDashboardRole(reviewer, 'reviewer')).toBe(true);

    const ordinaryUser = buildUserAccountFromSupabase(
      'uid-4',
      'student@college.edu',
      null,
      new Set(['traveller', 'student', 'contributor']),
    );
    expect(ordinaryUser.roles.admin).toBe('none');
    expect(isAuthorizedAdmin(ordinaryUser)).toBe(false);
    expect(canAccessDashboardRole(ordinaryUser, 'admin')).toBe(false);
  });

  it('reports Supabase sign-out success and errors cleanly', async () => {
    const signOut = vi
      .fn()
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: { message: 'Network unavailable' } });

    vi.doMock('../lib/supabase', () => ({
      isSupabaseConfigured: () => true,
      supabase: { auth: { signOut } },
    }));
    vi.resetModules();

    const { signOutAdminFromSupabase } = await import('../services/adminAuthService');
    await expect(signOutAdminFromSupabase()).resolves.toEqual({ ok: true, error: null });
    await expect(signOutAdminFromSupabase()).resolves.toEqual({
      ok: false,
      error: 'Network unavailable',
    });
  });
});
