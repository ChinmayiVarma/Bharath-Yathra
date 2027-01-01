import type { User as AuthUser } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import type { AppScreen, RoleCategory, UserAccount } from '../types/rbac';
import { canAccessDashboardRole } from '../utils/permissions';
import { buildUserAccountFromSupabase } from './adminAuthService';
import { isValidEmail, isValidPhone, simulateEmailOtpVerification } from './verificationService';

export interface PublicOtpSendResult {
  ok: boolean;
  error: string | null;
  retryAfterSeconds?: number;
}

export interface PublicOtpVerifyResult {
  ok: boolean;
  account: UserAccount | null;
  error: string | null;
  retryable?: boolean;
  passwordSaved?: boolean;
}

export interface FetchAuthenticatedAccountResult {
  status: 'ok' | 'unauthenticated' | 'error';
  account: UserAccount | null;
  error: string | null;
}

export interface ProfileUpdateResult {
  ok: boolean;
  error: string | null;
}

export interface SignupProfileHints {
  name?: string;
  age?: number;
  phone?: string;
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

/**
 * Extracts only non-privileged profile fields (full_name, age, phone) from auth user_metadata.
 * Never reads or trusts role/privilege fields from user_metadata.
 */
export function extractSafeSignupMetadata(
  metadata: Record<string, unknown> | undefined | null,
): SignupProfileHints {
  if (!metadata) return {};
  const rawName = typeof metadata.full_name === 'string' ? metadata.full_name.trim() : '';
  const rawAge =
    typeof metadata.age === 'number'
      ? metadata.age
      : typeof metadata.age === 'string'
        ? Number.parseInt(metadata.age, 10)
        : Number.NaN;
  const rawPhone = typeof metadata.phone === 'string' ? metadata.phone.trim() : '';

  return {
    name: rawName.length > 0 ? rawName : undefined,
    age: Number.isFinite(rawAge) && rawAge >= 8 && rawAge <= 100 ? rawAge : undefined,
    phone: rawPhone.length > 0 && isValidPhone(rawPhone) ? rawPhone : undefined,
  };
}

/**
 * Strips any elevated roles from localStorage-persisted prototype accounts so
 * browser storage manipulation can never grant admin, govt_admin, reviewer, or contributor access.
 */
export function sanitizeLocalPrototypeAccount(account: UserAccount): UserAccount {
  const isDemoOtp =
    account.authProvider === 'local_prototype' ||
    account.isDemo === true ||
    Boolean(account.verifications?.demoOtpAcceptedAt) ||
    account.id.startsWith('demo-otp-');
  const safeDemoRole =
    account.demoSelectedRole === 'contributor' ||
    account.demoSelectedRole === 'student' ||
    account.demoSelectedRole === 'traveller'
      ? account.demoSelectedRole
      : undefined;
  return {
    ...account,
    isDemo: isDemoOtp,
    authProvider: 'local_prototype',
    demoSelectedRole: safeDemoRole,
    govtDepartment: undefined,
    govtJurisdiction: undefined,
    roles: {
      student: 'none',
      traveller: 'general',
      contributor: false,
      reviewer: 'none',
      admin: 'none',
    },
    verifications: {
      ...account.verifications,
      emailVerified: false,
      emailVerifiedAt: undefined,
      phoneVerified: false,
      studentInstitutionalVerified: false,
      identityVerified: false,
      faceAuthVerified: false,
      ...(isDemoOtp
        ? {
            demoOtpAcceptedAt:
              account.verifications?.demoOtpAcceptedAt ?? new Date().toISOString(),
          }
        : {}),
    },
  };
}

/**
 * Preserves safe signup details (name, age, phone) across auth hydration while
 * optionally enforcing strict traveller-only roles for new registrations.
 */
export function applySignupPreservation(
  hydrated: UserAccount,
  hints?: SignupProfileHints | null,
  forceTravellerOnly = false,
): UserAccount {
  const safeName =
    hints?.name && (!hydrated.name || hydrated.name === hydrated.email.split('@')[0])
      ? hints.name
      : hydrated.name;

  return {
    ...hydrated,
    name: safeName,
    age: hydrated.age ?? hints?.age,
    phone: hydrated.phone ?? hints?.phone,
    ...(forceTravellerOnly
      ? {
          roles: {
            student: 'none' as const,
            traveller: 'general' as const,
            contributor: false,
            reviewer: 'none' as const,
            admin: 'none' as const,
          },
          govtJurisdiction: undefined,
        }
      : {}),
  };
}

/**
 * Resolves whether a dashboard route should remain active, redirect home, or wait
 * while Supabase authentication & role hydration is still in flight.
 */
export function resolveDashboardGuard(params: {
  screen: AppScreen;
  activeRole: RoleCategory;
  authHydrating: boolean;
  currentUser: UserAccount | null;
}): { action: 'allow' | 'wait' | 'redirect_home' | 'fallback_role'; nextRole?: RoleCategory } {
  if (params.screen !== 'dashboard') {
    return { action: 'allow' };
  }
  if (params.authHydrating) {
    return { action: 'wait' };
  }
  if (!params.currentUser) {
    return { action: 'redirect_home' };
  }
  if (!canAccessDashboardRole(params.currentUser, params.activeRole)) {
    return { action: 'fallback_role', nextRole: getDefaultRoleForAccount(params.currentUser) };
  }
  return { action: 'allow' };
}

/**
 * Builds a strict default `traveller`-only account from Supabase Auth user metadata
 * when DB profile/role rows are not yet populated.
 * Never grants contributor, reviewer, govt_admin, or super_admin.
 */
export function buildDefaultTravellerAccount(
  userId: string,
  email: string,
  fullName?: string,
  createdAt?: string,
): UserAccount {
  const cleanName = fullName?.trim() || email.split('@')[0] || 'Explorer';
  return {
    id: userId,
    name: cleanName,
    email,
    roles: {
      student: 'none',
      traveller: 'general',
      contributor: false,
      reviewer: 'none',
      admin: 'none',
    },
    verifications: {
      emailVerified: true,
      emailVerifiedAt: new Date().toISOString(),
      phoneVerified: false,
      studentInstitutionalVerified: false,
      identityVerified: false,
      faceAuthVerified: false,
      visitEvidenceCount: 0,
    },
    createdAt: createdAt ?? new Date().toISOString(),
    isDemo: false,
    authProvider: 'supabase',
  };
}

function parseRateLimitSeconds(message: string): number {
  const match = message.match(/after\s+(\d+)\s*seconds?/i);
  if (match) {
    const parsed = Number.parseInt(match[1], 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return 60;
}

function isRateLimitAuthError(error: { message?: string; status?: number; code?: string }): boolean {
  if (error.status === 429) return true;
  const code = (error.code ?? '').toLowerCase();
  const msg = (error.message ?? '').toLowerCase();
  return (
    code.includes('rate_limit') ||
    msg.includes('rate limit') ||
    msg.includes('too many requests') ||
    msg.includes('only request this after')
  );
}

function formatOtpVerifyError(error: { message?: string; status?: number; code?: string } | null): string {
  if (!error) return 'Invalid or expired 6-digit verification code.';
  if (isRateLimitAuthError(error)) {
    return 'Too many verification attempts. Please wait a moment and request a new 6-digit code.';
  }
  const msg = error.message ?? '';
  if (/already.*used|consumed|\bused\b/i.test(msg)) {
    return 'This 6-digit verification code has already been used. Request a new code to continue.';
  }
  if (/expired.*invalid|invalid.*expired/i.test(msg)) {
    return 'Invalid or expired 6-digit verification code. Check the latest email or request a new code.';
  }
  if (/expired/i.test(msg)) {
    return 'This 6-digit verification code has expired. Request a new code to continue.';
  }
  if (/invalid|otp|token/i.test(msg)) {
    return 'Invalid or expired 6-digit verification code. Check the latest email or request a new code.';
  }
  return msg || 'Invalid or expired 6-digit verification code.';
}

/**
 * Sends a real Supabase Email OTP for registration (`shouldCreateUser: true`)
 * or login (`shouldCreateUser: false`).
 */
export async function sendPublicEmailOtp(params: {
  email: string;
  mode: 'signup' | 'login';
  fullName?: string;
  age?: number;
  phone?: string;
}): Promise<PublicOtpSendResult> {
  const cleanEmail = params.email.trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }

  if (!isSupabaseConfigured() || !supabase) {
    return {
      ok: false,
      error:
        'Supabase Auth is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to use Email OTP.',
    };
  }

  const shouldCreateUser = params.mode === 'signup';
  const cleanName = params.fullName?.trim();
  const cleanPhone = params.phone?.trim();
  const validAge =
    typeof params.age === 'number' && Number.isFinite(params.age) && params.age >= 8 && params.age <= 100
      ? params.age
      : undefined;

  const signupData: Record<string, string | number> = {};
  if (shouldCreateUser) {
    if (cleanName) signupData.full_name = cleanName;
    if (validAge !== undefined) signupData.age = validAge;
    if (cleanPhone && isValidPhone(cleanPhone)) signupData.phone = cleanPhone;
  }

  const emailRedirectTo =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : undefined;

  const { error } = await supabase.auth.signInWithOtp({
    email: cleanEmail,
    options: {
      shouldCreateUser,
      emailRedirectTo,
      data: Object.keys(signupData).length > 0 ? signupData : undefined,
    },
  });

  if (error) {
    if (!shouldCreateUser && /signups not allowed|user not found/i.test(error.message)) {
      return {
        ok: false,
        error: 'No account was found for this email. Switch to Create Account to register.',
      };
    }
    if (isRateLimitAuthError(error)) {
      const retryAfterSeconds = parseRateLimitSeconds(error.message ?? '');
      return {
        ok: false,
        error: `Too many verification code requests. Please wait ${retryAfterSeconds}s before requesting another code.`,
        retryAfterSeconds,
      };
    }
    return { ok: false, error: error.message };
  }

  return { ok: true, error: null };
}

/**
 * Verifies the email OTP via `supabase.auth.verifyOtp` and hydrates the
 * authenticated user's profile and assigned roles from PostgreSQL.
 * If DB role queries fail transiently, returns a retryable error rather than
 * silently presenting an incomplete account as fully hydrated.
 */
export async function verifyPublicEmailOtp(params: {
  email: string;
  token: string;
  fallbackName?: string;
}): Promise<PublicOtpVerifyResult> {
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanToken = params.token.trim();

  if (!isValidEmail(cleanEmail)) {
    return { ok: false, account: null, error: 'Enter a valid email address.' };
  }
  if (!/^\d{6}$/.test(cleanToken)) {
    return {
      ok: false,
      account: null,
      error: 'Enter the 6-digit numeric verification code from your email.',
    };
  }

  if (!isSupabaseConfigured() || !supabase) {
    return {
      ok: false,
      account: null,
      error: 'Supabase Auth is not configured.',
    };
  }

  const { data, error } = await supabase.auth.verifyOtp({
    email: cleanEmail,
    token: cleanToken,
    type: 'email',
  });

  if (error || !data.user) {
    return {
      ok: false,
      account: null,
      error: formatOtpVerifyError(error),
    };
  }

  const hydrated = await fetchAuthenticatedUserAccountResult(params.fallbackName, data.user);
  if (hydrated.status === 'error') {
    return {
      ok: false,
      account: null,
      error:
        hydrated.error ??
        'Email verified, but we could not load your account roles from the database. Please retry.',
      retryable: true,
    };
  }

  // Only signup passes fallbackName; sync full_name non-fatally after OTP confirmation.
  const cleanFallbackName = params.fallbackName?.trim();
  if (cleanFallbackName && cleanFallbackName.length >= 2) {
    try {
      const syncRes = await updateAuthenticatedUserProfile({ fullName: cleanFallbackName });
      if (syncRes.ok && hydrated.account) {
        hydrated.account = { ...hydrated.account, name: cleanFallbackName };
      }
    } catch {
      // Non-fatal: verified OTP session remains valid even if profile-name sync fails.
    }
  }

  if (!hydrated.account) {
    const meta = extractSafeSignupMetadata(data.user.user_metadata);
    const base = buildDefaultTravellerAccount(
      data.user.id,
      data.user.email ?? cleanEmail,
      meta.name ?? params.fallbackName,
      data.user.created_at,
    );
    return {
      ok: true,
      account: applySignupPreservation(base, meta),
      error: null,
    };
  }

  return { ok: true, account: hydrated.account, error: null };
}

export const PUBLIC_PASSWORD_MIN_LENGTH = 8;

export function validatePublicPassword(
  password: string,
  confirmPassword: string,
): { valid: boolean; error: string | null } {
  if (!password || password.length < PUBLIC_PASSWORD_MIN_LENGTH) {
    return {
      valid: false,
      error: `Password must be at least ${PUBLIC_PASSWORD_MIN_LENGTH} characters long.`,
    };
  }
  if (password !== confirmPassword) {
    return { valid: false, error: 'Passwords do not match.' };
  }
  return { valid: true, error: null };
}

/**
 * Signs in an existing public user with Supabase email + password (`signInWithPassword`).
 * Never creates a new account and rejects unconfirmed email addresses.
 */
export async function signInPublicWithPassword(params: {
  email: string;
  password: string;
}): Promise<PublicOtpVerifyResult> {
  const cleanEmail = params.email.trim().toLowerCase();
  if (!isValidEmail(cleanEmail)) {
    return { ok: false, account: null, error: 'Enter a valid email address.' };
  }
  if (!params.password) {
    return { ok: false, account: null, error: 'Enter your password.' };
  }
  if (!isSupabaseConfigured() || !supabase) {
    return {
      ok: false,
      account: null,
      error:
        'Supabase Auth is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to sign in.',
    };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password: params.password,
  });

  if (error || !data.user) {
    const msg = error?.message ?? '';
    if (/invalid login credentials|invalid_credentials/i.test(msg)) {
      return { ok: false, account: null, error: 'Invalid email or password.' };
    }
    if (/email not confirmed/i.test(msg)) {
      return {
        ok: false,
        account: null,
        error: 'Please verify your email address before signing in.',
      };
    }
    return { ok: false, account: null, error: msg || 'Unable to sign in.' };
  }

  if (!data.user.email_confirmed_at) {
    await supabase.auth.signOut();
    return {
      ok: false,
      account: null,
      error: 'Please verify your email address before signing in.',
    };
  }

  const hydrated = await fetchAuthenticatedUserAccountResult(undefined, data.user);
  if (hydrated.status === 'error') {
    return {
      ok: false,
      account: null,
      error:
        hydrated.error ??
        'Signed in, but we could not load your account roles from the database. Please retry.',
      retryable: true,
    };
  }

  if (!hydrated.account) {
    const meta = extractSafeSignupMetadata(data.user.user_metadata);
    const base = buildDefaultTravellerAccount(
      data.user.id,
      data.user.email ?? cleanEmail,
      meta.name,
      data.user.created_at,
    );
    return { ok: true, account: applySignupPreservation(base, meta), error: null };
  }

  return { ok: true, account: hydrated.account, error: null };
}

/**
 * Completes password setup on an already OTP-verified Supabase Auth session.
 * Never logs or persists the password in browser storage.
 */
export async function completePublicSignupPassword(params: {
  expectedEmail: string;
  password: string;
  confirmPassword: string;
  fullName?: string;
  skipPasswordUpdate?: boolean;
}): Promise<PublicOtpVerifyResult> {
  const cleanExpectedEmail = params.expectedEmail.trim().toLowerCase();
  if (!isValidEmail(cleanExpectedEmail)) {
    return {
      ok: false,
      account: null,
      error: 'A valid verified email address is required before creating a password.',
    };
  }

  if (!params.skipPasswordUpdate) {
    const check = validatePublicPassword(params.password, params.confirmPassword);
    if (!check.valid) {
      return { ok: false, account: null, error: check.error };
    }
  } else if (!params.password || params.password.length < PUBLIC_PASSWORD_MIN_LENGTH) {
    return {
      ok: false,
      account: null,
      error: `Enter your password (at least ${PUBLIC_PASSWORD_MIN_LENGTH} characters) to verify and finish setup.`,
    };
  }
  if (!isSupabaseConfigured() || !supabase) {
    return { ok: false, account: null, error: 'Supabase Auth is not configured.' };
  }

  const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
  const user = sessionData.session?.user;
  if (sessionErr || !user || !user.email_confirmed_at) {
    return {
      ok: false,
      account: null,
      error: 'Verify your email with the 6-digit OTP before setting a password.',
    };
  }

  const sessionEmail = user.email?.trim().toLowerCase() ?? '';
  if (!sessionEmail || sessionEmail !== cleanExpectedEmail) {
    return {
      ok: false,
      account: null,
      error: 'The active verified session email does not match your signup email. Please verify your email again.',
    };
  }

  let activeUser = user;
  if (params.skipPasswordUpdate) {
    const { data: verifyData, error: verifyErr } = await supabase.auth.signInWithPassword({
      email: cleanExpectedEmail,
      password: params.password,
    });
    const verifiedEmail = verifyData?.user?.email?.trim().toLowerCase() ?? '';
    if (
      verifyErr ||
      !verifyData?.user ||
      !verifyData.user.email_confirmed_at ||
      verifyData.user.id !== user.id ||
      verifiedEmail !== cleanExpectedEmail
    ) {
      return {
        ok: false,
        account: null,
        error:
          verifyErr?.message && /invalid login credentials/i.test(verifyErr.message)
            ? 'Could not verify your saved password. Please check your password or sign in.'
            : 'Could not verify your saved password for this confirmed email. Please try again.',
      };
    }
    activeUser = verifyData.user;
  } else {
    const { data, error } = await supabase.auth.updateUser({ password: params.password });
    if (error || !data.user) {
      return {
        ok: false,
        account: null,
        error: error?.message ?? 'Could not save your password. Please try again.',
      };
    }
    activeUser = data.user;
  }

  const cleanName = params.fullName?.trim();
  const hydrated = await fetchAuthenticatedUserAccountResult(cleanName, activeUser);
  if (hydrated.status === 'error') {
    return {
      ok: false,
      account: null,
      passwordSaved: true,
      error:
        'Your password was saved, but we could not load your profile yet. Retry below or sign in with your new password.',
      retryable: true,
    };
  }

  if (cleanName && cleanName.length >= 2) {
    try {
      const syncRes = await updateAuthenticatedUserProfile({ fullName: cleanName });
      if (syncRes.ok && hydrated.account) {
        hydrated.account = { ...hydrated.account, name: cleanName };
      }
    } catch {
      // Non-fatal
    }
  }

  if (!hydrated.account) {
    const meta = extractSafeSignupMetadata(activeUser.user_metadata);
    const base = buildDefaultTravellerAccount(
      activeUser.id,
      activeUser.email ?? '',
      meta.name ?? cleanName,
      activeUser.created_at,
    );
    return { ok: true, account: applySignupPreservation(base, meta), error: null };
  }

  return { ok: true, account: hydrated.account, error: null };
}

/**
 * Returns true ONLY in non-production staging environments (including Vercel Preview
 * for `staging`) where Demo OTP is explicitly enabled.
 * Always disabled on Vercel Production (`VERCEL_ENV === 'production'`).
 */
export function isDemoOtpAllowed(): boolean {
  if (import.meta.env?.VITE_VERCEL_ENV === 'production') return false;
  if (import.meta.env?.VITE_ENABLE_DEMO_OTP !== 'true') return false;
  if (import.meta.env?.VITE_APP_ENV !== 'staging') return false;
  return true;
}

/**
 * Signs into a local-only simulated Demo OTP account (staging preview only).
 * Never sets `verifications.emailVerified = true` or `emailVerifiedAt`, never
 * creates a Supabase session, and never grants admin/moderator/credits privileges.
 */
export async function signInWithDemoOtp(params: {
  email: string;
  otp: string;
  fullName?: string;
  age?: number;
  phone?: string;
  selectedRole?: RoleCategory | null;
}): Promise<PublicOtpVerifyResult> {
  if (!isDemoOtpAllowed()) {
    return {
      ok: false,
      account: null,
      error: 'Simulated Demo OTP is disabled in this environment.',
    };
  }

  const cleanEmail = params.email.trim().toLowerCase();
  const simResult = await simulateEmailOtpVerification(cleanEmail, params.otp);
  if (!simResult.success) {
    return { ok: false, account: null, error: simResult.message };
  }

  const cleanName = params.fullName?.trim() || cleanEmail.split('@')[0] || 'Demo Explorer';
  const validAge =
    typeof params.age === 'number' && Number.isFinite(params.age) && params.age >= 8 && params.age <= 100
      ? params.age
      : undefined;
  const cleanPhone = params.phone?.trim();

  const safeDemoRole =
    params.selectedRole === 'contributor' ||
    params.selectedRole === 'student' ||
    params.selectedRole === 'traveller'
      ? params.selectedRole
      : undefined;

  const account: UserAccount = {
    id: `demo-otp-${cleanEmail.replace(/[^a-z0-9]/g, '-')}`,
    name: cleanName,
    email: cleanEmail,
    age: validAge,
    phone: cleanPhone && isValidPhone(cleanPhone) ? cleanPhone : undefined,
    roles: {
      student: 'none',
      traveller: 'general',
      contributor: false,
      reviewer: 'none',
      admin: 'none',
    },
    verifications: {
      emailVerified: false,
      demoOtpAcceptedAt: new Date().toISOString(),
      phoneVerified: false,
      studentInstitutionalVerified: false,
      identityVerified: false,
      faceAuthVerified: false,
      visitEvidenceCount: 0,
    },
    createdAt: new Date().toISOString(),
    isDemo: true,
    authProvider: 'local_prototype',
    demoSelectedRole: safeDemoRole,
  };

  return { ok: true, account, error: null };
}

/**
 * Hydrates a Supabase Auth user (public or admin) from `public.profiles` and `public.user_roles`,
 * distinguishing a genuine traveller account from a temporary database query failure.
 */
export async function fetchAuthenticatedUserAccountResult(
  fallbackName?: string,
  providedUser?: AuthUser | null,
): Promise<FetchAuthenticatedAccountResult> {
  if (!isSupabaseConfigured() || !supabase) {
    return { status: 'unauthenticated', account: null, error: null };
  }

  let authUser: AuthUser | null = providedUser ?? null;
  if (providedUser === undefined) {
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) {
      return {
        status: 'error',
        account: null,
        error: 'Unable to verify your current session. Please retry.',
      };
    }
    if (!sessionData.session?.user) {
      return { status: 'unauthenticated', account: null, error: null };
    }
    authUser = sessionData.session.user;
  }
  if (!authUser || !authUser.email_confirmed_at) {
    return { status: 'unauthenticated', account: null, error: null };
  }

