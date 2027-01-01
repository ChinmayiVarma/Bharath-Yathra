import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { RoleCategory, UserAccount } from '../types/rbac';

export interface AdminAuthResult {
  ok: boolean;
  account: UserAccount | null;
  targetRole: Extract<RoleCategory, 'admin' | 'reviewer'> | null;
  error: string | null;
}

interface DbProfileRow {
  id: string;
  full_name: string | null;
  email: string | null;
  is_identity_verified: boolean | null;
  jurisdiction_state: string | null;
  created_at: string | null;
}

interface DbUserRoleRow {
  roles: { role_name: string } | { role_name: string }[] | null;
}

function extractRoleNames(rows: DbUserRoleRow[] | null): Set<string> {
  const names = new Set<string>();
  if (!rows) return names;
  for (const row of rows) {
    if (!row.roles) continue;
    if (Array.isArray(row.roles)) {
      for (const r of row.roles) {
        if (r?.role_name) names.add(r.role_name.trim().toLowerCase());
      }
    } else if (row.roles.role_name) {
      names.add(row.roles.role_name.trim().toLowerCase());
    }
  }
  return names;
}

export function buildUserAccountFromSupabase(
  userId: string,
  email: string,
  profile: DbProfileRow | null,
  roleNames: Set<string>,
): UserAccount {
  const isSuperAdmin = roleNames.has('super_admin');
  const isGovtAdmin = roleNames.has('govt_admin');
  const isReviewer = roleNames.has('reviewer') || roleNames.has('verifier');
  const isContributor = roleNames.has('contributor');
  const isStudent = roleNames.has('student');

  const adminTier: UserAccount['roles']['admin'] = isSuperAdmin
    ? 'super_admin'
    : isGovtAdmin
      ? 'govt_admin'
      : 'none';

  return {
    id: userId,
    name: profile?.full_name?.trim() || email.split('@')[0] || 'Administrator',
    email: profile?.email?.trim() || email,
    roles: {
      student: isStudent ? 'verified' : 'none',
      traveller: profile?.is_identity_verified ? 'verified' : 'general',
      contributor: isContributor || isSuperAdmin,
      reviewer: isReviewer ? 'verified' : 'none',
      admin: adminTier,
    },
    verifications: {
      emailVerified: true,
      phoneVerified: false,
      studentInstitutionalVerified: isStudent,
      identityVerified: Boolean(profile?.is_identity_verified),
      faceAuthVerified: false,
      visitEvidenceCount: 0,
    },
    createdAt: profile?.created_at ?? new Date().toISOString(),
    isDemo: false,
    authProvider: 'supabase',
    govtJurisdiction: profile?.jurisdiction_state?.trim() || undefined,
  };
}

/**
 * Fetches the currently authenticated Supabase user's profile and backend roles.
 * Returns null if no session exists or if the user holds no admin/moderator role.
 */
export async function fetchAuthorizedSupabaseAdmin(): Promise<AdminAuthResult> {
  if (!isSupabaseConfigured() || !supabase) {
    return {
      ok: false,
      account: null,
      targetRole: null,
      error: 'Supabase authentication is not configured for this environment.',
    };
  }

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !sessionData.session?.user) {
    return { ok: false, account: null, targetRole: null, error: null };
  }

  const authUser = sessionData.session.user;
  const email = authUser.email ?? '';

  const [profileRes, rolesRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, full_name, email, is_identity_verified, jurisdiction_state, created_at')
      .eq('id', authUser.id)
      .maybeSingle(),
    supabase
      .from('user_roles')
      .select('roles(role_name)')
      .eq('user_id', authUser.id),
  ]);

  if (profileRes.error || rolesRes.error) {
    return {
      ok: false,
      account: null,
      targetRole: null,
      error: 'Unable to verify administrator roles from the database.',
    };
  }

  const roleNames = extractRoleNames(rolesRes.data as DbUserRoleRow[] | null);
  const account = buildUserAccountFromSupabase(
    authUser.id,
    email,
    profileRes.data as DbProfileRow | null,
    roleNames,
  );

  if (account.roles.admin === 'super_admin' || account.roles.admin === 'govt_admin') {
    return { ok: true, account, targetRole: 'admin', error: null };
  }

  if (account.roles.reviewer !== 'none') {
    return { ok: true, account, targetRole: 'reviewer', error: null };
  }

  return {
    ok: false,
    account: null,
    targetRole: null,
    error: 'This account does not hold Super Admin, Government Administrator, or Moderator permissions.',
  };
}

/**
 * Authenticates an Admin, Government Administrator, or Moderator via Supabase Auth
 * and verifies their assigned role in `public.user_roles` on the backend.
 */
export async function signInAdminWithSupabase(
  email: string,
  password: string,
): Promise<AdminAuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !password) {
    return {
      ok: false,
      account: null,
      targetRole: null,
      error: 'Enter both your official email address and password.',
    };
  }

  if (!isSupabaseConfigured() || !supabase) {
    return {
      ok: false,
      account: null,
      targetRole: null,
      error:
        'Supabase Auth is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to sign in as an administrator.',
    };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });

  if (error || !data.user) {
    return {
      ok: false,
      account: null,
      targetRole: null,
      error: 'Invalid email or password.',
    };
  }

  const verified = await fetchAuthorizedSupabaseAdmin();
  if (!verified.ok || !verified.account) {
    await supabase.auth.signOut();
    return {
      ok: false,
      account: null,
      targetRole: null,
      error:
        verified.error ??
        'Access denied: this account is not authorized for Admin or Moderator access.',
    };
  }

  return verified;
}

export async function signOutAdminFromSupabase(): Promise<{ ok: boolean; error: string | null }> {
  if (!isSupabaseConfigured() || !supabase) {
    return { ok: true, error: null };
  }
  const { error } = await supabase.auth.signOut();
  if (error) {
    return { ok: false, error: error.message || 'Sign out failed. Please try again.' };
  }
  return { ok: true, error: null };
}
