import type { Destination } from '../types';
import type { ContributorKycStatus, RoleCategory, SubmissionStatus, UserAccount } from '../types/rbac';

/**
 * Frontend UI & handler permission helpers.
 *
 * IMPORTANT: Client-side checks improve prototype correctness and UX only.
 * They are NOT a substitute for real backend authentication and server-enforced RBAC.
 */

export function createEntityId(prefix: string): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return `${prefix}-${globalThis.crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function computeExpiryIso(daysFromNow: number): string {
  return new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000).toISOString();
}

export function formatDisplayTimestamp(value: string | undefined): string {
  if (!value) return 'Unknown date';
  const parsed = Date.parse(value);
  // Only reformat strict ISO-like strings; preserve human-readable legacy/demo labels
  if (Number.isFinite(parsed) && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    return new Date(parsed).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return value;
}

export const ALLOWED_SUBMISSION_TRANSITIONS: Record<SubmissionStatus, readonly SubmissionStatus[]> = {
  'Pending Review': ['Approved', 'Changes Requested', 'Rejected'],
  'Changes Requested': ['Rejected'], // Returns to Pending Review only via contributor resubmit
  Approved: ['Changes Requested', 'Rejected'], // Supports immediate unpublishing of approved items
  Rejected: [], // Terminal decision; prevents accidental re-approval without a new submission
};

export function canTransitionSubmissionStatus(
  from: SubmissionStatus,
  to: SubmissionStatus,
): { allowed: boolean; error?: string } {
  if (from === to) {
    return {
      allowed: false,
      error: `Duplicate moderation action ignored: submission is already "${from}".`,
    };
  }
  const allowedTargets = ALLOWED_SUBMISSION_TRANSITIONS[from] ?? [];
  if (!allowedTargets.includes(to)) {
    return {
      allowed: false,
      error: `Invalid status transition from "${from}" to "${to}".`,
    };
  }
  return { allowed: true };
}

export const ALLOWED_REVIEW_TRANSITIONS: Record<SubmissionStatus, readonly SubmissionStatus[]> = {
  'Pending Review': ['Approved', 'Rejected'],
  Approved: ['Rejected'],
  Rejected: [], // Returns to Pending Review only via authorized owner edit/resubmission
  'Changes Requested': ['Approved', 'Rejected'],
};

export function canTransitionReviewStatus(
  from: SubmissionStatus,
  to: SubmissionStatus,
): { allowed: boolean; error?: string } {
  if (from === to) {
    return {
      allowed: false,
      error: `Duplicate moderation action ignored: review is already "${from}".`,
    };
  }
  const allowedTargets = ALLOWED_REVIEW_TRANSITIONS[from] ?? [];
  if (!allowedTargets.includes(to)) {
    return {
      allowed: false,
      error: `Invalid review status transition from "${from}" to "${to}".`,
    };
  }
  return { allowed: true };
}

export const ALLOWED_ALERT_TRANSITIONS: Record<
  'Pending Review' | 'Approved' | 'Rejected',
  readonly ('Pending Review' | 'Approved' | 'Rejected')[]
> = {
  'Pending Review': ['Approved', 'Rejected'],
  Approved: ['Rejected'],
  Rejected: [], // Prevents silent re-approval of rejected alerts
};

export function canTransitionAlertStatus(
  from: 'Pending Review' | 'Approved' | 'Rejected',
  to: 'Pending Review' | 'Approved' | 'Rejected',
): { allowed: boolean; error?: string } {
  if (from === to) {
    return {
      allowed: false,
      error: `Duplicate moderation action ignored: safety alert is already "${from}".`,
    };
  }
  const allowedTargets = ALLOWED_ALERT_TRANSITIONS[from] ?? [];
  if (!allowedTargets.includes(to)) {
    return {
      allowed: false,
      error: `Invalid alert status transition from "${from}" to "${to}".`,
    };
  }
  return { allowed: true };
}

export const MAX_ALERT_EXPIRY_DAYS = 180;

export function validateAlertExpiry(
  expiryInput: string | number | undefined,
  options?: { nowMs?: number; maxDays?: number },
): { valid: boolean; expiresAt?: string; error?: string } {
  const nowMs = options?.nowMs ?? Date.now();
  const maxDays = options?.maxDays ?? MAX_ALERT_EXPIRY_DAYS;

  if (expiryInput === undefined || expiryInput === null || String(expiryInput).trim() === '') {
    return {
      valid: false,
      error: `Select a valid expiry date or duration between 1 and ${maxDays} days.`,
    };
  }

  let expiryMs: number;
  if (typeof expiryInput === 'number') {
    if (!Number.isFinite(expiryInput) || expiryInput <= 0) {
      return { valid: false, error: `Expiry duration must be between 1 and ${maxDays} days.` };
    }
    expiryMs = nowMs + expiryInput * 24 * 60 * 60 * 1000;
  } else {
    const trimmed = expiryInput.trim();
    // If numeric day string passed from dropdown
    if (/^\d+$/.test(trimmed)) {
      const days = Number.parseInt(trimmed, 10);
      if (days < 1 || days > maxDays) {
        return { valid: false, error: `Expiry duration must be between 1 and ${maxDays} days.` };
      }
      expiryMs = nowMs + days * 24 * 60 * 60 * 1000;
    } else {
      expiryMs = Date.parse(trimmed);
      if (!Number.isFinite(expiryMs)) {
        return { valid: false, error: 'Expiry date is invalid. Enter a valid future date.' };
      }
      // For date-only inputs (YYYY-MM-DD), treat expiry as end of that UTC day
      if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
        expiryMs += 24 * 60 * 60 * 1000 - 1;
      }
    }
  }

  if (expiryMs <= nowMs) {
    return { valid: false, error: 'Expiry date must be in the future for newly submitted alerts.' };
  }

  const maxMs = nowMs + maxDays * 24 * 60 * 60 * 1000;
  if (expiryMs > maxMs) {
    return {
      valid: false,
      error: `Expiry date cannot exceed ${maxDays} days from submission.`,
    };
  }

  return { valid: true, expiresAt: new Date(expiryMs).toISOString() };
}

export const ALLOWED_PHOTO_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);
export const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export function validatePhotoFile(file: {
  name: string;
  type: string;
  size: number;
}): { valid: boolean; error?: string } {
  const mimeOk = ALLOWED_PHOTO_MIME_TYPES.has(file.type.toLowerCase());
  const extOk = /\.(jpe?g|png|webp)$/i.test(file.name);
  if (!mimeOk && !extOk) {
    return { valid: false, error: `"${file.name}" is unsupported. Choose JPG, JPEG, PNG, or WebP.` };
  }
  if (file.size <= 0) {
    return { valid: false, error: `"${file.name}" appears to be empty.` };
  }
  if (file.size > MAX_PHOTO_SIZE_BYTES) {
    return {
      valid: false,
      error: `"${file.name}" exceeds the 5 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`,
    };
  }
  return { valid: true };
}

export const INDIAN_STATES_AND_UTS: readonly string[] = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
];

const STATE_LOOKUP = new Map<string, string>(
  INDIAN_STATES_AND_UTS.map((name) => [name.toLowerCase(), name]),
);

export function normalizeIndianState(input: string): string | null {
  const cleaned = input.trim().replace(/\s+/g, ' ').toLowerCase();
  if (cleaned.length < 3) return null;
  return STATE_LOOKUP.get(cleaned) ?? null;
}

export function isSimulatedDemoAccount(user: UserAccount | null): boolean {
  if (!user) return false;
  return (
    user.authProvider === 'local_prototype' ||
    user.isDemo === true ||
    Boolean(user.verifications?.demoOtpAcceptedAt) ||
    user.id.startsWith('demo-otp-')
  );
}

export function isAuthorizedAdmin(user: UserAccount | null): boolean {
  if (!user || isSimulatedDemoAccount(user)) return false;
  return user.roles.admin === 'super_admin' || user.roles.admin === 'govt_admin';
}

export function isSuperAdmin(user: UserAccount | null): boolean {
  if (isSimulatedDemoAccount(user)) return false;
  return Boolean(user && user.roles.admin === 'super_admin');
}

/**
 * Tier 1 – Registered Contributor:
 * Requires an authenticated, non-demo account with verified email.
 * Does NOT require phone verification, identity verification, face auth, or KYC.
 */
export function isRegisteredContributor(user: UserAccount | null): boolean {
  if (!user || isSimulatedDemoAccount(user)) return false;
  return Boolean(user.verifications.emailVerified);
}

/**
 * Tier 2 – Verified Contributor:
 * Requires Tier-1 eligibility AND genuine backend-confirmed KYC (`status === 'verified'`).
 * Never trusts simulated frontend identity/face-auth flags.
 */
export function isKycVerifiedContributor(
  user: UserAccount | null,
  kycStatus?: ContributorKycStatus | null,
): boolean {
  if (!isRegisteredContributor(user)) return false;
  return kycStatus?.status === 'verified';
}

export function canSubmitDestination(user: UserAccount | null): boolean {
  return isRegisteredContributor(user);
}

export function canSubmitAlert(user: UserAccount | null): boolean {
  if (!user || isSimulatedDemoAccount(user)) return false;
  return Boolean(user.id);
}

const AUTHORITY_IMPERSONATION_PATTERN =
  /(official police\s*(notice|alert|order)|district\s*(collector|magistrate)\s*(order|notice|directive)|govt\.?\s*order|government\s*(order|directive|alert)|ministry\s*(directive|order|notice)|emergency\s*authority\s*order|ndma\s*order|police\s*department\s*directive|official\s*government\s*advisory)/i;

export function hasAuthorityImpersonation(text: string): boolean {
  return AUTHORITY_IMPERSONATION_PATTERN.test(text);
}

export function isAlertExpired(
  alert: { expiresAt?: string },
  nowMs: number = Date.now(),
): boolean {
  if (!alert.expiresAt) return false;
  const expiryMs = Date.parse(alert.expiresAt);
  if (!Number.isFinite(expiryMs)) return false;
  return expiryMs <= nowMs;
}

export function isAlertPubliclyVisible(
  alert: { status: string; expiresAt?: string },
  nowMs: number = Date.now(),
): boolean {
  return alert.status === 'Approved' && !isAlertExpired(alert, nowMs);
}

export function canAccessDashboardRole(user: UserAccount | null, role: RoleCategory): boolean {
  if (!user) return false;
  if (isSimulatedDemoAccount(user)) {
    if (role === 'traveller') return true;
    if (role === 'student') {
      return user.roles.student !== 'none' || user.demoSelectedRole === 'student';
    }
    if (role === 'contributor') {
      return user.demoSelectedRole === 'contributor';
    }
    return false;
  }
  switch (role) {
    case 'traveller':
      return true;
    case 'student':
      return user.roles.student !== 'none';
    case 'contributor':
      return isRegisteredContributor(user);
    case 'reviewer':
      return user.roles.reviewer !== 'none';
    case 'admin':
      return isAuthorizedAdmin(user);
    default:
      return false;
  }
}

export function canManageGovtAdmins(user: UserAccount | null): boolean {
  return isSuperAdmin(user);
}

/**
 * Exact canonical state jurisdiction check.
 * Rejects single-character strings, partial substrings, and non-canonical states.
 */
export function canModerateDestination(
  user: UserAccount | null,
  destinationState: string,
): boolean {
  if (!user) return false;
  if (user.roles.admin === 'super_admin') return true;
  if (user.roles.admin === 'govt_admin') {
    const userState = normalizeIndianState(user.govtJurisdiction ?? '');
    const targetState = normalizeIndianState(destinationState);
    if (!userState || !targetState) return false;
    return userState === targetState;
  }
  return false;
}

export function canModerateAlert(
  user: UserAccount | null,
  alertState: string,
): boolean {
  return canModerateDestination(user, alertState);
}

export function canModerateReview(
  user: UserAccount | null,
  destinationState: string,
): boolean {
  return canModerateDestination(user, destinationState);
}

export function canManageFieldNote(
  user: UserAccount | null,
  note: { authorId: string | null; authorKind?: string },
): boolean {
  return Boolean(
    user &&
      note.authorKind === 'account' &&
      typeof note.authorId === 'string' &&
      note.authorId.length > 0 &&
      note.authorId === user.id,
  );
}

export function canEditOwnSubmission(
  user: UserAccount | null,
  submissionOwnerId: string,
): boolean {
  return Boolean(user && user.id === submissionOwnerId);
}

export function canEditSubmission(
  user: UserAccount | null,
  submission: { submittedById: string; status: SubmissionStatus },
): boolean {
  return (
    canSubmitDestination(user) &&
    canEditOwnSubmission(user, submission.submittedById) &&
    submission.status === 'Changes Requested'
  );
}

export function canModerateOwnSubmission(
  moderator: UserAccount | null,
  submissionOwnerId: string,
): boolean {
  if (!moderator) return false;
  return moderator.id !== submissionOwnerId;
}

export function canSubmitVerifiedReview(user: UserAccount | null): boolean {
  if (!user) return false;
  return user.roles.reviewer === 'verified' || user.roles.traveller === 'verified';
}

export const INDIA_BOUNDS = {
  latMin: 6.5,
  latMax: 37.6,
  lonMin: 68.0,
  lonMax: 97.5,
};

export function validateIndianCoordinates(
  latInput: string | number,
  lonInput: string | number,
): { valid: boolean; lat?: number; lon?: number; error?: string } {
  const lat = typeof latInput === 'number' ? latInput : Number.parseFloat(latInput);
  const lon = typeof lonInput === 'number' ? lonInput : Number.parseFloat(lonInput);

  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return { valid: false, error: 'Enter valid numeric GPS latitude and longitude values.' };
  }
  if (lat < INDIA_BOUNDS.latMin || lat > INDIA_BOUNDS.latMax) {
    return {
      valid: false,
      error: `Latitude must fall within India (${INDIA_BOUNDS.latMin}° to ${INDIA_BOUNDS.latMax}° N).`,
    };
  }
  if (lon < INDIA_BOUNDS.lonMin || lon > INDIA_BOUNDS.lonMax) {
    return {
      valid: false,
      error: `Longitude must fall within India (${INDIA_BOUNDS.lonMin}° to ${INDIA_BOUNDS.lonMax}° E).`,
    };
  }
  return { valid: true, lat, lon };
}

export function normalizePlaceKey(name: string, state: string): string {
  return `${name.trim().toLowerCase().replace(/\s+/g, ' ')}|${state.trim().toLowerCase().replace(/\s+/g, ' ')}`;
}

export function hasDuplicateDestination(
  name: string,
  state: string,
  destinations: Destination[],
  pendingNames: Array<{ name: string; state: string; id?: string; status?: string }>,
  excludeSubmissionId?: string,
): boolean {
  const key = normalizePlaceKey(name, state);
  if (destinations.some((d) => normalizePlaceKey(d.name, d.state) === key)) {
    return true;
  }
  return pendingNames.some(
    (s) =>
      s.id !== excludeSubmissionId &&
      s.status !== 'Rejected' &&
      normalizePlaceKey(s.name, s.state) === key,
  );
}

/**
 * Rejects trivial repeated characters (e.g., "aaaaaaaaaa"), pure digits/symbols,
 * or low-entropy placeholder strings for visit evidence and review text.
 */
export function isMeaningfulEvidence(input: string): { valid: boolean; error?: string } {
  const text = input.trim();
  if (text.length < 12) {
    return {
      valid: false,
      error: 'Describe your visit evidence clearly (at least 12 characters, e.g., ticket ref and date/entry point).',
    };
  }
  if (/(.)\1{4,}/.test(text.toLowerCase())) {
    return {
      valid: false,
      error: 'Visit evidence cannot consist of repeated characters.',
    };
  }
  const letters = text.match(/[a-zA-Z]/g) ?? [];
  if (letters.length < 6) {
    return {
      valid: false,
      error: 'Include descriptive words in your visit evidence, not only numbers or symbols.',
    };
  }
  const words = text
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  const uniqueWords = new Set(words);
  if (uniqueWords.size < 2) {
    return {
      valid: false,
      error: 'Provide at least two distinct descriptive words for visit evidence.',
    };
  }
  const uniqueChars = new Set(text.toLowerCase().replace(/\s+/g, ''));
  if (uniqueChars.size < 5) {
    return {
      valid: false,
      error: 'Visit evidence text appears too repetitive. Provide specific details.',
    };
  }
  return { valid: true };
}

export function isMeaningfulText(input: string, minLength: number, label: string): { valid: boolean; error?: string } {
  const text = input.trim();
  if (text.length < minLength) {
    return { valid: false, error: `${label} must be at least ${minLength} characters.` };
  }
  if (/(.)\1{5,}/.test(text.toLowerCase())) {
    return { valid: false, error: `${label} cannot contain long runs of repeated characters.` };
  }
  const uniqueWords = new Set(text.toLowerCase().split(/\s+/).filter((w) => w.length >= 2));
  if (uniqueWords.size < 3) {
    return { valid: false, error: `${label} needs at least three distinct words.` };
  }
  return { valid: true };
}