  const email = authUser.email ?? '';
  const meta = extractSafeSignupMetadata(authUser.user_metadata);
  const metaName = meta.name ?? (fallbackName?.trim() || undefined);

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
      status: 'error',
      account: null,
      error: 'Unable to load your profile and roles from the database. Please retry.',
    };
  }

  const profileRow = profileRes.data as DbProfileRow | null;
  const roleNames = extractRoleNames(rolesRes.data as DbUserRoleRow[] | null);
  const account = buildUserAccountFromSupabase(authUser.id, email, profileRow, roleNames);

  if (!profileRow?.full_name?.trim() && metaName) {
    account.name = metaName;
  }

  return {
    status: 'ok',
    account: applySignupPreservation(account, meta),
    error: null,
  };
}

export async function fetchAuthenticatedUserAccount(
  fallbackName?: string,
  providedUser?: AuthUser | null,
): Promise<UserAccount | null> {
  const res = await fetchAuthenticatedUserAccountResult(fallbackName, providedUser);
  return res.status === 'ok' ? res.account : null;
}

/**
 * Safely updates non-privileged profile fields for the currently authenticated Supabase user.
 * Never modifies roles, identity verification flags, or jurisdiction.
 */
export async function updateAuthenticatedUserProfile(updates: {
  fullName?: string;
  age?: number;
  phone?: string;
}): Promise<ProfileUpdateResult> {
  if (!isSupabaseConfigured() || !supabase) {
    return { ok: false, error: 'Supabase Auth is not configured.' };
  }

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  const user = sessionData.session?.user;
  if (sessionError || !user) {
    return { ok: false, error: 'You must be signed in to update your profile.' };
  }

  const metadataPatch: Record<string, string | number | null> = {};
  const cleanName = updates.fullName?.trim();
  if (cleanName !== undefined) {
    if (cleanName.length < 2) {
      return { ok: false, error: 'Full name must be at least 2 characters.' };
    }
    metadataPatch.full_name = cleanName;
  }

  if (updates.age !== undefined) {
    if (!Number.isFinite(updates.age) || updates.age < 8 || updates.age > 100) {
      return { ok: false, error: 'Age must be between 8 and 100.' };
    }
    metadataPatch.age = updates.age;
  }

  if (updates.phone !== undefined) {
    const cleanPhone = updates.phone.trim();
    if (cleanPhone.length > 0 && !isValidPhone(cleanPhone)) {
      return { ok: false, error: 'Enter a valid phone number (10–15 digits).' };
    }
    metadataPatch.phone = cleanPhone || null;
  }

  if (Object.keys(metadataPatch).length > 0) {
    const { error: authErr } = await supabase.auth.updateUser({ data: metadataPatch });
    if (authErr) {
      return { ok: false, error: authErr.message };
    }
  }

  if (cleanName !== undefined) {
    const { error: profileErr } = await supabase
      .from('profiles')
      .update({ full_name: cleanName })
      .eq('id', user.id);
    if (profileErr) {
      return { ok: false, error: profileErr.message };
    }
  }

  return { ok: true, error: null };
}

export function getDefaultRoleForAccount(account: UserAccount): RoleCategory {
  if (account.roles.admin === 'super_admin' || account.roles.admin === 'govt_admin') {
    return 'admin';
  }
  if (account.roles.contributor) return 'contributor';
  if (account.roles.reviewer !== 'none') return 'reviewer';
  if (account.roles.student !== 'none') return 'student';
  if (
    account.demoSelectedRole === 'contributor' ||
    account.demoSelectedRole === 'student' ||
    account.demoSelectedRole === 'traveller'
  ) {
    return account.demoSelectedRole;
  }
  return 'traveller';
}
