import type { Destination } from '../types';
import type { RoleCategory, UserAccount } from '../types/rbac';

/**
 * Frontend UI permission helpers.
 *
 * IMPORTANT: Client-side checks improve UX only and are NOT a substitute
 * for real backend authentication and server-enforced RBAC authorization.
 */

export function isAuthorizedAdmin(user: UserAccount | null): boolean {
  if (!user) return false;
  return user.roles.admin === 'super_admin' || user.roles.admin === 'govt_admin';
}

export function isSuperAdmin(user: UserAccount | null): boolean {
  return Boolean(user && user.roles.admin === 'super_admin');
}

export function canAccessDashboardRole(user: UserAccount | null, role: RoleCategory): boolean {
  if (!user) return false;
  switch (role) {
    case 'traveller':
      return true;
    case 'student':
      return user.roles.student !== 'none';
    case 'contributor':
      return user.roles.contributor === true;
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

export function canModerateDestination(
  user: UserAccount | null,
  destinationState: string,
): boolean {
  if (!user) return false;
  if (user.roles.admin === 'super_admin') return true;
  if (user.roles.admin === 'govt_admin') {
    const scope = (user.govtJurisdiction ?? '').trim().toLowerCase();
    if (!scope) return false;
    return destinationState.trim().toLowerCase().includes(scope) || scope.includes(destinationState.trim().toLowerCase());
  }
  return false;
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
  pendingNames: Array<{ name: string; state: string; id?: string }>,
  excludeSubmissionId?: string,
): boolean {
  const key = normalizePlaceKey(name, state);
  if (destinations.some((d) => normalizePlaceKey(d.name, d.state) === key)) {
    return true;
  }
  return pendingNames.some(
    (s) => s.id !== excludeSubmissionId && normalizePlaceKey(s.name, s.state) === key,
  );
}
